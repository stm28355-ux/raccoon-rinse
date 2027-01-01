// 景色：水彩のにじみで塗る。世界の単位（画面と同じ左右）で、x は -300〜1300、地面は y=420。
import { paper, smooth, mix, dark } from './brush.js';
const PI = Math.PI;
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
// にじみ：少しずつずれた薄い形を重ね、ふちを濃くする
export function stain(c, pts, col, r, { a = 0.34, n = 3, jit = 6, edge = 0.3 } = {}) { for (let i = 0; i < n; i++) { smooth(c, pts.map(([x, y]) => [x + (r() - 0.5) * jit * 2, y + (r() - 0.5) * jit * 2])); c.globalAlpha = a; c.fillStyle = col; c.fill(); } smooth(c, pts); c.globalAlpha = edge; c.strokeStyle = dark(col, 0.25); c.lineWidth = 2; c.stroke(); c.globalAlpha = 1; }
const puff = (c, x, y, s, r, col = '#ffffff') => { for (const [dx, dy, q] of [[-30, 6, 20], [0, -6, 28], [30, 4, 22], [56, 10, 14], [-54, 12, 13]]) { c.globalAlpha = 0.55; c.fillStyle = col; c.beginPath(); c.ellipse(x + dx * s, y + dy * s, q * s * 1.25, q * s, 0, 0, 7); c.fill(); } c.globalAlpha = 1; void r; };
const ridge = (r, y, h, n = 9) => { const l = [[-340, 480]]; for (let i = 0; i <= n; i++) l.push([-320 + (i * 1680) / n, y - r() * h]); l.push([1340, 480]); return l; };
const tree = (c, x, y, s, col, r, kind = 0) => { c.lineCap = 'round'; c.strokeStyle = '#8a6450'; c.lineWidth = 8 * s; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 4 * s, y - 30 * s, x, y - 56 * s); c.stroke(); if (kind) { for (let i = 0; i < 3; i++) stain(c, [[x - (44 - i * 10) * s, y - (30 + i * 30) * s], [x, y - (88 + i * 30) * s], [x + (44 - i * 10) * s, y - (30 + i * 30) * s]], col, r, { a: 0.5, jit: 3 }); } else for (const [dx, dy, q] of [[-26, -66, 30], [24, -70, 32], [0, -98, 34], [0, -60, 30]]) stain(c, Array.from({ length: 8 }, (_, i) => [x + (dx + Math.cos(i * 0.785) * q) * s, y + (dy + Math.sin(i * 0.785) * q * 0.9) * s]), col, r, { a: 0.42, jit: 4 * s, n: 2, edge: 0.16 }); };
const grass = (c, x, y, s, col) => { c.strokeStyle = col; c.lineWidth = 2.2; c.lineCap = 'round'; for (const d of [-5, 0, 5]) { c.beginPath(); c.moveTo(x + d * 0.5, y); c.quadraticCurveTo(x + d, y - 7 * s, x + d * 1.6, y - 12 * s); c.stroke(); } };
const flower = (c, x, y, col) => { c.strokeStyle = '#6faa5c'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 10); c.stroke(); c.fillStyle = col; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + Math.cos(i * 1.257) * 3.6, y - 13 + Math.sin(i * 1.257) * 3.6, 2.8, 0, 7); c.fill(); } c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(x, y - 13, 2.2, 0, 7); c.fill(); };

