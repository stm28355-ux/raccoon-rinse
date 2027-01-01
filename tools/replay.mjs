// 遊んだ人の記録（設定の「操作の記録を書き出す」）の runs を、心臓部で丸ごと組み立て直して読む。
// node tools/replay.mjs <記録.json> [--steps 回の番号]
// 出す物：回ごとの手数と点・使った手の割合・使えたのに一度も使わなかった仕組み（src/core/features.js）・画面と同じ終わりになったか
// 中身に合わせて足す：一番の一手・外した所と訳・やめた所の盤。押した時刻や迷った所は、game-build の 道具/操作の記録を読む.mjs で読む。
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ACTS, act, newGame } from '../src/core/game.js';
import { digest, rebuild } from '../src/core/replay.js';
import { unused, watch } from '../src/core/features.js';

export function read(run) {
  const used = {}; const steps = []; let mem = {};
  const s = rebuild(run, { start: newGame, step: act }, (before, x, after) => {
    used[x] = (used[x] ?? 0) + 1; mem = watch(mem, before, x); steps.push([x, after.pts]);
  });
  return { s, used, steps, never: unused(mem), same: run.end === null || run.end === digest(s) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const data = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const runs = data.runs ?? [];
  const at = process.argv.indexOf('--steps');
  if (!runs.length) console.log('回の記録（runs）がない');
  runs.forEach((run, i) => {
    const r = read(run); const n = r.steps.length;
    console.log(`${i + 1}回目 版${run.v} 種${run.seed}${run.from ? '（途中から）' : ''}：${n} 手・${r.s.pts} 点　${r.same ? '○ 画面と同じ終わり' : '× 画面と合わない（版が違うか、心臓部の外で決めている物がある）'}`);
    console.log(`  使った手：${Object.entries(r.used).sort((a, b) => b[1] - a[1]).map(([k, c]) => `${ACTS[k]?.name ?? k} ${Math.round((c / n) * 100)}%`).join('・') || 'なし'}`);
    if (n) console.log(`  使えたのに使わなかった物：${r.never.map((f) => f.name).join('・') || 'なし'}`);
    if (at > 0 && Number(process.argv[at + 1]) === i + 1) r.steps.forEach(([x, p], k) => console.log(`    ${k + 1} ${ACTS[x]?.name ?? x} → ${p} 点`));
  });
}
