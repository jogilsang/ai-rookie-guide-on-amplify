#!/usr/bin/env node
// Two-user gate for an Amplify Gen 3 backend. `db lint` reads your schema; this tries to steal from the running database.
//   node tools/roadtest.mjs --url <backendUrl> --key <publishableKey> --table notes --sample '{"body":"road test"}'
// Exit code: 0 another user and a signed-out visitor can neither read, forge, update nor delete user A's row,
// 1 something got through, 2 the check could not run or could not decide.
// It signs up two throwaway users, so run it against a local or preview backend, never production.
import { parseArgs } from 'node:util';
import { randomUUID } from 'node:crypto';
import { createClient } from '@aws-amplifygen3/backend-client-js';
import { checkTable } from './check.mjs';
import { OPS, passed } from './judge.mjs';

const { values: o } = parseArgs({ options: {
  url: { type: 'string' }, key: { type: 'string' }, table: { type: 'string', multiple: true },
  owner: { type: 'string', default: 'owner_id' }, pk: { type: 'string', default: 'id' }, sample: { type: 'string' },
} });
if (!o.url || !o.key || !o.table?.length) {
  console.error('usage: roadtest.mjs --url <backendUrl> --key <publishableKey> --table <name> --sample <json> [--owner owner_id] [--pk id]');
  process.exit(2);
}
const client = () => createClient(o.url, o.key, { auth: { sessionStore: 'memory', storageKey: randomUUID() } });

async function user(tag) {
  const c = client();
  const email = `roadtest-${tag}-${randomUUID()}@example.com`;
  console.error(`[roadtest] sign-up user ${tag}`);
  const { data, error } = await c.auth.signUp.email({ email, password: `${randomUUID()}Aa1!`, name: `Road test ${tag}` });
  if (error) throw new Error(`sign-up failed: ${error.code ?? ''} ${error.message}`);
  return { c, id: data.user.id, email };
}

process.on('uncaughtException', (e) => { console.error(`[roadtest] ${e.message}`); process.exit(2); });
const [alice, bob] = [await user('A'), await user('B')];
const anon = client();
const width = Math.max(5, ...o.table.map((t) => t.length));
let failed = 0;
let leaked = 0;
console.log(`${'table'.padEnd(width)}  ${OPS.map((op) => op.padEnd(8)).join('')}`);
for (const table of o.table) {
  console.error(`[roadtest] check ${table}`);
  const { verdict, notes } = await checkTable({ a: alice.c, b: bob.c, anon, table, owner: o.owner, pk: o.pk,
    sample: o.sample && JSON.parse(o.sample), aId: alice.id, bId: bob.id });
  if (!passed(verdict)) failed += 1;
  if (Object.values(verdict).some((v) => v === 'LEAK' || v === 'PUBLIC')) leaked += 1;
  console.log(`${table.padEnd(width)}  ${OPS.map((op) => verdict[op].padEnd(8)).join('')}`);
  for (const n of notes) console.log(`${''.padEnd(width)}  note: ${n}`);
}
console.log(failed ? `\nFAIL: ${failed} table(s) let someone else in, or could not be proven safe.` : '\nPASS');
console.log(`Test users to delete: ${alice.email} ${bob.email}`);
process.exit(leaked ? 1 : failed ? 2 : 0);