const LOOK = {
  valley: { sky: ['#9fdcf2', '#dff4f3', '#fff3d6'], far: ['#b9d9e6', '#a9d3c6'], land: '#a5d67c', soil: '#8cc266', tree: '#7fbf78' },
  field: { sky: ['#a9def5', '#e3f5ee', '#fff6d8'], far: ['#bfe0e2', '#b4dda6'], land: '#b2dc7c', soil: '#93c866', tree: '#8cc97a' },
  pond: { sky: ['#9fd8ee', '#d9f2f2', '#fdf3dc'], far: ['#b2d8e4', '#a2d0bd'], land: '#9fd3a0', soil: '#80bf8c', tree: '#79bd94' },
  wood: { sky: ['#c2e8d8', '#e8f6dc', '#fbf6d6'], far: ['#b5ddc0', '#9ccf9a'], land: '#a8d47e', soil: '#86b962', tree: '#74b56c' },
  flower: { sky: ['#ffd9e4', '#fff0e0', '#fff8dc'], far: ['#f3cfe0', '#cfe3b4'], land: '#c0dd84', soil: '#a2cb6c', tree: '#f3b1c8' },
  snow: { sky: ['#a8c8ee', '#dbe9f8', '#f7f4fb'], far: ['#c4d6ee', '#d6e4f4'], land: '#eef4fb', soil: '#d5e3f2', tree: '#8fb6c0' },
  dusk: { sky: ['#8f86cf', '#f0a9b4', '#ffd9a0'], far: ['#a99bd0', '#b79cc0'], land: '#b3b880', soil: '#96a06c', tree: '#8f8fb4' },
};
export const HOME = { piglets: 'field', hedgehog: 'field', elephant: 'field', skunk: 'flower', fugu: 'pond', octopus: 'pond', flamingo: 'pond', frog: 'pond', turtle: 'pond', sardines: 'pond', owl: 'wood', squirrel: 'wood', woodpecker: 'wood', parrot: 'wood', chameleon: 'wood', monkey: 'wood', hummingbird: 'flower', kangaroo: 'field', polarbear: 'snow', bat: 'dusk' };

