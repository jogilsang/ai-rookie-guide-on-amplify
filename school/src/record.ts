import { TOTALS, readRecord, teamRules } from './course';
import { $, el, ko, start, t } from './page';
import './style.css';

const read = () => readRecord((k) => localStorage.getItem(k));

function render() {
  const r = read();
  const row = (label: string, value: string, href: string) => {
    const tr = el('tr');
    const link = el('a', label);
    link.href = href;
    const th = el('th');
    th.scope = 'row';
    th.append(link);
    tr.append(th, el('td', value));
    return tr;
  };
  $('parts').replaceChildren(
    row(t(['Deploy accidents', '배포 사고']), `${r.accidents} / ${TOTALS.accidents}`, './#m1'),
    row(t(['Situations with an AI agent', 'AI와 일하기 상황']), `${r.exercises} / ${TOTALS.exercises} (${t(['first try', '첫 시도'])} ${r.firstTry})`, 'agent.html'),
    row(t(['Checks opened before shipping', '배포 전 점검 카드']), `${r.checks} / ${TOTALS.checks}`, './#deeper'),
    row(t(['Pull request review', 'PR 리뷰']), r.review ? `${r.review.passed ? t(['passed', '통과']) : t(['not passed yet', '아직 통과 못함'])} (${t(['tries', '시도'])} ${r.review.tries})` : t(['not tried', '아직 안 함']), 'review.html'),
  );
  // the day it was finished, not the day it is looked at
  if (r.complete && !localStorage.getItem('rt-done')) localStorage.setItem('rt-done', new Date().toLocaleDateString('sv'));
  const done = localStorage.getItem('rt-done');
  $('status').textContent = r.complete
    ? t([`All four parts done. ${done}`, `네 부분을 모두 마쳤습니다. ${done}`])
    : t(['Not finished yet. The rows above link to what is left.', '아직 남은 것이 있습니다. 위 항목을 누르면 이어서 합니다.']);
  $('rulestext').textContent = teamRules(ko);
}

$('print').onclick = () => window.print();
$('wipe').onclick = () => {
  if (!confirm(t(['Clear the record kept in this browser?', '이 브라우저의 기록을 지울까요?']))) return;
  Object.keys(localStorage).filter((k) => /^rt-(pass-|agent|review|checks|done|state)/.test(k)).forEach((k) => localStorage.removeItem(k));
  render();
};
$('download').onclick = () => {
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([teamRules(ko)], { type: 'text/markdown' }));
  a.download = 'AI-TEAM-RULES.md';
  a.click();
  URL.revokeObjectURL(a.href);
};

start(render);
