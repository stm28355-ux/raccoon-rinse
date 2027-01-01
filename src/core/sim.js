// 洗う所の計算。1/60秒ずつ、決まった幅で進む。画面・ボット・テスト・組み立て直しが、同じ計算を使う。
// 世界は 1000×480。地面は y=420。あらいぐまの筒先は (150, 330)。よごれた子は右から中ほどを動く。
import { BASE, START, flow, inside, pumpRate } from './pipe.js';
import { FRIENDS, SKY } from './friends.js';
import { MOUNTAINS } from './mountains.js';

export const W = 1000; export const H = 480; export const GROUND = 420;
export const NOZZLE = { x: 150, y: 330 };
export const DT = 1 / 60;
export const MAX_DROPS = 320;
const V = 900; const G = 420;

// よごれに当たった時の落ち方（1つぶの強さ per・何つぶ分 w）
export function rinse(b, per, w, st, sky = null) {
  const soapy = st.soap || b.foam > 0;
  if (st.soap) b.foam = 1.6;
  let k = 1; let weak = null;
  if (b.trait === 'sticky') { const a = b.armor * (st.hot ? 0.2 : 1) * (sky === 'heat' ? 0.3 : 1); const left = Math.max(per * 0.08, per - a); k = left / per; if (k < 0.45) weak = 'sticky'; }
  if (b.trait === 'oil') { k = soapy ? 1.2 : sky === 'soap' ? 0.6 : 0.08; if (!soapy && sky !== 'soap') weak = 'oil'; }
  if (b.trait === 'dry') { b.wet = Math.min(1, Math.max(sky === 'rain' ? 0.5 : 0, b.wet) + Math.min(0.25, w / 16)); k = 0.15 + 1.25 * b.wet; if (b.wet < 0.35) weak = 'dry'; }
  if (sky && SKY[sky].trait === b.trait) k *= 1.5;
  if (st.peck) { b.peck = Math.min(40, b.peck + Math.min(4, w)); k *= 1 + b.peck / 20; }
  if (b.cold > 0) k *= 1.6;
  if (st.frost) b.cold = 0.9;
  const dmg = per * w * k;
  const done = Math.min(b.hp, dmg);
  b.hp -= dmg; if (b.hp < b.max * 0.03) b.hp = 0; // 見えないほどの残りは、まとめて落とす
  b.weak = weak; b.quiet = 0;
  return { dmg, done, weak };
}

const rnd = (S) => { S.seed = (S.seed * 1664525 + 1013904223) >>> 0; return S.seed / 4294967296; };

// place：仲間の id か 'mountain'。hp：残り（続きから洗う時）。water：タンクの残り（秒）
export function newSim({ place, pipe, hp = null, water = 40, seed = 1, mountain = 0, scale = 1, sky = null }) {
  const S = { place, sky, pipe: [...pipe], t: 0, n: 0, water, seed: (seed * 7919 + 13) >>> 0, drops: [], foes: [], pump: 0, queue: [], ev: [], sum: 0, best: 0, one: 0, aim: { x: 640, y: 330 }, fire: false, over: null, hits: 0, rate: pumpRate(pipe), wall: place === 'mountain' };
  if (S.wall) {
    const m = MOUNTAINS[mountain];
    S.foes = m.zones.map((z, i) => ({ id: z.id, i, zone: true, trait: z.trait, armor: z.armor ?? 0, max: z.hp, hp: hp?.[i] ?? z.hp, foam: 0, wet: 0, peck: 0, cold: 0, quiet: 9, weak: null, els: z.els, x: z.els[0][0], y: z.els[0][1] }));
  } else if (place === 'board') {
    S.foes = [{ id: 'board', trait: 'mud', armor: 0, max: Infinity, hp: Infinity, foam: 0, wet: 0, peck: 0, cold: 0, quiet: 9, weak: null, cs: [[0, -60, 52]], x: 700, y: GROUND, mv: null }];
  } else {
    const f = FRIENDS[place]; const n = f.n ?? 1;
    for (let i = 0; i < n; i++) {
      const max = (f.hp * scale) / n;
      S.foes.push({ id: place, i, trait: f.trait, armor: f.trait === 'sticky' ? armorOf(f.hp * scale) : 0, max, hp: hp?.[i] ?? max, foam: 0, wet: 0, peck: 0, cold: 0, quiet: 9, weak: null, cs: f.body, x: 640 + i * 60, y: GROUND, vx: 0, vy: 0, mv: f.move, ph: rnd(S) * 6, dir: i % 2 ? 1 : -1, open: true, clock: 0, gx: 640, gy: 300, seen: 1 });
    }
  }
  return S;
}
// ねばねばの厚さ：つぶの強さが、これを大きくこえないと落ちにくい
export const armorOf = (hp) => Math.round(Math.pow(hp, 0.5) * 0.5);

