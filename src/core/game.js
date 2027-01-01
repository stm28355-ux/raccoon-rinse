// 1回の遊び（どろ山1つ）の決まり。純粋な関数：state を書き換えず、新しい state を返す。
// 1日＝タンク1杯（水 40 秒ぶん）。どの子を洗うか・山を洗うかは自由で、水が残っていれば続けて行ける。
// 手（input）：['pipe', [仲間…]]／['spray', 場所, コマの列]／['night']
import { rand } from './rng.js';
import { FRIENDS, IDS } from './friends.js';
import { MOUNTAINS } from './mountains.js';
import { leftOf, newSim, setPipe, step } from './sim.js';

export const SAVE_VERSION = 1;
export const TANK = 40;        // 1日の水（秒）
export const DAYS = 10;      // お祭りまでの日数（山ごとの days と同じ）
export const PRESENT = 6;      // いちどに来ている子の数
export const SEGMENT = '日';
export const segmentOf = (s) => s.day - 1;

// 来る順：だんだん手ごわくなるが、となりどうしは種で入れかわる
function order(seed) {
  let r; const l = IDS.map((id, i) => { [r, seed] = rand(seed); return [i + r * 4.5, id]; });
  const o = l.sort((a, b) => a[0] - b[0]).map((x) => x[1]); // 始めの2匹は決まっている：三つまた（すぐ分かる）と、あわ玉（芯になる）
  return ['piglets', 'fugu', ...o.filter((id) => id !== 'piglets' && id !== 'fugu')];
}
export function newGame(seed = 1, m = 0) {
  const mountain = m ?? 0;
  return { v: SAVE_VERSION, seed, mountain, day: 1, water: TANK, order: order(seed), friends: [], pipe: [], left: {}, zones: MOUNTAINS[mountain].zones.map((z) => z.hp), over: false, won: 0, sprays: 0, last: null, stats: { sum: 0, best: 0, pump: 0 } };
}
const like = (a, b) => b === null || (Array.isArray(b) ? Array.isArray(a) : typeof b === 'object' ? !!a && typeof a === 'object' && Object.keys(b).every((k) => k in a && like(a[k], b[k])) : typeof a === typeof b);
export const isSave = (o) => o?.v === SAVE_VERSION && like(o, newGame()) && !!MOUNTAINS[o.mountain] && o.zones.length === MOUNTAINS[o.mountain].zones.length && o.zones.every(Number.isFinite)
  && [...o.friends, ...o.pipe, ...o.order].every((id) => FRIENDS[id]) && o.order.length === IDS.length && Object.values(o.left).every((l) => Array.isArray(l) && l.every(Number.isFinite)) && (o.last === null || typeof o.last === 'object');

export const isOver = (s) => s.over;
export const zonesDone = (s) => s.zones.filter((h) => h <= 0).length;
export const slotsOf = (s) => 3 + zonesDone(s); // 管は、山の所を1つ洗い切るたびに1つのびる（仲間は余るので、どれを入れるかを選ぶ）
export const present = (s) => s.order.filter((id) => !s.friends.includes(id)).slice(0, PRESENT);
export const order20 = (s) => s.order;
// 天気：3日目から、種で決まる（同じ天気は続かない）。お祭りの後も続く
const SKIES = [null, 'rain', 'heat', 'soap', 'rain', 'heat', 'soap'];
export function skyOf(s, day = s.day) { let k = s.seed * 131 + s.mountain * 977 + 7; let u; let sky = null; for (let d = 3; d <= day; d++) { const l = SKIES.filter((x) => x !== sky); [u, k] = rand(k); sky = l[Math.floor(u * l.length)]; } return day < 3 ? null : sky; }
export const coming = (s) => s.order.filter((id) => !s.friends.includes(id)).slice(PRESENT, PRESENT + 2);
export const mountainLeft = (s) => s.zones.reduce((a, h) => a + Math.max(0, h), 0) / MOUNTAINS[s.mountain].zones.reduce((a, z) => a + z.hp, 0);
export const canPipe = (s, p) => Array.isArray(p) && p.length <= slotsOf(s) && new Set(p).size === p.length && p.every((id) => s.friends.includes(id));
export const canSpray = (s, place) => !s.over && s.water > 0.05 && (place === 'mountain' || present(s).includes(place));

