# Evals for the Telegraf 1.41 upgrade guide

These evals test how well a model applies
[`static/downloads/telegraf-1.41-config-upgrade.md`](../../../static/downloads/telegraf-1.41-config-upgrade.md)
to a deployment.
Use them to compare versions of the guide, or to check a model before you recommend it.

Each case in [`cases.yaml`](cases.yaml) is one deployment: an environment description and a `telegraf.conf`.
The runner sends the guide, the deployment, and a fixed request to the model.
The model returns a JSON report with the guide sections that apply, the updated configuration,
and changes to other files.
Deterministic checks grade the report. No model grades another model.

## What the cases test

The cases cover the parts of the guide that are easiest to get wrong:

| Case                         | What it tests                                                                                |
| :--------------------------- | :------------------------------------------------------------------------------------------- |
| `processors-and-aggregators` | Detects section 3.1 without changing anything else in the configuration.                     |
| `skip-before-already-set`    | Doesn't apply section 3.1 when `skip_processors_before_aggregators = true`.                  |
| `vsock-cids`                 | Applies the opposite fixes in sections 5.1 and 5.2, and asks for the unknown CID.            |
| `metric-shape-only`          | Reports sections 6.1 and 6.2 without editing the configuration.                              |
| `telegraf-opts-config-dir`   | Applies section 4.2 through `/etc/default/telegraf` when the operator says which files load. |
| `home-directory-config`      | Reports section 4.2 for a home-directory configuration, without editing service files.       |
| `sudo-on-linux`              | Applies section 5.4 with a narrow sudoers rule, and skips the OpenBSD-only section 5.5.      |
| `parquet-finalized-files`    | Points an ingest job at finalized `*.parquet` files for section 6.5.                         |
| `clean-near-miss`            | Reports nothing for a configuration that only looks affected.                                |

The expected answers come from the guide and were checked against the Telegraf 1.40.2 and 1.41 source.

## Run the evals

The runner is a [uv](https://docs.astral.sh/uv/) script with pinned dependencies.
Run it from the repository root.

1. Check the grader without calling a model:

   ```sh
   uv run test/llm-context/telegraf-1.41/run_evals.py --check-grader
   ```

   This confirms that each case's reference answer passes its checks.
   It also confirms that three wrong answers fail: an empty answer,
   an answer that reports every section, and the reference answer with every plugin deleted.

2. Sign in to the Claude API with `ant auth login`, or set `ANTHROPIC_API_KEY`.

3. Run the evals:

   ```sh
   uv run test/llm-context/telegraf-1.41/run_evals.py --reps 3
   ```

   The default model is `claude-opus-5-5`.
   Use `--model` to test another Claude model and `--case` to run one case.
   A run with the default settings makes 27 API calls of about 10,000 input tokens each.

The runner prints the pass rate for each check and saves every response to
`results/<timestamp>/results.jsonl`.
The `results/` directory isn't committed.
API errors, refusals, truncated responses, and responses from a different model
are listed separately and aren't counted as failures.

## Compare two versions of the guide

The cases refer to guide sections by number, so any version with the same numbering works.
For example, to test the version before the guide was restructured:

```sh
git show 9aee47674:static/downloads/telegraf-1.41-config-upgrade.md > /tmp/guide-before.md
uv run test/llm-context/telegraf-1.41/run_evals.py --guide /tmp/guide-before.md
```

Differences of one or two runs are within run-to-run variation.
Use more reps before you draw a conclusion from a small difference.

## Limitations

- The request asks for a JSON report so that the checks are deterministic.
  A person using a chat app gets a free-form answer, so results show how well a model
  follows the guide, not exactly what a chat user sees.
- Each case is a single request. The evals don't test follow-up questions.
- The runner calls the Claude API only.
