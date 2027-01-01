import { playThrough } from '../src/core/bot.js';
import { FRIENDS } from '../src/core/friends.js';
const who = process.argv[2] ?? 'まっすぐな人'; const seed = Number(process.argv[3] ?? 1);
const t = Date.now();
const r = playThrough(seed, 16, who, (b, place, z, s) => console.log(`${b.day}日 水${b.water.toFixed(0)}→${s.water.toFixed(0)} ${place === 'mountain' ? '山' + z + ' 残' + Math.round(s.zones[z]) : FRIENDS[place].name + (s.last.clean ? '◎' : '…')} 落${Math.round(s.last.sum)} [${b.pipe.map((i) => FRIENDS[i].fx).join("・")}]`), Number(process.argv[4] ?? 0));
console.log(r.over, r.turns, r.friends, r.zones, Date.now() - t, 'ms');
