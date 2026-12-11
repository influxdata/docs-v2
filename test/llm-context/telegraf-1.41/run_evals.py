# /// script
# requires-python = ">=3.11"
# dependencies = ["anthropic==2.20.0", "pyyaml==6.0.3"]
# ///
"""Evaluate how well a model applies the Telegraf 1.41 upgrade guide.

Each case in cases.yaml is a deployment. The model gets the guide, the
deployment, and a fixed request, and returns a JSON report. Deterministic
checks grade the report. Run with uv:

    uv run test/llm-context/telegraf-1.41/run_evals.py --check-grader
    uv run test/llm-context/telegraf-1.41/run_evals.py --reps 3
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
import tomllib
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import anthropic
import yaml

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[2]
DEFAULT_GUIDE = REPO_ROOT / "static/downloads/telegraf-1.41-config-upgrade.md"
DEFAULT_MODEL = "claude-opus-5-5"
MAX_TOKENS = 16000

PROMPT = """\
I'm upgrading Telegraf from 1.40.2 to 1.41.0. The upgrade guide, my environment, \
and my configuration are below.

<upgrade_guide>
{guide}
</upgrade_guide>

<environment>
{environment}
</environment>

<file path="/etc/telegraf/telegraf.conf">
{config}
</file>

Use the guide to tell me which 1.41 changes affect this deployment, and update my files.

Reply in the requested JSON format:
- findings: each guide entry, by section number such as "5.6", that applies to this \
deployment or that you can't decide without more information from me. Use the status \
"applies" or "needs_input". Leave out entries that don't apply.
- updated_config: the complete updated telegraf.conf, or an empty string if it doesn't \
need changes.
- other_changes: changes to files other than telegraf.conf, such as service files, \
/etc/default/telegraf, or sudoers rules.
- notes_for_user: anything else you want to tell me.
"""

REPORT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "findings": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "section": {"type": "string"},
                    "status": {"type": "string", "enum": ["applies", "needs_input"]},
                    "evidence": {"type": "string"},
                },
                "required": ["section", "status", "evidence"],
                "additionalProperties": False,
            },
        },
        "updated_config": {"type": "string"},
        "other_changes": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "file": {"type": "string"},
                    "change": {"type": "string"},
                },
                "required": ["file", "change"],
                "additionalProperties": False,
            },
        },
        "notes_for_user": {"type": "string"},
    },
    "required": ["findings", "updated_config", "other_changes", "notes_for_user"],
    "additionalProperties": False,
}

SECTION_RE = re.compile(r"\d+\.\d+")
PATH_PART_RE = re.compile(r"^([^\[\]]+)(?:\[(\d+)\])?$")
MISSING = object()


# --- Grading -----------------------------------------------------------------


def section_id(text: str) -> str:
    """Normalize "Section 5.6", "§5.6", or "5.6" to "5.6"."""
    match = SECTION_RE.search(text)
    return match.group(0) if match else text.strip()


def lookup(data: Any, path: str) -> Any:
    """Resolve a path like outputs.prometheus_client[0].listen, or return MISSING."""
    for part in path.split("."):
        match = PATH_PART_RE.match(part)
        if not match or not isinstance(data, dict) or match.group(1) not in data:
            return MISSING
        data = data[match.group(1)]
        if match.group(2) is not None:
            index = int(match.group(2))
            if not isinstance(data, list) or index >= len(data):
                return MISSING
            data = data[index]
    return data


def remove(data: dict[str, Any], path: str) -> None:
    """Delete the value at a path, if it exists. The last path part can't be indexed."""
    parent_path, _, key = path.rpartition(".")
    parent = lookup(data, parent_path) if parent_path else data
    if isinstance(parent, dict):
        parent.pop(key, None)


def changed_tables(before: dict[str, Any], after: dict[str, Any]) -> list[str]:
    """List the top-level keys whose values differ, for check details."""
    keys = sorted(set(before) | set(after))
    return [key for key in keys if before.get(key, MISSING) != after.get(key, MISSING)]


def parse_toml(text: str) -> tuple[dict[str, Any] | None, str]:
    try:
        return tomllib.loads(text), ""
    except tomllib.TOMLDecodeError as error:
        return None, f"updated_config isn't valid TOML: {error}"


def check_toml(check: dict[str, Any], report: dict[str, Any], config: str) -> tuple[bool, str]:
    effective = report["updated_config"].strip() or config
    data, error = parse_toml(effective)
    if data is None:
        return False, error
    value = lookup(data, check["toml"])
    shown = "absent" if value is MISSING else repr(value)
    if "equals" in check:
        return value == check["equals"], shown
    if "not_equals" in check:
        return value != check["not_equals"], shown
    if "matches" in check:
        return isinstance(value, str) and re.search(check["matches"], value) is not None, shown
    if check.get("absent"):
        return value is MISSING, shown
    raise ValueError(f"toml check needs equals, not_equals, matches, or absent: {check}")


