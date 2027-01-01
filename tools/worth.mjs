// 仲間1匹の値打ち：ほかの仲間から8匹を選び、よい並びにした時、その子がいると何倍か。入った割合も出す
import { IDS, FRIENDS } from '../src/core/friends.js';
import { newGame } from '../src/core/game.js';
import { tune } from '../src/core/bot.js';
import { measure } from '../src/core/guess.js';
import { rand } from '../src/core/rng.js';
import { chunk, par, seedsOf, worker } from './pool.mjs';
const job = ({ seeds, slots, owned, place, zone }) => seeds.map((seed) => { let r; const l = [...IDS].map((id) => { [r, seed] = rand(seed); return [r, id]; }).sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, owned); const s = { ...newGame(1), friends: l }; const score = (p) => measure(s, p, place, zone, 1.2); let best = tune([], l, slots, score, 14); return { l, best, v: score(best), lack: Object.fromEntries(best.map((id) => [id, score(best.filter((x) => x !== id))])) }; });
if (!worker(job)) {
  const cases = [['board', null, 6, 9], ['mountain', 1, 5, 8], ['mountain', 2, 6, 10], ['mountain', 4, 8, 12], ['mountain', 5, 9, 14]];
  const jobs = cases.flatMap(([place, zone, slots, owned]) => chunk(seedsOf(24), 3).map((seeds) => ({ seeds, place, zone, slots, owned })));
  const done = await par(jobs, import.meta.url, job);
  const head = cases.map((c) => (c[0] === 'board' ? 'まと' : `山${c[1]}`)); console.log('仲間'.padEnd(10), head.join('        '));
  for (const id of IDS) console.log(FRIENDS[id].fx.padEnd(8, '　'), cases.map((c) => { const rs = done.filter((_, i) => jobs[i].place === c[0] && jobs[i].zone === c[1]).flat(); const has = rs.filter((r) => r.l.includes(id)); const inn = has.filter((r) => r.best.includes(id)); const g = inn.map((r) => r.v / r.lack[id]).sort((a, b) => a - b)[Math.floor(inn.length / 2)] ?? 0; const pos = inn.reduce((a, r) => a + r.best.indexOf(id) / Math.max(1, r.best.length - 1), 0) / (inn.length || 1); return `${String(Math.round((inn.length / (has.length || 1)) * 100)).padStart(3)}% ×${g.toFixed(1)} 所${pos.toFixed(1)}`; }).join('  '));
  cases.forEach((c, k) => { const r = done.filter((_, i) => jobs[i].place === c[0] && jobs[i].zone === c[1]).flat().sort((a, b) => b.v - a.v)[0]; console.log(head[k], Math.round(r.v), r.best.map((id) => FRIENDS[id].fx).join('・')); });
}
