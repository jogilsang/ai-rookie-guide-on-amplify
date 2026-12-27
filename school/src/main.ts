import './style.css';
import { contents } from './menu';
import { KEY, parse } from './progress';
import { board, enroll, helper, myList, roadTest } from './api';
import { RULES, type Rule } from './content';
import { scenes, svg } from './diagrams';
import { nextStep, type State } from './guide';
import rollout from './rollout.json';
import { bothAlive, grade, type Check, type Read } from './grade';
import patient from './patient.json';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let ko = localStorage.getItem('rt-lang') === 'ko'; // English unless the visitor chose Korean
const t = (en: string, kr: string) => (ko ? kr : en);
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

let me = '';
const saved = parse(localStorage.getItem(KEY));
let rule: Rule = RULES.find((r) => r.table === saved.rule)!;
const ACCIDENTS = [1, 2, 3, 4, 5] as const;
const state: State = {
  focus: saved.focus,
  passed: ACCIDENTS.map((n) => !!localStorage.getItem(`rt-pass-${n}`)),
  opened: saved.opened, rule: rule.table, lastRun: saved.lastRun, rolledBack: saved.version === 'v1', renamed: saved.renamed,
  leaked: saved.leaked, shownStraight: saved.shownStraight, sawStraight: saved.sawStraight, held: saved.held, checkedPublic: saved.checkedPublic,
};
/** Results drawn from the last visit, not asked in this one. */
const old = new Set<'test' | 'board' | 'helper'>();
function keep() {
  const { focus, opened, lastRun, renamed, leaked, shownStraight, sawStraight, held, checkedPublic } = state;
  Object.assign(saved, { focus, opened, rule: rule.table, lastRun, renamed, leaked, shownStraight, sawStraight, held, checkedPublic });
  localStorage.setItem(KEY, JSON.stringify(saved));
}
/** The throwaway account, asked for only when a button needs it. */
async function who() {
  return (me ||= await enroll());
}
let guideOn = localStorage.getItem('rt-guide') !== 'off';

function guide() {
  keep();
  document.querySelectorAll('.next-step').forEach((n) => n.classList.remove('next-step'));
  $('guide').hidden = !guideOn;
  $('guideopen').hidden = guideOn;
  document.body.classList.toggle('guided', guideOn);
  if (!guideOn) return;
  const s = nextStep(state);
  document.querySelector(s.target)?.classList.add('next-step');
  $('guidetext').textContent = `${s.accident ? t(`Accident ${s.accident} of 5. `, `사고 ${s.accident}/5. `) : ''}${t(s.en, s.ko)}`;
}

// capture phase: the focus is set before the button's own handler redraws the guide
document.addEventListener('click', (ev) => {
  const at = ev.target as Element;
  const link = at.closest('a[href^="#m"]');
  const n = (link?.getAttribute('href')?.slice(1) ?? at.closest('section.mission')?.id)?.match(/^m([1-5])$/)?.[1];
  if (n) state.focus = Number(n);
  if (link) queueMicrotask(guide);
}, true);

function drawPictures() {
  const pairs = scenes(ko ? 'ko' : 'en');
  document.querySelectorAll<HTMLElement>('[data-pics]').forEach((holder) => {
    const n = Number(holder.dataset.pics) - 1;
    holder.replaceChildren(...(['bad', 'good'] as const).map((kind) => {
      const f = el('figure', '', kind);
      f.innerHTML = `${svg(pairs[n][kind])}`;
      f.prepend(el('figcaption', kind === 'bad' ? t('What goes wrong', '무슨 일이 나나') : t('After the fix', '고친 뒤')));
      return f;
    }));
  });
}

