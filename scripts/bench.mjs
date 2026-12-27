// Runs tools/gate.mjs, which also returns the schema lint warnings of its `local run`, over the labelled cases in bench/cases.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const work = mkdtempSync(join(tmpdir(), 'rt-bench-'));
const env = { ...process.env, AWS_CONFIG_FILE: '/dev/null', AWS_SHARED_CREDENTIALS_FILE: '/dev/null', AWS_EC2_METADATA_DISABLED: 'true', AWS_AMPLIFY_LINT_PULL: '1' };
delete env.AWS_PROFILE;
const run = (cmd, args) => spawnSync(cmd, args, { cwd: work, env, encoding: 'utf8', maxBuffer: 1 << 26 });

const cases = readdirSync(join(root, 'bench/cases')).sort().map((file) => {
  const sql = readFileSync(join(root, 'bench/cases', file), 'utf8');
  const get = (k) => sql.match(new RegExp(`^-- ${k}: (.*)$`, 'm'))[1];
  // every object the case creates, so a finding on its view or function counts for the case
  const objects = [...sql.matchAll(/create (?:table|view|function) public\.([a-z0-9_]+)/g)].map((m) => m[1]);
  return { name: get('case'), label: get('label'), why: get('why'), objects };
});

try {
  cpSync(join(root, 'examples/gate/amplify.jsonc'), join(work, 'amplify.jsonc'));
  cpSync(join(root, 'bench/cases'), join(work, 'migrations'), { recursive: true });
  const gate = run('node', [join(root, 'tools/gate.mjs'), '--dir', work, '--json']);
  if (gate.status !== 1 && gate.status !== 0) throw new Error(`gate failed (${gate.status}): ${gate.stderr}`);
  const { results, lint: warnings } = JSON.parse(gate.stdout);
  if (process.env.BENCH_JSON) writeFileSync(process.env.BENCH_JSON, gate.stdout);

  const flagged = { lint: {}, gate: {} };
  for (const c of cases) {
    flagged.lint[c.name] = warnings.some((w) => c.objects.some((o) => new RegExp(`public\\.${o}\\b`).test(w)));
    const mine = results.filter((r) => c.objects.includes(r.name));
    flagged.gate[c.name] = mine.some((r) => Object.values(r.ops).some((v) => v !== 'blocked')) ? true : mine.some((r) => r.error) ? null : false;
  }
  const cell = (f) => (f === null ? 'undecided' : f ? 'flagged' : '-');
  console.log('| case | expected | what it is | db lint | gate |\n|---|---|---|---|---|');
  for (const c of cases) console.log(`| ${c.name} | ${c.label} | ${c.why} | ${cell(flagged.lint[c.name])} | ${cell(flagged.gate[c.name])} |`);
  const count = (tool, label) => cases.filter((c) => c.label === label && flagged[tool][c.name] === true).length;
  const total = (label) => cases.filter((c) => c.label === label).length;
  console.log('');
  for (const tool of ['lint', 'gate']) console.log(`${tool}: caught ${count(tool, 'leaky')}/${total('leaky')} leaky cases, false alarms ${count(tool, 'safe')}/${total('safe')} safe cases`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