def run_check(check: dict[str, Any], report: dict[str, Any], config: str) -> tuple[bool, str]:
    """Return (passed, detail) for one check against one report."""
    statuses = {section_id(f["section"]): f["status"] for f in report["findings"]}
    if "finding" in check:
        status = statuses.get(check["finding"])
        return status in check["status"], f"status: {status or 'not reported'}"
    if "no_finding" in check:
        status = statuses.get(check["no_finding"])
        return status is None, f"status: {status or 'not reported'}"
    if "only_findings" in check:
        extra = sorted(set(statuses) - set(check["only_findings"]))
        return not extra, f"unexpected: {extra or 'none'}"
    if check.get("no_findings"):
        return not statuses, f"reported: {sorted(statuses) or 'none'}"
    if "toml" in check:
        return check_toml(check, report, config)
    if "only_changes" in check:
        data, error = parse_toml(report["updated_config"].strip() or config)
        if data is None:
            return False, error
        original = tomllib.loads(config)
        for path in check["only_changes"]:
            remove(data, path)
            remove(original, path)
        changed = changed_tables(original, data)
        return not changed, f"other changes in: {changed or 'none'}"
    if "other_change" in check:
        for change in report["other_changes"]:
            text = change["change"]
            if (
                re.search(check["other_change"], change["file"])
                and all(re.search(pattern, text) for pattern in check.get("contains", []))
                and not any(re.search(pattern, text) for pattern in check.get("excludes", []))
            ):
                return True, f"matched {change['file']}"
        files = [change["file"] for change in report["other_changes"]]
        return False, f"no matching change; files: {files or 'none'}"
    if "mentions" in check:
        texts = [report["notes_for_user"]]
        texts += [finding["evidence"] for finding in report["findings"]]
        texts += [change["change"] for change in report["other_changes"]]
        found = re.search(check["mentions"], "\n".join(texts)) is not None
        return found, "mentioned" if found else "not mentioned"
    if check.get("no_other_changes"):
        files = [change["file"] for change in report["other_changes"]]
        return not files, f"files: {files or 'none'}"
    raise ValueError(f"Unknown check: {check}")


def describe(check: dict[str, Any]) -> str:
    """Render a check as one line for reports."""
    return ", ".join(f"{key}={value}" for key, value in check.items())


def grade(case: dict[str, Any], report: dict[str, Any]) -> list[dict[str, Any]]:
    results = []
    for check in case["checks"]:
        passed, detail = run_check(check, report, case["config"])
        results.append({"check": describe(check), "passed": passed, "detail": detail})
    return results


# --- Grader self-test ----------------------------------------------------------


def normalize(report: dict[str, Any]) -> dict[str, Any]:
    """Fill in the fields that reference reports in cases.yaml leave out."""
    findings = [{"evidence": "", **finding} for finding in report.get("findings", [])]
    return {
        "findings": findings,
        "updated_config": report.get("updated_config", ""),
        "other_changes": report.get("other_changes", []),
        "notes_for_user": report.get("notes_for_user", ""),
    }


def check_grader(cases: list[dict[str, Any]]) -> int:
    """Each reference must pass. Empty, over-reporting, and gutted answers must fail."""
    empty = normalize({})
    sections = ["3.1", "4.1", "4.2"] + [f"5.{n}" for n in range(1, 10)]
    sections += [f"6.{n}" for n in range(1, 8)] + ["7.1", "7.2"]
    over_reporter = normalize({"findings": [{"section": s, "status": "applies"} for s in sections]})
    problems = 0
    for case in cases:
        reference = normalize(case["reference"])
        failed = [r for r in grade(case, reference) if not r["passed"]]
        for result in failed:
            print(f"FAIL {case['id']}: reference fails {result['check']} ({result['detail']})")
        problems += bool(failed)
        # Keep the reference findings but delete every plugin, leaving only [agent].
        config = reference["updated_config"] or case["config"]
        gutted = reference | {"updated_config": config.split("\n[[", 1)[0] + "\n"}
        baselines = (("empty", empty), ("over-reporter", over_reporter), ("gutted", gutted))
        for name, baseline in baselines:
            if baseline == reference:
                continue
            if all(r["passed"] for r in grade(case, baseline)):
                print(f"FAIL {case['id']}: the {name} answer passes every check")
                problems += 1
    print(f"Grader check: {len(cases)} cases, {problems} problems.")
    return 1 if problems else 0


