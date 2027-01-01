// 見込み：いまの管で、どれだけ落ちるか（短い時間だけ、本当の相手で打ってみる）。画面とボットが同じ物を使う
import { FRIENDS } from './friends.js';
import { NOZZLE, newSim, step } from './sim.js';
import { rand } from './rng.js';
import { skyOf } from './game.js';

// ねらい方：よごれた所の真ん中を追う。slip はねらいのずれ（人の手）、late はおくれ
export function aimAt(S, o) {
  const l = S.foes.filter((b) => b.hp > 0);
  if (!l.length) return { x: 640, y: 330 };
  let b = l.find((f) => f === o.keep) ?? l.reduce((a, f) => (Math.hypot(f.x - NOZZLE.x, f.y - NOZZLE.y) < Math.hypot(a.x - NOZZLE.x, a.y - NOZZLE.y) ? f : a));
  if (S.wall && o.zone != null && S.foes[o.zone].hp > 0) b = S.foes[o.zone];
  o.keep = b;
  const [x, y] = b.zone ? [b.els[0][0], b.els[0][1]] : [b.x + b.cs[0][0] * (b.dir ?? 1), b.y + b.cs[0][1]];
  let r1; let r2; [r1, o.seed] = rand(o.seed); [r2, o.seed] = rand(o.seed);
  return { x: x + (r1 - 0.5) * 2 * o.slip, y: y + (r2 - 0.5) * 2 * o.slip };
}
// 管の良さを、短く打って測る（本当の相手で、体力を限りなくして）。掃除される量／秒
export function measure(s, pipe, place, zone = null, sec = 2.4) {
  const S = newSim({ place, pipe, water: 99, seed: 5, mountain: s.mountain, sky: skyOf(s) });
  for (const b of S.foes) { b.hp = zone != null && b.i !== zone ? 0 : 1e15; if (b.hp === 0) b.clean = true; }
  const o = { slip: 10, seed: 3, zone }; let sum = 0; let t0 = -1; // 玉は着くまでに間があるので、初めて当たった時から数える
  for (let n = 0; n < (t0 < 0 ? 150 : t0 + sec * 60); n++) { if (n % 24 === 0) o.a = aimAt(S, o); step(S, o.a, true); for (const e of S.ev) if (e.k === 'hit') { if (t0 < 0) t0 = n; sum += e.v; } }
  return sum / sec;
}
// 画面にも出す見込み：いまの管で洗い切るまでの秒
export const guess = (s, id, sec = 1.6) => (s.left[id] ?? [FRIENDS[id].hp]).reduce((a, x) => a + x, 0) / Math.max(0.01, measure(s, s.pipe, id, null, sec));
