// The Contents button: what is on this page and where the other pages are. Built each time it opens,
// so it follows the language and whatever the page has drawn since.
export function contents() {
  const menu = document.getElementById('menu');
  if (!menu) return;
  const make = (tag: string, text = '', cls = '') => {
    const n = document.createElement(tag);
    n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const top = () => document.querySelector<HTMLElement>('.top')?.offsetHeight ?? 0;

  const solved = (id: string) => {
    try {
      return !!JSON.parse(localStorage.getItem('rt-agent') ?? '{}')?.[id]?.solved;
    } catch {
      return false;
    }
  };

  menu.addEventListener('beforetoggle', (ev) => {
    if ((ev as ToggleEvent).newState !== 'open') return;
    const ko = document.documentElement.lang === 'ko';
    const marks = [...document.querySelectorAll<HTMLElement>('main h1, main h2, main fieldset.file > legend')]
      .filter((h) => h.getClientRects().length);
    const here = marks.filter((h) => h.getBoundingClientRect().top < top() + innerHeight * 0.35).pop() ?? marks[0];

    const list = make('ol', '', 'toc');
    marks.forEach((h, i) => {
      // a mission or a reviewed file is the destination; elsewhere the heading itself is
      const box = h.closest<HTMLElement>('.mission, .file') ?? h;
      box.id ||= `part-${i}`;
      const a = make('a', i === 0 ? (ko ? '맨 위' : 'Top of the page') : h.textContent ?? '') as HTMLAnchorElement;
      a.href = i === 0 ? '#top' : `#${box.id}`;
      if (h === here) a.setAttribute('aria-current', 'location');
      const n = box.id.match(/^m([1-5])$/)?.[1];
      const done = n ? !!localStorage.getItem(`rt-pass-${n}`) : solved(box.id);
      const li = make('li');
      li.append(a);
      if (done) li.append(make('span', ko ? '완료' : 'Done', 'donemark'));
      list.append(li);
    });

    const pages = make('ul', '', 'pages');
    document.querySelectorAll<HTMLAnchorElement>('nav.course a').forEach((link) => {
      const li = make('li');
      li.append(link.cloneNode(true));
      pages.append(li);
    });
    menu.replaceChildren(
      make('p', ko ? '이 화면에서' : 'On this page', 'menutitle'), list,
      make('p', ko ? '다른 화면' : 'All pages', 'menutitle'), pages,
    );
  });
  menu.addEventListener('click', (ev) => {
    if ((ev.target as Element).closest('a')) menu.hidePopover();
  });
}
