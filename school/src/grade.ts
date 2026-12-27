export type Row = { author: string; body: string };
export type Read = { status: number; rows: Row[] };
export type Reads = { own: Read; others: Read; signedOut: Read };
export type Check = 'own' | 'others' | 'signedOut';
export type Verdict = { pass: boolean; checks: Record<Check, boolean> };

const refused = (r: Read) => r.status === 401 || r.status === 403;
const ok = (r: Read) => r.status >= 200 && r.status < 300;

/** A rule passes only if the owner sees their row and nobody else gets it. An error is never a pass. */
export function grade({ own, others, signedOut }: Reads): Verdict {
  const checks = {
    own: ok(own) && own.rows.length > 0,
    others: ok(others) && others.rows.length === 0,
    signedOut: refused(signedOut) || (ok(signedOut) && signedOut.rows.length === 0),
  };
  return { pass: checks.own && checks.others && checks.signedOut, checks };
}

export type BoardRead = { status: number; code?: string };
/** A schema change is safe only if both the old and the new client can still read. */
export const bothAlive = (oldClient: BoardRead, newClient: BoardRead) =>
  oldClient.status === 200 && newClient.status === 200;

/** No answer at all, or the server failing: the lesson cannot be judged. 401 and 400 are answers the lessons teach. */
export const unreachable = (status: number) => status === 0 || status >= 500;

/** A backend that hangs must not leave a lesson waiting for ever. */
export function within<T>(work: PromiseLike<T>, ms = 15000): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`no answer in ${ms} ms`)), ms); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}
