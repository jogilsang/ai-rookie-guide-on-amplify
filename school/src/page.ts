// Shared by the course pages: language (same key as the practice page), static strings and small DOM helpers.
import { contents } from './menu';

export type Text = [en: string, ko: string];

export let ko = localStorage.getItem('rt-lang') === 'ko'; // English unless the visitor chose Korean
export const t = ([en, kr]: Text) => (ko ? kr : en);
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = ''): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  n.textContent = text;
  if (cls) n.className = cls;
  return n;
}

/** Translate `data-ko` strings, then let the page redraw its own content. */
export function start(render: () => void) {
  contents();
  const apply = () => {
    document.documentElement.lang = ko ? 'ko' : 'en';
    document.querySelectorAll<HTMLElement>('[data-ko]').forEach((n) => {
      n.dataset.en ??= n.innerHTML;
      n.innerHTML = ko ? n.dataset.ko! : n.dataset.en;
    });
    $('lang').textContent = ko ? 'English' : '한국어';
    render();
    // text and lists are in place, so showing them now moves nothing
    document.body.classList.remove('wait');
  };
  $('lang').onclick = () => {
    ko = !ko;
    localStorage.setItem('rt-lang', ko ? 'ko' : 'en');
    apply();
  };
  apply();
}
