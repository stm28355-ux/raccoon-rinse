// 舞台：景色・どろ山・よごれた子・水・あらいぐま・粒を描く。決まりは持たない（sim の中身と、起きた事の並びだけを読む）。
// 計算の世界は左右がうら返し。画面の世界の x ＝ 1000 − 計算の x。
import { FRIENDS } from '../core/friends.js';
import { MOUNTAINS, PUT, toScene } from '../core/mountains.js';
import { GROUND, NOZZLE, brolly } from '../core/sim.js';
import { DRAW, raccoon } from './animals.js';
import { B, drawEyes, smooth } from './brush.js';
import { GIANT, HILL, paintGiant } from './giants.js';
import { Mud, mudCloth, toneOf } from './mud.js';
import { HOME, muddy, paintScene, paintSoil } from './scenery.js';
import { big } from './format.js';

const mk = (w, h) => { const v = document.createElement('canvas'); v.width = Math.max(1, Math.ceil(w)); v.height = Math.max(1, Math.ceil(h)); return v; };
const X = (x) => 1000 - x; const S = Math.sin; const clamp = (a, lo, hi) => Math.max(lo, Math.min(hi, a));
const BOX = [-90, -142, 210, 160]; // 1匹の絵の入れ物（足もとが 0,0）
const MAN = { x: 905, y: 388, k: 1.32 };
let hash = 9; const rand = () => ((hash = (hash * 16807) % 2147483647) / 2147483647);

