// 書いてある得（手順16）：遊び方・用語集にある「〜すると得」を1行ずつ。tools/gains.mjs が「有り ÷ 無し」を測る。
// on と off は、同じ種で、その得だけを変えて遊んだ時の値（点・勝ち・手数の逆 など、大きいほど良い数）。
import { act, newGame } from './game.js';

const only = (a) => (seed) => { let s = newGame(seed); for (let i = 0; i < 20; i++) s = act(s, a); return s.pts; };
export const GAINS = [
  { text: '「振る」は、たまに多くたまる', what: '20手の点', on: only('shake'), off: only('push') },
];
