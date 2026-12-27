// Reproduces the "watch out" cards of the practice site on a throwaway local backend. Nothing is sent to AWS.
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@aws-amplifygen3/backend-client-js';

const dir = mkdtempSync(join(tmpdir(), 'rt-pitfall-'));
cpSync(new URL('../examples/pitfalls/', import.meta.url), dir, { recursive: true });
const env = { ...process.env, AWS_CONFIG_FILE: '/dev/null', AWS_SHARED_CREDENTIALS_FILE: '/dev/null', AWS_EC2_METADATA_DISABLED: 'true' };
delete env.AWS_PROFILE;
const local = (...args) => spawnSync('aws', ['amplifygen3', 'local', ...args], { cwd: dir, encoding: 'utf8', env, maxBuffer: 1 << 26 });
const URL_ = 'http://127.0.0.1';
const key = 'hpk_v1.local';

try {
  const up = local('run');
  if (!up.stdout.includes("Local backend is running")) throw new Error(`local run failed: ${up.stdout}${up.stderr}`.slice(0, 900));
  console.log(up.stdout.split("\n").filter((l) => l.includes("security_definer_view")).map((l) => "[lint] " + JSON.parse(l).warning).join("\n"));
  const { readFileSync } = await import('node:fs');
  const url = JSON.parse(readFileSync(join(dir, 'amplify.local.json'), 'utf8')).local.endpoint;
  const user = async (name) => {
    const c = createClient(url, key, { auth: { sessionStore: 'memory', storageKey: name } });
    const r = await c.auth.signUp.email({ email: `${name}-${Date.now()}@example.com`, password: 'road-test-throwaway-1', name });
    if (r.error) throw new Error(r.error.message);
    return { c, data: r.data };
  };
  const a = await user('usera');
  const b = await user('userb');
  const added = await a.c.from('notes').insert({ body: 'private note of user A' });
  console.log('[signup] emailVerified =', a.data?.user?.emailVerified, '| insert right after sign-up:', added.error ? added.error.message : 'ok');

  const count = async (c, t) => { const r = await c.from(t).select('body'); return r.error ? `error ${r.error.code}` : `${r.data.length} row(s)`; };
  console.log('[view] user B reads table notes:', await count(b.c, 'notes'));
  console.log('[view] user B reads view security_invoker=false:', await count(b.c, 'notes_open'));
  console.log('[view] user B reads view security_invoker=true:', await count(b.c, 'notes_safe'));

  const q = local('db', 'query', 'select count(*) from notes');
  console.log('[dbquery] local db query "select count(*) from notes" ->', `${q.stdout}${q.stderr}`.trim().replace(/\s+/g, ' ').slice(0, 200));

  for (const [label, headers] of [['apikey header', { apikey: key }], ['Authorization: Bearer', { Authorization: `Bearer ${key}` }]]) {
    const r = await fetch(`${url}/rest/notes?select=body`, { headers });
    console.log(`[key] publishable key as ${label} -> ${r.status} ${(await r.text()).slice(0, 120)}`);
  }

  appendFileSync(join(dir, 'migrations', '20261227000000_notes.sql'), '\n-- a typo fixed after it was applied\n');
  const again = local('migration', 'apply');
  console.log('[migration] apply after editing an applied file -> exit', again.status);
  console.log(`${again.stdout}${again.stderr}`.split('\n').filter((l) => /checksum|mismatch|error/i.test(l)).slice(0, 4).join('\n').slice(0, 600));
} finally {
  local('destroy', '--yes');
  rmSync(dir, { recursive: true, force: true });
}
