// 仕組みの一覧と、「まだ使っていない」の知らせ。気付かれない仕組みは、ないのと同じ：
// Oden Orbit の土産とヒント・Reel Rewind の見立て・仮面市長の「待つ」・Starmine Summer の星屋は、どれも人が一度も使わず、点を下げた。
// 使わないと損をする仕組みを1行ずつ書く。使えるのに使わない手番が wait 回たまったら、nudge が知らせる文を1つ返す（1回使えば、もう出ない）。
// 遊んだ記録（tools/replay.mjs）も、この一覧で「使えたのに使わなかった物」を数える。
export const FEATURES = [
  { id: 'shake', name: '振る', can: () => true, did: (a) => a === 'shake', wait: 8, tell: '「振る」は、たまに多くたまる' },
];

// mem：{ 仕組み: 使えるのに使わなかった手番。1度使ったら -1 }。手番ごとに1回呼ぶ
export function watch(mem, before, input, list = FEATURES) {
  const out = { ...mem };
  for (const f of list) {
    if (out[f.id] === -1) continue;
    if (f.did(input, before)) out[f.id] = -1;
    else if (f.can(before)) out[f.id] = (out[f.id] ?? 0) + 1;
  }
  return out;
}
// 今知らせる文（なければ null）。一度に1つだけ、一番長く気付かれていない物
export function nudge(mem, s, list = FEATURES) {
  const l = list.filter((f) => (mem[f.id] ?? 0) >= f.wait && f.can(s)).sort((a, b) => mem[b.id] - mem[a.id]);
  return l[0] ?? null;
}
// 使えたのに、一度も使わなかった物
export const unused = (mem, list = FEATURES) => list.filter((f) => (mem[f.id] ?? 0) > 0);