// この場所の計算を始める（画面もボットも、ここから）
export const simFor = (s, place) => newSim({ place, pipe: s.pipe, water: s.water, seed: s.seed + s.sprays * 31, mountain: s.mountain, sky: skyOf(s), hp: place === 'mountain' ? s.zones : s.left[place] ?? null });
// 終わった計算を、1日の続きに書きもどす
export function settle(s, S) {
  const t = { ...s, pipe: [...S.pipe], water: Math.max(0, S.water < 0.05 ? 0 : S.water), sprays: s.sprays + 1, stats: { sum: s.stats.sum + S.sum, best: Math.max(s.stats.best, S.best), pump: Math.max(s.stats.pump, S.top ?? 0) } };
  const l = leftOf(S);
  t.last = { place: S.place, clean: false, zones: [], sum: S.sum };
  if (S.place === 'mountain') {
    t.last.zones = l.map((h, i) => (h <= 0 && s.zones[i] > 0 ? i : -1)).filter((i) => i >= 0);
    t.zones = l;
    if (l.every((h) => h <= 0)) { t.over = true; t.won = s.day; t.last.clean = true; }
  } else if (l.every((h) => h <= 0)) { t.friends = [...s.friends, S.place]; t.left = { ...s.left }; delete t.left[S.place]; t.last.clean = true; } else t.left = { ...s.left, [S.place]: l };
  return t;
}

// ねらう所は 8px ずつの番号。1コマ＝3/60秒ぶん。番号 0 は「押していない」
export const HOLD = 3;
export const encode = (x, y, fire) => (fire ? 1 + Math.max(0, Math.min(124, Math.round(x / 8))) + 125 * Math.max(0, Math.min(59, Math.round(y / 8))) : 0);
export const decode = (c) => (c ? { x: ((c - 1) % 125) * 8, y: Math.floor((c - 1) / 125) * 8 } : null);
export function replaySpray(s, place, list) {
  const S = simFor(s, place); let aim = { x: 640, y: 330 };
  for (let i = 0; i < list.length; i += 2) if (Array.isArray(list[i])) { if (canPipe(s, list[i])) setPipe(S, list[i]); } else for (let n = 0; n < list[i + 1]; n++) { const a = decode(list[i]); if (a) aim = a; for (let k = 0; k < HOLD; k++) step(S, aim, !!a); }
  return settle(s, S);
}

export function act(s, x) {
  if (!Array.isArray(x)) return s;
  const [k, a, b] = x;
  if (k === 'pipe') return canPipe(s, a) ? { ...s, pipe: [...a] } : s;
  if (k === 'spray') return canSpray(s, a) ? replaySpray(s, a, b) : s;
  if (k === 'night') return s.over ? s : { ...s, day: s.day + 1, water: TANK };
  return s;
}

// よごれに合う仲間（まだ管に入っていない物だけ）
const FIT = { sticky: ['flamingo', 'elephant', 'monkey', 'turtle', 'squirrel', 'kangaroo'], oil: ['skunk', 'fugu'], dry: ['piglets', 'octopus', 'hummingbird', 'parrot', 'sardines'] };
export const helpers = (s, weak) => (FIT[weak] ?? []).filter((id) => s.friends.includes(id) && !s.pipe.includes(id));
// 「今やること」：次にすることを1文で。want＝今の管で水が足りる所（画面が見込みから渡す）
export function nextTask(s, { reach = null, weak = null } = {}) {
  const left = MOUNTAINS[s.mountain].days - s.day;
  if (s.over) return { text: 'まるごと洗えた！', left: 0 };
  if (!s.friends.length) return { text: '子ぶたを押して、洗いに行こう', left };
  if (s.pipe.length < slotsOf(s) && s.friends.length > s.pipe.length) return { text: '仲間を引っぱって、管に入れよう', left };
  if (weak) { const on = helpers(s, weak).length ? '。光った子を管へ' : ''; return { text: { sticky: 'ねばねばには「強さ×」の仲間', oil: 'あぶらには「せっけん」か「あわ玉」', dry: 'かちかちには「つぶ×」の仲間' }[weak] + on, left }; }
  if (!present(s).length && reach == null) return { text: `のこりは、山の「${MOUNTAINS[s.mountain].zones.find((z, i) => s.zones[i] > 0).name}」だけ`, left };
  if (reach != null) return { text: `山の「${MOUNTAINS[s.mountain].zones[reach].name}」は、いまの水で落とせる`, left };
  return { text: '好きな子を洗って、仲間をふやそう', left };
}
