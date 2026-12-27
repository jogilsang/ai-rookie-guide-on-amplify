// Student-level moving pictures: one "what goes wrong" and one "after the fix" per accident.
// Isometric blocks on dashed zones; small packets travel along the lines and the loop repeats.
// Without motion (reduced motion, pause, still capture) every picture shows its final outcome.
export type Lang = 'en' | 'ko';

const INK = '#1d2320';
const GOOD = '#165c4a';
const BAD = '#97301f';
const LOOP = 6; // seconds

type P = [number, number];
let seq = 0;

const text = (x: number, y: number, s: string, o: { size?: number; bold?: boolean; color?: string } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-size="${o.size ?? 13}" font-weight="${o.bold ? 700 : 500}" fill="${o.color ?? INK}" stroke="#fff" stroke-width="3" paint-order="stroke">${s}</text>`;

const poly = (pts: P[], fill: string, stroke = INK, extra = '') =>
  `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"${extra}/>`;

type Tone = [top: string, left: string, right: string];
const GREY: Tone = ['#f6f7f4', '#d9ddd3', '#c3c9bd'];
const GREEN: Tone = ['#cfe6de', '#4f8f7c', '#2f7562'];
const RED: Tone = ['#f6d5cf', '#c4675a', '#a94436'];
const BLUE: Tone = ['#dbe3fb', '#7f93d9', '#5f74c4'];
const PAPER: Tone = ['#fff0b8', '#e8c65a', '#d3ae3c'];

/** An isometric block: (x, y) is the centre of its top face. */
const block = (x: number, y: number, a: number, h: number, [top, left, right]: Tone = GREY) =>
  poly([[x - a, y], [x, y + a / 2], [x, y + a / 2 + h], [x - a, y + h]], left)
  + poly([[x, y + a / 2], [x + a, y], [x + a, y + h], [x, y + a / 2 + h]], right)
  + poly([[x, y - a / 2], [x + a, y], [x, y + a / 2], [x - a, y]], top);

const zone = (x: number, y: number, a: number, color = INK) =>
  poly([[x, y - a / 2], [x + a, y], [x, y + a / 2], [x - a, y]], 'rgba(255,255,255,.7)', color, ' stroke-dasharray="6 4"');

const person = (x: number, y: number, name: string, color = INK) => {
  const tone = color === BAD ? RED : color === GOOD ? GREEN : BLUE;
  return block(x, y + 12, 15, 7, tone) + `<path d="M${x - 9} ${y + 11}c0-22 18-22 18 0z" fill="${tone[2]}"/><circle cx="${x}" cy="${y - 12}" r="7" fill="${tone[1]}"/>`
    + text(x, y + 38, name, { size: 12, color });
};

/** A database: three stacked slabs. */
const db = (x: number, y: number, label: string) =>
  [36, 24, 12].map((d) => block(x, y + d - 12, 30, 9, BLUE)).join('') + text(x, y + 62, label, { bold: true });

/** A rule or a helper: a standing wall with its question above it. */
const gate = (x: number, y: number, title: string, sub: string, tone: Tone, color: string) =>
  block(x, y - 22, 17, 44, tone) + text(x, y - 40, title, { size: 12, bold: true, color }) + text(x, y + 48, sub, { size: 12, color });

const line = (pts: P[], color = INK) =>
  `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="3 4" opacity=".6"/>`;

const anim = (frames: string, content: string, base = '') => {
  const name = `rt${++seq}`;
  return `<g class="mv" style="animation:${name} ${LOOP}s linear infinite;${base}"><style>@keyframes ${name}{${frames}}</style>${content}</g>`;
};

/** Visible from `at` percent of the loop until the loop restarts. */
const appear = (content: string, at: number) => anim(`0%,${at - 1}%{opacity:0}${at}%,100%{opacity:1}`, content);
/** Visible only before `at` percent; absent from the still picture. */
const until = (content: string, at: number) => anim(`0%,${at}%{opacity:1}${at + 1}%,100%{opacity:0}`, content, 'opacity:0');

/** Content drawn around (0,0) travels the points between two moments; `stay` keeps it at the end. */
const travel = (content: string, pts: P[], from: number, to: number, stay = false) => {
  const step = (to - from) / (pts.length - 1);
  const at = ([x, y]: P) => `transform:translate(${x}px,${y}px)`;
  const end = pts[pts.length - 1];
  const moving = pts.map((p, i) => `${(from + step * i).toFixed(1)}%{opacity:1;${at(p)}}`).join('');
  const after = stay ? `100%{opacity:1;${at(end)}}` : `${to + 3}%,100%{opacity:0;${at(end)}}`;
  return anim(`0%,${from - 1}%{opacity:0;${at(pts[0])}}${moving}${after}`, content, `${at(end)};opacity:${stay ? 1 : 0}`);
};

const ask = (color = INK) => `<circle r="9" fill="${color}"/>${`<text y="4.5" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">?</text>`}`;
const note = block(0, -3, 10, 4, PAPER);
/** A stop mark: a cross, so it reads without colour. */
const cross = (x: number, y: number, color = BAD) =>
  `<g stroke="${color}" stroke-width="5" stroke-linecap="round"><path d="M${x - 8} ${y - 8}l16 16M${x + 8} ${y - 8}l-16 16"/></g>`;
const tag = (x: number, y: number, s: string, color = INK) => {
  const w = Math.max(64, s.length * 8 + 14);
  return `<rect x="${x - w / 2}" y="${y - 12}" width="${w}" height="18" rx="4" fill="#fff" stroke="${color}" stroke-width="1.5"/>${text(x, y + 1, s, { size: 12, color })}`;
};
const caption = (s: string, color: string) => text(180, 250, s, { size: 14, bold: true, color });

export interface Scene { alt: string; body: () => string }
export interface Pair { bad: Scene; good: Scene }

export function scenes(lang: Lang): Pair[] {
  const t = (en: string, ko: string) => (lang === 'ko' ? ko : en);
  const you = t('You', '나');
  const stranger = t('Stranger', '남');
  const notes = t('Notes', '일기장');
  const floor = () => zone(70, 120, 66) + zone(292, 124, 66);

  return [
    {
      bad: {
        alt: t('A stranger passes a rule that only asks for sign-in, and every note travels back to them.', '로그인만 확인하는 규칙을 남이 통과하고, 모든 일기가 남에게 갑니다.'),
        body: () => floor() + line([[62, 165], [180, 120], [292, 108]], BAD)
          + person(62, 64, you) + person(62, 162, stranger, BAD) + db(292, 92, notes)
          + gate(180, 112, t('Rule', '규칙'), t('signed in?', '로그인만 확인'), RED, BAD)
          + travel(ask(BAD), [[82, 158], [180, 122], [272, 108]], 6, 38)
          + [0, 1, 2].map((i) => travel(note, [[276, 106], [180, 128], [104 - i * 6, 150 + i * 13]], 42 + i * 5, 72 + i * 5, true)).join('')
          + caption(t('The stranger reads everything', '남도 전부 읽는다'), BAD),
      },
      good: {
        alt: t('The rule asks whose note it is: your request passes, the stranger is stopped.', '규칙이 글 주인을 확인합니다. 내 요청은 통과하고 남의 요청은 막힙니다.'),
        body: () => floor() + line([[62, 70], [180, 98], [292, 108]], GOOD)
          + person(62, 64, you) + person(62, 162, stranger) + db(292, 92, notes)
          + gate(180, 112, t('Rule', '규칙'), t('yours?', '내 글인가?'), GREEN, GOOD)
          + travel(ask(GOOD), [[82, 68], [180, 96], [272, 108]], 6, 30)
          + travel(note, [[272, 104], [180, 92], [92, 62]], 34, 58, true)
          + travel(ask(), [[82, 158], [158, 128]], 40, 56) + appear(cross(158, 128, GOOD), 60)
          + caption(t('Only the owner gets in', '주인만 들어간다'), GOOD),
      },
    },
    {
      bad: {
        alt: t('The code goes back to version 1, but the database keeps the new column name, so the request fails.', '코드는 버전 1로 돌아갔지만 DB의 열 이름은 새 이름이라 요청이 실패합니다.'),
        body: () => floor() + line([[90, 110], [292, 108]], BAD) + db(292, 92, 'DB') + tag(292, 62, 'customer_name')
          + until(block(70, 90, 34, 30, BLUE) + text(70, 160, t('code v2', '코드 v2'), { bold: true }), 25)
          + travel(block(0, 0, 34, 30, GREEN) + text(0, 70, t('code v1 again', '코드 다시 v1'), { bold: true }), [[70, -40], [70, 90]], 26, 40, true)
          + travel(tag(0, 0, 'customer ?', BAD), [[120, 108], [228, 108]], 46, 72, true) + appear(cross(246, 84), 74)
          + caption(t('Only the code went back', '코드만 되돌아갔다'), BAD),
      },
      good: {
        alt: t('While the old column is still there, version 1 gets its answer.', '옛 열이 남아 있으면 버전 1도 답을 받습니다.'),
        body: () => floor() + line([[90, 110], [292, 108]], GOOD) + db(292, 92, 'DB') + tag(292, 44, 'customer_name') + tag(292, 68, 'customer', GOOD)
          + block(70, 90, 34, 30, GREEN) + text(70, 160, t('code v1 again', '코드 다시 v1'), { bold: true })
          + travel(tag(0, 0, 'customer ?'), [[130, 108], [244, 108]], 8, 38)
          + travel(note, [[260, 112], [108, 108]], 44, 72, true)
          + caption(t('Keep the old name until no old code needs it', '옛 코드가 없어질 때까지 옛 이름 유지'), GOOD),
      },
    },
    {
      bad: {
        alt: t('The column is renamed at once: the new app works, the old app breaks.', '열 이름을 한 번에 바꾸면 새 앱은 되고 옛 앱은 고장 납니다.'),
        body: () => floor() + line([[86, 62], [292, 108]], BAD) + line([[86, 170], [292, 116]])
          + block(62, 56, 26, 22, GREY) + text(62, 108, t('old app', '옛 앱'), { bold: true }) + block(62, 160, 26, 22, BLUE) + text(62, 212, t('new app', '새 앱'), { bold: true })
          + db(292, 92, 'DB') + until(tag(292, 62, 'customer'), 25) + appear(tag(292, 62, 'customer_name', BAD), 26)
          + travel(ask(BAD), [[90, 64], [204, 90]], 34, 54) + appear(cross(204, 90), 58)
          + travel(ask(), [[90, 170], [268, 122]], 40, 62) + travel(note, [[268, 122], [96, 168]], 66, 86, true)
          + caption(t('The old app is broken', '옛 앱이 고장 난다'), BAD),
      },
      good: {
        alt: t('A second column is added and kept in step, so both apps work.', '새 열을 더해 값을 맞추면 두 앱 모두 됩니다.'),
        body: () => floor() + line([[86, 62], [292, 108]], GOOD) + line([[86, 170], [292, 116]], GOOD)
          + block(62, 56, 26, 22, GREY) + text(62, 108, t('old app', '옛 앱'), { bold: true }) + block(62, 160, 26, 22, BLUE) + text(62, 212, t('new app', '새 앱'), { bold: true })
          + db(292, 92, 'DB') + tag(292, 68, 'customer') + appear(tag(292, 44, 'customer_name', GOOD), 24)
          + travel(note, [[334, 66], [334, 42]], 12, 24)
          + travel(ask(GOOD), [[90, 64], [268, 104]], 34, 52) + travel(note, [[268, 104], [96, 66]], 56, 74, true)
          + travel(ask(GOOD), [[90, 170], [268, 122]], 40, 58) + travel(note, [[268, 122], [96, 168]], 62, 80, true)
          + caption(t('Add, copy, remove later', '더하고, 복사하고, 나중에 삭제'), GOOD),
      },
    },
    {
      bad: {
        alt: t('The table rule stops the stranger, but a helper with the owner key hands the notes over.', '테이블 규칙은 남을 막지만, 주인 열쇠를 가진 도우미가 일기를 건넵니다.'),
        body: () => floor() + line([[62, 118], [180, 68]], GOOD) + line([[62, 122], [180, 182], [292, 116]], BAD)
          + person(62, 110, stranger, BAD) + db(292, 92, notes)
          + gate(180, 66, t('Table rule', '테이블 규칙'), '', GREEN, GOOD)
          + block(180, 168, 30, 22, RED) + text(180, 222, t('helper, owner key', '도우미 (주인 열쇠)'), { size: 12, bold: true, color: BAD })
          + travel(ask(BAD), [[84, 106], [158, 76]], 4, 20) + until(appear(cross(158, 76, GOOD), 21), 40)
          + travel(ask(BAD), [[84, 130], [180, 174], [272, 118]], 30, 52)
          + [0, 1, 2].map((i) => travel(note, [[272, 122], [180, 188], [100 - i * 5, 130 + i * 12]], 56 + i * 5, 78 + i * 5, true)).join('')
          + caption(t('A side way around the rule', '규칙을 돌아가는 옆길'), BAD),
      },
      good: {
        alt: t('The helper now uses the key of whoever asked, so it stops at the same rule.', '도우미가 부른 사람의 열쇠를 써서 같은 규칙에 막힙니다.'),
        body: () => floor() + line([[62, 118], [180, 68]], GOOD) + line([[62, 122], [180, 182]], GOOD)
          + person(62, 110, stranger) + db(292, 92, notes)
          + gate(180, 66, t('Table rule', '테이블 규칙'), '', GREEN, GOOD)
          + block(180, 168, 30, 22, GREEN) + text(180, 222, t('helper, caller’s key', '도우미 (부른 사람 열쇠)'), { size: 12, bold: true, color: GOOD })
          + travel(ask(), [[84, 106], [158, 76]], 6, 24) + appear(cross(158, 76, GOOD), 28)
          + travel(ask(), [[84, 130], [156, 170]], 36, 54) + appear(cross(156, 170, GOOD), 58)
          + caption(t('Same rule for every way in', '어느 길로 와도 같은 규칙'), GOOD),
      },
    },
    {
      bad: {
        alt: t('A broken version published at once reaches every visitor.', '고장 난 버전을 바로 공개하면 모든 방문자에게 갑니다.'),
        body: () => {
          const ys = [52, 118, 184];
          return zone(64, 120, 62, BAD) + zone(290, 126, 66) + ys.map((y) => line([[92, 108], [266, y]], BAD)).join('')
            + block(64, 102, 30, 28, RED) + text(64, 166, t('v2 broken', 'v2 고장'), { bold: true, color: BAD })
            + ys.map((y) => person(290, y - 4, t('visitor', '방문자')) + appear(person(290, y - 4, t('visitor', '방문자'), BAD), 56)).join('')
            + ys.map((y) => travel(block(0, -4, 11, 9, RED), [[92, 108], [266, y]], 20, 54)).join('')
            + ys.map((y) => appear(cross(320, y - 12), 58)).join('')
            + caption(t('Everyone gets it at once', '모두가 한꺼번에 겪는다'), BAD);
        },
      },
      good: {
        alt: t('v2 waits at its own address. You check it while visitors keep using v1.', 'v2는 따로 둔 주소에서 기다립니다. 내가 확인하는 동안 방문자는 v1을 씁니다.'),
        body: () => zone(96, 58, 92) + zone(96, 170, 92, GOOD) + line([[190, 56], [122, 56]]) + line([[122, 168], [290, 168]], GOOD)
          + block(92, 44, 28, 22, GREY) + text(92, 100, t('v2, own address', 'v2 따로 둔 주소'), { size: 12, bold: true })
          + block(92, 156, 28, 22, GREEN) + text(92, 212, t('v1, public', 'v1 공개 중'), { size: 12, bold: true, color: GOOD })
          + person(230, 52, t('you check', '내가 확인'), GOOD) + person(306, 158, t('visitors', '방문자'), GOOD)
          + travel(ask(GOOD), [[210, 56], [126, 56]], 6, 26) + travel(block(0, -4, 11, 9, GREY), [[126, 56], [208, 56]], 30, 48) + appear(tag(250, 26, t('found it', '고장 발견'), BAD), 50)
          + [0, 30, 60].map((d) => travel(block(0, -4, 11, 9, GREEN), [[124, 168], [284, 168]], 6 + d, 28 + d)).join('')
          + caption(t('Check first, then publish', '먼저 확인하고 공개'), GOOD),
      },
    },
  ];
}

export const svg = (s: Scene) => `<svg viewBox="0 0 360 262" role="img" aria-label="${s.alt}" font-family="system-ui, sans-serif">${s.body()}</svg>`;
