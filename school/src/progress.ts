// What the visitor did on the practice page, kept in this browser so a refresh or a later visit carries on.
// Results are kept as data and drawn again by the page, so loading never asks the database.
import type { BoardRead, Read, Reads } from './grade';
import { RULES } from './content';

export const KEY = 'rt-state';

export interface Saved {
  focus: number;
  opened: boolean;
  rule: string;
  lastRun: '' | 'fail' | 'pass';
  list?: { table: string; read: Read };
  test?: { table: string; reads: Reads };
  version: 'v1' | 'v2';
  triedRollback: boolean;
  why?: number;
  renamed: boolean;
  board?: { table: string; before: BoardRead; after: BoardRead };
  helper?: { name: 'table' | 'diary_recent' | 'diary_recent_fixed'; read: Read };
  leaked: boolean;
  release?: 'straight' | 'hold';
  shownStraight: boolean;
  sawStraight: boolean;
  held: boolean;
  checkedPublic: boolean;
  decide?: number;
  cards: string[];
  still: boolean;
}

export const fresh = (): Saved => ({
  focus: 1, opened: false, rule: RULES[0].table, lastRun: '', version: 'v2', triedRollback: false,
  renamed: false, leaked: false, shownStraight: false, sawStraight: false, held: false, checkedPublic: false,
  cards: [], still: false,
});

/** A broken or out-of-date value counts as nothing done. */
export function parse(raw: string | null): Saved {
  const base = fresh();
  try {
    const got = JSON.parse(raw ?? '{}') as Partial<Saved> | null;
    if (!got || typeof got !== 'object') return base;
    const out = { ...base, ...got };
    if (!RULES.some((r) => r.table === out.rule)) out.rule = base.rule;
    if (![1, 2, 3, 4, 5].includes(out.focus)) out.focus = 1;
    if (!Array.isArray(out.cards)) out.cards = [];
    return out;
  } catch {
    return base;
  }
}
