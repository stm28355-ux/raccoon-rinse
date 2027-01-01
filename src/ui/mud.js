// 泥の膜。マス目のかけらの集まりで、当たった所に近いかけらから落ちる。落ちる数は、残りの量（計算の体力）に合わせる。
// 膜は2枚：上が泥の色、下がふちの濃い色（少し広く残すので、落ちた所のふちに厚みが出る）
import { paper } from './brush.js';
const TONE = { mud: ['#8b6242', '#6d4a33', '#a57a54'], sticky: ['#6f5a3a', '#4f3d2a', '#93804f'], dry: ['#b08d63', '#876746', '#d0b083'], oil: ['#4b4058', '#332a42', '#7d6c9c'] };
export const toneOf = (t) => TONE[t] ?? TONE.mud;

const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
// 泥の色の布（よごれの種類ごとに、見て分かる形にする）
export function mudCloth(c, w, h, trait, seed = 3, scale = 1) {
  const [a, d, l] = toneOf(trait); const r = rnd(seed * 77 + 5); c.fillStyle = a; c.fillRect(0, 0, w, h);
  const n = Math.round((w * h) / (900 * scale * scale));
  for (let i = 0; i < n; i++) { const [x, y, q] = [r() * w, r() * h, (8 + r() * 20) * scale]; c.globalAlpha = 0.35; c.fillStyle = r() < 0.5 ? d : l; c.beginPath(); c.ellipse(x, y, q * 1.4, q * 0.8, r() * 3, 0, 7); c.fill(); }
  c.globalAlpha = 1;
  if (trait === 'dry') { c.strokeStyle = d; c.lineWidth = 1.6 * scale; for (let i = 0; i < n * 0.9; i++) { let [x, y] = [r() * w, r() * h]; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 34 * scale; y += (r() - 0.5) * 34 * scale; c.lineTo(x, y); } c.stroke(); } }
  if (trait === 'oil') for (let i = 0; i < n * 0.7; i++) { const [x, y, q] = [r() * w, r() * h, (7 + r() * 12) * scale]; const g = c.createLinearGradient(x - q, y, x + q, y); g.addColorStop(0, 'rgba(255,120,190,.5)'); g.addColorStop(0.5, 'rgba(120,240,220,.55)'); g.addColorStop(1, 'rgba(250,230,120,.5)'); c.strokeStyle = g; c.lineWidth = 3 * scale; c.beginPath(); c.ellipse(x, y, q * 1.3, q * 0.7, r() * 3, 0, 5); c.stroke(); }
  if (trait === 'sticky') for (let i = 0; i < n * 0.8; i++) { const [x, y, q] = [r() * w, r() * h, (4 + r() * 6) * scale]; c.fillStyle = d; c.beginPath(); c.ellipse(x, y, q, q * 1.5, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,245,190,.75)'; c.beginPath(); c.ellipse(x - q * 0.3, y - q * 0.5, q * 0.3, q * 0.5, 0.4, 0, 7); c.fill(); }
  if (trait === 'mud') for (let i = 0; i < n * 0.5; i++) { c.fillStyle = 'rgba(255,235,205,.3)'; c.beginPath(); c.ellipse(r() * w, r() * h, 6 * scale, 2 * scale, -0.4, 0, 7); c.fill(); }
  c.save(); c.globalAlpha = 0.8; c.fillStyle = c.createPattern(paper(), 'repeat'); c.fillRect(0, 0, w, h); c.restore();
}

// box：[x, y, w, h]（持ち主の単位）、res：1単位を何ドットで持つか、cells：[{ x, y, zone }]
export class Mud {
  constructor({ box, res, cells, size, paint }) {
    this.box = box; this.res = res; this.size = size; this.cells = cells.map((c) => ({ ...c, on: true })); this.total = {}; this.gone = {};
    for (const c of this.cells) { this.total[c.zone] = (this.total[c.zone] ?? 0) + 1; this.gone[c.zone] = 0; }
    const mk = () => { const v = document.createElement('canvas'); v.width = Math.ceil(box[2] * res); v.height = Math.ceil(box[3] * res); return v; };
    this.top = mk(); this.rim = mk(); paint(this.top, this.rim, res); this.turn = 0;
  }
  rub(cell) {
    cell.on = false; this.gone[cell.zone]++;
    const x = (cell.x - this.box[0]) * this.res; const y = (cell.y - this.box[1]) * this.res; const r = this.size * this.res; this.turn += 1.7;
    for (const [v, k] of [[this.top, 1.02], [this.rim, 0.86]]) { const c = v.getContext('2d'); c.globalCompositeOperation = 'destination-out'; c.beginPath(); for (let i = 0; i <= 9; i++) { const a = (i / 9) * Math.PI * 2; const q = r * k * (0.92 + 0.16 * Math.sin(i * 2.3 + this.turn)); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }
  }
  // zone の残りが left（1〜0）になるまで、(x, y) に近いかけらから落とす。落ちたかけらを返す
  to(zone, left, x, y, max = 60) {
    const want = Math.round((1 - Math.max(0, left)) * (this.total[zone] ?? 0)) - (this.gone[zone] ?? 0); if (want <= 0) return [];
    const l = []; for (const c of this.cells) if (c.on && c.zone === zone) l.push([(c.x - x) ** 2 + (c.y - y) ** 2, c]);
    l.sort((a, b) => a[0] - b[0]); const out = l.slice(0, Math.min(max, want)).map((q) => q[1]); for (const c of out) this.rub(c); return out;
  }
  // 残っている泥の、真ん中に一番近いかけら（印を、まだ泥のある所に出す）。減った数が同じ間は、前の答えを使う
  spot(zone) {
    const n = this.gone[zone]; this.spots ??= {}; if (this.spots[zone]?.n === n) return this.spots[zone].at;
    const l = this.cells.filter((c) => c.on && c.zone === zone); if (!l.length) return null; const mx = l.reduce((a, c) => a + c.x, 0) / l.length; const my = l.reduce((a, c) => a + c.y, 0) / l.length;
    const at = l.reduce((a, c) => ((c.x - mx) ** 2 + (c.y - my) ** 2 < (a.x - mx) ** 2 + (a.y - my) ** 2 ? c : a)); this.spots[zone] = { n, at }; return at;
  }
  // 残っている泥の、真ん中と広がり [x, y, 横の半分, 縦の半分]
  spread(zone) { const at = this.spot(zone); if (!at) return null; const n = this.gone[zone]; this.wide ??= {}; if (this.wide[zone]?.n === n) return this.wide[zone].at; const l = this.cells.filter((c) => c.on && c.zone === zone && Math.hypot(c.x - at.x, c.y - at.y) < 130); const mx = l.reduce((a, c) => a + c.x, 0) / l.length; const my = l.reduce((a, c) => a + c.y, 0) / l.length; const q = [mx, my, Math.max(30, 1.75 * Math.sqrt(l.reduce((a, c) => a + (c.x - mx) ** 2, 0) / l.length)), Math.max(28, 1.75 * Math.sqrt(l.reduce((a, c) => a + (c.y - my) ** 2, 0) / l.length))]; this.wide[zone] = { n, at: q }; return q; }
  left(zone) { return 1 - (this.gone[zone] ?? 0) / (this.total[zone] || 1); }
}
