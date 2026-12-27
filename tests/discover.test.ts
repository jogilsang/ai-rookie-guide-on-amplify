import { describe, expect, it } from 'vitest';
import { parseJsonc } from '../tools/stack.mjs';
import { argumentSets, harmed, patchFor, ownerColumn, seedValue } from '../tools/discover.mjs';

describe('discover helpers', () => {
  it('trusts a column default of auth.uid() over the column name', () =>
    expect(ownerColumn([{ name: 'user_id' }, { name: 'writer', default_sql: 'auth.uid()' }])).toBe('writer'));
  it('falls back to common owner names', () => expect(ownerColumn([{ name: 'id' }, { name: 'user_id' }])).toBe('user_id'));
  it('has no owner for a plain list', () => expect(ownerColumn([{ name: 'dish' }])).toBeUndefined());
  it('refuses to guess an unknown type', () => expect(() => seedValue({ name: 'p', type: 'point' })).toThrow(/point/));
});

const table = (columns: any[]) => ({ pk: 'id', owner: 'owner_id', columns });
describe('patchFor', () => {
  it('changes a number when there is no text column', () =>
    expect(patchFor(table([{ name: 'id' }, { name: 'owner_id', text: true }, { name: 'score', type: 'integer' }]), { score: 1 }, 'B')).toEqual({ score: 2 }));
  it('falls back to taking the row over', () =>
    expect(patchFor(table([{ name: 'id' }, { name: 'owner_id', text: true }]), {}, 'B')).toEqual({ owner_id: 'B' }));
});

describe('argumentSets', () => {
  it('also tries the wildcard, the empty string and NULL', () =>
    expect(argumentSets([{ name: 'p', type: 'text' }], { marker: 'm', userId: 'A', rowId: 1 }).map((s) => s.p)).toEqual(['m', '%', '', null]));
  it('gives up loudly on a type it cannot make', () =>
    expect(() => argumentSets([{ name: 'p', type: 'point' }], { marker: 'm', userId: 'A', rowId: 1 })).toThrow(/point/));
});

describe('parseJsonc', () => {
  it('drops comments and keeps slashes inside strings', () =>
    expect(parseJsonc('{ // a\n "url": "https://x/y", /* b */ "n": 1 }')).toEqual({ url: 'https://x/y', n: 1 }));
});

describe('harmed', () => {
  const t = { pk: 'id', owner: 'owner_id' };
  const before = [{ id: 1, owner_id: 'A', body: 'x' }];
  it('lets a caller add a row of their own', () => expect(harmed(before, [...before, { id: 2, owner_id: 'B' }], t, 'A')).toBe(false));
  it('counts a row added in the victim name', () => expect(harmed(before, [...before, { id: 2, owner_id: 'A' }], t, 'A')).toBe(true));
  it('counts a change and a removal', () => {
    expect(harmed(before, [{ id: 1, owner_id: 'A', body: 'y' }], t, 'A')).toBe(true);
    expect(harmed(before, [], t, 'A')).toBe(true);
  });
});
