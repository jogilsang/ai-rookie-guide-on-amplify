// Which button should a first-time visitor press next? A pure function of what has happened so far,
// so it can be tested without a browser. The guide only points; it never locks anything.
export interface State {
  passed: boolean[]; // accidents 1 to 5
  focus: number; // the accident the visitor touched last
  opened: boolean;
  rule: string; // table of the rule chosen in accident 1
  lastRun: '' | 'fail' | 'pass';
  rolledBack: boolean;
  renamed: boolean;
  leaked: boolean;
  shownStraight: boolean;
  sawStraight: boolean;
  held: boolean;
  checkedPublic: boolean;
}

export interface Step { accident: number; target: string; en: string; ko: string }

const step = (accident: number, target: string, en: string, ko: string): Step => ({ accident, target, en, ko });

export function nextStep(s: State): Step {
  // follow the visitor: the accident they are on, otherwise the next one still open after it
  const order = [0, 1, 2, 3, 4].map((i) => (s.focus - 1 + i) % 5);
  const todo = (order.find((i) => !s.passed[i]) ?? -1) + 1;
  if (todo === 1) {
    if (!s.opened) return step(1, '#open', 'Press "Open my diary".', '"내 일기장 열기"를 누르세요.');
    if (s.rule === 'diary_start') return step(1, '[data-table="diary_using_true"]', 'The list is empty. Try on purpose what an assistant often suggests, "Let signed-in users read", and see what leaks.', '목록이 비어 있습니다. AI가 흔히 권하는 "로그인 사용자에게 읽기 허용"을 일부러 눌러, 무엇이 새는지 보세요.');
    if (s.lastRun === 'fail') return step(1, '[data-table="diary_owner"]', 'It failed: others can read. Choose "Only the owner reads".', '남이 읽을 수 있어 불합격입니다. "주인만 읽기"를 고르세요.');
    return step(1, '#run', 'Press "Test it" to ask as someone else too.', '"다른 사람으로도 시험하기"를 눌러 보세요.');
  }
  if (todo === 2) {
    if (!s.rolledBack) return step(2, '#v1', 'The total is wrong. Press "Roll back to version 1".', '합계가 틀렸습니다. "버전 1로 되돌리기"를 누르세요.');
    return step(2, '#why', 'Still broken. Pick the reason.', '여전히 고장입니다. 이유를 골라 보세요.');
  }
  if (todo === 3) {
    if (!s.renamed) return step(3, '[data-table="orders_renamed"]', 'First see what a plain rename does.', '먼저 그냥 이름을 바꾸면 어떻게 되는지 보세요.');
    return step(3, '[data-table="orders_expanded"]', 'Now try adding the new column first.', '이번에는 새 열을 먼저 더해 보세요.');
  }
  if (todo === 4) {
    if (!s.leaked) return step(4, '[data-helper="diary_recent"]', 'Press "Ask the helper".', '"도우미에게 묻기"를 누르세요.');
    return step(4, '[data-helper="diary_recent_fixed"]', 'It leaked. Press "Fixed: security invoker".', '샜습니다. "security invoker로 고쳐 묻기"를 누르세요.');
  }
  if (todo === 5) {
    if (s.shownStraight && !s.sawStraight && !s.held) return step(5, '#straightframe', 'Version 2 is open below. Press Pay inside that screen.', '버전 2 화면이 열렸습니다. 그 화면 안의 Pay를 누르세요.');
    if (!s.sawStraight && !s.held) return step(5, '#straight', 'Press "Publish straight away", then press Pay inside the screen.', '"바로 공개"를 누른 뒤, 화면 안의 Pay를 눌러 보세요.');
    if (!s.held) return step(5, '#hold', 'Now press "Hold it back and check first".', '이번에는 "올려 두고 먼저 확인"을 누르세요.');
    if (!s.checkedPublic) return step(5, '#public', 'Press Pay on the public screen: are visitors affected?', '공개 화면의 Pay를 눌러 보세요. 방문자는 영향을 받을까요?');
    return step(5, '#decide', 'You saw both. What should happen to version 2?', '둘 다 확인했습니다. 버전 2는 어떻게 할까요?');
  }
  return step(0, '#deeper', 'All five done. Now open the ten things to check before you ship.', '다섯 가지를 모두 마쳤습니다. 이제 배포 전에 알아둘 것 10가지를 열어 보세요.');
}
