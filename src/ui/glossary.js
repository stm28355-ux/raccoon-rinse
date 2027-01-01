// 遊び方と仲間帳。左に、よごれと仲間の顔。右に図と3行まで。まだ会っていない仲間は、泥の顔で出す（効き目は見える）
import { GLOSSARY } from './glossary-data.js';
import { openDialog } from './dialog.js';
import { faceOf } from './stage.js';

export const items = () => GLOSSARY.flatMap((g) => g.items);
export function openGlossary(first = 'cycle', onClose = null, { met = [] } = {}) {
  const body = (el) => {
    el.innerHTML = `<div class="book"><div class="list">${GLOSSARY.map((g) => `<h4>${g.cat}${g.cat === '仲間' ? `　${met.length} / ${g.items.length}` : ''}</h4>${g.items.map((it) => (it.face ? `<button class="face" data-gl="${it.id}" data-act="gl:${it.id}" aria-label="${it.name}"><img alt="" src="${faceOf(it.face, !met.includes(it.face))}"></button>` : `<button data-gl="${it.id}" data-act="gl:${it.id}">${it.name}</button>`)).join('')}`).join('')}</div><div class="view" data-gl-view></div></div>`;
    const view = el.querySelector('[data-gl-view]');
    const show = (id) => { const it = items().find((x) => x.id === id) ?? items()[0]; view.innerHTML = `<div class="fig">${it.fig()}</div><h3>${it.name}</h3>${it.text.map((t) => `<p>${t}</p>`).join('')}`; const im = view.querySelector('[data-face]'); if (im) im.src = faceOf(im.dataset.face, !met.includes(im.dataset.face), 256); for (const b of el.querySelectorAll('[data-gl]')) b.toggleAttribute('aria-current', b.dataset.gl === it.id); };
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-gl]'); if (b) show(b.dataset.gl); }); show(first);
  };
  return openDialog({ title: '遊び方と仲間帳', kind: 'glossary', body, onClose });
}
