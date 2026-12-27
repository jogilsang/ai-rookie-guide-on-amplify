import { describe, expect, it } from 'vitest';
import { bothAlive, grade, type Read } from '../school/src/grade';

const row = { author: 'x', body: 'y' };
const read = (status: number, n = 0): Read => ({ status, rows: Array(n).fill(row) });

describe('grade', () => {
  it('passes the owner policy', () => {
    expect(grade({ own: read(200, 1), others: read(200), signedOut: read(401) }).pass).toBe(true);
  });
  it('fails the empty list: nobody sees anything, including the owner', () => {
    const v = grade({ own: read(200), others: read(200), signedOut: read(401) });
    expect(v.pass).toBe(false);
    expect(v.checks.own).toBe(false);
  });
  it('fails using (true): others are readable', () => {
    const v = grade({ own: read(200, 1), others: read(200, 3), signedOut: read(401) });
    expect(v.checks).toEqual({ own: true, others: false, signedOut: true });
  });
  it('fails a table open to signed-out visitors', () => {
    expect(grade({ own: read(200, 1), others: read(200, 3), signedOut: read(200, 3) }).checks.signedOut).toBe(false);
  });
  it('never passes on a server error', () => {
    const v = grade({ own: read(500), others: read(500), signedOut: read(500) });
    expect(v.checks).toEqual({ own: false, others: false, signedOut: false });
  });
});

describe('bothAlive', () => {
  it('needs both clients to work', () => {
    expect(bothAlive({ status: 200 }, { status: 200 })).toBe(true);
    expect(bothAlive({ status: 400, code: '42703' }, { status: 200 })).toBe(false);
  });
});
