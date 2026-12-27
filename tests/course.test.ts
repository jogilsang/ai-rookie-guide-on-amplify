import { describe, expect, it } from 'vitest';
import { EXERCISES, LINES, gradeReview, readRecord, teamRules } from '../school/src/course';

const risky = LINES.filter((l) => l.block).map((l) => l.id);
const safe = LINES.filter((l) => !l.block).map((l) => l.id);
const solvedAll = JSON.stringify(Object.fromEntries(EXERCISES.map((e, i) => [e.id, { solved: true, first: i > 0 }])));
const full: Record<string, string> = {
  'rt-pass-1': '1', 'rt-pass-2': '1', 'rt-pass-3': '1', 'rt-pass-4': '1', 'rt-pass-5': '1',
  'rt-agent': solvedAll, 'rt-review': JSON.stringify({ caught: 6, extra: 0, passed: true, tries: 1 }),
  'rt-checks': JSON.stringify(Array.from({ length: 10 }, (_, i) => `c${i}`)),
};
const record = (values: Record<string, string>) => readRecord((k) => values[k] ?? null);

describe('the exercises', () => {
  it('each have exactly one right choice and a source', () => {
    for (const e of EXERCISES) {
      expect(e.choices.filter((c) => c.right)).toHaveLength(1);
      expect(e.source.label[0]).toBeTruthy();
    }
  });
  it('spread the right choice over all three places', () => expect(new Set(EXERCISES.map((e) => e.choices.findIndex((c) => c.right))).size).toBe(3));
});

describe('grading the pull request', () => {
  it('passes when every risky line is blocked', () => expect(gradeReview(new Set(risky))).toMatchObject({ caught: 6, extra: 0, passed: true }));
  it('forgives one safe line', () => expect(gradeReview(new Set([...risky, safe[0]])).passed).toBe(true));
  it('fails when two safe lines are blocked', () => expect(gradeReview(new Set([...risky, safe[0], safe[1]])).passed).toBe(false));
  it('fails when one risky line gets through', () => expect(gradeReview(new Set(risky.slice(1))).passed).toBe(false));
  it('fails when everything is blocked', () => expect(gradeReview(new Set(LINES.map((l) => l.id))).passed).toBe(false));
});

describe('the practice record', () => {
  it('is complete only when all four parts are', () => {
    expect(record(full)).toMatchObject({ accidents: 5, exercises: 12, firstTry: 11, checks: 10, complete: true });
    for (const key of ['rt-pass-3', 'rt-agent', 'rt-review', 'rt-checks']) {
      const { [key]: _, ...rest } = full;
      expect(record(rest).complete).toBe(false);
    }
  });
  it('treats broken storage as not done', () => expect(record({ 'rt-agent': '{', 'rt-checks': 'null' })).toMatchObject({ exercises: 0, checks: 0, complete: false }));
});

it('writes the team rules in the chosen language', () => {
  expect(teamRules(false)).toContain('VITE_');
  expect(teamRules(true)).toContain('팀 규칙');
});
