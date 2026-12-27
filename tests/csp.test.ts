import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy } from '../school/src/csp';

const policy = contentSecurityPolicy('https://backend.example.test/data/v1', [
  'https://one.example.test/?a=1',
  'https://one.example.test/other',
  'https://two.example.test',
]);

describe('content security policy', () => {
  it('allows the backend by origin, so every path under it works', () => {
    expect(policy).toContain("connect-src 'self' https://backend.example.test;");
  });
  it('lists each framed origin once', () => {
    expect(policy).toContain('frame-src https://one.example.test https://two.example.test;');
  });
  it('does not allow inline or remote scripts', () => {
    expect(policy).toContain("script-src 'self';");
  });
});
