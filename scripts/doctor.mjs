import console from 'node:console';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const commands = {
  gitleaks: ['gitleaks', 'version'],
  'hugo-extended': ['hugo', 'version'],
  lychee: ['lychee', '--version'],
  node: ['node', '--version'],
  pnpm: ['pnpm', '--version'],
  shellcheck: ['shellcheck', '--version'],
  shfmt: ['shfmt', '--version'],
  uv: ['uv', '--version'],
};

/** Reads the pinned version of each tool from the [tools] table. */
export function readPins(toml) {
  const table = toml.match(/^\[tools\]\n((?:(?!\[).*\n?)*)/m)?.[1] ?? '';
  return Object.fromEntries(
    [...table.matchAll(/^"?([\w-]+)"? = "([^"]+)"/gm)].map(
      ([, tool, version]) => [tool, version]
    )
  );
}

/** Describes how a tool's version output differs from its pin, if it does. */
export function findProblem(tool, pin, output) {
  if (output === null) return `${tool}: not found. Expected ${pin}.`;
  const version = output.match(/\d+\.\d+\.\d+/)?.[0];
  if (version !== pin) return `${tool}: found ${version}. Expected ${pin}.`;
  if (tool === 'hugo-extended' && !output.includes('+extended'))
    return `${tool}: found the standard edition. Expected Extended.`;
  return null;
}

function readOutput([command, ...args]) {
  const result = spawnSync(command, args, { encoding: 'utf8' });
  return result.status === 0 ? result.stdout : null;
}

// Older Node.js versions have no import.meta.main, and doctor must report them.
if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const pins = readPins(readFileSync('mise.toml', 'utf8'));
  const problems = Object.entries(pins)
    .map(([tool, pin]) => findProblem(tool, pin, readOutput(commands[tool])))
    .filter(Boolean);
  const packageManager =
    existsSync('package.json') &&
    JSON.parse(readFileSync('package.json', 'utf8')).packageManager;
  if (pins.pnpm && packageManager && packageManager !== `pnpm@${pins.pnpm}`)
    problems.push(
      `package.json: packageManager is ${packageManager}. Expected pnpm@${pins.pnpm}.`
    );
  if (problems.length) {
    console.error(problems.join('\n'));
    console.error('Run `mise run setup`, or activate mise in this shell.');
    process.exitCode = 1;
  } else console.log('All tools match mise.toml.');
}
