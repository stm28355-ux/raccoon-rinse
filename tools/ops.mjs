// 画面の採点（手順34、game-ui の U2〜U7）で測る物の一覧。測るのは npm run ui。結果は docs/plan.md の「画面の採点」に書かれる。
// 場所の書き方：CSS のセレクタ、または canvas の中の物は '@名前'（下の spots が返す）。
export const SAMPLE = false;

// よくやる操作（1回遊ぶ間に多い順。回数はボットの真ん中の回から）
// steps：押す順。引っぱる手は { from, to }（1手と数える）。look：決める時に見る物
export const OPS = [
  { name: '子を選んで洗いに行く', scene: 'play', times: 16, steps: ['.kid:nth-of-type(6)'], look: ['.kid:nth-of-type(6) .tag'] },
  { name: '山のよごれを洗う', scene: 'play', times: 12, steps: ['@しっぽ'], look: ['@しっぽ'] },
  { name: '仲間を管に入れる', scene: 'play', times: 15, steps: [{ from: '[data-fr=hedgehog]', to: '@空き' }], look: ['[data-fr=octopus] .chip'] },
  { name: '仲間の説明を見る', scene: 'play', times: 10, steps: ['[data-fr=octopus]'], look: ['[data-fr=octopus]'] },
  { name: '遊び方を開く', scene: 'play', times: 2, steps: ['#corner [data-act=help]'], look: ['#corner [data-act=help]'] },
];

// 自分の状態。何も押さずに見えるはずの物を、全部書く
export const STATE = [
  { name: 'タンクの水', scene: 'play', at: '@タンク' },
  { name: 'お祭りまでの日', scene: 'play', at: '#days' },
  { name: '1秒に落ちる量', scene: 'play', at: '.extra b' },
  { name: '管の仲間', scene: 'play', at: '[data-fr=octopus]' },
  { name: '待っている仲間', scene: 'play', at: '[data-fr=hedgehog]' },
  { name: '子を洗う見込み', scene: 'play', at: '.kid .tag em' },
];

// つまんで運ぶ操作。item：運ばれる絵（なければ from と同じ）
export const DRAG = [
  { name: '仲間を管に入れる', scene: 'play', from: '[data-fr=hedgehog]', to: '@空き' },
  { name: '管の中でならべかえる', scene: 'play', from: '[data-fr=owl]', to: '[data-fr=octopus]' },
];

// canvas の中の物の場所（画面の px、x・y は真ん中）。ページの中で走る
export const spots = () => window.__spots();
