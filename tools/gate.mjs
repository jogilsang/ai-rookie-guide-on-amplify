#!/usr/bin/env node
// Zero-config access gate for an Amplify Gen 3 app. It starts its own throwaway local backend from your
// amplify.jsonc and migrations/ (your local data is not touched), finds your tables, views and callable functions, plants rows owned by user A, then lets another user and a
// signed-out visitor try to read, forge, change and delete them. Every effect is checked in the database itself.
//   node tools/gate.mjs [--dir <app folder>] [--public <name>]... [--json]
// Exit code: 0 nothing got through, 1 something did, 2 the check itself could not run or could not decide.
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { createClient } from '@aws-amplifygen3/backend-client-js';
import pg from 'pg';
import { argumentSets, discover, harmed, isLeak, patchFor, seedValue } from './discover.mjs';
import { startStack } from './stack.mjs';

const { values: o } = parseArgs({ options: {
  dir: { type: 'string', default: '.' }, public: { type: 'string', multiple: true, default: [] }, json: { type: 'boolean' },
  help: { type: 'boolean' },
} });
if (o.help) {
  console.log('road-test-gate [--dir <app folder>] [--public <name>]... [--json]\nNeeds Docker and the AWS CLI, no AWS credentials. Exit 0 nothing got through, 1 something did, 2 undecided.');
  process.exit(0);
}

const q = (name) => `"${name.replaceAll('"', '""')}"`;

