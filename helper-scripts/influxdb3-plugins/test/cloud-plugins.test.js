import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  mkdir,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { load, dump } from 'js-yaml';
import { syncCloudPlugins } from '../cloud-plugins.js';

const definitionsPath = new URL('../cloud-plugins.yaml', import.meta.url);
const { plugins } = load(await readFile(definitionsPath, 'utf8'));
const filenames = [
  'amqp-subscriber.md',
  'basic-transformation.md',
  'downsampler.md',
  'kafka-subscriber.md',
  'mqtt-subscriber.md',
  'nws-weather.md',
  'opcua.md',
];

test('Cloud sync publishes only its preinstalled subset and is safe to rerun', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'cloud-plugins-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const output = path.join(root, 'content/influxdb3/cloud/plugins');
  const preview = await syncCloudPlugins(plugins, { root, dryRun: true });
  assert.ok(preview.every((result) => result.status === 'scaffolded'));
  await assert.rejects(readdir(output), { code: 'ENOENT' });

  await syncCloudPlugins(plugins, { root, selection: null });
  assert.deepEqual((await readdir(output)).sort(), filenames);
  const first = await Promise.all(
    filenames.map((name) => readFile(path.join(output, name), 'utf8'))
  );
  const rerun = await syncCloudPlugins(plugins, { root });
  assert.ok(rerun.every((result) => result.status === 'unchanged'));
  assert.deepEqual(
    await Promise.all(
      filenames.map((name) => readFile(path.join(output, name), 'utf8'))
    ),
    first
  );

  for (const [index, content] of first.entries()) {
    assert.doesNotMatch(content, /\/influxdb3\/(core|enterprise)\//);
    assert.doesNotMatch(content, /influxdb3 (serve|install|list)|--upload/);
    assert.doesNotMatch(
      content,
      /--trigger-spec "(?:table:|request:|all_tables)/
    );
    assert.match(content, /--host "\$HOST_URL"/);
    assert.match(content, /--token "\$INFLUXDB_ADMIN_TOKEN"/);
    assert.match(content, /SELECT \* FROM \w+ ORDER BY time DESC LIMIT 10/);
    const metadata = load(content.split('---')[1]);
    const connectionDraft = [
      'amqp-subscriber.md',
      'kafka-subscriber.md',
      'mqtt-subscriber.md',
      'opcua.md',
    ].includes(filenames[index]);
    assert.equal(Boolean(metadata.draft), connectionDraft);
  }
  assert.match(first[1], /target_database=DATABASE_NAME/);
  assert.match(first[4], /client_id=UNIQUE_CLIENT_ID/);
});

test('selected sync leaves other Cloud pages alone and reports write failures', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'cloud-selection-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const output = path.join(root, 'content/influxdb3/cloud/plugins');
  await syncCloudPlugins(plugins, {
    root,
    selection: 'downsampler,nws_weather',
  });
  assert.deepEqual((await readdir(output)).sort(), [
    'downsampler.md',
    'nws-weather.md',
  ]);
  await rm(path.join(output, 'downsampler.md'));
  await mkdir(path.join(output, 'downsampler.md'));
  const results = await syncCloudPlugins(plugins, {
    root,
    selection: 'downsampler',
  });
  assert.equal(results[0].status, 'error');
});

test('the sync job runs Cloud generation independently of the engine registry subset', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'cloud-full-sync-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cwd = path.join(root, 'helper-scripts/influxdb3-plugins');
  await mkdir(cwd, { recursive: true });
  await mkdir(path.join(root, 'data'));
  await writeFile(
    path.join(cwd, 'docs_mapping.yaml'),
    dump({ plugins: {}, cloud: fileURLToPath(definitionsPath) })
  );
  const preload = path.join(root, 'fetch.mjs');
  await writeFile(
    preload,
    'globalThis.fetch = async () => new Response(JSON.stringify({plugins: []}));'
  );
  const script = fileURLToPath(new URL('../port_to_docs.js', import.meta.url));
  const run = spawnSync(process.execPath, ['--import', preload, script], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: '' },
  });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(
    (await readdir(path.join(root, 'content/influxdb3/cloud/plugins'))).sort(),
    filenames
  );
  const output = path.join(root, 'content/influxdb3/cloud/plugins');
  await rm(output, { recursive: true });
  const selected = spawnSync(
    process.execPath,
    ['--import', preload, script, '--plugin', 'mqtt_subscriber'],
    {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: '' },
    }
  );
  assert.equal(selected.status, 0, selected.stderr);
  assert.deepEqual(await readdir(output), ['mqtt-subscriber.md']);
});
