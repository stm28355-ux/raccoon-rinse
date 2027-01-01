// 管の欄：仲間の丸窓を左から右へならべる。下の巣穴に、管に入っていない仲間が待つ。
// 押す＝説明の札を見る、引っぱる＝入れる・ならべかえる・出す、右クリック＝入れる／出す。キーは ←→ でならべかえ、Enter で出し入れ。
import { FRIENDS } from '../core/friends.js';
import { read } from '../core/pipe.js';
import { onDrag } from './pointer.js';
import { faceOf } from './stage.js';
import { mult } from './format.js';

const cut = (x) => Math.floor(x * 10 + 1e-6) / 10;
const KIND = (id) => { const f = FRIENDS[id]; return !f ? '' : f.pump > 1 ? 's' : f.pierce || f.peck || f.kind === 'turn' || f.kind === 'copy' ? 'x' : f.fan || f.kind === 'echo' || f.seed?.bounce ? 'n' : 'p'; }; // 効き目の種類：強さ・つぶ・速さ・そのほか
export class PipeBar {
  constructor(root, { change, tap, plan }) {
    this.root = root; this.change = change; this.tap = tap; this.tell = plan; this.glow = []; this.els = new Map(); this.pipe = []; this.bench = []; this.slots = 3; this.fresh = null; this.hold = null;
    this.glass = document.createElement('canvas'); this.glass.className = 'glass'; root.append(this.glass); this.g = this.glass.getContext('2d'); this.flows = [0, 1].map(() => { const f = document.createElement('div'); f.className = 'flow'; root.append(f); return f; }); this.extra = document.createElement('div'); this.extra.className = 'extra'; root.append(this.extra);
    onDrag(root, {
      start: (e) => { const el = e.target.closest('[data-fr]'); if (!el) return false; const r = root.getBoundingClientRect(); const id = el.dataset.fr; const p = this.pos(id); this.hold = { id, el, sx: e.clientX, sy: e.clientY, dx: p.x - (e.clientX - r.left), dy: p.y - (e.clientY - r.top), on: false, t: performance.now() }; return true; },
      move: (e) => { const h = this.hold; if (!h) return; if (!h.on) { if (Math.hypot(e.clientX - h.sx, e.clientY - h.sy) < (e.pointerType === 'touch' ? 10 : 6)) return; h.on = true; h.el.classList.add('held'); this.tap(null); } const r = root.getBoundingClientRect(); h.x = e.clientX - r.left + h.dx; h.y = e.clientY - r.top + h.dy; const was = h.plan?.join(); h.plan = this.planAt(h.id, h.x, h.y); if (h.plan.join() !== was) this.tell(h.plan); this.place(); },
      end: (e, cancel) => { const h = this.hold; this.hold = null; if (!h) return; this.tell(null); h.el.classList.remove('held'); const short = !h.on || (performance.now() - h.t < 320 && Math.hypot((e?.clientX ?? 0) - h.sx, (e?.clientY ?? 0) - h.sy) < 22); if (cancel) { this.place(); return; } if (short) { this.place(); this.tap(h.id); return; } this.place(); if (h.plan && h.plan.join() !== this.pipe.join()) this.change(h.plan, h.id); },
    });
    root.addEventListener('contextmenu', (e) => { const el = e.target.closest('[data-fr]'); e.preventDefault(); if (el) this.toggle(el.dataset.fr); });
    root.addEventListener('keydown', (e) => { const id = e.target.closest?.('[data-fr]')?.dataset.fr; if (!id) return; const i = this.pipe.indexOf(id); if (e.key === 'Enter') { e.preventDefault(); this.toggle(id); } else if (i >= 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); const j = i + (e.key === 'ArrowLeft' ? -1 : 1); if (j < 0 || j >= this.pipe.length) return; const p = [...this.pipe]; [p[i], p[j]] = [p[j], p[i]]; this.change(p, id); } });
  }
  toggle(id) { if (this.pipe.includes(id)) this.change(this.pipe.filter((x) => x !== id), id); else if (this.pipe.length < this.slots) this.change([...this.pipe, id], id); else this.change([...this.pipe.slice(0, -1), id], id); }
  // いま引っぱっている仲間を、ここで放したらどうならぶか
  planAt(id, x, y) {
    const rest = this.pipe.filter((q) => q !== id); const L = this.L; if (y < -L.r * 2.2 || y > L.rows[L.rows.length - 1] + L.r * 1.35) return rest;
    if (rest.length >= this.slots) { let bi = 0; let bd = 1e9; rest.forEach((_, i) => { const p = this.slotAt(i); const q = Math.hypot(p.x - x, p.y - y); if (q < bd) { bd = q; bi = i; } }); return rest.map((q, i) => (i === bi ? id : q)); }
    let bi = rest.length; let bd = 1e9; for (let i = 0; i <= rest.length; i++) { const p = this.slotAt(i); const q = Math.hypot(p.x - x, (p.y - y) * 1.6); if (q < bd) { bd = q; bi = i; } } return [...rest.slice(0, bi), id, ...rest.slice(bi)];
  }
  layout(w, h) {
    const tall = w < 620; const cols = tall ? 5 : 10; const rows = tall ? 2 : 1; const right = tall ? 8 : Math.max(120, w * 0.125); const left = tall ? 10 : Math.max(44, w * 0.05); const r = Math.min(((w - left - right) / cols) * 0.43, (h * (tall ? 0.5 : 0.56)) / rows / 2 - 5); const pitch = (w - left - right) / cols; const top = tall ? 46 : h * 0.1; // 縦の画面は、子の名札の分だけ管を下げる
    this.L = { w, h, tall, cols, r, pitch: Math.min(pitch, r * 2.75), left, right, rows: Array.from({ length: rows }, (_, i) => top + r + i * (r * 2 + 14)), br: Math.min(r * 0.72, tall ? 23 : h * 0.155), by: h - Math.min(r * 0.72, tall ? 23 : h * 0.155) - (tall ? 8 : h * 0.055) }; const iw = Math.min(470, w * 0.34); this.L.info = tall || w < 900 ? null : { x: w - right - iw, w: iw, h: this.L.br * 2 + 8, b: h - this.L.by - this.L.br - 4 };
    this.root.style.height = `${h}px`; const d = Math.min(1.5, devicePixelRatio || 1); this.glass.width = w * d; this.glass.height = h * d; this.glass.style.width = `${w}px`; this.glass.style.height = `${h}px`; this.d = d; this.place();
  }
  slotAt(i) { const L = this.L; return { x: L.left + L.r + 4 + (i % L.cols) * L.pitch, y: L.rows[Math.floor(i / L.cols)] ?? L.rows[0], r: L.r }; }
  benchAt(i) { const L = this.L; if (L.tall && this.bench.length > 6) { const n = Math.max(7, Math.ceil(this.bench.length / 2)); const r = Math.min(20, (L.w - 20) / n / 2 - 1); return { x: L.left + r + (i % n) * ((L.w - 20) / n), y: L.by + L.br - r - (i < n ? r * 2 + 7 : 0), r }; } const step = Math.min(L.br * 2 + 9, ((L.info ? L.info.x - 10 : L.w - (L.tall ? 16 : L.right)) - L.left - L.br * 2) / Math.max(1, this.bench.length - 1)); return { x: L.left + L.br + i * step, y: L.by, r: L.br }; }
  pos(id) { const i = this.pipe.indexOf(id); return i >= 0 ? this.slotAt(i) : this.benchAt(this.bench.indexOf(id)); }
  set({ pipe, friends, slots, fresh = null }) {
    this.pipe = [...pipe]; this.bench = friends.filter((id) => !pipe.includes(id)); this.slots = slots; this.fresh = fresh; for (const [id, el] of this.els) if (!friends.includes(id)) { el.remove(); this.els.delete(id); }
    for (const id of friends) if (!this.els.has(id)) { const el = document.createElement('button'); el.className = 'fr'; el.dataset.fr = id; el.dataset.act = `fr:${id}`; el.setAttribute('aria-label', `${FRIENDS[id].fx}：${FRIENDS[id].say}`); el.innerHTML = `<span class="hole"><img alt="" draggable="false" src="${faceOf(id)}"></span><span class="chip"></span>`; this.root.append(el); this.els.set(id, el); }
    if (this.L) this.place();
  }
  hint(list) { const k = list.join(); if (k === this.glow.join()) return; this.glow = list; for (const [id, el] of this.els) el.classList.toggle('hint', list.includes(id)); }
  place() {
    if (!this.L) return; const h = this.hold?.on ? this.hold : null; const pipe = h?.plan ?? this.pipe; const keep = [this.pipe, this.bench]; const all = [...this.pipe, ...this.bench]; this.pipe = pipe; this.bench = all.filter((id) => !pipe.includes(id)); const nums = read(pipe);
    for (const [id, el] of this.els) { const p = h?.id === id ? { ...this.pos(id), x: h.x, y: h.y } : this.pos(id); const s = p.r * 2; el.style.width = el.style.height = `${s}px`; el.style.transform = `translate(${p.x - p.r}px, ${p.y - p.r}px)`; const i = pipe.indexOf(id); el.classList.toggle('in', i >= 0); el.classList.toggle('fresh', this.fresh === id); const q = nums[i]; const chip = el.lastChild; const f = FRIENDS[id]; const t = !q ? '' : f.pump > 1 ? `速さ ${mult(f.pump)}` : f.pierce ? `${f.pierce}回当たる` : f.peck ? 'つつく' : q.dn > 1.01 ? `つぶ ×${cut(q.dn)}` : Math.abs(q.dp - 1) > 0.01 ? `強さ ${mult(cut(q.dp))}` : ({ turn: 'もどる', copy: '−', echo: 'つぶ ×2' }[FRIENDS[id].kind] ?? ''); if (chip.textContent !== t) { chip.textContent = t; chip.dataset.k = t.startsWith('強さ') ? 'p' : t.startsWith('つぶ') ? 'n' : t.startsWith('速さ') ? 's' : 'x'; } } // 効き目の種類は色でも分かる
    this.draw(pipe.length); [this.pipe, this.bench] = keep;
  }
  draw(n) { // ガラスの管・空きの丸・巣穴
    const { g: c, L, d } = this; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, L.w, L.h); c.lineCap = 'round'; c.lineJoin = 'round'; const last = this.slotAt(this.slots - 1); const endX = L.tall ? L.w - 14 : L.w * 0.985;
    const rows = L.rows.slice(0, this.slots > L.cols ? 2 : 1); this.flows.forEach((f, k) => { f.hidden = k >= rows.length; if (!f.hidden) f.style.cssText = `left:0;width:${k === rows.length - 1 ? endX - L.r * 0.4 : this.slotAt(L.cols - 1).x + L.r}px;top:${rows[k] - L.r * 0.3}px;height:${L.r * 0.6}px;--step:${L.r * 1.8}px`; }); const path = () => { c.beginPath(); rows.forEach((y, k) => { const from = k ? L.left - 2 : 0; const to = k === rows.length - 1 ? endX : this.slotAt(L.cols - 1).x + L.r + 8; c.moveTo(from, y); c.lineTo(to, y); }); if (!L.tall) c.lineTo(endX, -10); else { if (rows[1]) { c.moveTo(this.slotAt(L.cols - 1).x + L.r + 8, rows[0]); c.lineTo(L.left - 2, rows[1]); } c.moveTo(endX, rows.at(-1)); c.lineTo(endX, -10); } };
    for (const [w, col] of [[L.r * 1.02, '#4a6f7c'], [L.r * 0.86, '#bfe6ee'], [L.r * 0.62, '#7fd0ea']]) { path(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); } path(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = L.r * 0.1; c.save(); c.translate(0, -L.r * 0.24); c.stroke(); c.restore();
    for (let i = 0; i < this.slots; i++) { const p = this.slotAt(i); c.beginPath(); c.arc(p.x, p.y, L.r + 5, 0, 7); c.fillStyle = '#d9913f'; c.fill(); c.strokeStyle = '#7d4b22'; c.lineWidth = 2.6; c.stroke(); c.beginPath(); c.arc(p.x, p.y, L.r - 2, 0, 7); c.fillStyle = i < n ? '#e7f7fb' : '#9fd9ea'; c.fill(); c.stroke(); for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.785; c.beginPath(); c.arc(p.x + Math.cos(a) * (L.r + 1.6), p.y + Math.sin(a) * (L.r + 1.6), 2.3, 0, 7); c.fillStyle = '#7d4b22'; c.fill(); } if (i >= n) { c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(p.x - L.r * 0.3, p.y - L.r * 0.32, L.r * 0.17, 0, 7); c.fill(); } }
    void last; const m = Math.max(this.bench.length, L.tall ? 5 : 8); for (let i = 0; i < m; i++) { const p = this.benchAt(i); if (p.x + p.r > L.w - (L.tall ? 4 : L.right * 0.9)) break; c.beginPath(); c.ellipse(p.x, p.y, p.r + 3, p.r + 2, 0, 0, 7); c.fillStyle = '#4e3330'; c.fill(); c.strokeStyle = { p: '#f0a45c', n: '#6fb9ec', s: '#86cf68', x: '#b49af0' }[KIND(this.bench[i])] ?? '#3a2424'; c.lineWidth = this.bench[i] ? 3.2 : 2.4; c.stroke(); } // 待っている仲間のふちも、効き目の色
  }
}