// 空（画面ぜんぶ）→ 世界の単位の物、の順に描く。view：{ k, ox, oy, w, h }（世界 → 画面）
export function paintScene(c, kind, view, seed = 5) {
  const L = LOOK[kind]; const r = rng(seed * 131 + kind.length * 17); const { w, h } = view;
  const g = c.createLinearGradient(0, 0, 0, view.oy + 420 * view.k); g.addColorStop(0, L.sky[0]); g.addColorStop(0.62, L.sky[1]); g.addColorStop(1, L.sky[2]); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) { c.globalAlpha = 0.1; c.fillStyle = i % 2 ? '#fff' : L.sky[0]; c.beginPath(); c.ellipse(r() * w, r() * h * 0.5, w * (0.06 + r() * 0.12), h * (0.03 + r() * 0.05), r() - 0.5, 0, 7); c.fill(); } c.globalAlpha = 1;
  c.save(); c.translate(view.ox, view.oy); c.scale(view.k, view.k);
  if (kind === 'dusk') { c.globalAlpha = 0.85; c.fillStyle = '#ffe9a6'; c.beginPath(); c.arc(210, 120, 38, 0, 7); c.fill(); c.globalAlpha = 0.25; c.beginPath(); c.arc(210, 120, 58, 0, 7); c.fill(); c.globalAlpha = 1; }
  puff(c, 120, 70, 1, r); puff(c, 690, 48, 0.8, r); puff(c, 1010, 110, 0.9, r); puff(c, -170, 120, 1.1, r);
  stain(c, ridge(r, 330, kind === 'valley' ? 110 : 150, 8), L.far[0], r, { a: 0.5 }); stain(c, ridge(r, 372, 90, 7), L.far[1], r, { a: 0.5 });
  const n = kind === 'wood' ? 12 : kind === 'valley' ? 5 : 6; for (let i = 0; i < n; i++) { const x = kind === 'valley' ? [-210, -130, 1010, 1100, 1190][i] : -260 + (i * 1540) / n + r() * 60; tree(c, x, 398 + r() * 6, (kind === 'wood' ? 1.5 : 0.9) + r() * 0.5, L.tree, r, kind === 'snow' ? 1 : 0); }
  if (kind === 'wood') { for (const x of [780 - 560, 340]) { c.strokeStyle = '#96705a'; c.lineWidth = 46; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x, 430); c.quadraticCurveTo(x - 6, 200, x + 4, -60); c.stroke(); c.globalAlpha = 0.25; c.strokeStyle = '#5b3d38'; c.lineWidth = 3; for (const d of [-13, -3, 9]) { c.beginPath(); c.moveTo(x + d, 425); c.quadraticCurveTo(x + d - 8, 200, x + d + 2, -50); c.stroke(); } c.globalAlpha = 1; } }
  stain(c, [[-340, 400], [-60, 386], [260, 394], [620, 384], [960, 394], [1340, 384], [1340, 520], [-340, 520]], L.land, r, { a: 0.75, jit: 3 });
  if (kind === 'pond') { stain(c, [[60, 412], [180, 400], [420, 402], [600, 408], [560, 424], [330, 430], [110, 426]], '#7cc8e8', r, { a: 0.5, jit: 3 }); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; for (const [x, y] of [[180, 411], [330, 416], [470, 411]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 46, y); c.stroke(); } for (const x of [40, 618, 646]) { c.strokeStyle = '#5fa37a'; c.lineWidth = 3; for (const d of [-6, 2, 9]) { c.beginPath(); c.moveTo(x + d, 416); c.quadraticCurveTo(x + d - 2, 380, x + d + 5, 350 + Math.abs(d) * 2); c.stroke(); } c.fillStyle = '#a8744d'; c.beginPath(); c.ellipse(x + 6, 352, 4.5, 11, 0.1, 0, 7); c.fill(); } }
  for (let i = 0; i < 46; i++) grass(c, -300 + r() * 1600, 404 + r() * 28, 0.8 + r() * 0.6, mix(L.soil, '#4f8a4a', kind === 'snow' ? 0.1 : 0.45));
  if (kind !== 'snow') for (let i = 0; i < (kind === 'flower' ? 60 : 20); i++) flower(c, -290 + r() * 1580, 404 + r() * 28, ['#ff9fb4', '#fff6ee', '#c9a8f0', '#ffc46b'][i % 4]);
  c.restore();
  c.save(); c.globalAlpha = 0.9; c.fillStyle = c.createPattern(paper(), 'repeat'); c.fillRect(0, 0, w, h); c.restore();
}
// 泥をかぶった景色（同じ絵を、茶色1色に）
export function muddy(src) { const v = document.createElement('canvas'); v.width = src.width; v.height = src.height; const c = v.getContext('2d'); c.drawImage(src, 0, 0); c.globalCompositeOperation = 'color'; c.fillStyle = '#9a7048'; c.fillRect(0, 0, v.width, v.height); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#d2b08a'; c.fillRect(0, 0, v.width, v.height); c.globalCompositeOperation = 'source-over'; return v; }

// 土の切り口（管の通る下の段）
export function paintSoil(c, w, h, seed = 4) {
  const r = rng(seed * 991); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#a87a52'); g.addColorStop(0.16, '#98694a'); g.addColorStop(1, '#6f4b41'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < w / 14; i++) { const [x, y] = [r() * w, 20 + r() * h]; c.globalAlpha = 0.16; c.fillStyle = r() < 0.5 ? '#5a3a36' : '#c99a6c'; c.beginPath(); c.ellipse(x, y, 14 + r() * 50, 4 + r() * 10, r() * 0.3, 0, 7); c.fill(); } c.globalAlpha = 1;
  for (let i = 0; i < w / 46; i++) { const [x, y, q] = [r() * w, 22 + r() * (h - 26), 4 + r() * 9]; c.fillStyle = ['#c9b39a', '#b79f8e', '#d8c6a8'][i % 3]; c.strokeStyle = '#5f4138'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y, q * 1.3, q, r(), 0, 7); c.fill(); c.stroke(); }
  c.strokeStyle = '#d9b98c'; c.lineWidth = 2.4; c.globalAlpha = 0.5; for (let i = 0; i < w / 110; i++) { let x = r() * w; let y = 6; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 26; y += 8 + r() * 10; c.lineTo(x, y); } c.stroke(); } c.globalAlpha = 1;
  c.fillStyle = '#8cc266'; c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= w + 12; x += 12) c.lineTo(x, 7 + ((x / 12) % 2) * 5 + r() * 3); c.lineTo(w, 0); c.fill(); c.strokeStyle = '#5f9a4c'; c.lineWidth = 2; c.stroke();
  // 土の中の物：化石・長ぐつ・にんじん
  if (w >= 1000) { c.strokeStyle = '#efe0c0'; c.lineWidth = 3; c.lineCap = 'round'; const [fx, fy] = [w * 0.9, h * 0.74]; c.beginPath(); for (let a = 0; a < 15; a += 0.3) c.lineTo(fx + Math.cos(a) * a * 1.25, fy + Math.sin(a) * a * 1.25); c.stroke(); }
  c.save(); c.globalAlpha = 0.9; c.fillStyle = c.createPattern(paper(), 'repeat'); c.fillRect(0, 0, w, h); c.restore(); void PI;
}