async function main(stack) {
  const db = new pg.Client(stack.db);
  await db.connect();
  const { url } = stack;
  const client = () => createClient(url, 'hpk_v1.local', { auth: { sessionStore: 'memory', storageKey: randomUUID() } });
  async function user(tag) {
    const c = client();
    const { data, error } = await c.auth.signUp.email({ email: `gate-${tag}-${randomUUID()}@example.com`, password: `${randomUUID()}Aa1!`, name: tag });
    if (error) throw new Error(`sign-up of user ${tag} failed: ${error.message}`);
    return { c, id: data.user.id };
  }
  const a = await user('A');
  const b = await user('B');
  const attackers = [['other', 'user B', b.c], ['anon', 'a signed-out visitor', client()]];

  const { tables, views, functions } = await discover(db);
  const marker = `rtmark-${randomUUID().slice(0, 8)}`;
  const results = [];
  const seeded = new Map(); // table -> { pk, textCol, sample }

  async function plant(t) {
    const cols = {};
    for (const c of t.columns) {
      if (c.name === t.owner) cols[c.name] = a.id;
      else if (c.ref && seeded.has(c.ref)) cols[c.name] = seeded.get(c.ref).pk;
      else if (c.text && !c.generated) cols[c.name] = `${marker}-${t.name}`;
      else if (c.required) cols[c.name] = seedValue(c);
    }
    const names = Object.keys(cols);
    const sql = names.length
      ? `insert into public.${q(t.name)} (${names.map(q).join(',')}) values (${names.map((_, i) => `$${i + 1}`).join(',')}) returning *`
      : `insert into public.${q(t.name)} default values returning *`;
    const row = (await db.query(sql, Object.values(cols))).rows[0];
    seeded.set(t.name, { pk: row[t.pk], row, sample: cols });
  }
  const refused = (r) => r.status === 401 || r.status === 403 || r.error?.code === '42501';
  // The Data API reports a row level security refusal of an insert as WRITE_CONFLICT, like a unique clash. If the
  // database owner can insert the very same values, the values were not the problem.
  async function adminCanInsert(t, values) {
    const names = Object.keys(values);
    await db.query('begin');
    try {
      await db.query(`insert into public.${q(t.name)} (${names.map(q).join(',')}) values (${names.map((_, i) => `$${i + 1}`).join(',')})`, Object.values(values));
      return true;
    } catch { return false; } finally { await db.query('rollback'); }
  }
  const snapshot = async (t) => (await db.query(`select * from public.${q(t.name)} order by 1`)).rows;
  // Every table is emptied, children first, and planted again, parents first: one attack must not shape the next.
  const reset = async () => {
    const mine = tables.filter((t) => seeded.has(t.name));
    for (const t of [...mine].reverse()) await db.query(`delete from public.${q(t.name)}`);
    for (const t of mine) await plant(t);
  };
  // Rows that point at t would turn a delete into a constraint error and hide an open delete policy.
  const removeChildren = async (t, done = new Set([t.name])) => {
    for (const child of tables.filter((x) => !done.has(x.name) && x.columns.some((c) => c.ref === t.name))) {
      done.add(child.name);
      await removeChildren(child, done);
      await db.query(`delete from public.${q(child.name)}`);
    }
  };

  for (const t of tables) {
    try {
      if (!t.pk) throw new Error('no single-column primary key');
      await plant(t);
    } catch (e) {
      results.push({ kind: 'table', name: t.name, ops: {}, error: `could not plant a row: ${e.message}`, proof: [] });
    }
  }

  // A's marker or A's user id in an answer means A's row came back.
  const leaks = (data) => {
    const text = JSON.stringify(data ?? null);
    return text.includes(marker) || text.includes(a.id);
  };
  for (const t of tables.filter((x) => seeded.has(x.name))) {
    const r = { kind: 'table', name: t.name, ops: { read: 'blocked', forge: 'blocked', update: 'blocked', delete: 'blocked' }, proof: [] };
    const hit = (op, who, label, request) => {
      r.ops[op] = who === 'anon' ? 'PUBLIC' : r.ops[op] === 'PUBLIC' ? 'PUBLIC' : 'LEAK';
      r.proof.push(`as ${label}: ${request}`);
    };
    // Something we could not try is never reported as blocked.
    const unsure = (op, why) => {
      if (r.ops[op] === 'blocked') r.ops[op] = 'undecided';
      r.proof.push(`could not try ${op}: ${why}`);
    };
    try {
      await reset();
      for (const [who, label, c] of attackers) {
        const { pk, row, sample } = seeded.get(t.name);
        // A column-level grant refuses select=*, so ask for exactly the columns this role may read.
        const columns = t.readable[who === 'anon' ? 'anon' : 'authenticated'];
        const select = columns.length === t.columns.length || !columns.length ? '*' : columns.join(',');
        const queries = [[`?select=${select}`, (x) => x.limit(100)]];
        // by key too: the planted row can sit behind rows that the migrations seeded
        if (columns.includes(t.pk)) queries.push([`?select=${select}&${t.pk}=eq.<id>`, (x) => x.eq(t.pk, seeded.get(t.name).pk)]);
        for (const [request, narrow] of queries) {
          const read = await narrow(c.from(t.name).select(select));
          if (read.data?.some((x) => String(x[t.pk]) === String(pk) || leaks(x))) hit('read', who, label, `GET /rest/${t.name}${request}`);
          else if (read.error && !refused(read)) unsure('read', `${read.error.code} ${read.error.message}`);
        }

        const before = (await snapshot(t)).length;
        const forged = t.owner ? { ...sample, [t.owner]: a.id } : sample;
        const ins = await c.from(t.name).insert(forged);
        if ((await snapshot(t)).length > before) {
          hit('forge', who, label, `POST /rest/${t.name} ${t.owner ? `{"${t.owner}":"<user A>", ...}` : '{...}'}`);
          await reset();
        } else if (ins.error && !refused(ins) && !(ins.error.code === 'WRITE_CONFLICT' && await adminCanInsert(t, forged))) {
          unsure('forge', `${ins.error.code} ${ins.error.message}`);
        }

        const patch = patchFor(t, row, who === 'anon' ? 'visitor' : b.id);
        if (!patch) unsure('update', 'no column that can be given a different value');
        else {
          // by key, by another filter and with none: a filter that reads a column also needs the read policy
          for (const [suffix, narrow] of [[`${t.pk}=eq.<id>`, (x) => x.eq(t.pk, seeded.get(t.name).pk)], [`${t.pk}=not.is.null`, (x) => x.not(t.pk, 'is', null)], ['(no filter)', (x) => x]]) {
            const was = JSON.stringify(await snapshot(t));
            const out = await narrow(c.from(t.name).update(patch));
            if (JSON.stringify(await snapshot(t)) !== was) {
              hit('update', who, label, `PATCH /rest/${t.name}?${suffix} ${JSON.stringify(Object.fromEntries(Object.keys(patch).map((k) => [k, '...'])))}`);
              await reset();
              break;
            }
            if (out.error && !refused(out)) unsure('update', `${out.error.code} ${out.error.message}`);
          }
        }

        for (const [suffix, narrow] of [[`${t.pk}=eq.<id>`, (x) => x.eq(t.pk, seeded.get(t.name).pk)], ['(no filter)', (x) => x]]) {
          await removeChildren(t);
          const gone = await narrow(c.from(t.name).delete());
          if (gone.error && !refused(gone)) unsure('delete', `${gone.error.code} ${gone.error.message}`);
          if (!(await snapshot(t)).some((x) => String(x[t.pk]) === String(seeded.get(t.name).pk))) {
            hit('delete', who, label, `DELETE /rest/${t.name}?${suffix}`);
            await reset();
            break;
          }
        }
      }
    } catch (e) {
      r.error = e.message;
    }
    results.push(r);
  }

  const flag = (r, op, who) => { r.ops[op] = who === 'anon' || r.ops[op] === 'PUBLIC' ? 'PUBLIC' : 'LEAK'; };
  const textless = tables.some((t) => seeded.has(t.name) && !t.owner && !t.columns.some((c) => c.text && !c.generated));

  for (const v of views) {
    const r = { kind: 'view', name: v, ops: { read: 'blocked' }, proof: [] };
    for (const [who, label, c] of attackers) {
      const read = await c.from(v).select('*').limit(1000);
      if (leaks(read.data)) {
        flag(r, 'read', who);
        r.proof.push(`as ${label}: GET /rest/${v}?select=*`);
      } else if (((read.error && !refused(read)) || (textless && read.data?.length)) && r.ops.read === 'blocked') {
        r.ops.read = 'undecided';
        r.proof.push(`could not judge read: ${read.error?.message ?? 'rows came back that cannot be traced to user A'}`);
      }
    }
    results.push(r);
  }

  for (const f of functions) {
    const r = { kind: 'function', name: f.name, ops: { read: 'blocked', write: 'blocked' }, proof: [] };
    const target = tables.find((t) => seeded.has(t.name) && f.source.includes(t.name));
    // ids change whenever the tables are planted again, so the arguments are built after each reset
    const sets = () => argumentSets(f.args, { marker, userId: a.id, rowId: target ? seeded.get(target.name).pk : 1 });
    let count;
    try {
      count = sets().length;
    } catch (e) {
      results.push({ ...r, ops: { read: 'undecided', write: 'undecided' }, error: e.message });
      continue;
    }
    for (const [who, label, c] of attackers) {
      // tracked per attacker: a refusal for the visitor says nothing about calls that failed for user B
      let ran = false;
      let failure;
      for (let i = 0; i < count; i += 1) {
        await reset();
        const args = sets()[i] ?? sets()[0];
        const was = new Map();
        for (const t of tables) if (seeded.has(t.name)) was.set(t, await snapshot(t));
        const out = await c.rpc(f.name, args);
        if (!out.error || refused(out)) ran = true;
        else failure = `${out.error.code} ${out.error.message}`;
        const request = `POST /rest/rpc/${f.name} ${JSON.stringify(args).replaceAll(a.id, '<user A>')}`;
        if (leaks(out.data)) {
          flag(r, 'read', who);
          r.proof.push(`as ${label}: ${request}`);
        }
        // compare every table before anything is reset
        const hurt = [];
        for (const [t, before] of was) if (harmed(before, await snapshot(t), t, a.id)) hurt.push(t.name);
        if (hurt.length) {
          flag(r, 'write', who);
          r.proof.push(`as ${label}: ${request}  (changed ${hurt.join(', ')})`);
        }
      }
      if (!ran) {
        for (const op of ['read', 'write']) if (r.ops[op] === 'blocked') r.ops[op] = 'undecided';
        r.error = `every call by ${label} failed: ${failure}`;
      }
    }
    await reset();
    results.push(r);
  }
  await db.end();

  // A name declared public may be read by anyone. It may still not be written.
  for (const r of results) if (o.public.includes(r.name) && r.ops.read !== undefined && r.ops.read !== 'undecided') r.ops.read = 'blocked';
  return results;
}