// the illustration on the first screen: switch the rule and watch the other people's notes come and go
document.querySelectorAll<HTMLButtonElement>('.scene [data-set]').forEach((b) => {
  b.addEventListener('click', () => {
    const scene = b.closest<HTMLElement>('.scene')!;
    scene.dataset.rule = b.dataset.set;
    scene.querySelectorAll('[data-set]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });
});
$('motion').addEventListener('click', () => {
  saved.still = document.body.classList.toggle('still');
  $('motion').setAttribute('aria-pressed', String(saved.still));
  keep();
});

function applyLang() {
  document.documentElement.lang = ko ? 'ko' : 'en';
  document.querySelectorAll<HTMLElement>('[data-ko]').forEach((n) => {
    n.dataset.en ??= n.innerHTML;
    n.innerHTML = ko ? n.dataset.ko! : n.dataset.en;
  });
  $('lang').textContent = ko ? 'English' : '한국어';
  renderRules();
  drawPictures();
  guide();
}

function pass(n: (typeof ACCIDENTS)[number]) {
  $(`stamp${n}`).classList.add('passed');
  localStorage.setItem(`rt-pass-${n}`, '1');
  state.passed[n - 1] = true;
  guide();
}

function renderRules() {
  $('rules').replaceChildren(...RULES.map((r) => {
    const b = el('button', '', 'rule');
    b.type = 'button';
    b.dataset.table = r.table;
    b.setAttribute('aria-pressed', String(r === rule));
    b.append(el('strong', ko ? KO_TITLES[r.table] : r.title), el('pre', r.sql));
    b.onclick = () => { rule = r; state.rule = r.table; state.lastRun = ''; delete saved.test; delete saved.list; renderRules(); guide(); $('result').replaceChildren(); document.querySelector<HTMLElement>(`[data-table="${r.table}"]`)?.focus({ preventScroll: true }); showList().catch(noAnswer); };
    return b;
  }));
}
const KO_TITLES: Record<string, string> = {
  diary_start: '배포한 그대로', diary_using_true: '로그인 사용자에게 읽기 허용', diary_rls_off: '보안 끄기',
  diary_public: '읽을 수 있게 열기', diary_owner: '주인만 읽기',
};

const KO_NOTES: Record<string, string> = {
  'Therapy on Thursday at 4. Do not tell the team yet.': '목요일 4시 상담. 팀에는 아직 말하지 말 것.',
  'Salary talk notes: ask for 8 percent.': '연봉 면담 메모: 8% 올려 달라고 하기.',
  'Surprise party for Dad, the 14th.': '14일 아빠 깜짝 파티.',
  'My locker code is 4182. (practice data)': '내 사물함 번호는 4182. (연습용 데이터)',
};

function rows(read: Read) {
  if (!read.rows.length) return [el('li', t('(empty list, no error)', '(빈 목록, 오류 없음)'), 'muted')];
  // the practice notes live in the database in English; only what is shown is translated
  return read.rows.map((r) => el('li', `${ko && r.author === 'You' ? '나' : r.author}: ${ko ? (KO_NOTES[r.body] ?? r.body) : r.body}`));
}

async function showList() {
  // the list of the previous rule must not stand in for this one while the answer is on its way
  $('mylist').replaceChildren(el('li', t('Asking the database...', 'DB에 묻는 중...'), 'muted'));
  const table = rule.table;
  const read = await myList(table, await who());
  if (table !== rule.table) return;
  saved.list = { table, read };
  keep();
  drawList();
}

function drawList() {
  if (saved.list?.table === rule.table) $('mylist').replaceChildren(...rows(saved.list.read));
  else $('mylist').replaceChildren(el('li', t('Press a rule to ask the database again.', '규칙을 누르면 DB에 다시 묻습니다.'), 'muted'));
}

const lastTime = () => el('p', t('Saved from your last visit. Press the button to ask again.', '지난번에 받은 결과입니다. 다시 물으려면 버튼을 누르세요.'), 'small');

function noAnswer(e: unknown) {
  console.error(e);
  const p = el('p', t('The practice database did not answer. This is not a result of your choice. Try again in a few seconds.', '연습 DB가 응답하지 않았습니다. 선택의 결과가 아닙니다. 잠시 뒤 다시 시도하세요.'), 'fail');
  p.setAttribute('role', 'alert');
  $('mylist').replaceChildren(p);
}

async function busy(button: HTMLButtonElement, work: () => Promise<void>, into?: HTMLElement) {
  const label = button.textContent;
  const focused = document.activeElement === button; // disabling a button drops the keyboard focus
  document.querySelectorAll('[data-no-answer]').forEach((n) => n.remove()); // it stays until the next try
  button.disabled = true;
  button.textContent = t('Asking the database...', 'DB에 묻는 중...');
  try {
    await work();
  } catch (e) {
    const p = el('p', t('The practice database did not answer. Try again in a few seconds.', '연습 DB가 응답하지 않았습니다. 잠시 뒤 다시 시도하세요.'), 'fail');
    p.setAttribute('role', 'alert');
    p.dataset.noAnswer = '';
    if (into) into.replaceChildren(p);
    else button.parentElement!.after(p);
    console.error(e);
  } finally {
    button.disabled = false;
    button.textContent = label;
    if (focused) button.focus({ preventScroll: true });
    guide();
  }
}

$<HTMLButtonElement>('open').onclick = (ev) => busy(ev.currentTarget as HTMLButtonElement, async () => {
  await who();
  $('m1body').hidden = false;
  state.opened = true;
  await showList();
});

const CHECKS: [Check, string, string, string][] = [
  ['own', 'You can read your own note', '내 글을 내가 읽는다', `?owner_id=eq.<you>`],
  ['others', 'You cannot read other people\'s notes', '남의 글은 읽지 못한다', `?owner_id=neq.<you>`],
  ['signedOut', 'A stranger without an account gets nothing', '계정 없는 사람은 아무것도 못 받는다', `(no sign-in)`],
];

$<HTMLButtonElement>('run').onclick = (ev) => busy(ev.currentTarget as HTMLButtonElement, async () => {
  const tested = rule;
  const reads = await roadTest(tested.table, await who());
  if (tested !== rule) return;
  saved.test = { table: tested.table, reads };
  old.delete('test');
  state.lastRun = grade(reads).pass ? 'pass' : 'fail';
  drawTest();
  if (state.lastRun === 'pass') pass(1);
});

function drawTest() {
  if (saved.test?.table !== rule.table) return $('result').replaceChildren();
  const { reads } = saved.test;
  const v = grade(reads);
  const out = [el('p', v.pass ? t('PASSED', '합격') : t('FAILED', '불합격'), `verdict ${v.pass ? 'pass' : 'fail'}`)];
  if (old.has('test')) out.push(lastTime());
  for (const [key, en, kr, query] of CHECKS) {
    const r = reads[key];
    const box = el('div', '', `check ${v.checks[key] ? 'pass' : 'fail'}`);
    const ul = el('ul');
    ul.append(...(r.status >= 300 ? [el('li', t('refused by the database', 'DB가 거절'), 'muted')] : rows(r)));
    box.append(el('strong', `${v.checks[key] ? t('OK', '통과') : t('NOT OK', '실패')}. ${t(en, kr)}`),
      el('code', `GET /rest/${rule.table}${query.startsWith('?') ? query : ` ${query}`} -> ${r.status}`), ul);
    out.push(box);
  }
  const lint = rule.lint === 'none'
    ? t('Amplify db lint said nothing about this table.', 'Amplify db lint는 이 테이블에 아무 말도 하지 않았습니다.')
    : t(`Amplify db lint flagged this table (${rule.lint}).`, `Amplify db lint가 이 테이블을 지적했습니다(${rule.lint}).`);
  out.push(el('p', ko ? rule.whyKo : rule.why), el('p', lint, rule.lint === 'none' && !v.pass ? 'fact' : 'muted'));
  $('result').replaceChildren(...out);
}

function showPatient(version: 'v1' | 'v2') {
  const url = patient[version];
  $<HTMLIFrameElement>('patient').src = url;
  $<HTMLAnchorElement>('patientlink').href = url;
  $('v1').setAttribute('aria-pressed', String(version === 'v1'));
  $('v2').setAttribute('aria-pressed', String(version === 'v2'));
  if (version === 'v1') saved.triedRollback = true;
  $('why').hidden = !saved.triedRollback;
  saved.version = version;
  state.rolledBack = version === 'v1';
  guide();
}
$('v1').onclick = () => showPatient('v1');
$('v2').onclick = () => showPatient('v2');
// focus inside a frame does not match :focus on it, so mark the frame when the page loses focus to it
window.addEventListener('blur', () => setTimeout(() => document.activeElement?.tagName === 'IFRAME' && document.activeElement.classList.add('focused')));
window.addEventListener('focus', () => document.querySelectorAll('iframe.focused').forEach((f) => f.classList.remove('focused')));
const WHY = [...document.querySelectorAll<HTMLButtonElement>('#why .choice')];
function drawWhy() {
  if (saved.why === undefined || !WHY[saved.why]) return;
  WHY.forEach((x, i) => x.setAttribute('aria-pressed', String(i === saved.why)));
  const right = WHY[saved.why].dataset.right === '1';
  $('whyresult').textContent = right
    ? t('Right. Amplify moved the site back to the old files. It did not touch the data: the old page still asks for "customer".',
        '맞습니다. Amplify는 사이트를 옛 파일로 되돌렸을 뿐 데이터는 건드리지 않았습니다. 옛 화면은 아직 "customer"를 찾습니다.')
    : t('Not that. Read the error message on the old screen.', '아닙니다. 옛 화면의 오류 문구를 읽어 보세요.');
  $('whyresult').className = right ? 'pass' : 'fail';
}
WHY.forEach((b, i) => {
  b.onclick = () => {
    saved.why = i;
    drawWhy();
    keep();
    if (b.dataset.right === '1') pass(2);
  };
});

function drawBoard() {
  if (!saved.board) return;
  const { table, before, after } = saved.board;
  const line = (label: string, col: string, r: typeof before) =>
    el('p', `${label}: select ${col} -> ${r.status}${r.code ? ` (${r.code} ${t('column does not exist', '없는 열')})` : ''}`,
      r.status === 200 ? 'pass' : 'fail');
  const safe = bothAlive(before, after);
  $('m3result').replaceChildren(
    ...(old.has('board') ? [lastTime()] : []),
    line(t('Old client', '옛 버전'), 'customer', before), line(t('New client', '새 버전'), 'customer_name', after),
    el('p', safe
      ? t('Both clients work, so going back is safe too. When no old client is left, drop the trigger, then the old column. (This screen reads; writing from both was tested separately with a migration in the repository.)', '두 버전 모두 동작해 되돌려도 안전합니다. 옛 버전이 없어지면 트리거를 지우고 옛 열을 지웁니다. (이 화면은 읽기만 합니다. 양쪽의 쓰기는 저장소의 시험 마이그레이션으로 따로 확인했습니다.)')
      : t('The old client is dead the moment this ships, and a rollback cannot save it.', '배포하는 순간 옛 버전은 죽고, 되돌리기로도 살릴 수 없습니다.'),
      `verdict ${safe ? 'pass' : 'fail'}`));
  document.querySelectorAll<HTMLElement>('#m3 .rule').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.table === table)));
}
document.querySelectorAll<HTMLButtonElement>('#m3 .rule').forEach((b) => {
  b.onclick = async () => {
    const focused = document.activeElement === b;
    b.disabled = true;
    try {
      const table = b.dataset.table!;
      const [before, after] = await Promise.all([board(table, 'customer'), board(table, 'customer_name')]);
      saved.board = { table, before, after };
      old.delete('board');
      drawBoard();
      state.renamed = true;
      guide();
      if (bothAlive(before, after)) pass(3);
    } catch (e) {
      $('m3result').replaceChildren(el('p', t('The practice database did not answer. Try again.', '연습 DB가 응답하지 않았습니다. 다시 시도하세요.'), 'fail'));
      console.error(e);
    } finally {
      b.disabled = false;
      if (focused) b.focus({ preventScroll: true });
    }
  };
});

