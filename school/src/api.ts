import { createClient } from '@aws-amplifygen3/backend-client-js';
import { unreachable, within, type BoardRead, type Read, type Reads } from './grade';

const url = import.meta.env.VITE_BACKEND_URL as string;
const key = import.meta.env.VITE_PUBLISHABLE_KEY as string;

export const backend = createClient(url, key);
/** Never signs in: what a stranger with the public key can do. */
const stranger = createClient(url, key, { auth: { sessionStore: 'memory', storageKey: 'road-test-stranger' } });

/** Signs the visitor into a throwaway account and gives them one row per table. Returns their user id. */
export async function enroll(): Promise<string> {
  const { data } = await within(backend.auth.getSession());
  if (!data?.session) {
    const id = crypto.randomUUID();
    const { error } = await within(backend.auth.signUp.email({
      email: `visitor-${id}@example.com`, password: `${crypto.randomUUID()}Aa1!`, name: 'Visitor',
    }));
    if (error) throw new Error(error.message);
  }
  const joined = await within(backend.rpc('join_course'));
  if (joined.error) throw new Error(joined.error.message);
  return joined.data as unknown as string;
}

type Client = typeof backend;
/** Oldest first, so the three classmates always come before other visitors' rows. */
async function read(client: Client, table: string, op: 'eq' | 'neq' | 'any', me: string): Promise<Read> {
  let q = client.from(table).select('owner_id,author,body').order('id', { ascending: true }).limit(3);
  if (op === 'eq') q = q.eq('owner_id', me);
  if (op === 'neq') q = q.neq('owner_id', me);
  const r = await within(q);
  if (unreachable(r.status)) throw new Error(`no answer (${r.status})`);
  const rows = (r.data ?? []) as (Read['rows'][number] & { owner_id: string })[];
  return { status: r.status, rows: rows.map((x) => ({ body: x.body, author: x.author === 'You' && x.owner_id !== me ? 'Another visitor' : x.author })) };
}

/** The app's own diary page: it asks for every row and trusts the database to filter. Own row shown with the others. */
export async function myList(table: string, me: string): Promise<Read> {
  const [all, own] = await Promise.all([read(backend, table, 'any', me), read(backend, table, 'eq', me)]);
  const mine = own.rows.filter((o) => !all.rows.some((r) => r.author === o.author && r.body === o.body));
  return { status: all.status, rows: [...all.rows, ...mine] };
}

export async function roadTest(table: string, me: string): Promise<Reads> {
  const [own, others, signedOut] = await Promise.all([
    read(backend, table, 'eq', me), read(backend, table, 'neq', me), read(stranger, table, 'any', me),
  ]);
  return { own, others, signedOut };
}

export async function board(table: string, column: 'customer' | 'customer_name'): Promise<BoardRead> {
  const r = await within(stranger.from(table).select(`id,${column},item`).limit(3));
  if (unreachable(r.status)) throw new Error(`no answer (${r.status})`);
  return { status: r.status, code: r.error?.code };
}

/** Accident 4: the same question asked of the table and of two helper functions. */
export async function helper(name: 'table' | 'diary_recent' | 'diary_recent_fixed'): Promise<Read> {
  const r = name === 'table'
    ? await within(backend.from('diary_owner').select('author,body').order('id', { ascending: true }).limit(3))
    : await within(backend.rpc(name));
  if (r.error) throw new Error(r.error.message);
  return { status: r.status, rows: (r.data ?? []) as Read['rows'] };
}
