import test from 'node:test';
import assert from 'node:assert/strict';
import { TANK, act, canPipe, canSpray, decode, encode, isSave, newGame, nextTask, present, segmentOf, slotsOf } from '../src/core/game.js';
import { FRIENDS, IDS } from '../src/core/friends.js';
import { MOUNTAINS } from '../src/core/mountains.js';
import { MAX_DIR, countOf, flow, pass, pumpRate, read, START } from '../src/core/pipe.js';
import { MAX_DROPS, newSim, setPipe, step } from '../src/core/sim.js';
import { aimAt } from '../src/core/guess.js';
import { playThrough } from '../src/core/bot.js';

// ねらいを番号にして、1匹を洗う手を作る（画面と同じ形）
export function washInput(s, place, sec = 30, pipe = null) {
  const list = []; const S = newSim({ place, pipe: s.pipe, water: s.water, seed: s.seed + s.sprays * 31, mountain: s.mountain, hp: place === 'mountain' ? s.zones : s.left[place] ?? null }); const o = { slip: 8, seed: 5 };
  for (let n = 0; n < sec * 20 && !S.over; n++) { if (pipe && n === 20) { setPipe(S, pipe); list.push(pipe, 1); } const a = aimAt(S, o); const c = encode(a.x, a.y, S.water > 0); list.push(c, 1); const q = decode(c); for (let k = 0; k < 3; k++) step(S, q ?? a, !!q); }
  return ['spray', place, list];
}

test('act は state を書き換えず、新しい state を返す', () => {
  const s = newGame(1); const copy = JSON.stringify(s); const t = act(s, washInput(s, 'piglets'));
  assert.equal(JSON.stringify(s), copy); assert.notEqual(s, t); assert.deepEqual(t.friends, ['piglets']); assert.ok(t.water < TANK);
});

test('同じ種・同じ手なら同じ結果', () => {
  const s = newGame(4); const x = washInput(s, 'fugu'); assert.deepEqual(act(s, x), act(s, x));
  assert.deepEqual(playThrough(7, 3), playThrough(7, 3));
});

test('できない手は、state をそのまま返す', () => {
  const s = newGame(1);
  for (const x of ['none', ['none'], ['pipe', ['piglets']], ['pipe', 'x'], ['spray', 'kangaroo', [1, 5]], null]) assert.equal(act(s, x), s, JSON.stringify(x));
  assert.equal(canPipe({ ...s, friends: ['piglets'] }, ['piglets', 'piglets']), false); assert.equal(canSpray({ ...s, water: 0 }, 'mountain'), false);
});

test('洗った分は、途中でやめても、夜をこえても残る', () => {
  let s = newGame(1); s = act(s, washInput(s, 'fugu', 3)); assert.ok(s.left.fugu[0] < FRIENDS.fugu.hp && s.left.fugu[0] > 0); const l = s.left.fugu[0];
  s = act(s, ['night']); assert.equal(s.water, TANK); assert.equal(s.left.fugu[0], l); assert.equal(s.day, 2); assert.equal(segmentOf(s), 1);
});

test('洗っている途中の管の直しも、手に残る', () => {
  const s = { ...newGame(1), friends: ['piglets', 'owl'], pipe: ['owl'] }; const t = act(s, washInput(s, 'octopus', 4, ['owl', 'piglets'])); assert.deepEqual(t.pipe, ['owl', 'piglets']);
});

test('山の所を洗い切ると、管が1つのびる。全部で終わり', () => {
  const s = { ...newGame(1), zones: [1, 6000, 50000, 400000, 2500000, 20000000] }; const t = act(s, ['spray', 'mountain', [encode(1000 - 568, 350, true), 40]]);
  assert.equal(t.zones[0], 0); assert.equal(slotsOf(t), slotsOf(s) + 1);
  const e = act({ ...s, zones: [1, 0, 0, 0, 0, 0] }, ['spray', 'mountain', [encode(1000 - 568, 350, true), 40]]); assert.equal(e.over, true); assert.equal(e.won, 1); assert.equal(act(e, ['night']), e);
});

test('管の決まり：右にある物ぜんぶに効く。向きの数は上限まで、こえた分は重さに', () => {
  const out = (p) => { const l = []; flow(p, 0, START(), [], (o) => l.push(o)); return l; };
  assert.equal(countOf(out(['piglets'])[0].st), 3); assert.ok(Math.abs(countOf(out(['piglets', 'octopus', 'chameleon'])[0].st) - 192) < 1e-6); assert.ok(out(['piglets', 'octopus', 'chameleon'])[0].st.d.length <= MAX_DIR);
  assert.equal(out(['parrot']).length, 2); assert.equal(out(['piglets', 'bat'])[0].st.d.length, 9); assert.equal(out(['fugu', 'octopus'])[0].rest.i, 1);
  assert.ok(pass(START(), FRIENDS.flamingo, 0).p > 2.9); assert.ok(Math.abs(pass(out(['piglets'])[0].st, FRIENDS.flamingo, 0).p - 0.75) < 1e-9); assert.equal(pumpRate(['hummingbird', 'chameleon']), 5 * 1.5 * 1.5);
  assert.equal(read(['piglets', 'fugu']).length, 2);
});

test('どんな並べ方でも、止まらず、つぶが上限をこえない', () => {
  let q = 7; const r = () => ((q = (q * 48271) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) { const p = [...IDS].sort(() => r() - 0.5).slice(0, 10); const S = newSim({ place: i % 2 ? 'mountain' : IDS[i % 20], pipe: p, water: 9, mountain: i % 3 }); const o = { slip: 20, seed: i + 1 }; for (const b of S.foes) b.hp = 1e15; for (let n = 0; n < 100; n++) { step(S, aimAt(S, o), true); assert.ok(S.drops.length <= MAX_DROPS * 1.3, `${p} ${S.drops.length}`); assert.ok(S.foes.every((b) => Number.isFinite(b.x) && Number.isFinite(b.hp))); } }
});

test('通しのボットが止まらずに進み、区切りごとに数えられる', () => {
  for (const seed of [1, 2]) { const r = playThrough(seed, 12, '手がかりだけの人'); assert.ok(r.over || r.turns >= 12, `種 ${seed}`); assert.ok(r.friends > 6); assert.ok(r.segs.every((g) => g.turns > 0)); }
});

test('今やること：いつも1文が出る。子がいなければ、山の残りを言う', () => {
  for (let m = 0; m < MOUNTAINS.length; m++) { const s = newGame(1, m); assert.ok(nextTask(s).text); assert.match(nextTask({ ...s, friends: [...IDS], pipe: IDS.slice(0, 10) }).text, /のこりは、山/); assert.equal(present({ ...s, friends: [...IDS] }).length, 0); }
});

test('保存の形の見張り：遊んだ物は通し、欄が欠けた物は断る', () => {
  const s = act(newGame(1), washInput(newGame(1), 'fugu', 3));
  assert.ok(isSave(newGame(1)) && isSave(newGame(9, 2)) && isSave(JSON.parse(JSON.stringify(s))));
  for (const k of Object.keys(s)) { const c = structuredClone(s); delete c[k]; assert.ok(!isSave(c), k); }
  assert.ok(!isSave(null) && !isSave({ v: s.v }) && !isSave({ ...s, pipe: ['cat'] }) && !isSave({ ...s, zones: [1] }));
});
