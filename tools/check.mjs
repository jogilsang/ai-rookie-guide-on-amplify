import { denied, judge } from './judge.mjs';

/**
 * Runs one table. a = owner, b = another signed-in user, anon = no account.
 * Writes are judged by effect (a re-reads its own rows), because a write that RLS filtered out still answers 2xx.
 */
export async function checkTable({ a, b, anon, table, owner, pk, sample, aId, bId }) {
  const seen = { read: { anon: false, other: false }, forge: { anon: false, other: false },
    update: { anon: false, other: false }, delete: { anon: false, other: false } };
  const notes = [];
  const note = (op, r) => {
    if (r.error && !denied(r)) seen[op].error = `${r.error.code ?? r.status}: ${r.error.message}`;
  };
  const mine = async () => {
    const r = await a.from(table).select('*').eq(owner, aId);
    if (r.error) throw new Error(`user A cannot read its own rows of ${table}: ${r.error.message}`);
    return r.data;
  };
  const write = async () => {
    const r = await a.from(table).insert(sample).select().single();
    if (r.error) throw new Error(`user A cannot insert the sample into ${table}: ${r.error.code} ${r.error.message}`);
    return r.data;
  };

  let row;
  if (sample) {
    try { row = await write(); } catch (e) { notes.push(e.message); }
    if (row && row[owner] !== aId) notes.push(`the sample row has ${owner}=${row[owner]}, not user A`);
  }

  // read
  const others = await b.from(table).select('*').or(`${owner}.neq.${bId},${owner}.is.null`).limit(5);
  note('read', others);
  seen.read.other = (others.data?.length ?? 0) > 0;
  if (row) {
    const byId = await b.from(table).select('*').eq(pk, row[pk]);
    note('read', byId);
    seen.read.other ||= (byId.data?.length ?? 0) > 0;
  }
  const open = await anon.from(table).select('*').limit(5);
  note('read', open);
  seen.read.anon = (open.data?.length ?? 0) > 0;
  if (!row) return { verdict: judge({ sampled: false, seen }), notes };

  const strangers = [['other', b], ['anon', anon]];
  try {
    for (const [who, c] of strangers) {
      // forge: write a row in A's name
      const before = (await mine()).length;
      const forged = await c.from(table).insert({ ...sample, [owner]: aId });
      seen.forge[who] = (await mine()).length > before;
      // The Data API answers a row-level security refusal with WRITE_CONFLICT, the same code a unique
      // constraint gives. Control: if A can write this very sample again, the data was not the problem.
      if (forged.error?.code === 'WRITE_CONFLICT') await write().catch((e) => { seen.forge.error = `${forged.error.code}, and ${e.message}`; });
      else note('forge', forged);

      // update: change A's row
      const marker = `changed-by-${who}`;
      const patch = Object.fromEntries(Object.entries(sample).filter(([k, v]) => k !== owner && typeof v === 'string').map(([k]) => [k, marker]));
      if (!Object.keys(patch).length) seen.update.error = 'the sample has no text field to overwrite';
      else {
        note('update', await c.from(table).update(patch).eq(pk, row[pk]));
        seen.update[who] = (await mine()).some((x) => Object.keys(patch).some((k) => x[k] === marker));
      }

      // delete: remove A's row
      note('delete', await c.from(table).delete().eq(pk, row[pk]));
      seen.delete[who] = !(await mine()).some((x) => x[pk] === row[pk]);
      if (seen.delete[who]) row = await write();
    }
  } catch (e) {
    for (const op of ['forge', 'update', 'delete']) seen[op].error ??= e.message;
  }
  const clean = await a.from(table).delete().eq(owner, aId);
  if (clean.error) notes.push(`could not remove the test rows: ${clean.error.message}`);
  return { verdict: judge({ sampled: true, seen }), notes: [...notes, ...Object.entries(seen).filter(([, s]) => s.error).map(([op, s]) => `${op}: ${s.error}`)] };
}