// 動き方。決まった道すじ＋種つきの乱数
function move(S, b) {
  if (!b.mv) return;
  const k = b.cold > 0 ? 0.25 : 1; const dt = DT * k; b.clock += dt; const t = b.clock + b.ph;
  const walk = (v, lo = 380, hi = 930) => { b.x += b.dir * v * dt; if (b.x < lo) b.dir = 1; if (b.x > hi) b.dir = -1; };
  const glideTo = (v, next, yl, yh) => { const dx = b.gx - b.x; const dy = b.gy - b.y; const d = Math.hypot(dx, dy); if (d < 14) { b.gx = 400 + rnd(S) * 520; b.gy = yl + rnd(S) * (yh - yl); b.rest = next; } else if (b.rest > 0) b.rest -= dt; else { b.x += (dx / d) * Math.min(d, v * dt); b.y += (dy / d) * Math.min(d, v * dt); b.dir = Math.sign(dx) || b.dir; } };
  if (b.mv === 'run') { walk(150 + 40 * Math.sin(t * 0.9)); b.y = GROUND - Math.abs(Math.sin(t * 7)) * 12; }
  else if (b.mv === 'glide') glideTo(190, 1.3, 150, 330);
  else if (b.mv === 'dart') glideTo(520, 0.75, 130, 360);
  else if (b.mv === 'flit') { glideTo(330, 0.25, 110, 330); b.y += Math.sin(t * 9) * 1.6; }
  else if (b.mv === 'puff') { walk(38, 470, 880); b.y = 300 + Math.sin(t * 0.8) * 85; b.big = 1 + 0.35 * Math.max(0, Math.sin(t * 1.1)); }
  else if (b.mv === 'sway') { walk(70); b.y = GROUND - Math.abs(Math.sin(t * 2)) * 6; }
  else if (b.mv === 'big') walk(34, 560, 840);
  else if (b.mv === 'hop') { if (b.y >= GROUND && b.vy >= 0) { b.y = GROUND; b.vy = 0; b.rest = (b.rest ?? 0) - dt; if (b.rest <= 0) { b.vy = -430 - rnd(S) * 170; b.rest = 0.35 + rnd(S) * 0.5; if (b.x < 460) b.dir = 1; else if (b.x > 860) b.dir = -1; else if (rnd(S) < 0.4) b.dir *= -1; } } else { b.vy += 900 * dt; b.y += b.vy * dt; b.x += b.dir * 190 * dt; } }
  else if (b.mv === 'curl' || b.mv === 'shell') { const c = (b.clock % 4.6); b.open = c < 2.9 || b.cold > 0; if (b.open) walk(b.mv === 'curl' ? 95 : 40, 460, 880); else if (b.mv === 'curl') walk(260, 420, 920); }
  else if (b.mv === 'brolly') { b.open = b.clock % 5 > 2.7 || b.cold > 0; walk(26, 600, 860); }
  else if (b.mv === 'hide') { const c = b.clock % 4.2; b.open = c < 2.6; if (b.open) walk(210, 460, 900); }
  else if (b.mv === 'trunk') { b.x = 780; const c = b.clock % 6; b.y = 330 + Math.sin(t * 0.9) * 90; b.dir = -1; b.open = c < 4; }
  else if (b.mv === 'fade') { walk(64, 440, 900); b.seen = b.quiet < 1.2 ? 1 : Math.max(0.12, Math.min(1, 1.2 - ((b.clock % 5) / 5) * 1.6)); }
  else if (b.mv === 'school') { const a = S.t * 0.8; const cx = 680 + Math.sin(a * 0.9) * 190; const cy = 270 + Math.sin(a * 1.7) * 100; const r = 26 + (b.i % 3) * 20; const q = b.i * 2.4 + S.t * 1.6; const tx = cx + Math.cos(q) * r * 1.5; const ty = cy + Math.sin(q) * r; b.dir = tx > b.x ? 1 : -1; b.x += (tx - b.x) * 0.12 * k; b.y += (ty - b.y) * 0.12 * k; }
}

