export const OPS = ['read', 'forge', 'update', 'delete'];

/** An error that means "the database said no". Anything else is a broken check, not a safe table. */
export const denied = (r) => r.status === 401 || r.status === 403 || r.error?.code === '42501';

/**
 * Turns observed effects into one verdict per operation. Pure, so it is testable.
 * seen[op] = { anon: boolean, other: boolean, error?: string }: did a visitor / user B get what only A should?
 */
export function judge({ sampled, seen }) {
  return Object.fromEntries(OPS.map((op) => {
    const s = seen[op] ?? { anon: false, other: false };
    if (s.anon) return [op, 'PUBLIC'];
    if (s.other) return [op, 'LEAK'];
    if (s.error) return [op, 'ERROR'];
    // Without a row that user A wrote there is nothing to steal, so "no effect" proves nothing.
    return [op, sampled ? 'blocked' : 'UNKNOWN'];
  }));
}

export const passed = (verdict) => OPS.every((op) => verdict[op] === 'blocked');
