// 音：水を入れたコップをたたく音（ガラスの木琴）・泡・しずく。水が出ている間の音は、雑音を1本だけ鳴らして大きさを変える
import { bgmOut, makeTune, noise, setSounds, tone } from './audio.js';
const N = (n) => 440 * 2 ** ((n - 69) / 12);
const glass = (n, t = 0, vol = 0.3, dur = 0.7) => { tone(N(n), t, dur, { type: 'sine', vol }); tone(N(n) * 2.76, t, dur * 0.35, { type: 'sine', vol: vol * 0.28 }); tone(N(n) * 5.4, t, dur * 0.14, { type: 'sine', vol: vol * 0.12 }); };
const drip = (f, t = 0, vol = 0.22) => tone(f, t, 0.09, { type: 'sine', vol, slide: 1.9 });
const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88];
let step = 0;
export function startSounds() {
  setSounds({
    press: () => { drip(520); glass(79, 0.02, 0.12, 0.3); },
    hold: () => drip(380, 0, 0.16),
    put: () => { glass(72, 0, 0.26); glass(79, 0.07, 0.24); drip(700, 0.02, 0.14); },
    out: () => { glass(67, 0, 0.2); drip(300, 0.03, 0.16); },
    hit: (n) => { step = (step + 1) % 5; drip(430 + step * 70 + Math.min(500, n * 60), 0, 0.085); },
    weak: () => { noise(0, 0.1, { f: 900, to: 400, vol: 0.5, type: 'lowpass' }); tone(150, 0, 0.09, { type: 'triangle', vol: 0.2 }); },
    pop: (n) => drip(720 + Math.min(9, n) * 90, 0, 0.16),
    clean: () => { [0, 2, 4, 5, 7, 9].forEach((k, i) => glass(SCALE[k + 2], i * 0.075, 0.3, 0.9)); noise(0.05, 0.5, { f: 2500, to: 7000, vol: 0.07 }); },
    zone: () => { noise(0, 0.9, { f: 240, to: 900, vol: 0.24, type: 'lowpass' }); [0, 4, 7, 5, 9, 12].forEach((k, i) => { glass(SCALE[k], 0.1 + i * 0.11, 0.32, 1.1); glass(SCALE[k] - 12, 0.1 + i * 0.11, 0.18, 1.1); }); },
    night: () => [9, 7, 4, 2, 0].forEach((k, i) => glass(SCALE[k], i * 0.2, 0.2, 1.2)),
    morning: () => [0, 2, 4, 7].forEach((k, i) => glass(SCALE[k + 3], i * 0.11, 0.24, 0.8)),
    wash: () => noise(0, 0.5, { f: 900, to: 3200, vol: 0.5 }),
    finale: () => { for (let r = 0; r < 3; r++) [0, 3, 5, 7, 8, 10, 12].forEach((k, i) => glass(SCALE[k], r * 0.9 + i * 0.1, 0.3, 1.2)); noise(0, 1.6, { f: 500, to: 5000, vol: 0.14 }); },
  });
}
// 水の音：level 0〜1（0 で消える）。流れる音の側につなぐ
let hose = null;
export function water(level, heavy = 0) {
  const o = bgmOut(); if (!o) return; const { ctx, out } = o;
  if (!hose || hose.ctx !== ctx) { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.7; const g = ctx.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(out); s.start(); hose = { ctx, f, g }; }
  hose.g.gain.setTargetAtTime(level * 0.2, ctx.currentTime, 0.05); hose.f.frequency.setTargetAtTime(1900 - heavy * 900, ctx.currentTime, 0.1);
}
// 曲：4つの和音を8拍ずつ。朝・昼はコップの木琴、日が暮れると低く、ゆっくり
const CH = [[60, 64, 67, 72], [57, 60, 64, 69], [65, 69, 72, 77], [67, 71, 74, 79]]; const CB = [[62, 65, 69, 74], [67, 71, 74, 77], [64, 67, 71, 76], [57, 64, 69, 72]];
const RIFF = [0, -1, 2, 1, 3, -1, 2, -1, 1, 2, -1, 3, 2, -1, 1, -1];
export const tune = makeTune({
  beat: (i) => (i % 128 === 127 ? 1.9 : 0.205),
  play: (i, at, v) => { const bar = Math.floor(i / 16) % 8; const ch = (bar < 4 ? CH : CB)[bar % 4]; const k = RIFF[(i + bar * 3) % 16]; if (k >= 0) { const n = ch[k] + (bar % 4 === 3 && i % 16 > 10 ? 12 : 0); v(N(n + 12), at, 0.55, { type: 'sine', vol: 0.13 }); v(N(n + 12) * 2.76, at, 0.16, { type: 'sine', vol: 0.035 }); } if (i % 8 === 0) v(N(ch[0] - 12), at, 0.9, { type: 'sine', vol: 0.15 }); if (i % 16 === 8) v(N(ch[2] - 12), at, 0.6, { type: 'sine', vol: 0.1 }); if (i % 16 === 14 && bar % 2) v(N(ch[3] + 24), at, 0.3, { type: 'sine', vol: 0.05 }); },
});
