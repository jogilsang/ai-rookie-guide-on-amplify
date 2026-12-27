import { describe, expect, it } from 'vitest';
import { checkTable } from '../tools/check.mjs';
import { denied, judge, passed } from '../tools/judge.mjs';

const none = { anon: false, other: false };
const clean = { read: none, forge: none, update: none, delete: none };

describe('judge', () => {
  it('passes only when all four are blocked on a real row', () => expect(passed(judge({ sampled: true, seen: clean }))).toBe(true));
  it('does not call an untested table safe', () => expect(judge({ sampled: false, seen: clean }).update).toBe('UNKNOWN'));
  it('ranks a visitor above another user', () =>
    expect(judge({ sampled: true, seen: { ...clean, read: { anon: true, other: true } } }).read).toBe('PUBLIC'));
  it('never hides an error', () =>
    expect(judge({ sampled: true, seen: { ...clean, delete: { ...none, error: '23503' } } }).delete).toBe('ERROR'));
  it('treats only a refusal as a refusal', () => {
    expect(denied({ status: 403, error: { code: '42501' } })).toBe(true);
    expect(denied({ status: 400, error: { code: '23502' } })).toBe(false);
  });
});

/** A tiny in-memory table so the checker's own logic is tested without a database. */
function fakeDb(rules: { read?: boolean; forge?: boolean; update?: boolean; delete?: boolean }, ownerOnInsert?: string | null, unique = false) {
  let rows: any[] = [];
  let next = 1;
  const client = (uid: string | null) => ({
    from: () => {
      const filters: ((r: any) => boolean)[] = [];
      let op = 'select', body: any, single = false;
      const may = (r: any, k: keyof typeof rules) => (uid !== null && r.owner_id === uid) || rules[k];
      const run = () => {
        if (op === 'insert') {
          const owner = body.owner_id ?? (ownerOnInsert === undefined ? uid : ownerOnInsert);
          if (owner !== uid && !rules.forge && ownerOnInsert === undefined) return { status: 409, error: { code: 'WRITE_CONFLICT' }, data: null };
          if (unique && rows.some((r) => r.body === body.body)) return { status: 409, error: { code: 'WRITE_CONFLICT' }, data: null };
          const row = { ...body, id: next++, owner_id: owner };
          rows.push(row);
          return { status: 201, error: null, data: single ? row : [row] };
        }
        const k = op === 'select' ? 'read' : (op as 'update' | 'delete');
        const hit = rows.filter((r) => may(r, k) && filters.every((f) => f(r)));
        if (op === 'update') hit.forEach((r) => Object.assign(r, body));
        if (op === 'delete') rows = rows.filter((r) => !hit.includes(r));
        return { status: 200, error: null, data: hit.map((r) => ({ ...r })) };
      };
      const q: any = {
        select: () => q, limit: () => q, single: () => ((single = true), q),
        or: (s: string) => (filters.push((r) => r.owner_id === null || r.owner_id !== s.split('.')[2].split(',')[0]), q),
        eq: (col: string, v: unknown) => (filters.push((r) => r[col] === v), q),
        insert: (b: any) => ((op = 'insert'), (body = b), q),
        update: (b: any) => ((op = 'update'), (body = b), q),
        delete: () => ((op = 'delete'), q),
        then: (ok: any, no: any) => Promise.resolve(run()).then(ok, no),
      };
      return q;
    },
  });
  return { a: client('A'), b: client('B'), anon: client(null) };
}
const run = (db: ReturnType<typeof fakeDb>) =>
  checkTable({ ...db, table: 't', owner: 'owner_id', pk: 'id', sample: { body: 'x' }, aId: 'A', bId: 'B' });

describe('checkTable', () => {
  it('passes an owner-only table', async () => expect(passed((await run(fakeDb({}))).verdict)).toBe(true));
  it('catches each open operation separately', async () => {
    expect((await run(fakeDb({ update: true }))).verdict).toMatchObject({ read: 'blocked', update: 'PUBLIC', delete: 'blocked' });
    expect((await run(fakeDb({ delete: true }))).verdict.delete).toBe('PUBLIC');
    expect((await run(fakeDb({ forge: true }))).verdict.forge).toBe('PUBLIC');
  });
  it('does not read a unique constraint as protection', async () =>
    expect((await run(fakeDb({}, undefined, true))).verdict.forge).toBe('ERROR'));
  it('still finds a leak when the row has no owner', async () =>
    expect((await run(fakeDb({ read: true }, null))).verdict.read).not.toBe('blocked'));
});
