import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

function rows(file) {
  return readFileSync(new URL(file, import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
}

function grade(judge, scenario, article) {
  const input = JSON.stringify({ ...scenario, article });
  const result = spawnSync(judge, [], {
    input,
    encoding: 'utf8',
    timeout: 120000,
  });
  if (result.status !== 0 && result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0)
    throw new Error(result.error?.message ?? 'Judge exited without a result');
  const { verdict, quote, reason } = JSON.parse(result.stdout);
  if (
    !['pass', 'fail'].includes(verdict) ||
    typeof quote !== 'string' ||
    !quote.trim() ||
    !article.includes(quote) ||
    typeof reason !== 'string' ||
    !reason.trim()
  ) {
    throw new Error('Expected a verdict, a verbatim quotation and a reason');
  }
  return {
    id: scenario.id,
    digest: createHash('sha256').update(input).digest('hex'),
    verdict,
    quote,
    reason,
  };
}

function main() {
  const { values } = parseArgs({
    options: {
      judge: { type: 'string' },
      'public-dir': { type: 'string', default: 'public' },
    },
  });
  if (!values.judge)
    throw new Error('Supply --judge with the path of a reviewer executable');
  const cases = rows('cases.jsonl');
  if (!cases.length || new Set(cases.map((c) => c.id)).size !== cases.length)
    throw new Error('Missing or duplicate site cases');
  const controls = rows('calibration.jsonl');
  for (const scenario of cases) {
    const samples = controls.filter((c) => c.case === scenario.id);
    for (const expected of ['pass', 'fail']) {
      if (!samples.some((c) => c.expected === expected))
        throw new Error('Incomplete calibration for ' + scenario.id);
    }
    for (const sample of samples) {
      const result = grade(values.judge, scenario, sample.article);
      if (result.verdict !== sample.expected)
        throw new Error('Failed calibration for ' + scenario.id);
    }
  }
  for (const scenario of cases) {
    const file = join(values['public-dir'], scenario.path, 'index.md');
    const article = readFileSync(file, 'utf8')
      .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
      .trim();
    if (!article) throw new Error('Empty article: ' + file);
    const result = grade(values.judge, scenario, article);
    console.log(JSON.stringify({ ...result, judge: values.judge }));
    if (result.verdict === 'fail') process.exitCode = 1;
  }
}
try {
  main();
} catch (error) {
  console.error('Unverified:', error.message);
  process.exitCode = 2;
}
