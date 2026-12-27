import { EXERCISES } from './course';
import { $, el, start, t } from './page';
import './style.css';

type Answer = { picked: number; first: boolean; solved: boolean };
const saved = (): Record<string, Answer> => {
  try {
    return JSON.parse(localStorage.getItem('rt-agent') ?? '{}') ?? {};
  } catch {
    return {};
  }
};

function render() {
  const answers = saved();
  $('exercises').replaceChildren(...EXERCISES.map((e, i) => {
    const box = el('section', '', 'mission');
    box.id = e.id;
    const answer = answers[e.id];
    box.append(el('h2', `${i + 1}. ${t(e.title)}`), el('p', t(e.ai), 'bubble'));
    const list = el('div', '', 'choices');
    e.choices.forEach((c, n) => {
      const b = el('button', t(c.text), 'choice');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(answer?.picked === n));
      b.onclick = () => {
        const all = saved();
        all[e.id] = { picked: n, first: all[e.id] ? all[e.id].first : c.right, solved: c.right || !!all[e.id]?.solved };
        localStorage.setItem('rt-agent', JSON.stringify(all));
        render();
        $(e.id).querySelectorAll('button')[n].focus({ preventScroll: true });
      };
      list.append(b);
    });
    box.append(list);
    const after = el('div');
    after.setAttribute('aria-live', 'polite');
    if (answer) {
      const c = e.choices[answer.picked];
      after.append(el('p', `${c.right ? t(['Good call. ', '좋은 선택입니다. ']) : t(['Not this one. ', '이 선택은 아닙니다. '])}${t(c.then)}`, c.right ? 'pass' : 'fail'));
      if (c.right) {
        after.append(el('p', t(e.rule), 'todo'));
        if (e.amplify) after.append(el('p', t(e.amplify), 'small'));
        const source = e.source.href ? el('a', t(e.source.label)) : el('span', t(e.source.label));
        if (source instanceof HTMLAnchorElement) Object.assign(source, { href: e.source.href, target: '_blank', rel: 'noopener' });
        const p = el('p', '', 'small');
        p.append(source);
        after.append(p);
      }
    }
    box.append(after);
    return box;
  }));
  const solved = EXERCISES.filter((e) => saved()[e.id]?.solved).length;
  $('score').textContent = t([`Solved ${solved} of ${EXERCISES.length}. The practice record counts first tries separately.`, `${EXERCISES.length}개 중 ${solved}개를 풀었습니다. 처음에 맞힌 수는 연습 기록에 따로 나옵니다.`]);
}

start(render);
