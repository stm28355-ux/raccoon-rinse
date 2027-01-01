// 人のまねのボットの表：お祭りまでに洗い切れた割合と、かかった日（真ん中）。node tools/table.mjs [種の数] [山]
import { PLAYERS, playThrough } from '../src/core/bot.js';
import { chunk, par, seedsOf, worker } from './pool.mjs';
const job = ({ who, seeds, m }) => seeds.map((s) => { const r = playThrough(s, 18, who, null, m); return { over: r.over, turns: r.turns, friends: r.friends, zones: r.zones, at: r.s.zoneDays ?? [], best: r.s.stats.best }; });
if (!worker(job)) {
  const n = Number(process.argv[2] ?? 12); const only = process.argv[4]; const all = Object.keys(PLAYERS).filter((w) => !only || w === only);
  const jobs = all.flatMap((who) => chunk(seedsOf(n), 2).map((seeds) => ({ who, seeds, m: Number(process.argv[3] ?? 0) })));
  const done = await par(jobs, import.meta.url, job);
  for (const who of all) { const l = done.filter((_, i) => jobs[i].who === who).flat(); const mid = (f) => l.map(f).sort((a, b) => a - b)[Math.floor(l.length / 2)];
    console.log(`${who}：10日までに ${l.filter((r) => r.over && r.turns <= 10).length}/${n}、かかった日 ${l.map((r) => (r.over ? r.turns : '×')).sort((a, b) => (a === '×' ? 99 : a) - (b === '×' ? 99 : b)).join(' ')}、仲間 ${mid((r) => r.friends)}、一番の1つぶ ${Math.round(mid((r) => r.best)).toLocaleString()}`); }
}
