#!/usr/bin/env node
/**
 * check-release-notes-version.js
 *
 * Blocking check that guards against version drift between a
 * product's release notes page and the version number in data/products.yml.
 *
 * Why this exists:
 *   The `latest_patch` / `latest_patches` value in data/products.yml is read by
 *   the {{< latest-patch >}} shortcode (layouts/shortcodes/latest-patch.html),
 *   which builds every dl.influxdata.com download URL and the version strings in
 *   install/code examples. When a release notes page gains a new
 *   `## vX.Y.Z {date="…"}` heading but products.yml is not bumped, the docs keep
 *   advertising the previous release everywhere, silently. This check compares
 *   the two and fails when the documented release is newer than product data.
 *
 * Telegraf is checked and reported like every other product (no special-casing).
 * Its internal release automation keeps products.yml in sync, so it normally
 * reports success — and a mismatch would surface a regression in that automation.
 *
 * Output: a Markdown report on stdout (the workflow posts it as a PR comment and
 * to the step summary), plus GitHub Actions ::error:: annotations for drift.
 *
 * Product-data and notification edits check all tracked products. For v1 and
 * v3 release-note edits, check both editions against their own notes.
 * The report highlights edition pairs with different product versions.
 * Exit code: 1 for release-note or latest-patch notification drift, otherwise 0.
 * Product data ahead of release notes remains informational.
 *
 * Usage: node .ci/scripts/check-release-notes-version.js [changed-file ...]
 */
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '..', '..');
const PRODUCTS_YAML = join(REPO_ROOT, 'data', 'products.yml');

const V3_SHARED_NOTES =
  'content/shared/v3-core-enterprise-release-notes/_index.md';
const OSS_V1_NOTES = 'content/influxdb/v1/about_the_project/release-notes.md';
const ENTERPRISE_V1_NOTES =
  'content/enterprise_influxdb/v1/about-the-project/release-notes.md';
const V3_NOTES_PATHS = [
  V3_SHARED_NOTES,
  'content/influxdb3/core/release-notes/_index.md',
  'content/influxdb3/enterprise/release-notes/_index.md',
];

/**
 * Authoritative release-notes source for each product that tracks a patch
 * version. `notesFile` is where the version headings live; `triggerPaths` are
 * the changed files that put the product in scope (usually just the notes file,
 * plus thin stub pages that `source:` it — the Core/Enterprise stubs render the
 * shared v3 file). `selector` locates the version in products.yml: a string is a
 * scalar field; an array is a nested lookup.
 */
const RELEASE_NOTES = [
  {
    product: 'influxdb3_core',
    selector: 'latest_patch',
    notesFile: V3_SHARED_NOTES,
    // Core and Enterprise share one file but can diverge: a release may ship
    // Enterprise-only with its `### Core` section commented out pending the Core
    // build. `edition` makes the lookup use the newest version that has a live
    // (non-commented) section for this edition, not just the top heading.
    edition: 'core',
    triggerPaths: V3_NOTES_PATHS,
  },
  {
    product: 'influxdb3_enterprise',
    selector: 'latest_patch',
    notesFile: V3_SHARED_NOTES,
    edition: 'enterprise',
    triggerPaths: V3_NOTES_PATHS,
  },
  {
    product: 'influxdb3_explorer',
    selector: 'latest_patch',
    notesFile: 'content/influxdb3/explorer/release-notes/_index.md',
  },
  {
    product: 'telegraf',
    selector: ['latest_patches', 'v1'],
    notesFile: 'content/telegraf/v1/release-notes.md',
  },
  {
    product: 'telegraf_controller',
    selector: 'latest_patch',
    notesFile: 'content/telegraf/controller/reference/release-notes.md',
  },
  {
    product: 'chronograf',
    selector: ['latest_patches', 'v1'],
    notesFile: 'content/chronograf/v1/about_the_project/release-notes.md',
  },
  {
    product: 'kapacitor',
    selector: ['latest_patches', 'v1'],
    notesFile:
      'content/kapacitor/v1/reference/about_the_project/release-notes.md',
  },
  {
    product: 'influxdb',
    selector: ['latest_patches', 'v2'],
    notesFile: 'content/influxdb/v2/reference/release-notes/influxdb.md',
  },
  {
    product: 'influxdb',
    selector: ['latest_patches', 'v1'],
    notesFile: OSS_V1_NOTES,
    triggerPaths: [OSS_V1_NOTES, ENTERPRISE_V1_NOTES],
  },
  {
    product: 'enterprise_influxdb',
    selector: ['latest_patches', 'v1'],
    notesFile: ENTERPRISE_V1_NOTES,
    triggerPaths: [OSS_V1_NOTES, ENTERPRISE_V1_NOTES],
  },
];

