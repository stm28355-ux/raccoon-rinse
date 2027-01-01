// 書いてある得（手順16）：遊び方・仲間の説明にある「〜すると強い」を1行ずつ。tools/gains.mjs が「有り ÷ 無し」を測る。
// on と off は、同じ種で、その得だけを変えて洗った時の「1秒に落ちる量」。相手は、その得が要る所。
import { newGame } from './game.js';
import { measure } from './guess.js';

const g = { ...newGame(3) };
const at = (pipe, place, zone = null) => (seed) => measure({ ...g, seed }, pipe, place, zone, 1.6 + (seed % 5) * 0.2);
const P = (t) => t.split(' ');
export const GAINS = [
  { text: '水は、自分より右にある物ぜんぶに効く', what: 'ためこみを右はし／左はしに（通った数だけ強くなる）', on: at(P('piglets owl hummingbird squirrel'), 'owl'), off: at(P('squirrel piglets owl hummingbird'), 'owl') },
  { text: '散る水は、玉の中に入れると強い', what: 'あわ玉→八方／八方→あわ玉', on: at(P('fugu octopus'), 'octopus'), off: at(P('octopus fugu'), 'octopus') },
  { text: 'ねばねばは、強いつぶでないと落ちにくい', what: 'おなかを 太い水／三つまた で洗う', on: at(P('elephant'), 'mountain', 2), off: at(P('piglets'), 'mountain', 2) },
  { text: 'かちかちは、数を当ててぬらすと落ちる', what: 'おうむを 三つまた＋はや打ち／太い水 で洗う', on: at(P('piglets hummingbird'), 'parrot'), off: at(P('elephant'), 'parrot') },
  { text: 'あぶらは、せっけんをつけると落ちる', what: '耳を せっけん／はや打ち で洗う', on: at(P('skunk'), 'mountain', 4), off: at(P('hummingbird'), 'mountain', 4) },
  { text: '水がまだ1本なら、右が3倍強くなる', what: '一本立ちを、三つまたの前／後', on: at(P('flamingo piglets'), 'octopus'), off: at(P('piglets flamingo'), 'octopus') },
  { text: '水のつぶが多いほど、右が強くなる', what: '大ぜいを、三つまたの後／前', on: at(P('piglets sardines'), 'octopus'), off: at(P('sardines piglets'), 'octopus') },
  { text: '左はしへもどり、もう1回通る', what: '三つまた＋もどり管／三つまた', on: at(P('piglets bat'), 'octopus'), off: at(P('piglets'), 'octopus') },
  { text: '右にいる仲間1匹ごとに、右が3わり強くなる', what: 'せおいを、左はし／右はし', on: at(P('turtle piglets owl hummingbird'), 'octopus'), off: at(P('piglets owl hummingbird turtle'), 'octopus') },
  { text: 'おゆは、ねばねばをとかす', what: '顔を 太い水2つ分＋おゆ／太い水2つ分＋せっけん', on: at(P('flamingo elephant monkey'), 'mountain', 5), off: at(P('flamingo elephant skunk'), 'mountain', 5) },
  { text: '左どなりの仲間と、同じ事をする', what: '三つまた＋まねっこ／三つまた', on: at(P('piglets chameleon'), 'octopus'), off: at(P('piglets'), 'octopus') },
];