function drawHelper() {
  if (!saved.helper) return;
  const { name, read } = saved.helper;
  const others = read.rows.some((x) => x.author !== 'You');
  const ul = el('ul');
  ul.append(...rows(read));
  const verdict = others
    ? el('p', t('The helper handed you the notes the policy was protecting. The table is still right; the function walks around it.',
        '정책이 지키던 글을 도우미가 내줬습니다. 테이블은 여전히 맞고, 함수가 우회한 것입니다.'), 'fail')
    : el('p', t('Only your own note.', '내 글만 보입니다.'), 'pass');
  $('m4result').replaceChildren(el('p', name === 'table' ? 'GET /rest/diary_owner' : `POST /rest/rpc/${name}`, 'screen-title'),
    ...(old.has('helper') ? [lastTime()] : []), ul, verdict);
}
document.querySelectorAll<HTMLButtonElement>('[data-helper]').forEach((b) => {
  b.onclick = () => busy(b, async () => {
    await who();
    const name = b.dataset.helper as Parameters<typeof helper>[0];
    const read = await helper(name);
    saved.helper = { name, read };
    old.delete('helper');
    drawHelper();
    const others = read.rows.some((x) => x.author !== 'You');
    state.leaked ||= others;
    if (state.leaked && name === 'diary_recent_fixed' && !others) pass(4);
  }, $('m4result'));
});