// Matches the newest release heading, e.g. `## v3.10.3 {date="2026-07-07"}`.
// products.yml stores the number without the leading `v`.
const HEADING_RE = /^##\s+v?(\d+\.\d+\.\d+[^\s{]*)/m;

/** Read a nested value from products.yml given a scalar or array selector. */
function readSelector(product, selector) {
  if (typeof selector === 'string') return product?.[selector];
  return selector.reduce((acc, key) => (acc == null ? acc : acc[key]), product);
}

function selectorLabel(selector) {
  return Array.isArray(selector) ? selector.join('.') : selector;
}

/**
 * Parse the newest documented version per edition from shared-file content.
 * The v3 shared file interleaves `### Core` / `### Enterprise` subsections under
 * each `## vX.Y.Z` heading, and an edition's subsection may be commented out
 * (`<!-- Uncomment once Core vX is released ... -->`) while the other ships.
 * HTML comments are stripped first so a commented-out section does not count.
 * Returns `{ core, enterprise }` (each a version string or null).
 * Exported for testing.
 */
export function parseEditionVersions(text) {
  const headingRe = /^##\s+v?(\d+\.\d+\.\d+[^\s{]*)/gm;
  const matches = [...text.matchAll(headingRe)];
  const result = { core: null, enterprise: null };
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index;
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const version = matches[i][1];
    // Drop HTML comments so a commented-out `### Core` block doesn't count.
    const body = text.slice(start, end).replace(/<!--[\s\S]*?-->/g, '');
    if (result.core === null && /^###\s+Core\b/m.test(body))
      result.core = version;
    if (result.enterprise === null && /^###\s+Enterprise\b/m.test(body)) {
      result.enterprise = version;
    }
    if (result.core && result.enterprise) break;
  }
  return result;
}

/**
 * Documented version for a notes file. For an edition-scoped entry against the
 * v3 shared file, return the newest version with a live section for that edition;
 * otherwise return the topmost `## vX.Y.Z` heading.
 */
function documentedVersion(notesFile, edition) {
  const abs = join(REPO_ROOT, notesFile);
  if (!existsSync(abs)) return null;
  const text = readFileSync(abs, 'utf8');
  if (edition && notesFile === V3_SHARED_NOTES) {
    return parseEditionVersions(text)[edition] ?? null;
  }
  const match = text.match(HEADING_RE);
  return match ? match[1] : null;
}

/** Strip a leading `v` and split into numeric parts for comparison. */
function parseVersion(v) {
  return String(v)
    .replace(/^v/, '')
    .split('.')
    .map((n) => parseInt(n, 10));
}