// 当たる所：かさ（左と上をおおう）・こうら（閉じている間）・木のうろに隠れている間
const covered = (b) => !b.open && (b.mv === 'hide' || b.mv === 'trunk');
const shelled = (b) => !b.open && (b.mv === 'shell' || b.mv === 'curl');
export const brolly = (b) => b.mv === 'brolly' && !b.open;
const inEl = (e, x, y) => { const dx = (x - e[0]) / e[2]; const dy = (y - e[1]) / (e[3] ?? e[2]); return dx * dx + dy * dy <= 1; };
export const zoneAt = (S, x, y) => S.foes.findLast((b) => b.els.some((e) => inEl(e, x, y)));

function touch(S, d) {
  for (const b of S.foes) {
    if (b.hp <= 0 || covered(b)) continue;
    if (brolly(b)) { // かさ：体の左 70・上 150 の丸い屋根
      const dx = d.x - (b.x - 8); const dy = d.y - (b.y - 100); const r = Math.hypot(dx, dy);
      if (r < 92 && r > 70 && dx < 52 && dy < 62 && (d.vx > 0 || d.vy > 0)) return { b, wall: true };
    }
    const g = b.big ?? 1;
    for (const [x, y, r] of b.cs) { const dx = d.x - (b.x + x * (b.dir ?? 1)); const dy = d.y - (b.y + y * g); const R = r * g + d.r; if (dx * dx + dy * dy < R * R) return { b, wall: false }; }
  }
  return null;
}

// 1本の流れから、つぶを出す。満員に近い時は、数をへらして重さに足す（合計は同じ）
function emit(S, o, x, y, ang) {
  const { st, seed, rest } = o; let dirs = st.d; let w = st.w;
  const have = S.drops.length + (S.wait ?? 0); // まだ動かしていないつぶも数える
  const room = Math.max(1, Math.floor((MAX_DROPS - have) * (seed ? 0.5 : 0.34)));
  if (dirs.length > room) { const all = dirs.length; dirs = Array.from({ length: room }, (_, i) => dirs[Math.floor((i * all) / room)]); w *= all / room; }
  if (have >= MAX_DROPS * 1.25) return;
  const sh = seed?.seed; const v = sh?.v ?? V;
  for (const a of dirs) {
    const q = ang + a; const far = S.wall ? (o.reach ?? 110) : 0;
    S.drops.push({ x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, g: S.wall ? 0 : sh?.g ?? G, r: (sh?.r ?? 5) * Math.sqrt(st.size), w, st, seed, rest, pipe: o.pipe, life: sh?.life ?? 1.1, left: sh?.bounce ?? 0, age: 0, far, went: 0, pierce: st.pierce, last: -9, at: o.at, in: o.in ?? 0 });
  }
  S.ev.push({ k: 'out', n: dirs.length * w, seed: !!seed, x, y });
}
function run(S, i, st, used, x, y, ang, extra, pipe = S.pipe) {
  flow(pipe, i, st, used, (o) => { const q = { ...o, ...extra, pipe }; if (o.st.dl > 0) S.queue.push({ t: S.t + o.st.dl, o: q, x, y, ang, from: extra?.from }); else emit(S, q, x, y, ang); });
}

