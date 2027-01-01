// 水彩と色えんぴつの塗り。形を1つ描くたびに：下の色 → 光と陰のにじみ → 紙の目 → 色の濃い線。
// B(ctx) で筆を作り、b.ell・b.blob・b.limb … で描く。単位はゲームの世界の長さ。
const mixc = (a, b, k) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const [x, y] = [p(a), p(b)]; return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export const mix = mixc;
export const dark = (c, k = 0.45) => mixc(c, '#3b2444', k);
export const light = (c, k = 0.4) => mixc(c, '#fffaf0', k);

let grain = null;
export function paper() {
  if (grain) return grain;
  const n = 256; grain = document.createElement('canvas'); grain.width = grain.height = n; const g = grain.getContext('2d'); const d = g.createImageData(n, n);
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * n; i++) { const v = r() < 0.5 ? 255 : 90; d.data[i * 4] = d.data[i * 4 + 1] = v; d.data[i * 4 + 2] = v === 255 ? 255 : 110; d.data[i * 4 + 3] = r() * 26; }
  g.putImageData(d, 0, 0); return grain;
}

// 点をなめらかにつなぐ（閉じた形）
export function smooth(c, pts, close = true) {
  const n = pts.length; c.beginPath();
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const p0 = pts[close ? (i - 1 + n) % n : Math.max(0, i - 1)]; const p1 = pts[i]; const p2 = pts[(i + 1) % n]; const p3 = pts[close ? (i + 2) % n : Math.min(n - 1, i + 2)];
    if (i === 0) c.moveTo(p1[0], p1[1]);
    c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (close) c.closePath();
}

export function B(c, o = {}) {
  const lw = o.lw ?? 2.6; const eyes = [];
  // いまの道すじを塗る。box：[x, y, w, h]（にじみの大きさ）
  const ink = (fill, [x, y, w, h], s = {}) => {
    c.fillStyle = fill; c.fill();
    if (!s.flat) {
      c.save(); c.clip();
      const g = c.createRadialGradient(x + w * 0.32, y + h * 0.22, 0, x + w * 0.32, y + h * 0.22, Math.max(w, h) * 0.75);
      g.addColorStop(0, 'rgba(255,252,240,.5)'); g.addColorStop(0.55, 'rgba(255,252,240,0)'); c.fillStyle = g; c.fillRect(x - 4, y - 4, w + 8, h + 8);
      const d = c.createLinearGradient(0, y + h * 0.45, 0, y + h); d.addColorStop(0, 'rgba(70,40,110,0)'); d.addColorStop(1, 'rgba(70,40,110,.2)'); c.fillStyle = d; c.fillRect(x - 4, y - 4, w + 8, h + 8);
      c.restore();
    }
    if (s.line !== false) { c.strokeStyle = s.line ?? dark(fill); c.lineWidth = s.lw ?? lw; c.lineJoin = c.lineCap = 'round'; c.stroke(); }
  };
  const b = {
    c, eyes,
    ell(x, y, rx, ry, fill, rot = 0, s) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); ink(fill, [x - rx, y - ry, rx * 2, ry * 2], s); return b; },
    blob(pts, fill, s) { smooth(c, pts); const X = pts.map((p) => p[0]); const Y = pts.map((p) => p[1]); const [x, y] = [Math.min(...X), Math.min(...Y)]; ink(fill, [x, y, Math.max(...X) - x, Math.max(...Y) - y], s); return b; },
    poly(pts, fill, s) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); const X = pts.map((p) => p[0]); const Y = pts.map((p) => p[1]); const [x, y] = [Math.min(...X), Math.min(...Y)]; ink(fill, [x, y, Math.max(...X) - x, Math.max(...Y) - y], s); return b; },
    // 手足・しっぽ：太い線（ふちどりつき）
    limb(pts, w, fill, s = {}) { c.lineJoin = c.lineCap = 'round'; smooth(c, pts, false); c.strokeStyle = s.line ?? dark(fill); c.lineWidth = w + lw * 2; c.stroke(); smooth(c, pts, false); c.strokeStyle = fill; c.lineWidth = w; c.stroke(); return b; },
    line(pts, col, w = 2.2) { c.lineJoin = c.lineCap = 'round'; smooth(c, pts, false); c.strokeStyle = col; c.lineWidth = w; c.stroke(); return b; },
    dot(x, y, r, col) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); return b; },
    spot(x, y, rx, ry, col, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fillStyle = col; c.fill(); return b; },
    // 体の中だけに模様を塗る
    within(path, fn) { c.save(); path(); c.clip(); fn(); c.restore(); return b; },
    cheek(x, y, r = 4, col = 'rgba(255,110,110,.5)') { return b.spot(x, y, r * 1.3, r * 0.85, col); },
    // 目は後で描く（泥の上にも見えるように）。kind：dot・big・sleepy・ring
    eye(x, y, r = 3.4, kind = 'dot') { const m = c.getTransform(); eyes.push({ x, y, r, kind, m }); return b; },
    mouth(x, y, w = 5, kind = 'w') { c.strokeStyle = '#4a2c40'; c.lineWidth = 1.9; c.lineCap = 'round'; c.beginPath(); if (kind === 'w') { c.arc(x - w / 2, y, w / 2, 0.1, Math.PI - 0.1); c.moveTo(x + w - 0.2, y); c.arc(x + w / 2, y, w / 2, 0.1, Math.PI - 0.1); } else c.arc(x, y - w * 0.3, w, 0.35, Math.PI - 0.35); c.stroke(); return b; },
  };
  return b;
}

// 目：閉じる（shut 0〜1）・よろこぶ（happy）
export function drawEyes(c, eyes, { shut = 0, happy = false } = {}) {
  for (const e of eyes) {
    c.save(); c.setTransform(e.m); const { x, y, r } = e; const col = '#33203a';
    if (happy || shut > 0.6) { c.strokeStyle = col; c.lineWidth = Math.max(1.8, r * 0.62); c.lineCap = 'round'; c.beginPath(); if (happy) c.arc(x, y + r * 0.5, r * 1.1, Math.PI * 1.12, Math.PI * 1.88); else { c.moveTo(x - r, y); c.lineTo(x + r, y); } c.stroke(); } else {
      if (e.kind === 'big' || e.kind === 'ring') { c.beginPath(); c.arc(x, y, r * 1.65, 0, 7); c.fillStyle = e.kind === 'ring' ? '#ffe9a8' : '#fffdf6'; c.fill(); c.strokeStyle = col; c.lineWidth = 1.5; c.stroke(); }
      c.beginPath(); c.ellipse(x, y, r * 0.92, r * 1.12, 0, 0, 7); c.fillStyle = col; c.fill();
      if (e.kind === 'sleepy') { c.beginPath(); c.rect(x - r * 1.4, y - r * 1.6, r * 2.8, r * 1.3); c.fillStyle = e.lid ?? '#c9a58a'; c.fill(); c.beginPath(); c.moveTo(x - r * 1.3, y - r * 0.3); c.lineTo(x + r * 1.3, y - r * 0.3); c.strokeStyle = col; c.lineWidth = 1.8; c.stroke(); }
      c.beginPath(); c.arc(x + r * 0.28, y - r * 0.4, r * 0.38, 0, 7); c.fillStyle = '#fff'; c.fill();
    }
    c.restore();
  }
}