// Accident 5: the two screens are real deployments; each tells the page when its Pay button was tried.
function release(mode: 'straight' | 'hold') {
  saved.release = mode;
  $('straightview').hidden = mode !== 'straight';
  $('holdview').hidden = mode !== 'hold';
  if (mode === 'straight') state.shownStraight = true;
  $('straight').setAttribute('aria-pressed', String(mode === 'straight'));
  $('hold').setAttribute('aria-pressed', String(mode === 'hold'));
  if (mode === 'straight') $<HTMLIFrameElement>('straightframe').src = rollout.held;
  else {
    $<HTMLIFrameElement>('publicframe').src = rollout.live;
    $<HTMLIFrameElement>('heldframe').src = rollout.held;
    state.held = true;
  }
  guide();
}
$('straight').onclick = () => release('straight');
$('hold').onclick = () => release('hold');
window.addEventListener('message', (ev) => {
  const version = (ev.data as { roadTestPay?: number } | null)?.roadTestPay;
  if (!/ai-rookie-guide-rollout\.amplify\.app$/.test(new URL(ev.origin).hostname) || !version) return;
  if (ev.source === $<HTMLIFrameElement>('straightframe').contentWindow) state.sawStraight = true;
  state.focus = 5;
  if (ev.source === $<HTMLIFrameElement>('publicframe').contentWindow) state.checkedPublic = true;
  guide();
});
const DECIDE = [...document.querySelectorAll<HTMLButtonElement>('#decide .choice')];
function drawDecide() {
  if (saved.decide === undefined || !DECIDE[saved.decide]) return;
  DECIDE.forEach((x, i) => x.setAttribute('aria-pressed', String(i === saved.decide)));
  const right = DECIDE[saved.decide].dataset.right === '1';
  $('decideresult').textContent = right
    ? t('Right. Nothing to roll back: version 2 never reached a visitor.', '맞습니다. 되돌릴 것도 없습니다. 버전 2는 방문자에게 간 적이 없습니다.')
    : t('A successful build only says the files were made. Press Pay on the new screen.', '빌드 성공은 파일이 만들어졌다는 뜻일 뿐입니다. 새 화면의 Pay를 눌러 보세요.');
  $('decideresult').className = right ? 'pass' : 'fail';
}
DECIDE.forEach((b, i) => {
  b.onclick = () => {
    saved.decide = i;
    drawDecide();
    keep();
    if (b.dataset.right === '1') pass(5);
  };
});

