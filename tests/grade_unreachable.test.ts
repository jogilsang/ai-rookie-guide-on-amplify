import { describe, expect, it } from 'vitest';
import { unreachable, within } from '../school/src/grade';

describe('a lesson is judged only when the database answered', () => {
  it.each([0, 500, 503])('%i is no answer', (status) => expect(unreachable(status)).toBe(true));
  it.each([200, 400, 401, 403, 404])('%i is an answer the lesson can use', (status) => expect(unreachable(status)).toBe(false));
});

describe('waiting for the database', () => {
  it('gives up on a request that never settles', async () => {
    await expect(within(new Promise(() => {}), 5)).rejects.toThrow('no answer');
  });
  it('passes an answer through', async () => expect(await within(Promise.resolve(200), 5)).toBe(200));
});