/** Return 1 if a > b, -1 if a < b, 0 if equal (numeric, dotted). */
function compareVersions(a, b) {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

/**
 * Compute per-product results. Exported for the test file. `lookup` is injected
 * so tests can run without touching disk; it defaults to reading the notes file.
 * @param {object} products  Parsed data/products.yml.
 * @param {Set<string>|null} changed  Changed paths, or null to check everything.
 * @param {(notesFile: string, edition?: string) => string|null} lookup
 *   Documented-version reader (edition-aware for the shared v3 file).
 */
export function evaluate(products, changed, lookup = documentedVersion) {
  const results = [];
  // Shared product data and announcements can expose drift in any product.
  const checkAll =
    changed === null ||
    changed.has('data/products.yml') ||
    changed.has('data/notifications.yaml');
  for (const entry of RELEASE_NOTES) {
    const triggers = entry.triggerPaths || [entry.notesFile];
    const inScope = checkAll || triggers.some((p) => changed.has(p));
    if (!inScope) continue;

    const product = products[entry.product];
    const sel = selectorLabel(entry.selector);
    const label = `${entry.product} (${sel})`;
    const base = {
      product: entry.product,
      label,
      selector: sel,
      notesFile: entry.notesFile,
    };
    const current = product ? readSelector(product, entry.selector) : undefined;
    const documented = lookup(entry.notesFile, entry.edition);

    if (current == null) {
      results.push({
        ...base,
        status: 'info',
        message: `no ${sel} field in products.yml`,
      });
      continue;
    }
    if (documented == null) {
      results.push({
        ...base,
        status: 'info',
        current,
        message: `no version heading in ${entry.notesFile}`,
      });
      continue;
    }

    const cmp = compareVersions(documented, current);
    if (cmp === 0) results.push({ ...base, status: 'ok', documented, current });
    else if (cmp > 0)
      results.push({ ...base, status: 'drift', documented, current });
    // products.yml ahead of the notes — unusual, informational only.
    else results.push({ ...base, status: 'ahead', documented, current });
  }
  return results;
}

/** Check explicit patch availability announcements for the products in scope.
 * Minor-series campaigns and historical advisories retain their own versions.
 * Match product ownership through release-note links, not incidental prose.
 */
export function evaluateNotifications(
  products,
  notifications,
  checkedProducts
) {
  const results = [];
  for (const notification of notifications) {
    const announced = notification.title?.match(
      /\bv?(\d+\.\d+\.\d+(?:-[\w.-]+)?)\s+(?:is\s+)?now\s+available\b/i
    )?.[1];
    if (!announced) continue;
    const links = new Set(
      [
        ...`${notification.slug || ''}\n${notification.message || ''}`.matchAll(
          /\]\((\/[^\s)#]+)(?:#[^\s)]*)?\)/g
        ),
      ].map((match) => match[1])
    );
    for (const entry of RELEASE_NOTES) {
      const selector = selectorLabel(entry.selector);
      if (
        !checkedProducts.some(
          (r) => r.product === entry.product && r.selector === selector
        )
      )
        continue;
      const notesUrl = entry.edition
        ? `/influxdb3/${entry.edition}/release-notes/`
        : entry.notesFile
            .replace(/^content/, '')
            .replace(/(?:\/_index)?\.md$/, '/');
      if (!links.has(notesUrl)) continue;
      const current = readSelector(products[entry.product], entry.selector);
      if (current == null) continue;
      results.push({
        product: entry.product,
        selector,
        notificationId: notification.id,
        announced,
        current,
        status:
          announced === String(current).replace(/^v/, '')
            ? 'ok'
            : 'notification-drift',
      });
    }
  }
  return results;
}

export function checkExitCode(results) {
  return results.some(
    (r) => r.status === 'drift' || r.status === 'notification-drift'
  )
    ? 1
    : 0;
}

export function emitErrors(results, write = console.error) {
  for (const r of results.filter((x) => x.status === 'notification-drift')) {
    write(
      `::error file=data/notifications.yaml::Notification ${r.notificationId} ` +
        `announces v${r.announced}, but data/products.yml ${r.selector} for ` +
        `${r.product} is ${r.current}. Reconcile the latest-patch announcement.`
    );
  }
  for (const r of results.filter((x) => x.status === 'drift')) {
    write(
      `::error file=${r.notesFile}::Release notes show v${r.documented} but ` +
        `data/products.yml ${r.selector} for ${r.product} is ${r.current} — bump products.yml.`
    );
  }
}

const BADGE_REMINDER = [
  '### 💡 Badge new features with the version',
  '',
  'Documenting a new feature? Add a version badge in the page frontmatter — the',
  'same mechanism used elsewhere in the docs:',
  '',
  '- `metadata: [InfluxDB 3 Core v3.11+]` — badge list under the page title',
  '- `updated_in: v3.11` — an "Updated in v3.11" badge',
  '- `introduced: v3.11` — a "‹Product› v3.11+" badge',
  '- `menu.params.state: new` — a "NEW" pill on the sidebar nav item',
  '',
  'For inline version text, use `{{< latest-patch >}}` / `{{< current-version >}}`,',
  'which read the value from `data/products.yml` so it stays correct automatically.',
].join('\n');

export function buildReport(results, notifications = []) {
  const lines = ['## Release version check', ''];

  if (results.length === 0) {
    lines.push(
      'No tracked release notes, product data, or notifications changed in this PR.'
    );
  } else {
    lines.push('| Product | Release notes | data/products.yml | Status |');
    lines.push('| --- | --- | --- | --- |');
    const differingEditions = new Set();
    for (const notesFiles of [
      [OSS_V1_NOTES, ENTERPRISE_V1_NOTES],
      [V3_SHARED_NOTES],
    ]) {
      const [first, second] = results.filter((r) =>
        notesFiles.includes(r.notesFile)
      );
      if (
        first?.current &&
        second?.current &&
        first.current !== second.current
      ) {
        differingEditions.add(first);
        differingEditions.add(second);
      }
    }

    for (const r of results) {
      const editionFlag = differingEditions.has(r)
        ? ' · ⚠️ **Edition versions differ**'
        : '';
      if (r.status === 'ok') {
        lines.push(
          `| \`${r.label}\` | ${r.documented} | ${r.current} | ✅ in sync${editionFlag} |`
        );
      } else if (r.status === 'drift') {
        lines.push(
          `| \`${r.label}\` | ${r.documented} | ${r.current} | ❌ **bump needed**${editionFlag} |`
        );
      } else if (r.status === 'ahead') {
        lines.push(
          `| \`${r.label}\` | ${r.documented} | ${r.current} | ℹ️ products.yml ahead${editionFlag} |`
        );
      } else {
        lines.push(
          `| \`${r.label}\` | — | ${r.current ?? '—'} | ℹ️ ${r.message}${editionFlag} |`
        );
      }
    }
    lines.push('');

    const drift = results.filter((r) => r.status === 'drift');
    if (drift.length) {
      lines.push('### Action needed', '');
      for (const r of drift) {
        lines.push(
          `- Release notes document v${r.documented}, but ` +
            `\`data/products.yml\` \`${r.selector}\` for ${r.product} is ` +
            `${r.current}. Bump it so \`{{< latest-patch >}}\` download links ` +
            `and examples update.`
        );
      }
      lines.push('');
    }
  }

  if (notifications.length) {
    lines.push('### Latest-patch notifications', '');
    lines.push(
      '| Notification | Product | Announced | data/products.yml | Status |'
    );
    lines.push('| --- | --- | --- | --- | --- |');
    for (const r of notifications) {
      lines.push(
        `| \`${r.notificationId}\` | \`${r.product}\` | ${r.announced} | ${r.current} | ` +
          `${r.status === 'ok' ? '✅ in sync' : '❌ **announcement mismatch**'} |`
      );
    }
    lines.push('');
  }
  lines.push(BADGE_REMINDER);
  return lines.join('\n');
}

function main() {
  const args = process.argv.slice(2);
  const changed = args.length ? new Set(args) : null;
  const products = yaml.load(readFileSync(PRODUCTS_YAML, 'utf8'));
  const results = evaluate(products, changed);
  const notifications = evaluateNotifications(
    products,
    yaml.load(
      readFileSync(join(REPO_ROOT, 'data', 'notifications.yaml'), 'utf8')
    ),
    results
  );

  const checks = [...results, ...notifications];
  emitErrors(checks);

  const report = buildReport(results, notifications);
  console.log(report);

  if (process.env.GITHUB_STEP_SUMMARY) {
    try {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n');
    } catch {
      /* best-effort; stdout already carries the report */
    }
  }

  process.exitCode = checkExitCode(checks);
}

// Only run main() when invoked directly, so the test file can import evaluate().
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  main();
