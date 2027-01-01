// 単調さの確かめ（手順17）：1.0.0 から、docs/plan.md の「ずっと続く作業」の数が書いてあり、70% より下かを見る。
// 70% をこえた2本（Celestial Works 77%・もんすた湯 92%）は、どちらも人の点が 2 だった。「芯だから高い」は通さない。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VERSION } from '../src/version.js';

export function mono(plan) {
  const m = plan.match(/ずっと続く作業[：:\s]*\**(\d+(?:\.\d+)?)%/);
  return !m ? '数がない' : Number(m[1]) >= 70 ? `${m[1]}%：続いている上位3つを変えるか、判断を足す` : '';
}

test('単調さを測ってあり、70% より下（1.0.0 から）', { skip: VERSION.startsWith('0.') && '1.0.0 の前' }, () => {
  assert.equal(mono(readFileSync(new URL('../docs/plan.md', import.meta.url), 'utf8')), '');
});

test('見つけ方：数がない・70% 以上は止め、下なら通す', () => {
  assert.equal(mono('- ずっと続く作業：　%（測った日）'), '数がない');
  assert.match(mono('- ずっと続く作業 92%'), /^92%/); assert.match(mono('- ずっと続く作業：**70%**'), /^70%/);
  assert.equal(mono('- ずっと続く作業：24%（12/27）'), '');
});
