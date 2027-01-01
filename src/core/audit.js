// 見せる物の総点検（手順22）。遊ぶ人に見せる物が、その時点で使える物だけか・余分がないかを調べる。
// 問題の一覧を返す。test/audit.test.js が「空であること」を見張る。中身を作るときに項目を足す。
import { FRIENDS, IDS, TRAITS } from './friends.js';
import { MOUNTAINS, toScene } from './mountains.js';
import { newGame, order20, present } from './game.js';

export function auditShown() {
  const out = []; const seen = { name: new Set(), fx: new Set(), say: new Set() };
  for (const [id, f] of Object.entries(FRIENDS)) {
    for (const k of ['name', 'fx', 'say']) { if (!f[k]) out.push(`${id}：${k} がない`); if (seen[k].has(f[k])) out.push(`${f[k]}：同じ${k}が2つある`); seen[k].add(f[k]); }
    if (!TRAITS[f.trait]) out.push(`${f.name}：よごれの種類がない`);
    if (!(f.hp > 0) || !f.body?.length) out.push(`${f.name}：体がない`);
    if (f.fx.length > 5) out.push(`${f.name}：効き目の名前が長い（${f.fx}）`);
    if (f.say.length > 28) out.push(`${f.name}：説明が長い（${f.say.length}字）`);
  }
  for (const m of MOUNTAINS) {
    m.zones.forEach((z, i) => {
      if (i && z.hp <= m.zones[i - 1].hp) out.push(`${m.name}：${z.name}が、前の所より軽い`);
      for (const e of z.shape) { const [x, y, rx, ry] = toScene(e); if (x - rx < -30 || x + rx > 850 || y - ry < -10 || y + ry > 425) out.push(`${m.name}：${z.name}が画面の外`); }
      if ((z.trait === 'sticky') !== z.armor > 0) out.push(`${m.name}：${z.name}のねばりの数が合わない`);
    });
    if (new Set(m.zones.map((z) => z.name)).size !== m.zones.length) out.push(`${m.name}：同じ名前の所がある`);
  }
  // 種で変わる来る順：始めの6匹に、どろ（ふつうの水で洗える子）が3匹より多くいる
  for (let seed = 1; seed <= 200; seed++) { const s = newGame(seed); if (new Set(order20(s)).size !== IDS.length) out.push(`種${seed}：来ない子がいる`); if (present(s).filter((id) => FRIENDS[id].trait === 'mud').length < 4) out.push(`種${seed}：始めに洗える子が少ない`); }
  return out;
}
