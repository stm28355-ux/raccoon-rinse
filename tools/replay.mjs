// 遊んだ人の記録（設定の「操作の記録を書き出す」）の runs を、心臓部で丸ごと組み立て直して読む。
// node tools/replay.mjs <記録.json> [--steps 回の番号]
// 出す物：回ごとの手数と点・使った手の割合・使えたのに一度も使わなかった仕組み（src/core/features.js）・画面と同じ終わりになったか
// 中身に合わせて足す：一番の一手・外した所と訳・やめた所の盤。押した時刻や迷った所は、game-build の 道具/操作の記録を読む.mjs で読む。
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { act, newGame } from '../src/core/game.js';
import { FRIENDS } from '../src/core/friends.js';
import { MOUNTAINS } from '../src/core/mountains.js';
import { digest, rebuild } from '../src/core/replay.js';
import { unused, watch } from '../src/core/features.js';

const nameOf = (x) => (x[0] === 'pipe' ? '管を直す' : x[0] === 'night' ? '夜' : x[1] === 'mountain' ? '山を洗う' : '子を洗う');
const tell = (b, x, a) => (x[0] === 'pipe' ? `管：${x[1].map((id) => FRIENDS[id].fx).join('→')}` : x[0] === 'night' ? `── ${a.day}日目` : `${x[1] === 'mountain' ? `山 のこり ${a.zones.map((h, i) => (h > 0 ? `${MOUNTAINS[a.mountain].zones[i].name}${Math.round(h)}` : '')).filter(Boolean).join(' ')}` : FRIENDS[x[1]].name}：水 ${(b.water - a.water).toFixed(1)}秒${a.last?.clean ? '・洗い切った' : ''}`);
export function read(run) {
  const used = {}; const steps = []; let mem = {};
  const s = rebuild(run, { start: newGame, step: act }, (before, x, after) => {
    const k = nameOf(x); used[k] = (used[k] ?? 0) + 1; mem = watch(mem, before, x); steps.push(tell(before, x, after));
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
    console.log(`${i + 1}回目 版${run.v} 種${run.seed}${run.from ? '（途中から）' : ''}：${n} 手・${r.s.day}日目・仲間 ${r.s.friends.length}匹・山の所 ${r.s.zones.filter((h) => h <= 0).length}/${r.s.zones.length}　${r.same ? '○ 画面と同じ終わり' : '× 画面と合わない（版が違うか、心臓部の外で決めている物がある）'}`);
    console.log(`  使った手：${Object.entries(r.used).sort((a, b) => b[1] - a[1]).map(([k, c]) => `${k} ${Math.round((c / n) * 100)}%`).join('・') || 'なし'}`);
    if (n) console.log(`  使えたのに使わなかった物：${r.never.map((f) => f.name).join('・') || 'なし'}`);
    if (at > 0 && Number(process.argv[at + 1]) === i + 1) r.steps.forEach((t, k) => console.log(`    ${k + 1} ${t}`));
  });
}
