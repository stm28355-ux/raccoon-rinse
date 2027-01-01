// 遊んだ回の記録：種と手から、画面で遊んだのと同じ形に組み立て直せるか。使っていない仕組みを数えられるか。
import test from 'node:test';
import assert from 'node:assert/strict';
import { act, newGame } from '../src/core/game.js';
import { washInput } from './core.test.js';
import { digest, inputs, newRun, push, rebuild } from '../src/core/replay.js';
import { FEATURES, nudge, unused, watch } from '../src/core/features.js';
import { read } from '../tools/replay.mjs';

const play = (seed, list, s = newGame(seed), run = newRun({ seed })) => { for (const x of list) { s = act(s, x); push(run, x); } run.end = digest(s); return { s, run }; };
// 洗う・管に入れる・途中で直す・夜、をまぜた手の並び
const mixed = (() => { let s = newGame(1); const l = []; const go = (x) => { l.push(x); s = act(s, x); }; go(washInput(s, 'piglets')); go(['pipe', ['piglets']]); go(washInput(s, 'fugu')); go(['pipe', ['fugu', 'piglets']]); go(washInput(s, 'mountain', 4)); go(['night']); go(washInput(s, s.order[2], 20, ['piglets', 'fugu'])); go(['night']); go(['night']); return l; })();

test('種と手から、同じ形に組み立て直せる（文字列にして戻しても）', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const { s, run } = play(seed, mixed);
    const back = JSON.parse(JSON.stringify(run));
    assert.deepEqual(rebuild(back, { start: newGame, step: act }), s);
    assert.equal(read(back).same, true);
  }
});

test('途中から始めた回（読み込んだ保存）も、組み立て直せる', () => {
  const half = play(1, mixed.slice(0, 4)).s;
  const { s, run } = play(null, mixed.slice(4), half, newRun({ seed: null, from: half }));
  assert.deepEqual(rebuild(run, { start: newGame, step: act }), s);
});

test('手が1つ抜けたら、合わないと分かる', () => {
  const { run } = play(1, mixed);
  run.in.splice(2, 2);
  assert.equal(read(run).same, false);
});

test('同じ手が続く間は、数だけ増える。配列の手も使える', () => {
  const run = newRun({ seed: 1 });
  for (const x of ['a', 'a', 'a', [1, 'b'], [1, 'b'], 'a']) push(run, x);
  assert.deepEqual(run.in, ['a', 3, [1, 'b'], 2, 'a', 1]);
  assert.deepEqual([...inputs(run)], ['a', 'a', 'a', [1, 'b'], [1, 'b'], 'a']);
});

test('使えるのに使わない仕組みは、wait 回たまると知らせ、1回使えば消える', () => {
  const list = [{ id: 'hint', name: 'ヒント', can: (s) => s.ok, did: (a) => a === 'hint', wait: 3, tell: 'ヒントがある' }];
  let mem = {};
  for (let i = 0; i < 2; i++) mem = watch(mem, { ok: true }, 'push', list);
  assert.equal(nudge(mem, { ok: true }, list), null);
  mem = watch(mem, { ok: false }, 'push', list); // 使えない時は数えない
  assert.equal(nudge(mem, { ok: true }, list), null);
  mem = watch(mem, { ok: true }, 'push', list);
  assert.equal(nudge(mem, { ok: true }, list).id, 'hint');
  assert.equal(nudge(mem, { ok: false }, list), null);
  assert.deepEqual(unused(mem, list).map((f) => f.id), ['hint']);
  mem = watch(mem, { ok: true }, 'hint', list);
  for (let i = 0; i < 9; i++) mem = watch(mem, { ok: true }, 'push', list);
  assert.equal(nudge(mem, { ok: true }, list), null);
  assert.deepEqual(unused(mem, list), []);
});

test('仕組みの一覧：名前と知らせの文があり、同じ印がない', () => {
  assert.equal(new Set(FEATURES.map((f) => f.id)).size, FEATURES.length);
  for (const f of FEATURES) assert.ok(f.name && f.tell && f.wait > 0 && f.can && f.did, f.id);
});