export class Stage {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.parts = []; this.nums = []; this.t = 0; this.bgs = new Map(); this.masks = new Map(); this.wake = 0; this.shake = 0; this.flash = 0; this.tint = null; this.scene = 'valley'; this.fit(); }
  fit() {
    const [w, h] = [innerWidth, innerHeight]; const d = Math.min(1.5, devicePixelRatio || 1); this.w = w; this.h = h; this.d = d;
    this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); this.cv.style.width = `${w}px`; this.cv.style.height = `${h}px`;
    const tall = w < h * 0.9; this.panel = tall ? Math.round(clamp(h * 0.4, 230, 370)) : Math.round(clamp(h * 0.262, 118, 236)); const top = h - this.panel;
    const k = Math.min(top / 440, w / (tall ? 1056 : 1052)); this.tall = tall; this.v = { k, ox: w / 2 - (tall ? 516 : clamp(w / k / 2, 520, 620) > 600 ? 500 : 519) * k, oy: top - 436 * k, w, h: top + 4 }; this.bgs.clear(); this.soil = null; this.tint = null; this.hill = null;
  }
  toWorld(px, py) { return { x: X((px - this.v.ox) / this.v.k), y: (py - this.v.oy) / this.v.k }; } // 画面の点 → 計算の世界
  manPx() { return { x: this.v.ox + MAN.x * this.v.k, y: this.v.oy + (MAN.y - 100) * this.v.k, r: 62 * this.v.k }; } // アライグマの顔の場所
  toPx(x, y) { return { x: this.v.ox + X(x) * this.v.k, y: this.v.oy + y * this.v.k }; }
  bg(kind) { if (!this.bgs.has(kind)) { const mkBg = () => { const v = mk(this.v.w * this.d, this.v.h * this.d); const c = v.getContext('2d'); c.scale(this.d, this.d); paintScene(c, kind, this.v); return v; }; const a = mkBg(); if (this.bgs.size > 4) this.bgs.clear(); this.bgs.set(kind, { a, b: muddy(a) }); } return this.bgs.get(kind); }

  // ---- どろ山 ----
  setHill(i, zones) {
    const m = MOUNTAINS[i]; const res = this.v.k * PUT.k * this.d; const box = [-64, -46, 920, 490]; const key = `${m.id}:${res.toFixed(3)}`; this.m = m;
    if (this.hill?.key !== key || zones.some((h, j) => h / m.zones[j].hp > this.hill.mud.left(m.zones[j].id) + 0.05)) {
      const body = mk(box[2] * res, box[3] * res); { const c = body.getContext('2d'); c.scale(res, res); c.translate(-box[0], -box[1]); paintGiant(c, m.id, { t: 0.4, wake: 0 }); }
      const probe = mk(4, 4).getContext('2d'); smooth(probe, HILL[m.id], false); probe.closePath(); const cells = [];
      for (let y = box[1]; y < 440; y += 13) for (let x = box[0] + ((y / 13) & 1) * 6; x < 850; x += 13) if (probe.isPointInPath(x, y)) { let zone = null; let bd = 1e9; for (const z of m.zones) for (const [ex, ey, rx, ry] of z.shape) { const q = Math.hypot((x - ex) / rx, (y - ey) / ry); if (q < bd) { bd = q; zone = z.id; } } cells.push({ x, y, zone }); }
      const paint = (top, rim, q) => { for (const [v, isRim] of [[top, 0], [rim, 1]]) { const c = v.getContext('2d'); c.scale(q, q); c.translate(-box[0], -box[1]); smooth(c, HILL[m.id], false); c.closePath(); c.save(); c.clip(); if (isRim) { c.fillStyle = '#4b3226'; c.fillRect(...box); } else {
        c.save(); c.translate(box[0], box[1]); mudCloth(c, box[2], box[3], 'mud', 7, 1.6); c.restore();
        m.zones.forEach((z, j) => { if (z.trait === 'mud') return; for (const [x, y, rx, ry] of z.shape) { const v2 = mk(rx * 2.5, ry * 2.5); const g = v2.getContext('2d'); mudCloth(g, v2.width, v2.height, z.trait, j + 2, 1.5); g.globalCompositeOperation = 'destination-in'; g.save(); g.scale(1, ry / rx); const f = g.createRadialGradient(rx * 1.25, rx * 1.25, rx * 0.7, rx * 1.25, rx * 1.25, rx * 1.25); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, rx * 2.5, rx * 2.5); g.restore(); c.drawImage(v2, x - rx * 1.25, y - ry * 1.25); } });
        const sh = c.createLinearGradient(100, 0, 760, 420); sh.addColorStop(0, 'rgba(255,230,180,.32)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(50,20,50,.4)'); c.fillStyle = sh; c.fillRect(...box);
        c.strokeStyle = 'rgba(70,40,30,.28)'; c.lineWidth = 5; for (let i2 = 0; i2 < 7; i2++) { c.beginPath(); c.moveTo(-60, 120 + i2 * 52); c.bezierCurveTo(200, 60 + i2 * 54, 480, 170 + i2 * 40, 840, 100 + i2 * 58); c.stroke(); } }
        c.restore(); if (!isRim) { smooth(c, HILL[m.id], false); c.strokeStyle = '#4b3226'; c.lineWidth = 6; c.lineJoin = 'round'; c.stroke(); this.plant(c, HILL[m.id]); } c.setTransform(1, 0, 0, 1, 0, 0); } };
      this.hill = { key, box, res, body, mud: new Mud({ box, res, cells, size: 13.5, paint }) };
      m.zones.forEach((z, j) => this.hill.mud.to(z.id, zones[j] / z.hp, z.shape[0][0], z.shape[0][1], 1e9));
    }
  }
  clearHill() { const h = this.hill; if (!h) return; for (const v of [h.mud.top, h.mud.rim]) v.getContext('2d').clearRect(0, 0, v.width, v.height); const l = HILL[this.m.id]; for (let i = 1; i < l.length - 1; i++) this.flakes([{ x: l[i][0], y: l[i][1] }, { x: (l[i][0] + l[i + 1][0]) / 2, y: (l[i][1] + l[i + 1][1]) / 2 }], PUT.x, PUT.y, PUT.k, 'mud'); }
  plant(c, line) { // 山の上の木と家。泥といっしょに落ちる
    const r = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(53); for (let i = 1; i < line.length - 1; i++) for (let q = 0; q < 3; q++) { const u = q / 3; const x = line[i][0] + (line[i + 1][0] - line[i][0]) * u; const y = line[i][1] + (line[i + 1][1] - line[i][1]) * u + 8 + r() * 16; const s = 0.55 + r() * 0.4; c.strokeStyle = '#5b3d30'; c.lineWidth = 4 * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 20 * s); c.stroke(); c.fillStyle = ['#7c8f4e', '#8d9a55', '#6b7f4a'][(i + q) % 3]; c.strokeStyle = '#4a4a2c'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y - 30 * s, 15 * s, 18 * s, 0, 0, 7); c.fill(); c.stroke(); }
    for (const [x, y] of [[200, 200], [690, 330]]) { c.fillStyle = '#e6d2b0'; c.strokeStyle = '#5b3d30'; c.lineWidth = 2.5; c.fillRect(x, y, 26, 20); c.strokeRect(x, y, 26, 20); c.fillStyle = '#b9563f'; c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x + 13, y - 16); c.lineTo(x + 31, y); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#6b4a3a'; c.fillRect(x + 10, y + 8, 7, 12); }
  }

  // ---- 1匹の絵（泥つき） ----
  maskOf(key, id) {
    if (!this.masks.has(key)) {
      const res = 1.6; const v = mk(BOX[2], BOX[3]); const c = v.getContext('2d', { willReadFrequently: true }); c.translate(-BOX[0], -BOX[1]); DRAW[id](B(c), { t: 0, go: 0, open: true, i: 0 }); const d = c.getImageData(0, 0, v.width, v.height).data; const cells = []; const g = FRIENDS[id].n > 6 ? 5 : 8;
      for (let y = 2; y < v.height; y += g) for (let x = 2; x < v.width; x += g) if (d[(y * v.width + x) * 4 + 3] > 60) cells.push({ x: x + BOX[0], y: y + BOX[1], zone: 'a' });
      const paint = (top, rim) => { const a = top.getContext('2d'); mudCloth(a, top.width, top.height, FRIENDS[id].trait, id.length + 3, res * 0.55); const b = rim.getContext('2d'); b.fillStyle = toneOf(FRIENDS[id].trait)[1]; b.fillRect(0, 0, rim.width, rim.height); };
      if (this.masks.size > 40) this.masks.clear(); this.masks.set(key, new Mud({ box: BOX, res, cells, size: g * 1.05, paint }));
    }
    return this.masks.get(key);
  }
  animal(c, id, key, o, { x, y, face = 1, k = 1, left = 1, alpha = 1, clean = false }) {
    const q = this.v.k * k * this.d * 1.05; this.tmp ??= mk(10, 10); const [W, H] = [Math.ceil(BOX[2] * q), Math.ceil(BOX[3] * q)]; if (this.tmp.width !== W || this.tmp.height !== H) { this.tmp.width = W; this.tmp.height = H; } const t = this.tmp.getContext('2d'); t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, W, H); t.setTransform(q, 0, 0, q, -BOX[0] * q, -BOX[1] * q);
    const b = B(t); DRAW[id](b, o); if (!clean && left > 0) { const m = this.maskOf(key, id); t.globalCompositeOperation = 'source-atop'; t.globalAlpha = 0.96; t.drawImage(m.rim, BOX[0], BOX[1], BOX[2], BOX[3]); t.drawImage(m.top, BOX[0], BOX[1], BOX[2], BOX[3]); t.globalAlpha = 1; t.globalCompositeOperation = 'source-over'; } drawEyes(t, b.eyes, { shut: o.shut, happy: o.happy });
    if (!clean && left > 0) { this.glow ??= (() => { const v = mk(96, 96); const g = v.getContext('2d'); const q2 = g.createRadialGradient(48, 48, 12, 48, 48, 48); q2.addColorStop(0, 'rgba(255,246,218,.66)'); q2.addColorStop(0.6, 'rgba(255,246,218,.38)'); q2.addColorStop(1, 'rgba(255,246,218,0)'); g.fillStyle = q2; g.fillRect(0, 0, 96, 96); return v; })(); const [gx, gy, gr] = FRIENDS[id].body[0]; const R = (gr * 1.5 + 26) * k; c.globalAlpha = alpha * Math.min(1, left * 2); c.drawImage(this.glow, x + gx * face * k - R, y + gy * k - R, R * 2, R * 2); c.globalAlpha = 1; } // 泥と同じ色の景色でも、形が見えるように
    c.save(); c.globalAlpha = alpha; c.translate(x, y); c.scale(face * k, k); if (o.squash) c.scale(1 + o.squash, 1 - o.squash); c.drawImage(this.tmp, BOX[0], BOX[1], BOX[2], BOX[3]); c.restore();
  }

  // ---- 粒 ----
  add(p) { if (this.parts.length < 520) this.parts.push({ vx: 0, vy: 0, g: 0, r: 4, life: 0.6, age: 0, ...p }); }
  event(e, sim) { // 起きた事 → 粒・数字
    const x = X(e.x); const { y } = e;
    if (e.k === 'hit') { const col = e.hot ? '#ffd0b0' : e.frost ? '#dff4ff' : e.soap ? '#ffffff' : '#bdeaf8'; if (rand() < 0.7) for (let i = 0; i < 2; i++) this.add({ kind: e.soap && i ? 'bubble' : 'drop', x, y, vx: 60 + rand() * 140, vy: -60 - rand() * 130, g: 420, r: 2 + rand() * 3, col, life: 0.4 }); this.tally(e, sim); }
    else if (e.k === 'pop') { this.add({ kind: 'ring', x, y, r: 10 + e.r, life: 0.32 }); for (let i = 0; i < 4; i++) this.add({ kind: 'bubble', x, y, vx: (rand() - 0.5) * 200, vy: (rand() - 0.7) * 160, r: 2 + rand() * 4, life: 0.5 }); }
    else if (e.k === 'land' || e.k === 'splash') { if (rand() < 0.4) this.add({ kind: 'drop', x, y: e.k === 'land' ? GROUND : y, vx: (rand() - 0.5) * 90, vy: -50 - rand() * 60, g: 420, r: 2.4, col: '#c9eef8', life: 0.35 }); }
    else if (e.k === 'block') { if (rand() < 0.6) this.add({ kind: 'drop', x, y, vx: 120 * rand(), vy: -120 * rand(), g: 420, r: 2.4, col: '#e6f5fa', life: 0.35 }); }
  }
  tally(e, sim) { const b = e.b; const n = (b.tal ??= { v: 0, x: 0, y: 0, t: 0 }); n.v += e.v; n.x = X(e.x); n.y = e.y; n.weak = e.weak; n.wall = sim.wall; }
  flush(sim, dt) { for (const b of sim.foes) { const n = b.tal; if (!n || !n.v) continue; n.t += dt; if (n.t > (n.wall ? 0.12 : 0.22)) { const o = n.wall && this.nums.find((q) => q.wall === b && q.age < 0.7); if (o) { o.v += n.v; o.age = 0.06; o.weak = n.weak; o.x += (n.x - o.x) * 0.12; o.y += (n.y - 30 - o.y) * 0.12; } else if (this.nums.length < 26) this.nums.push({ x: n.x + (n.wall ? 0 : (rand() - 0.5) * 40), y: n.y - (n.wall ? 30 : 16), v: n.v, weak: n.weak, age: 0, wall: n.wall ? b : null }); n.v = 0; n.t = 0; } } }
  flakes(cells, x0, y0, k, trait, face = 1) { const [a, d] = toneOf(trait); for (const q of cells.slice(0, 7)) this.add({ kind: 'mud', x: x0 + q.x * k * face, y: y0 + q.y * k, vx: (rand() - 0.5) * 90, vy: -30 - rand() * 70, g: 620, r: 3.5 + rand() * 4, col: rand() < 0.5 ? a : d, life: 0.8 }); }
  burst(x, y, n = 22, cols = ['#ffe27a', '#ff9fb4', '#9fe3f5', '#b9e88f']) { for (let i = 0; i < n; i++) { const a = rand() * 6.28; const v = 90 + rand() * 260; this.add({ kind: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, g: 300, r: 5 + rand() * 6, col: cols[i % cols.length], life: 0.9 + rand() * 0.5, spin: rand() * 6 }); } }

  // sim の起きた事を読む（計算を1コマ進めるたびに呼ぶ）
  read(sim) {
    const wet = [];
    for (const e of sim.ev) { this.event(e, sim); if (e.k === 'hit' || e.k === 'land') wet.push(e); if (e.k === 'hit' && !e.ghost) (this.hits ??= new Map()).set(e.b, e); }
    if (!sim.wall && this.tint) { const c = this.tint.getContext('2d'); c.globalCompositeOperation = 'destination-out'; const q = this.v.k * this.d * 0.5; for (const e of wet.slice(0, 5)) { const r = 34 * q; const x = (this.v.ox / this.v.k + X(e.x)) * q; const y = (this.v.oy / this.v.k + (e.k === 'land' ? GROUND - 4 : e.y)) * q; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } }
  }
  // 当たった所から泥を落とす（1コマに1回）
  peel(sim) {
    for (const [b, e] of this.hits ?? []) {
      if (sim.wall) { if (!this.hill) continue; const gx = (X(e.x) - PUT.x) / PUT.k; const gy = (e.y - PUT.y) / PUT.ky; const l = this.hill.mud.to(b.id, b.hp / b.max, gx, gy, 90); if (l.length) this.flakes(l, PUT.x, PUT.y, PUT.k, b.trait); } else { const m = this.maskOf(`${b.id}${b.i}`, b.id); const face = -(b.dir ?? 1); const l = m.to('a', b.hp / b.max, (X(e.x) - X(b.x)) * face, e.y - b.y, 60); if (l.length) this.flakes(l, X(b.x), b.y, 1, b.trait, face); }
    }
    this.hits?.clear();
  }
  enterYard(id, lefts) { this.scene = 'yard'; this.home = HOME[id]; for (const k of [...this.masks.keys()]) if (k.startsWith(id)) this.masks.delete(k); lefts.forEach((l, i) => this.maskOf(`${id}${i}`, id).to('a', l, 0, -40, 1e9)); const g = this.bg(this.home); this.tint = mk(g.b.width * 0.5, g.b.height * 0.5); this.tint.getContext('2d').drawImage(g.b, 0, 0, this.tint.width, this.tint.height); this.tintA = 1; this.parts = []; this.nums = []; this.cleaned = 0; }
  enterValley() { this.scene = 'valley'; this.parts = []; this.nums = []; this.cleaned = 0; }

  draw(g, dt) {
    this.t += dt; const { c, d, v } = this; const t = this.t; c.setTransform(d, 0, 0, d, 0, 0); this.shake = Math.max(0, this.shake - dt * 2.2);
    const yard = this.scene === 'yard'; const bg = this.bg(yard ? this.home : 'valley'); c.drawImage(bg.a, 0, 0, v.w, v.h);
    if (yard) { this.tintA = Math.max(0, this.cleaned ? this.tintA - dt * 1.5 : 1); if (this.tintA > 0) { c.globalAlpha = this.tintA * 0.94; c.drawImage(this.tint, 0, 0, v.w, v.h); c.globalAlpha = 1; } } else if (g.mudA > 0.01) { c.globalAlpha = g.mudA; c.drawImage(bg.b, 0, 0, v.w, v.h); c.globalAlpha = 1; }
    c.save(); c.translate(v.ox + S(t * 60) * this.shake * 7, v.oy + S(t * 47) * this.shake * 5); c.scale(v.k, v.k);
    if (!yard) this.drawHill(c, g); if (g.before) g.before(c, this);
    if (g.sim && !g.sim.wall) for (const b of g.sim.foes) this.drawFoe(c, b, g);
    if (g.ghost) this.drops(c, g.ghost, 0.42); if (g.sim) this.drops(c, g.sim, 1);
    this.drawMan(c, g); this.particles(c, dt); this.numbers(c, dt); c.restore();
    if (g.sky) this.sky(c, g.sky);
    if (g.dusk > 0) { const q = c.createLinearGradient(0, 0, 0, v.h); q.addColorStop(0, `rgba(70,50,140,${g.dusk * 0.55})`); q.addColorStop(1, `rgba(255,140,80,${g.dusk * 0.4})`); c.fillStyle = q; c.fillRect(0, 0, v.w, v.h); }
    if (!this.soil) { this.soil = mk(this.w * d, this.panel * d); const s = this.soil.getContext('2d'); s.scale(d, d); paintSoil(s, this.w, this.panel); } c.drawImage(this.soil, 0, this.h - this.panel, this.w, this.panel);
  }
  // 天気：雨は細い線、照りは日ざしの帯、しゃぼん風は流れる泡
  sky(c, k) {
    const { w, h } = this.v; const t = this.t; c.save(); c.beginPath(); c.rect(0, 0, w, h - 4); c.clip();
    if (k === 'rain') { c.fillStyle = 'rgba(70,100,140,.16)'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(225,242,255,.6)'; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i < 70; i++) { const y = ((i * 97.3 + t * (620 + (i % 5) * 60)) % (h + 60)) - 40; const x = ((i * 173.7) % (w + 120)) - y * 0.16; c.moveTo(x, y); c.lineTo(x - 4, y + 24); } c.stroke(); }
    if (k === 'heat') { const g = c.createRadialGradient(w * 0.86, h * 0.2, 10, w * 0.86, h * 0.2, w * 0.7); g.addColorStop(0, 'rgba(255,236,150,.6)'); g.addColorStop(0.12, 'rgba(255,214,110,.26)'); g.addColorStop(1, 'rgba(255,170,80,.06)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.translate(w * 0.86, h * 0.2); for (let i = 0; i < 9; i++) { c.rotate(0.698 + S(t * 0.2) * 0.002); c.fillStyle = `rgba(255,240,170,${0.1 + 0.05 * S(t * 1.3 + i)})`; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, -w * 0.07); c.lineTo(w, w * 0.07); c.fill(); } }
    if (k === 'soap') { // 水の玉（あわ玉）と見まちがえないよう、うすい桃色の風の帯と、小さい泡だけにする
      for (let i = 0; i < 4; i++) { const y = h * (0.14 + i * 0.19); const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,190,225,0)'); g.addColorStop(0.5, 'rgba(255,200,230,.3)'); g.addColorStop(1, 'rgba(190,225,255,0)'); c.strokeStyle = g; c.lineWidth = 16; c.beginPath(); for (let x = -20; x <= w + 20; x += 40) c.lineTo(x, y + S(x * 0.006 + t * 0.7 + i * 2) * 20); c.stroke(); }
      for (let i = 0; i < 26; i++) { const x = ((i * 211 + t * (34 + (i % 4) * 12)) % (w + 40)) - 20; const y = h * (0.06 + ((i * 37) % 80) / 100) + S(t * 0.9 + i) * 12; c.fillStyle = i % 2 ? 'rgba(255,205,232,.6)' : 'rgba(225,240,255,.6)'; c.beginPath(); c.arc(x, y, 2 + (i % 3) * 1.3, 0, 7); c.fill(); } }
    c.restore();
  }
  drawHill(c, g) {
    const h = this.hill; if (!h) return; c.save(); c.translate(PUT.x, PUT.y); c.scale(PUT.k, PUT.ky); this.wake += ((g.wake ?? 0) - this.wake) * 0.06; const jump = (g.wake ?? 0) > 0 ? Math.abs(S(this.t * 4.2)) * 16 * this.wake : 0; if (jump) { c.translate(380, 430); c.scale(1 + jump * 0.0012, 1 - jump * 0.0016); c.rotate(S(this.t * 12) * 0.006 * this.wake); c.translate(-380, -430 - jump); }
    if (this.wake > 0.02) paintGiant(c, this.m.id, { t: this.t, wake: this.wake, happy: (this.t % 3.2) > 2 }); else c.drawImage(h.body, h.box[0], h.box[1], h.body.width / h.res, h.body.height / h.res);
    c.drawImage(h.mud.rim, h.box[0], h.box[1] + 3, h.body.width / h.res, h.body.height / h.res); c.drawImage(h.mud.top, h.box[0], h.box[1], h.body.width / h.res, h.body.height / h.res);
    c.restore();
    if (g.zoneLit != null) { const z = this.m.zones[g.zoneLit]; c.setLineDash([10, 9]); c.lineDashOffset = -this.t * 22; c.lineWidth = 3.4; c.strokeStyle = 'rgba(255,252,235,.92)'; void z; for (const [x, y, rx, ry] of this.ring(g.zoneLit)) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.stroke(); } c.setLineDash([]); }
  }
  // 次に洗う所の丸。半分より洗ったら、残った泥のまわりに付ける
  ring(i) { const z = this.m.zones[i]; const mud = this.hill?.mud; if (!mud || mud.left(z.id) > 0.75) return z.shape.map(toScene); const q = mud.spread(z.id); return q ? [toScene(q)] : z.shape.map(toScene); }
  drawFoe(c, b, g) {
    const t = this.t; const face = -(b.dir ?? 1); const o = { t: t + b.i * 0.7, go: b.cold > 0 || this.cleaned ? 0 : 1, fly: 1, open: b.open, i: b.i, air: b.y < GROUND - 8, peck: b.mv === 'trunk', roll: t * 7, shut: (t * 0.37 + b.i * 0.31) % 1 > 0.96 ? 1 : 0, happy: b.clean };
    const k = b.big ?? 1; const hide = !b.open && (b.mv === 'hide' || b.mv === 'trunk'); let y = b.y; if (b.clean) { y -= Math.abs(S(t * 7 + b.i)) * 20; o.go = 0; }
    c.globalAlpha = 0.22; c.fillStyle = '#4a3a5a'; c.beginPath(); c.ellipse(X(b.x), GROUND + 3, 34 * k, 6, 0, 0, 7); c.fill(); c.globalAlpha = 1;
    if (hide) { const x = X(b.x); c.fillStyle = '#6d9a58'; c.strokeStyle = '#46683c'; c.lineWidth = 3; const yy = b.mv === 'trunk' ? b.y - 20 : GROUND - 16; for (const [dx, dy, r] of [[-22, 4, 20], [20, 6, 20], [0, -10, 25]]) { c.beginPath(); c.arc(x + dx, yy + dy, r, 0, 7); c.fill(); c.stroke(); } c.beginPath(); c.arc(x, yy, 20, 0, 7); c.fill(); drawEyes(c, [{ x: x - 7, y: yy - 4, r: 3.2, kind: 'dot', m: c.getTransform() }, { x: x + 9, y: yy - 4, r: 3.2, kind: 'dot', m: c.getTransform() }]); return; }
    this.animal(c, b.id, `${b.id}${b.i}`, o, { x: X(b.x), y, face, k, left: b.hp / b.max, alpha: b.seen ?? 1, clean: b.clean });
    if (!b.clean && b.hp < b.max * 0.995 && !g.hideBar) { const w = Math.max(20, 46 * k); const x = X(b.x) - w / 2; const yy = b.y + Math.min(...b.cs.map(([, cy, r]) => cy - r)) * (b.big ?? 1) - 20; c.fillStyle = '#fffaf0'; c.strokeStyle = '#6a4a3a'; c.lineWidth = 2; c.beginPath(); c.roundRect(x, yy, w, 8, 4); c.fill(); c.stroke(); c.fillStyle = '#9a6a42'; c.beginPath(); c.roundRect(x + 1.5, yy + 1.5, Math.max(3, (w - 3) * (b.hp / b.max)), 5, 2.5); c.fill(); }
    if (b.cold > 0) { c.globalAlpha = 0.35 * Math.min(1, b.cold * 2); c.fillStyle = '#cfefff'; c.beginPath(); for (const [x, y2, r] of b.cs) { c.moveTo(X(b.x) + x * face + r * 1.1, b.y + y2); c.arc(X(b.x) + x * face, b.y + y2, r * 1.1, 0, 7); } c.fill(); c.globalAlpha = 1; }
    if (b.foam > 0) for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; const [x, y2, r] = b.cs[0]; this.bubble(c, X(b.x) + x * face + Math.cos(a) * r * 0.8, b.y + y2 + S(a) * r * 0.7, 5 + (i % 3) * 2.4); }
    if (brolly(b)) { const x = X(b.x - 8); const yy = b.y - 100; c.save(); c.translate(x, yy); c.strokeStyle = '#6a4a5a'; c.lineWidth = 4; c.beginPath(); c.moveTo(6, -66); c.lineTo(-14, 62); c.stroke(); c.fillStyle = '#ff8fa0'; c.strokeStyle = '#a84a62'; c.lineWidth = 3.4; c.beginPath(); c.arc(0, 0, 88, -2.15, 0.62); c.quadraticCurveTo(44, 10, 30, -18); c.quadraticCurveTo(6, -26, -8, -42); c.quadraticCurveTo(-26, -56, -48, -74); c.fill(); c.stroke(); c.restore(); }
  }
  bubble(c, x, y, r) { c.fillStyle = 'rgba(255,255,255,.5)'; c.strokeStyle = 'rgba(140,190,230,.95)'; c.lineWidth = Math.max(1.3, r * 0.12); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.strokeStyle = 'rgba(255,170,210,.8)'; c.beginPath(); c.arc(x, y, r * 0.72, 0.3, 1.5); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - r * 0.34, y - r * 0.36, r * 0.2, 0, 7); c.fill(); }
  drops(c, sim, alpha) {
    c.globalAlpha = alpha; c.lineCap = 'round';
    for (const [col, kk] of [['#5bb4dc', 1], ['#e9fbff', 0.5]]) { c.strokeStyle = col; c.fillStyle = col; for (const d of sim.drops) { if (d.seed) continue; if (kk === 1) c.strokeStyle = d.st.hot ? '#ff9a6e' : d.st.frost ? '#8fd0ff' : d.st.soap ? '#b59be8' : col; const v = Math.hypot(d.vx, d.vy) || 1; const l = Math.min(36, v * 0.034); const r = d.r * (0.9 + Math.min(1.3, Math.log10(1 + d.w) * 0.5)); c.lineWidth = r * 1.7 * kk; c.beginPath(); c.moveTo(X(d.x), d.y); c.lineTo(X(d.x - (d.vx / v) * l), d.y - (d.vy / v) * l); c.stroke(); if (sim.drops.length < 90) for (const [q, s] of [[44, 0.72], [84, 0.56], [128, 0.42]]) { if (d.went < q) break; c.beginPath(); c.arc(X(d.x - (d.vx / v) * q), d.y - (d.vy / v) * q + (q * q) / 5200, r * s * (0.9 + 0.6 * kk), 0, 7); c.fill(); } } } // つぶの間に細かいしずくを足して、1本の水に見せる
    for (const d of sim.drops) { if (!d.seed) continue; const x = X(d.x); const id = Object.keys(FRIENDS).find((k) => FRIENDS[k] === d.seed); const r = d.r * (1 + Math.min(0.6, Math.log10(1 + d.w) * 0.25)); if (id === 'fugu') this.bubble(c, x, d.y, r); else { c.fillStyle = id === 'frog' ? '#8fdc62' : '#e7ab72'; c.strokeStyle = id === 'frog' ? '#4c8a34' : '#9a6238'; c.lineWidth = 2.6; c.beginPath(); c.arc(x, d.y, r, 0, 7); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(x - r * 0.3, d.y - r * 0.35, r * 0.28, 0, 7); c.fill(); if (id === 'kangaroo') { c.beginPath(); c.moveTo(x - r * 0.7, d.y - r * 0.2); c.quadraticCurveTo(x, d.y + r * 0.3, x + r * 0.7, d.y - r * 0.2); c.stroke(); } } }
    c.globalAlpha = 1;
  }
  drawMan(c, g) {
    const t = this.t; const a = g.aim ?? { x: 640, y: 330 }; const wx = X(a.x); let ang = Math.atan2(a.y - NOZZLE.y, Math.max(30, X(NOZZLE.x) - wx)); ang = clamp(ang, -1.25, 0.6);
    // せっけん箱の台と、水のタンク
    c.fillStyle = '#ffd7de'; c.strokeStyle = '#b06a80'; c.lineWidth = 3.4; c.beginPath(); c.roundRect(852, 386, 108, 38, 12); c.fill(); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3; c.beginPath(); c.roundRect(861, 393, 90, 22, 8); c.stroke(); c.fillStyle = '#c56f88'; c.font = '700 15px "UD Digi Kyokasho NK-B","UD デジタル 教科書体 NK-B","Yu Gothic UI",sans-serif'; c.textAlign = 'center'; c.fillText('SOAP', 906, 410);
    const f = clamp(g.water / g.tank, 0, 1); const [x, y, w, h] = [972, 286, 62, 136]; c.strokeStyle = '#7c5b48'; c.lineWidth = 7; c.beginPath(); c.moveTo(x + 6, y + h); c.lineTo(x + 6, y + h + 8); c.moveTo(x + w - 6, y + h); c.lineTo(x + w - 6, y + h + 8); c.stroke(); c.fillStyle = 'rgba(240,252,255,.72)'; c.beginPath(); c.roundRect(x, y, w, h, 14); c.fill(); c.save(); c.clip(); const ly = y + h - (h - 12) * f; c.fillStyle = f < 0.2 ? '#8fb7d8' : '#62c0e6'; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, ly); for (let i = 0; i <= 6; i++) c.lineTo(x + (i * w) / 6, ly + S(t * 3 + i * 1.4) * 2.4); c.lineTo(x + w, y + h); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x + 8, y + 8, 7, h - 20); c.restore(); c.strokeStyle = '#4f7f9c'; c.lineWidth = 3.6; c.beginPath(); c.roundRect(x, y, w, h, 14); c.stroke(); for (const q of [0.25, 0.5, 0.75]) { c.beginPath(); c.moveTo(x + w - 14, y + h * q); c.lineTo(x + w - 3, y + h * q); c.stroke(); } c.fillStyle = '#e8a23c'; c.strokeStyle = '#96602a'; c.lineWidth = 3; c.beginPath(); c.roundRect(x - 5, y - 9, w + 10, 15, 6); c.fill(); c.stroke();
    c.font = '700 25px "UD Digi Kyokasho NK-B","UD デジタル 教科書体 NK-B","Yu Gothic UI",sans-serif'; c.lineWidth = 6; c.strokeStyle = '#fffdf2'; c.strokeText(Math.ceil(g.water), x + w / 2, y + h * 0.6); c.fillStyle = '#2f5f86'; c.fillText(Math.ceil(g.water), x + w / 2, y + h * 0.6); c.font = '700 15px "UD Digi Kyokasho NK-B","UD デジタル 教科書体 NK-B","Yu Gothic UI",sans-serif'; c.lineWidth = 4; c.strokeText('秒ぶん', x + w / 2, y + h * 0.6 + 19); c.fillText('秒ぶん', x + w / 2, y + h * 0.6 + 19);
    c.save(); c.translate(MAN.x + (g.fire ? 1.5 + S(t * 50) : 0), MAN.y); c.scale(-MAN.k, MAN.k); const b = B(c); raccoon(b, { t, aim: ang, fire: g.fire }); drawEyes(c, b.eyes, { shut: g.sleep ? 1 : (t * 0.31) % 1 > 0.97 ? 1 : 0, happy: g.glad }); c.restore();
  }
  particles(c, dt) {
    const keep = [];
    for (const p of this.parts) { p.age += dt; if (p.age > p.life) continue; keep.push(p); p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const k = 1 - p.age / p.life; c.globalAlpha = Math.min(1, k * 1.6);
      if (p.kind === 'ring') { c.strokeStyle = '#fff'; c.lineWidth = 4 * k; c.beginPath(); c.arc(p.x, p.y, p.r * (1.9 - k), 0, 7); c.stroke(); } else if (p.kind === 'bubble') this.bubble(c, p.x, p.y, p.r); else if (p.kind === 'star') { c.save(); c.translate(p.x, p.y); c.rotate(p.spin + p.age * 4); c.fillStyle = p.col; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? p.r * 0.42 : p.r; c.lineTo(Math.cos(i * 0.785) * r, S(i * 0.785) * r); } c.fill(); c.restore(); } else { c.fillStyle = p.col; c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * (p.kind === 'mud' ? 0.8 : 1), 0, 0, 7); c.fill(); } }
    this.parts = keep; c.globalAlpha = 1;
  }
  numbers(c, dt) {
    const keep = []; c.textAlign = 'center'; c.lineJoin = 'round';
    for (const n of this.nums) { n.age += dt; if (n.age > 0.85) continue; keep.push(n); const s = clamp(17 + Math.log10(1 + n.v) * 5, 18, 54) * (n.weak ? 0.72 : 1) * Math.max(1, 0.62 / (this.v.k + 0.1)); const k = Math.min(1, n.age * 12); c.globalAlpha = Math.min(1, (0.85 - n.age) * 4); c.font = `800 ${s * (1.25 - 0.25 * k)}px "Arial Rounded MT Bold","UD Digi Kyokasho NK-B","Yu Gothic UI",sans-serif`; const y = n.y - n.age * 46; c.lineWidth = s * 0.24; c.strokeStyle = n.weak ? '#7a6a72' : '#fffdf4'; c.strokeText(big(n.v), n.x, y); c.fillStyle = n.weak ? '#e5d9d2' : n.v > 1e6 ? '#e8447a' : n.v > 1e4 ? '#f0812a' : '#2c86bd'; c.fillText(big(n.v), n.x, y); }
    this.nums = keep; c.globalAlpha = 1;
  }
}

