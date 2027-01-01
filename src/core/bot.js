// 人のまねのボット。心臓部と同じ計算で遊ぶ。
import { FRIENDS, SKY, TRAITS } from './friends.js';
import { MOUNTAINS } from './mountains.js';
import { total } from './pipe.js';
import { HOLD, act, canPipe, isOver, newGame, present, settle, simFor, skyOf, slotsOf, helpers } from './game.js';
import { step } from './sim.js';
import { aimAt, guess, measure } from './guess.js';
import { rand } from './rng.js';

export function sprayBot(s, place, o) {
  const S = simFor(s, place); let n = 0; const late = []; const list = [];
  while (!S.over && S.water > (o.stop ?? 0) && n < 60 * 90) {
    if (n % 30 === 0) late.push(aimAt(S, o)); const a = late[Math.max(0, late.length - 1 - (o.late ?? 0))];
    for (let k = 0; k < HOLD; k++) { step(S, a, true); n++; }
    if (o.until?.(S, n)) break;
  }
  return settle(s, S);
}

const shown = (pipe) => { const t = total(pipe); return t.sum * t.rate; };

// 一番よい並べ方をさがす：1匹入れる・入れかえる・場所を変える、を良くなる間くり返す
export function tune(pipe, owned, slots, score, rounds = 6) {
  let best = pipe; let val = score(best);
  for (let r = 0; r < rounds; r++) {
    let next = null; const out = owned.filter((id) => !best.includes(id)); const tries = [];
    if (best.length < slots) for (const id of out) for (let i = 0; i <= best.length; i++) tries.push([...best.slice(0, i), id, ...best.slice(i)]);
    for (let i = 0; i < best.length; i++) { for (const id of out) tries.push(best.map((x, j) => (j === i ? id : x))); const q = best.filter((_, j) => j !== i); for (let j = 0; j <= q.length; j++) if (j !== i) tries.push([...q.slice(0, j), best[i], ...q.slice(j)]); tries.push(q); }
    for (const t of tries) { const v = score(t); if (v > val * 1.01) { val = v; next = t; } }
    if (!next) break; best = next;
  }
  return best;
}
const add = (s, id) => (s.pipe.length < slotsOf(s) ? [...s.pipe, id] : [...s.pipe.slice(1), id]);
const easiest = (s) => present(s).map((id) => [guess(s, id), id]).sort((a, b) => a[0] - b[0])[0][1];
const zoneNow = (s) => s.zones.findIndex((h) => h > 0);
const zoneBest = (s) => s.zones.map((h, i) => [h > 0 ? h / measure(s, s.pipe, 'mountain', i, 1) : 1e12, i]).sort((a, b) => a[0] - b[0])[0][1];

// いっぱいなら、左はし・右はしと入れかえてみて、画面の「1秒に落ちる量」が上がった時だけ残す
const trial = (s, id) => { if (s.pipe.length < slotsOf(s)) return [...s.pipe, id]; const z = zoneNow(s); const l = [s.pipe, [...s.pipe.slice(1), id], [...s.pipe.slice(0, -1), id], [id, ...s.pipe.slice(1)]]; return l.map((p) => [measure(s, p, 'mountain', z, 1.5), p]).sort((a, b) => b[0] - a[0])[0][1]; };
// 人：slip＝ねらいのずれ、fit(s, 場所, 所)＝洗う前の並べ方、go(s)＝行く所
export const PLAYERS = {
  まっすぐな人: { slip: 26, late: 1, join: trial },
  全部盛りの人: { slip: 26, late: 1, join: (s) => tune(s.pipe, s.friends, slotsOf(s), shown, 5) },
  '1種類だけの人': { slip: 26, late: 1, join: (s, id) => (s.pipe.length < 3 ? [...s.pipe, id] : s.pipe) },
  押すだけの人: { slip: 60, late: 3, join: (s, id) => (s.pipe.length < slotsOf(s) ? [...s.pipe, id] : s.pipe) },
  やり直す人: { slip: 18, late: 1, join: add, fit: (s, place, zone) => tune(s.pipe, s.friends, slotsOf(s), (p) => measure(s, p, place, zone), 4) },
  手がかりだけの人: { slip: 26, late: 1, join: add, fit: (s, place, zone) => tune(s.pipe, s.friends, slotsOf(s), (p) => measure(s, p, place, zone, 1.6), 1) },
  はじめての人: { slip: 40, late: 2, join: (s, id, r) => { const p = add(s, id); const i = Math.floor(r * p.length); return [...p.slice(0, -1).slice(0, i), id, ...p.slice(0, -1).slice(i)]; } },
};

