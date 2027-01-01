// 仲間20匹：洗うと管に入ってくれる。効き目は「右にある物ぜんぶに効く」の1つの決まりだけ。
// 数はここに1回だけ書き、画面・用語集・テストは、ここから作る。
// kind：mod＝水を変える／seed＝玉になって飛び、はじけた所で右の残りを全部出す／turn＝管の左はしへもどる／copy＝左どなりと同じ
// home：その子がいる所の書き割り。body：体の丸 [x, y, 半径]（足もとの真ん中が 0,0、y は上がマイナス）
const A8 = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
export const TRAITS = {
  mud: { name: 'どろ', need: 'ふつうの水で落ちる' },
  sticky: { name: 'ねばねば', need: '強いつぶでないと落ちにくい' },
  dry: { name: 'かちかち', need: '数を当ててぬらすと落ちる' },
  oil: { name: 'あぶら', need: 'せっけんをつけると落ちる' },
};
// 天気：その日だけ、よごれの1種類が落ちやすい。お祭りまでの天気は、始めから全部見えている
export const SKY = {
  rain: { name: '雨', trait: 'dry', say: '雨の日は、かちかちが落ちやすい' },
  heat: { name: 'かんかん照り', trait: 'sticky', say: '照りの日は、ねばねばが落ちやすい' },
  soap: { name: 'しゃぼん風', trait: 'oil', say: 'しゃぼん風の日は、あぶらが落ちやすい' },
};
export const FRIENDS = {
  piglets: { name: '三びきの子ぶた', fx: '三つまた', kind: 'mod', fan: [-0.13, 0, 0.13], p: 0.75, say: '右の水が、3本に分かれる', trait: 'mud', hp: 1000, move: 'run', n: 3, body: [[0, -24, 26]] },
  fugu: { name: 'ふぐ', fx: 'あわ玉', kind: 'seed', p: 1.4, soap: true, seed: { v: 430, g: 90, r: 15, life: 2.2 }, say: 'あわに右の物を全部入れて飛ばす。はじけると出る', trait: 'mud', hp: 2000, move: 'puff', body: [[0, -44, 38]] },
  owl: { name: 'ふくろう', fx: '追いかけ', kind: 'mod', homing: true, p: 1.2, say: '右の水が、よごれた子を追いかける', trait: 'mud', hp: 2800, move: 'glide', body: [[0, -40, 34]] },
  octopus: { name: 'たこ', fx: '八方', kind: 'mod', fan: A8, p: 0.7, say: '右の水が、8つの向きへ分かれる', trait: 'mud', hp: 3800, move: 'sway', body: [[0, -52, 40]] },
  hummingbird: { name: 'はちどり', fx: 'はや打ち', kind: 'mod', pump: 1.8, p: 1, say: 'ポンプが、1.8倍はやくなる', trait: 'mud', hp: 5000, move: 'dart', body: [[0, -16, 22]] },
  hedgehog: { name: 'はりねずみ', fx: 'つらぬき', kind: 'mod', pierce: 3, p: 1, say: '右の水が、つらぬいて3回当たる', trait: 'mud', hp: 6500, move: 'curl', body: [[0, -28, 32]] },
  flamingo: { name: 'フラミンゴ', fx: '一本立ち', kind: 'mod', single: 3, p: 1, say: '水がまだ1本なら、右が3倍強くなる', trait: 'mud', hp: 12000, move: 'brolly', body: [[0, -92, 30], [0, -50, 16]] },
  squirrel: { name: 'りす', fx: 'ためこみ', kind: 'mod', perPass: 0.2, p: 1, say: '通ってきた仲間1匹ごとに、右が2わり強くなる', trait: 'dry', hp: 18000, move: 'hide', body: [[0, -28, 28]] },
  parrot: { name: 'おうむ', fx: 'くり返し', kind: 'echo', p: 1, say: '右の水を、すぐ後にもう1回出す。つぶが2倍になる', trait: 'dry', hp: 30000, move: 'glide', body: [[0, -34, 30]] },
  skunk: { name: 'スカンク', fx: 'せっけん', kind: 'mod', soap: true, p: 1.3, say: '右の水が、せっけん水になる', trait: 'oil', hp: 50000, move: 'run', n: 1, body: [[0, -30, 34]] },
  bat: { name: 'こうもり', fx: 'もどり管', kind: 'turn', p: 1, say: 'つぶの数はそのままで左はしへもどり、もう1回通る', trait: 'sticky', hp: 80000, move: 'flit', body: [[0, -30, 30]] },
  elephant: { name: 'ぞう', fx: '太い水', kind: 'mod', p: 3, pump: 0.7, size: 1.5, say: '右が3倍強くなる。ポンプは少しおそくなる', trait: 'sticky', hp: 110000, move: 'big', body: [[0, -72, 64], [56, -66, 40]] },
  woodpecker: { name: 'きつつき', fx: 'つつき', kind: 'mod', peck: true, p: 1, say: '同じ子に続けて当てるほど、3倍まで強くなる', trait: 'dry', hp: 160000, move: 'trunk', body: [[0, -26, 26]] },
  turtle: { name: 'かめ', fx: 'せおい', kind: 'mod', perRight: 0.3, p: 1, say: '右にいる仲間1匹ごとに、右が3わり強くなる', trait: 'dry', hp: 220000, move: 'shell', body: [[0, -32, 40]] },
  frog: { name: 'かえる', fx: 'はね玉', kind: 'seed', p: 0.8, seed: { v: 620, g: 760, r: 13, life: 3, bounce: 3 }, say: '3回はねる玉。はねるたびに、右の物を全部出す', trait: 'sticky', hp: 300000, move: 'hop', body: [[0, -28, 32]] },
  chameleon: { name: 'カメレオン', fx: 'まねっこ', kind: 'copy', p: 1, say: '左どなりの仲間と、同じ事をする', trait: 'oil', hp: 420000, move: 'fade', body: [[0, -30, 36]] },
  monkey: { name: '温泉ざる', fx: 'おゆ', kind: 'mod', hot: true, p: 1.3, say: '右の水がお湯になり、ねばねばをとかす', trait: 'sticky', hp: 600000, move: 'hop', body: [[0, -36, 34]] },
  sardines: { name: 'いわしの群れ', fx: '大ぜい', kind: 'mod', crowd: 0.5, p: 1, say: '水のつぶが多いほど、右が強くなる', trait: 'oil', hp: 800000, move: 'school', n: 9, body: [[0, 0, 15]] },
  polarbear: { name: 'しろくま', fx: 'こおり', kind: 'mod', frost: true, p: 1.3, say: 'こおらせて止める。こおると、6わり多く落ちる', trait: 'sticky', hp: 1100000, move: 'brolly', body: [[0, -66, 58]] },
  kangaroo: { name: 'カンガルー', fx: 'ふくろ玉', kind: 'seed', p: 2.2, pump: 0.85, seed: { v: 760, g: 620, r: 18, life: 2.4 }, say: '重い玉に右の物を全部入れて投げる。中は2.2倍', trait: 'dry', hp: 1500000, move: 'hop', body: [[0, -62, 44]] },
};
export const IDS = Object.keys(FRIENDS);
