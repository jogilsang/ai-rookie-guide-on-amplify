import { describe, expect, it } from 'vitest';
import { nextStep, type State } from '../school/src/guide';

const start: State = { passed: [false, false, false, false, false], focus: 1, opened: false, rule: 'diary_start', lastRun: '', rolledBack: false, renamed: false, leaked: false, shownStraight: false, sawStraight: false, held: false, checkedPublic: false };
const at = (change: Partial<State>) => nextStep({ ...start, ...change });
const done = (n: number) => [0, 1, 2, 3, 4].map((i) => i < n);

describe('nextStep', () => {
  it('walks accident 1 from opening the diary to the owner-only rule', () => {
    expect(at({}).target).toBe('#open');
    expect(at({ opened: true }).target).toBe('[data-table="diary_using_true"]');
    expect(at({ opened: true, rule: 'diary_using_true' }).target).toBe('#run');
    expect(at({ opened: true, rule: 'diary_using_true', lastRun: 'fail' }).target).toBe('[data-table="diary_owner"]');
    expect(at({ opened: true, rule: 'diary_owner' }).target).toBe('#run');
  });
  it('does not blame other readers when the untouched rule fails', () => {
    expect(at({ opened: true, rule: 'diary_start', lastRun: 'fail' }).target).toBe('[data-table="diary_using_true"]');
  });
  it('goes to the first accident not yet passed', () => {
    expect(at({ passed: done(1) }).target).toBe('#v1');
    expect(at({ passed: done(2), renamed: true }).target).toBe('[data-table="orders_expanded"]');
    expect(at({ passed: done(3), leaked: true }).target).toBe('[data-helper="diary_recent_fixed"]');
  });
  it('follows the accident the visitor is working on, not the first open one', () => {
    expect(at({ focus: 3 }).accident).toBe(3);
    expect(at({ focus: 2, passed: [false, true, false, false, false] }).accident).toBe(3);
    expect(at({ focus: 5, passed: [false, false, false, false, true] }).accident).toBe(1);
  });
  it('does not send someone who already held the release back to the straight path', () => {
    expect(at({ focus: 5, held: true }).target).toBe('#public');
  });
  it('walks accident 5 in order', () => {
    const passed = done(4);
    expect(at({ passed }).target).toBe('#straight');
    expect(at({ passed, sawStraight: true }).target).toBe('#hold');
    expect(at({ passed, sawStraight: true, held: true }).target).toBe('#public');
    expect(at({ passed, sawStraight: true, held: true, checkedPublic: true }).target).toBe('#decide');
  });
  it('ends at the checklist section', () => expect(at({ passed: done(5) })).toMatchObject({ accident: 0, target: '#deeper' }));
});

describe('accident 5 after the version is opened', () => {
  it('points inside the opened screen, not back at the button', () => {
    expect(at({ passed: [true, true, true, true, false], focus: 5, shownStraight: true }).target).toBe('#straightframe');
  });
});
