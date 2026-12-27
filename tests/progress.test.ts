import { describe, expect, it } from 'vitest';
import { fresh, parse } from '../school/src/progress';

describe('the saved place', () => {
  it('starts empty when nothing was saved', () => expect(parse(null)).toEqual(fresh()));
  it('keeps what was done', () => expect(parse(JSON.stringify({ opened: true, rule: 'diary_owner', focus: 3 }))).toMatchObject({ opened: true, rule: 'diary_owner', focus: 3 }));
  it('treats a broken value as nothing done', () => {
    expect(parse('{')).toEqual(fresh());
    expect(parse('null')).toEqual(fresh());
  });
  it('drops values this version does not know', () => expect(parse(JSON.stringify({ rule: 'gone', focus: 9, cards: 'c1' }))).toMatchObject({ rule: fresh().rule, focus: 1, cards: [] }));
});
