export type Rule = { table: string; title: string; sql: string; lint: 'none' | 'warning' | 'error'; why: string; whyKo: string };

/** `lint` is what `aws amplifygen3 db lint --env production` reported for this table (see evidence/03). */
export const RULES: Rule[] = [
  { table: 'diary_start', title: 'What you shipped', lint: 'warning',
    sql: 'alter table diary enable row level security;\ngrant select on diary to authenticated;',
    why: 'Row level security is on and no rule says who may read. The database answers with an empty list, and no error.',
    whyKo: '행 단위 보안은 켜졌는데 누가 읽어도 되는지 정한 규칙이 없습니다. DB는 오류 없이 빈 목록을 돌려줍니다.' },
  { table: 'diary_using_true', title: 'Let signed-in users read', lint: 'none',
    sql: 'create policy read_all on diary\n  for select to authenticated\n  using (true);',
    why: 'The list appears, so it looks fixed. "true" means every signed-in person may read every row.',
    whyKo: '목록이 보이니 고쳐진 것 같지만, true는 로그인한 누구나 모든 줄을 읽는다는 뜻입니다.' },
  { table: 'diary_rls_off', title: 'Turn the security off', lint: 'error',
    sql: 'alter table diary\n  disable row level security;',
    why: 'Every granted role can now read every row. Amplify\'s lint does catch this one.',
    whyKo: '권한을 받은 모두가 모든 줄을 읽습니다. 이것은 Amplify 점검이 잡아 줍니다.' },
  { table: 'diary_public', title: 'Make it readable', lint: 'none',
    sql: 'grant select on diary to anon;\ncreate policy read_everyone on diary\n  for select to anon, authenticated\n  using (true);',
    why: 'Now you do not even need an account. The publishable key inside the web page is enough.',
    whyKo: '이제 계정도 필요 없습니다. 웹 페이지에 들어 있는 공개 키만으로 읽힙니다.' },
  { table: 'diary_owner', title: 'Only the owner reads', lint: 'none',
    sql: 'create policy read_own on diary\n  for select to authenticated\n  using ((select auth.uid()) = owner_id);',
    why: 'Each person sees their own rows. The page code did not change: the database does the filtering.',
    whyKo: '각자 자기 줄만 봅니다. 화면 코드는 그대로이고 DB가 걸러 줍니다.' },
];