// 表の外で測る人：画面の数を見ず、覚えた順番だけで並べる（強くする仲間は左、数をふやす仲間はその右、もどり管とためる仲間は右はし）。
// 入れるのは、次に洗う所のよごれに合う仲間（画面で光る）と、新しい仲間から。この人が間に合うなら、「数を探すだけのゲーム」ではない（手順20）
const LORE = ['turtle', 'flamingo', 'elephant', 'skunk', 'monkey', 'owl', 'polarbear', 'hedgehog', 'hummingbird', 'kangaroo', 'frog', 'fugu', 'piglets', 'octopus', 'parrot', 'chameleon', 'woodpecker', 'bat', 'sardines', 'squirrel'];
const SPLIT = ['octopus', 'piglets'];
PLAYERS['覚えた順の人'] = { slip: 26, late: 1, off: true, join: (s) => { const z = zoneNow(s); const t = z < 0 ? '' : MOUNTAINS[s.mountain].zones[z].trait; const pick = [...new Set([...SPLIT.filter((id) => s.friends.includes(id)), ...helpers({ ...s, pipe: [] }, t).reverse().slice(0, 3), ...[...s.friends].reverse()])].slice(0, slotsOf(s)); return LORE.filter((id) => pick.includes(id)); } };

export function playThrough(seed = 1, maxDays = 30, player = 'まっすぐな人', log = null, mountain = 0) {
  const P = PLAYERS[player]; let s = newGame(seed, mountain); const segs = []; let r = seed * 77; let u;
  const count = (k) => { const g = (segs[s.day - 1] ??= { name: `${s.day}日目`, turns: 0, actions: {} }); g.turns++; g.actions[k] = (g.actions[k] ?? 0) + 1; };
  let guard = 0;
  while (!isOver(s) && s.day <= maxDays && guard++ < 400) {
    const z = P.fit || player === '全部盛りの人' ? zoneBest(s) : zoneNow(s); let place = present(s).length ? easiest(s) : 'mountain';
    // 山の次の所が、いまの管で 15 秒以内に終わりそうなら山へ。子を1日2匹まで
    const dps = measure(s, s.pipe, 'mountain', z, 1.2);
    const washed = Object.entries(segs[s.day - 1]?.actions ?? {}).reduce((a, [k, v]) => a + (k.startsWith('子') ? v : 0), 0);
    if (s.friends.length && (s.zones[z] / dps < s.water * 1.1 || washed >= 3 || (washed && place !== 'mountain' && guess(s, place) > 12))) place = 'mountain';
    if (P.fit) { const p = P.fit(s, place, z); if (canPipe(s, p)) s = act(s, ['pipe', p]); }
    const before = s;
    s = sprayBot(s, place, { slip: P.slip, late: P.late, seed: s.seed + guard, zone: place === 'mountain' ? z : null });
    if (skyOf(s)) count(`天気：${SKY[skyOf(s)].name}`);
    count(place === 'mountain' ? `山：${TRAITS[MOUNTAINS[s.mountain].zones[z].trait].name}` : `子：${TRAITS[FRIENDS[place].trait].name}`);
    for (const id of s.pipe) if (!before.was?.includes(id)) count(`使う：${FRIENDS[id].fx}`);
    log?.(before, place, z, s);
    if (s.last.clean && place !== 'mountain') { [u, r] = rand(r); const p = P.join(s, place, u); if (canPipe(s, p)) s = act(s, ['pipe', p]); }
    if (s.water < 1) s = act(s, ['night']);
  }
  return { over: s.over, turns: s.day, pts: Math.round(s.stats.sum), friends: s.friends.length, zones: s.zones.filter((h) => h <= 0).length, segs, s };
}