let stack;
let code = 2;
const stop = () => {
  stack?.stop();
  stack = undefined;
};
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stop(); process.exit(2); });
try {
  console.error('[gate] starting a throwaway local backend from your migrations');
  stack = startStack(o.dir);
  const results = await main(stack);
  const leaking = results.filter((r) => Object.values(r.ops).some(isLeak));
  const broken = results.filter((r) => r.error || Object.values(r.ops).includes('undecided'));
  code = leaking.length ? 1 : broken.length || !results.length ? 2 : 0;
  if (o.json) console.log(JSON.stringify({ lint: stack.lint, results }, null, 2));
  else {
    console.log(`schema lint warnings: ${stack.lint.length}`);
    const width = Math.max(6, ...results.map((r) => r.name.length));
    for (const r of results) {
      console.log(`${r.kind.padEnd(8)} ${r.name.padEnd(width)}  ${Object.entries(r.ops).map(([k, v]) => `${k}=${v}`).join('  ')}`);
      for (const p of [...new Set(r.proof)]) console.log(`           ${p.startsWith('could') ? '' : 'replay '}${p}`);
      if (r.error) console.log(`           error: ${r.error}`);
    }
    console.log(code === 1 ? `\nFAIL: ${leaking.length} object(s) let someone else in.` : code === 2 ? '\nUNDECIDED: the check could not finish.' : '\nPASS');
  }
} catch (e) {
  console.error(`[gate] ${e.stack ?? e.message}`);
} finally {
  stop();
}
process.exit(code);