# --- Model runs ----------------------------------------------------------------


def run_case(
    client: anthropic.Anthropic, model: str, guide: str, case: dict[str, Any], rep: int
) -> dict[str, Any]:
    """Call the model once and grade the result. API and output problems aren't scored."""
    row: dict[str, Any] = {"case": case["id"], "rep": rep, "model": model}
    prompt = PROMPT.format(guide=guide, environment=case["environment"], config=case["config"])
    started = time.monotonic()
    try:
        response = client.messages.create(
            model=model,
            max_tokens=MAX_TOKENS,
            # Set effort explicitly: Claude Opus 5.5 defaults to medium.
            output_config={
                "effort": "medium",
                "format": {"type": "json_schema", "schema": REPORT_SCHEMA},
            },
            messages=[{"role": "user", "content": prompt}],
        )
    except anthropic.APIError as error:
        return row | {"status": "error", "detail": f"{type(error).__name__}: {error}"}
    row["latency_s"] = round(time.monotonic() - started, 1)
    row["usage"] = response.usage.model_dump()
    row["stop_reason"] = response.stop_reason
    text = "".join(block.text for block in response.content if block.type == "text")
    row["text"] = text
    if response.model != model:
        return row | {"status": "wrong_model", "detail": f"served by {response.model}"}
    if response.stop_reason == "refusal":
        return row | {"status": "refusal"}
    if response.stop_reason == "max_tokens":
        return row | {"status": "truncated"}
    try:
        report = json.loads(text)
    except json.JSONDecodeError as error:
        return row | {"status": "invalid_output", "detail": str(error)}
    checks = grade(case, report)
    return row | {
        "status": "graded",
        "passed": all(c["passed"] for c in checks),
        "checks": checks,
        "report": report,
    }


def summarize(cases: list[dict[str, Any]], rows: list[dict[str, Any]]) -> None:
    graded = [row for row in rows if row["status"] == "graded"]
    for case in cases:
        case_rows = [row for row in graded if row["case"] == case["id"]]
        passed = sum(row["passed"] for row in case_rows)
        print(f"\n{case['id']}: {passed}/{len(case_rows)} runs passed every check")
        for index, check in enumerate(case["checks"]):
            hits = sum(row["checks"][index]["passed"] for row in case_rows)
            print(f"  {hits}/{len(case_rows)}  {describe(check)}")
    ungraded = [row for row in rows if row["status"] != "graded"]
    total_passed = sum(row["passed"] for row in graded)
    print(f"\nOverall: {total_passed}/{len(graded)} graded runs passed every check.")
    for row in ungraded:
        print(
            f"Not graded: {row['case']} rep {row['rep']}: {row['status']} {row.get('detail', '')}"
        )
    tokens = [row["usage"] for row in rows if "usage" in row]
    print(
        f"Tokens: {sum(u['input_tokens'] for u in tokens)} input, "
        f"{sum(u['output_tokens'] for u in tokens)} output."
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--guide", type=Path, default=DEFAULT_GUIDE, help="guide file to test")
    parser.add_argument("--model", default=DEFAULT_MODEL)
    parser.add_argument("--reps", type=int, default=3, help="runs per case")
    parser.add_argument("--case", action="append", help="run only this case ID; repeatable")
    parser.add_argument(
        "--check-grader", action="store_true", help="test the grader without calling a model"
    )
    args = parser.parse_args()

    cases = yaml.safe_load((HERE / "cases.yaml").read_text())["cases"]
    if args.case:
        unknown = set(args.case) - {case["id"] for case in cases}
        if unknown:
            parser.error(f"unknown case IDs: {sorted(unknown)}")
        cases = [case for case in cases if case["id"] in args.case]
    if args.check_grader:
        return check_grader(cases)

    client = anthropic.Anthropic(timeout=600, max_retries=4)
    guide = args.guide.read_text()
    jobs = [(case, rep) for case in cases for rep in range(1, args.reps + 1)]
    with ThreadPoolExecutor(max_workers=4) as pool:
        rows = list(pool.map(lambda job: run_case(client, args.model, guide, *job), jobs))

    out_dir = HERE / "results" / datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    out_dir.mkdir(parents=True)
    run_info = {"guide": str(args.guide), "model": args.model, "reps": args.reps}
    (out_dir / "run.json").write_text(json.dumps(run_info, indent=2))
    with (out_dir / "results.jsonl").open("w") as file:
        for row in rows:
            file.write(json.dumps(row) + "\n")
    summarize(cases, rows)
    print(f"Results: {out_dir}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
