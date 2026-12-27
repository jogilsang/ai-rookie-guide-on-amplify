import { PULL_REQUEST, gradeReview } from './course';
import { $, el, start, t } from './page';
import './style.css';

// marks and whether they were graded, so a refresh keeps the review where it was
const draft = (() => {
  try {
    const d = JSON.parse(localStorage.getItem('rt-review-draft') ?? '{}') as { marked?: string[]; graded?: boolean } | null;
    return { marked: Array.isArray(d?.marked) ? d.marked : [], graded: !!d?.graded };
  } catch {
    return { marked: [], graded: false };
  }
})();
const marked = new Set<string>(draft.marked);
let graded = draft.graded;

function render() {
  localStorage.setItem('rt-review-draft', JSON.stringify({ marked: [...marked], graded }));
  $('files').replaceChildren(...PULL_REQUEST.map((file) => {
    const box = el('fieldset', '', 'file');
    box.append(el('legend', file.name));
    for (const line of file.lines) {
      const b = el('button', line.code, 'diff');
      b.type = 'button';
      b.id = `line-${line.id}`;
      const on = marked.has(line.id);
      b.setAttribute('aria-pressed', String(on));
      b.onclick = () => {
        if (on) marked.delete(line.id);
        else marked.add(line.id);
        graded = false;
        render();
        $(`line-${line.id}`).focus({ preventScroll: true });
      };
      const state = el('p', on ? t(['Blocked', '막음']) : t(['Allowed', '통과']), on ? 'state blocked' : 'state');
      box.append(state, b);
      if (graded) {
        const right = line.block === on;
        const verdict = right ? t(['Right. ', '맞음. ']) : line.block ? t(['Missed. ', '놓침. ']) : t(['This one was fine. ', '괜찮은 줄이었습니다. ']);
        box.append(el('p', verdict + t(line.why), right ? 'pass' : 'fail'));
      }
    }
    return box;
  }));
  const g = gradeReview(marked);
  $('result').hidden = !graded;
  $('result').textContent = t([
    `${g.passed ? 'Passed.' : 'Not yet.'} Risky lines blocked: ${g.caught} of ${g.risky}. Fine lines blocked by mistake: ${g.extra}.`,
    `${g.passed ? '통과.' : '아직입니다.'} 막은 위험한 줄 ${g.caught}/${g.risky}, 잘못 막은 괜찮은 줄 ${g.extra}.`,
  ]);
}

$('pr').addEventListener('submit', (ev) => {
  ev.preventDefault();
  graded = true;
  const g = gradeReview(marked);
  const before = (() => {
    try {
      return JSON.parse(localStorage.getItem('rt-review') ?? 'null') as { passed: boolean; tries: number } | null;
    } catch {
      return null;
    }
  })();
  // a pass is kept: trying again to see the other reasons does not take it away
  if (!before?.passed) localStorage.setItem('rt-review', JSON.stringify({ ...g, tries: (before?.tries ?? 0) + 1 }));
  render();
  $('result').focus();
});
$('retry').onclick = () => {
  marked.clear();
  graded = false;
  render();
};

start(render);