// はじける：近くのよごれた子へ向けて、残りを全部出す
function burst(S, d) {
  S.ev.push({ k: 'pop', x: d.x, y: d.y, r: d.r, w: d.w });
  let ang = Math.atan2(d.vy, d.vx); let bd = 1e9;
  if (S.wall) { const e = nearZone(S, d.x, d.y); if (e) ang = Math.atan2(e[1] - d.y, e[0] - d.x); } else for (const b of S.foes) { if (b.hp <= 0 || covered(b)) continue; const [ox, oy] = b.cs[0]; const q = Math.hypot(b.x + ox - d.x, b.y + oy - d.y); if (q < bd && q < 420) { bd = q; ang = Math.atan2(b.y + oy - d.y, b.x + ox - d.x); } }
  const st = { ...inside(d.st, d.rest), w: d.w };
  run(S, d.rest.i, st, d.rest.used, d.x, d.y, ang, { reach: 26 + (S.n % 5) * 14, in: d.in + 1 }, d.pipe);
}

function wash(S, b, d) {
  const per = BASE * d.st.p;
  if (shelled(b)) { S.ev.push({ k: 'block', x: d.x, y: d.y }); return; }
  const r = rinse(b, per, d.w, d.st, S.sky);
  S.sum += r.done; S.one += r.dmg; S.hits += d.w; S.best = Math.max(S.best, r.dmg);
  S.ev.push({ k: 'hit', b, x: d.x, y: d.y, v: r.dmg, done: r.done, weak: r.weak, w: d.w, soap: d.st.soap, hot: d.st.hot, frost: d.st.frost, size: d.r });
  if (b.hp <= 0 && !b.clean) { b.clean = true; b.hp = 0; S.ev.push({ k: 'clean', b, x: b.x, y: b.y }); }
}

// 1コマ進める。aim：ねらう所、fire：押しているか
export function step(S, aim, fire) {
  S.ev.length = 0;
  if (S.over) return S;
  S.aim = aim; S.fire = fire; S.t += DT; S.n++;
  for (const b of S.foes) {
    b.foam = Math.max(0, b.foam - DT); b.cold = Math.max(0, b.cold - DT); b.quiet += DT;
    b.wet = Math.max(0, b.wet - DT * 0.25); if (b.quiet > 0.5) b.peck = Math.max(0, b.peck - DT * 30);
    if (!b.zone) move(S, b);
  }
  const dxa = aim.x - NOZZLE.x; const dya = aim.y - NOZZLE.y; const dist = Math.max(40, Math.hypot(dxa, dya));
  if (fire && S.water > 0) {
    S.water -= DT; S.pump += DT * S.rate;
    while (S.pump >= 1) {
      S.pump -= 1; S.ev.push({ k: 'pump' });
      // 遠いほど少し上へ向ける（人は「指した所へ飛ぶ」と思う）
      const fly = dist / V; const up = S.wall ? 0 : 0.5 * G * fly * fly;
      const ang = Math.atan2(dya - up, dxa);
      run(S, 0, START(), [], NOZZLE.x, NOZZLE.y, ang, { reach: dist, from: 'nozzle' });
    }
    if (S.water <= 0) S.water = 0;
  }
  if (S.queue.length) { const due = S.queue.filter((q) => q.t <= S.t); if (due.length) { S.queue = S.queue.filter((q) => q.t > S.t); for (const q of due) emit(S, q.o, q.x, q.y, q.ang); } }
  const keep = [];
  const L = S.drops; S.drops = keep; // はじけて出た分は keep に足される
  S.wait = L.length;
  for (const d of L) {
    S.wait--; d.age += DT;
    if (d.st.homing && !S.wall && d.age > 0.05) steer(S, d);
    d.vy += d.g * DT; d.x += d.vx * DT; d.y += d.vy * DT; d.went += Math.hypot(d.vx, d.vy) * DT;
    if (S.wall) { if (wallHit(S, d)) keep.push(d); continue; }
    let gone = d.age > d.life || d.x < -40 || d.x > W + 60 || d.y < -260;
    let pop = gone && d.rest && d.age > d.life;
    if (!gone && S.n - d.last > 4) {
      const h = touch(S, d);
      if (h) {
        if (h.wall) { S.ev.push({ k: 'block', x: d.x, y: d.y }); pop = !!d.rest; gone = true; if (d.left > 1) { d.left--; d.vx *= -0.5; d.vy = -Math.abs(d.vy) * 0.7 - 120; burst(S, d); gone = false; pop = false; d.last = S.n + 4; } } else {
          wash(S, h.b, d); d.last = S.n;
          if (d.left > 1) { d.left--; burst(S, d); d.vx = -d.vx * 0.35; d.vy = -360; d.last = S.n + 6; } else if (d.pierce > 1) d.pierce--; else { gone = true; pop = !!d.rest; }
        }
      }
    }
    if (!gone && d.y > GROUND) { if (d.left > 1) { d.left--; d.y = GROUND - 1; d.vy = -Math.abs(d.vy) * 0.72; burst(S, d); } else { gone = true; pop = !!d.rest; S.ev.push({ k: 'land', x: d.x, w: d.w, rest: !!d.rest }); } }
    if (pop) burst(S, d);
    if (!gone) keep.push(d);
  }
  if (S.place !== 'board') {
    const won = S.foes.every((b) => b.hp <= 0);
    if (won) S.over = 'clean'; else if (S.water <= 0 && !S.drops.length && !S.queue.length) S.over = 'dry';
  }
  return S;
}

