// 管の決まり：水は左はしから順に仲間を通り、右はしの口から水が出る。どの仲間も「右にある物ぜんぶ」に効く。
// 流れ st：d＝つぶの向き（元の向きからの角度）、w＝1つぶが何つぶ分か、p＝強さの倍、n＝通ってきた仲間の数、ほかは印。
import { FRIENDS } from './friends.js';

export const BASE = 50;       // 口から出る水1つぶの強さ
export const PUMP = 0.2;      // ポンプ1回の間（秒）
export const MAX_DIR = 24;    // 1度に出す向きの数の上限。こえた分は、1つぶの重さ w に足す
const MAX_STEP = 90;          // まわり続けないための歯止め

export const START = () => ({ d: [0], w: 1, p: 1, n: 0, size: 1, dl: 0, soap: false, hot: false, frost: false, homing: false, pierce: 0, peck: false });
export const countOf = (st) => st.d.length * st.w;

function fan(st, angs) {
  let d = []; for (const a of st.d) for (const b of angs) d.push(a + b);
  let w = st.w;
  if (d.length > MAX_DIR) { const all = d.length; d = Array.from({ length: MAX_DIR }, (_, i) => d[Math.floor((i * all) / MAX_DIR)]); w *= all / MAX_DIR; }
  return { ...st, d, w };
}

// 管の i 番目が、本当にする事（カメレオンは左どなりの物になる）
export const actualAt = (pipe, i) => { const f = FRIENDS[pipe[i]]; if (f?.kind !== 'copy') return f; const l = FRIENDS[pipe[i - 1]]; return l && l.kind !== 'copy' ? l : null; };

// 仲間1匹を通った後の流れ
export function pass(st, f, right) {
  let t = { ...st, n: st.n + 1 };
  let p = f.p;
  if (f.single) p *= countOf(st) <= 1.001 ? f.single : 1;
  if (f.crowd) p *= 1 + f.crowd * Math.log2(Math.max(1, countOf(st)));
  if (f.perPass) p *= 1 + f.perPass * st.n;
  if (f.perRight) p *= 1 + f.perRight * right;
  t.p *= p;
  if (f.size) t.size *= f.size;
  if (f.fan) t = fan(t, f.fan);
  for (const k of ['soap', 'hot', 'frost', 'homing', 'peck']) if (f[k]) t[k] = true;
  if (f.pierce) t.pierce = Math.min(6, t.pierce + f.pierce);
  return t;
}

// i 番目から流す。out(玉)：{ st, seed: 玉の形, rest: { i, used } | null, at: 仲間の番号 }
export function flow(pipe, i, st, used, out, steps = { n: 0 }) {
  for (; i < pipe.length; i++) {
    if (++steps.n > MAX_STEP) break;
    const f = actualAt(pipe, i);
    if (!f) continue;
    if (f.kind === 'turn') {
      if (used.includes(i)) continue;
      used = [...used, i]; st = { ...st, n: st.n + 1, p: 1 }; i = -1; continue;
    }
    if (f.kind === 'echo') {
      st = { ...st, n: st.n + 1 };
      flow(pipe, i + 1, { ...st, dl: st.dl + 0.09 }, used, out, steps);
      continue;
    }
    if (f.kind === 'seed') {
      const t = pass(st, { ...f, soap: false, p: 1 }, pipe.length - 1 - i);
      out({ st: { ...t, soap: t.soap || !!f.soap }, seed: f, rest: { i: i + 1, used, p: f.p, soap: !!f.soap }, at: i });
      return;
    }
    st = pass(st, f, pipe.length - 1 - i);
  }
  out({ st, seed: null, rest: null, at: pipe.length });
}

// ポンプの速さ（1秒に何回）。同じ仲間は何度通っても1回だけ数える
export function pumpRate(pipe) {
  let k = 1;
  pipe.forEach((_, i) => { const f = actualAt(pipe, i); if (f?.pump) k *= f.pump; });
  return k / PUMP;
}

// 玉がはじけた後の流れの始まり：つぶは1本にもどり、強さと重さは引きつぐ
export const inside = (st, rest) => ({ ...st, d: [0], dl: 0, p: st.p * rest.p, soap: st.soap || rest.soap });

// 管の見取り図：仲間を1匹通るごとの「つぶの数」と「1つぶの強さ」。画面の管の上に出す（1回めに左から通った時の数）
export function read(pipe) {
  let st = START(); const out = [];
  for (let i = 0; i < pipe.length; i++) {
    const f = actualAt(pipe, i); const before = { n: countOf(st), p: st.p };
    if (f) {
      if (f.kind === 'mod') st = pass(st, f, pipe.length - 1 - i);
      else if (f.kind === 'echo') st = { ...st, w: st.w * 2, n: st.n + 1 };
      else if (f.kind === 'seed') st = { ...pass(st, { ...f, p: 1 }, 0), p: st.p * f.p };
      else st = { ...st, n: st.n + 1 };
    }
    const now = { n: countOf(st), p: st.p };
    out.push({ n: now.n, p: now.p, dn: now.n / before.n, dp: now.p / before.p });
  }
  return out;
}

// 1回のポンプで出る水の合計（どこかに全部当たった時）。管の強さの目安
export function total(pipe) {
  let sum = 0; let drops = 0; const q = [];
  flow(pipe, 0, START(), [], (o) => q.push(o));
  for (let k = 0; k < q.length && k < 600; k++) {
    const { st, rest, seed } = q[k]; const n = countOf(st);
    const times = seed?.seed.bounce ?? 1;
    sum += BASE * st.p * n * (st.pierce || 1); drops += n;
    if (rest) flow(pipe, rest.i, { ...inside(st, rest), w: n * times }, rest.used, (o) => q.push(o));
  }
  return { sum, drops, per: sum / Math.max(1, drops), rate: pumpRate(pipe) };
}