// 仲間の顔の丸い絵（管・巣穴・用語集）。[真ん中 x, y, 半分の大きさ]
const FACE = { piglets: [12, -38, 31], fugu: [6, -46, 50], owl: [0, -58, 40], octopus: [8, -70, 50], hummingbird: [14, -24, 34], hedgehog: [8, -28, 42], flamingo: [14, -106, 31], squirrel: [8, -46, 33], parrot: [14, -54, 34], skunk: [20, -38, 33], bat: [2, -40, 40], elephant: [56, -84, 52], woodpecker: [12, -50, 34], turtle: [14, -36, 50], frog: [8, -38, 38], chameleon: [20, -42, 42], monkey: [2, -62, 34], sardines: [0, -2, 25], polarbear: [38, -104, 42], kangaroo: [20, -90, 42] };
const faces = new Map();
export function faceOf(id, mud = false, size = 128) {
  const key = `${id}${mud}${size}`; if (!faces.has(key)) { const v = mk(size, size); const c = v.getContext('2d'); const [x, y, h] = FACE[id]; const k = size / (h * 2); c.scale(k, k); c.translate(h - x, h - y); const b = B(c); DRAW[id](b, { t: 0.2, go: 0, open: true, i: 0, fly: 0.4 }); if (mud) { c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.93; c.fillStyle = toneOf(FRIENDS[id].trait)[0]; c.fillRect(-200, -300, 500, 500); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; } drawEyes(c, b.eyes); faces.set(key, v.toDataURL()); } return faces.get(key);
}
export { GIANT };