function steer(S, d) {
  let bx = 0; let by = 0; let bd = 1e9;
  for (const b of S.foes) { if (b.hp <= 0 || covered(b)) continue; const [ox, oy] = b.cs[0]; const q = Math.hypot(b.x + ox - d.x, b.y + oy - d.y); if (q < bd) { bd = q; bx = b.x + ox; by = b.y + oy; } }
  if (bd > 460) return;
  const sp = Math.hypot(d.vx, d.vy); const a = Math.atan2(d.vy, d.vx); let q = Math.atan2(by - d.y, bx - d.x) - a;
  q = Math.atan2(Math.sin(q), Math.cos(q)); const turn = Math.max(-9 * DT, Math.min(9 * DT, q)) * (sp / 700) * 1.6;
  d.vx = Math.cos(a + turn) * sp; d.vy = Math.sin(a + turn) * sp; d.g = 0;
}

// 山：水は「ねらった遠さ」まで飛んで、そこにある所をぬらす
function wallHit(S, d) {
  if (d.went < d.far) return d.age < 3;
  const b = zoneAt(S, d.x, d.y);
  if (d.st.homing && !(b && b.hp > 0) && !d.turned) { const e = nearZone(S, d.x, d.y); if (e) { const q = Math.hypot(e[0] - d.x, e[1] - d.y); const v = Math.hypot(d.vx, d.vy); d.turned = true; d.vx = ((e[0] - d.x) / q) * v; d.vy = ((e[1] - d.y) / q) * v; d.far = d.went + q * 0.8; return true; } }
  if (b && b.hp > 0) wash(S, b, d); else S.ev.push({ k: 'splash', x: d.x, y: d.y });
  if (d.left > 1) { d.left--; burst(S, d); d.far += 60; return true; }
  if (d.pierce > 1) { d.pierce--; d.far += 34; return true; }
  if (d.rest) burst(S, d);
  return false;
}

// いちばん近い、まだよごれている所の真ん中。今いる所がよごれていれば、その所
function nearZone(S, x, y) {
  const on = zoneAt(S, x, y); let best = null; let bd = 1e9;
  for (const b of on && on.hp > 0 ? [on] : S.foes) { if (b.hp <= 0) continue; for (const e of b.els) { const q = Math.hypot(e[0] - x, e[1] - y); if (q > 6 && q < bd) { bd = q; best = e; } } }
  return best;
}

// 洗っている途中で、管をならべ直す（もう飛んでいる玉は、前の管のまま）
export function setPipe(S, pipe) { S.pipe = [...pipe]; S.rate = pumpRate(pipe); }
// 残り（仲間ごと・山の所ごと）
export const leftOf = (S) => S.foes.map((b) => Math.max(0, b.hp));