$('guideshow').onclick = () => {
  const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  document.querySelector('.next-step')?.scrollIntoView({ behavior: smooth, block: 'center' });
};
$('guidehide').onclick = () => { guideOn = false; localStorage.setItem('rt-guide', 'off'); guide(); };
$('guideopen').onclick = () => { guideOn = true; localStorage.removeItem('rt-guide'); guide(); };
$('guidereset').onclick = () => {
  ACCIDENTS.forEach((n) => localStorage.removeItem(`rt-pass-${n}`));
  localStorage.removeItem(KEY);
  location.hash = '';
  location.reload();
};

$('lang').onclick = () => {
  ko = !ko;
  localStorage.setItem('rt-lang', ko ? 'ko' : 'en');
  applyLang();
  if (saved.opened) drawList();
  drawTest();
  drawBoard();
  drawHelper();
  drawWhy();
  drawDecide();
};

/** Put the page back where the visitor left it. Nothing here asks the database. */
function restore() {
  if (saved.test) old.add('test');
  if (saved.board) old.add('board');
  if (saved.helper) old.add('helper');
  $('m1body').hidden = !saved.opened;
  if (saved.opened) drawList();
  drawTest();
  drawBoard();
  drawHelper();
  drawWhy();
  drawDecide();
  if (saved.release) release(saved.release);
  $('motion').setAttribute('aria-pressed', String(document.body.classList.toggle('still', saved.still)));
}

ACCIDENTS.forEach((n) => localStorage.getItem(`rt-pass-${n}`) && $(`stamp${n}`).classList.add('passed'));
contents();
// coming back with Back can revive the old page in memory, which would save a record that was just cleared
window.addEventListener('pageshow', (ev) => ev.persisted && location.reload());
applyLang();
showPatient(saved.version);
try {
  restore();
} catch (e) {
  // a saved value this version cannot draw: forget it rather than show a half-drawn page
  console.error(e);
  localStorage.removeItem(KEY);
}
// translated and drawn: showing the page now moves nothing
document.body.classList.remove('wait');

// which of the ten checks were opened, for the practice record
document.querySelectorAll<HTMLDetailsElement>('details[data-card]').forEach((card) => {
  card.open = saved.cards.includes(card.dataset.card!);
  card.addEventListener('toggle', () => {
    saved.cards = saved.cards.filter((c) => c !== card.dataset.card);
    if (card.open) saved.cards.push(card.dataset.card!);
    keep();
    if (!card.open) return;
    let stored: string[] = [];
    try {
      stored = JSON.parse(localStorage.getItem('rt-checks') || '[]') ?? [];
    } catch { /* a broken value counts as nothing opened */ }
    const seen = new Set<string>(stored);
    seen.add(card.dataset.card!);
    localStorage.setItem('rt-checks', JSON.stringify([...seen]));
  });
});
