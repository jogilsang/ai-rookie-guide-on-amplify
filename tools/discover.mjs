/** What the Data API can reach in the public schema, read from the database catalog. */
export async function discover(db) {
  const rows = async (sql) => (await db.query(sql)).rows;
  const columns = await rows(`
    select c.relname as t, c.relkind as kind, a.attname as name, format_type(a.atttypid, a.atttypmod) as type,
           a.attnotnull as notnull, a.atthasdef or a.attidentity <> '' as has_default, a.attgenerated <> '' as generated,
           pg_get_expr(d.adbin, d.adrelid) as default_sql,
           (select e.enumlabel from pg_enum e where e.enumtypid = a.atttypid order by e.enumsortorder limit 1) as enum_first
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
    where n.nspname = 'public' and c.relkind in ('r','p','v','m')
      and not exists (select 1 from pg_depend x where x.objid = c.oid and x.deptype = 'e')
    order by c.relname, a.attnum`);
  const keys = await rows(`
    select c.relname as t, x.contype as kind, a.attname as col, f.relname as ref, cardinality(x.conkey) as n
    from pg_constraint x join pg_class c on c.oid = x.conrelid join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attnum = x.conkey[1]
    left join pg_class f on f.oid = x.confrelid
    where n.nspname = 'public' and x.contype in ('p','f')`);
  const tables = [];
  const views = [];
  for (const name of [...new Set(columns.map((c) => c.t))]) {
    const cols = columns.filter((c) => c.t === name);
    if (cols[0].kind === 'v' || cols[0].kind === 'm') { views.push(name); continue; }
    const pk = keys.find((k) => k.t === name && k.kind === 'p' && k.n === 1)?.col;
    const readable = {};
    for (const role of ['anon', 'authenticated']) {
      readable[role] = (await rows(`select a.attname as name from pg_attribute a where a.attrelid = 'public."${name.replaceAll('"', '""').replaceAll("'", "''")}"'::regclass
        and a.attnum > 0 and not a.attisdropped and has_column_privilege('${role}', a.attrelid, a.attnum, 'select') order by a.attnum`)).map((x) => x.name);
    }
    tables.push({ name, pk, readable, owner: ownerColumn(cols),
      columns: cols.map((c) => ({ name: c.name, type: c.type, generated: c.generated, enumFirst: c.enum_first,
        required: c.notnull && !c.has_default, text: /^(text|character)/.test(c.type),
        ref: keys.find((k) => k.t === name && k.kind === 'f' && k.col === c.name)?.ref })) });
  }
  // referenced tables first, so their rows exist when a child row is planted
  const depth = (t, seen = new Set()) => (seen.has(t.name) ? 0 : (seen.add(t.name),
    Math.max(0, ...t.columns.filter((c) => c.ref).map((c) => 1 + depth(tables.find((x) => x.name === c.ref) ?? { name: c.ref, columns: [] }, seen)))));
  tables.sort((x, y) => depth(x) - depth(y));

  const functions = (await rows(`
    select p.proname as name, p.prosrc as source, coalesce(p.proargnames[1:p.pronargs], '{}') as names,
           array(select format_type(t, null) from unnest(p.proargtypes::oid[]) with ordinality u(t, i) order by i) as types
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype
      and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
      and not exists (select 1 from pg_depend x where x.objid = p.oid and x.deptype = 'e')`))
    .map((f) => ({ name: f.name, source: f.source, args: f.types.map((type, i) => ({ name: f.names[i], type })) }));
  return { tables, views, functions };
}

export function ownerColumn(cols) {
  const byDefault = cols.find((c) => /auth\.uid\(\)/.test(c.default_sql ?? ''));
  return (byDefault ?? cols.find((c) => /^(owner_id|user_id|author_id|created_by|owner)$/.test(c.name)))?.name;
}

export function seedValue(c) {
  if (c.enumFirst) return c.enumFirst;
  if (/^(smallint|integer|bigint|numeric|real|double)/.test(c.type)) return 1;
  if (c.type === 'boolean') return false;
  if (c.type === 'uuid') return '6f1c2a9e-5b7d-4c3a-9e2f-abcdefabcdef';
  if (/^(timestamp|date)/.test(c.type)) return '2026-01-01';
  if (/^json/.test(c.type)) return '{}';
  if (c.type.endsWith('[]')) return '{}';
  throw new Error(`no sample value for column ${c.name} of type ${c.type}`);
}

export const isLeak = (v) => v === 'LEAK' || v === 'PUBLIC';

/** A change to user A's row: a text column if there is one, otherwise any other value, last of all the owner. */
export function patchFor(t, row, intruder) {
  const free = t.columns.filter((c) => !c.generated && !c.ref && c.name !== t.pk && c.name !== t.owner);
  const text = free.find((c) => c.text);
  if (text) return { [text.name]: `changed-by-${intruder}` };
  for (const c of free) {
    if (/^(smallint|integer|bigint|numeric|real|double)/.test(c.type)) return { [c.name]: Number(row[c.name] ?? 0) + 1 };
    if (c.type === 'boolean') return { [c.name]: !row[c.name] };
    if (/^(timestamp|date)/.test(c.type)) return { [c.name]: '2027-02-02' };
  }
  return t.owner ? { [t.owner]: intruder } : undefined;
}

/**
 * The argument sets to try on a function. One guess is not enough: a search function that matches nothing for a
 * random string hands over everything for '%' or ''.
 */
export function argumentSets(args, { marker, userId, rowId }) {
  const build = (word) => Object.fromEntries(args.map((p) => {
    if (/^(smallint|integer|bigint|numeric|real|double)/.test(p.type)) return [p.name, Number(rowId) || 1];
    if (/uuid/.test(p.type)) return [p.name, /user|owner|uid/i.test(p.name) ? userId : String(rowId)];
    if (/text|char/.test(p.type)) return [p.name, /user|owner|uid/i.test(p.name) ? userId : word];
    if (/bool/.test(p.type)) return [p.name, true];
    throw new Error(`cannot make up an argument of type ${p.type}`);
  }));
  const sets = [build(marker), build('%'), build('')];
  // NULL for every text argument: `term is null or ...` is a common optional filter that hands over everything.
  const nulls = build('');
  for (const p of args) if (/text|char/.test(p.type)) nulls[p.name] = null;
  sets.push(nulls);
  return sets.filter((s, i) => sets.findIndex((x) => JSON.stringify(x) === JSON.stringify(s)) === i);
}

/**
 * Did a call hurt anyone else? Adding one's own row is what an app is for. It counts when a row that was there is
 * changed or gone, or a new row carries user A's name (or the table has no owner at all).
 */
export function harmed(before, after, { pk, owner }, victimId) {
  const now = new Map(after.map((r) => [String(r[pk]), JSON.stringify(r)]));
  const old = new Set(before.map((r) => String(r[pk])));
  return before.some((r) => now.get(String(r[pk])) !== JSON.stringify(r))
    || after.some((r) => !old.has(String(r[pk])) && (!owner || r[owner] === victimId));
}
