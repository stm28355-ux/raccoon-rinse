// 仕組みの一覧と、「まだ使っていない」の知らせ。気付かれない仕組みは、ないのと同じ。
// 使えるのに使わない手番が wait 回たまったら、nudge が知らせる文を1つ返す（1回使えば、もう出ない）。手番は、管を直すたびに1回。
const SEED = ['fugu', 'kangaroo', 'frog'];
const bursts = (p) => p.some((id, i) => SEED.includes(id) && i < p.length - 1);
export const FEATURES = [
  { id: 'inside', name: '玉の中に入れる', can: (s) => s.pipe.some((id) => SEED.includes(id)) && !bursts(s.pipe) && s.friends.length >= 2, // 玉の仲間が、管の右はしにいる時だけ言う
    did: (x) => x[0] === 'pipe' && bursts(x[1]), again: true, wait: 2, tell: '光った玉の子を、管の左のほうへ動かしてみよう', glow: (s) => s.pipe.filter((id) => SEED.includes(id)) },
  { id: 'swap', name: '仲間を入れかえる', can: (s) => s.friends.length > s.pipe.length && s.pipe.length >= 3, did: (x, s) => x[0] === 'pipe' && s.pipe.some((id) => !x[1].includes(id)), wait: 5, tell: '管がいっぱいでも、仲間に重ねると入れかわる' },
];
export function watch(mem, before, input, list = FEATURES) {
  const out = { ...mem };
  for (const f of list) {
    if (out[f.id] === -1) continue;
    if (f.did(input, before)) out[f.id] = f.again ? 0 : -1; // again：また同じ形になったら、もう一度知らせる
    else if (f.can(before)) out[f.id] = (out[f.id] ?? 0) + 1;
  }
  return out;
}
export function nudge(mem, s, list = FEATURES) {
  const l = list.filter((f) => (mem[f.id] ?? 0) >= f.wait && f.can(s)).sort((a, b) => mem[b.id] - mem[a.id]);
  return l[0] ?? null;
}
export const unused = (mem, list = FEATURES) => list.filter((f) => (mem[f.id] ?? 0) > 0);
