// 画面の入口：題名（泥を洗って始める）→ 景色（山と6匹）→ 庭（1匹を洗う）→ 夜 → … → 正体が起きる。
// 決まりは心臓部（core）。ここは、時計・押した所・画面の移り変わりだけを持つ。
import * as G from '../core/game.js';
import { FRIENDS, SKY, TRAITS } from '../core/friends.js';
import { MOUNTAINS, toScene } from '../core/mountains.js';
import { DT, newSim, setPipe, step } from '../core/sim.js';
import { aimAt, guess, measure } from '../core/guess.js';
import { nudge, watch } from '../core/features.js';
import { VERSION } from '../version.js';
import { TEST, SCENE, SCENES, scene, now, loop } from './test.js';
import { load, save, wipe, loadSettings, saveSettings, loadRecords, saveRecords, addCount, setMax, exportText, importText } from './store.js';
import { wake, play, setAudio } from './audio.js';
import { startSounds, tune, water } from './sounds.js';
import { openDialog, closeDialog, dialogOpen, setDialogFace } from './dialog.js';
import { openGlossary } from './glossary.js';
import { SKYPIC } from './glossary-data.js';
import { big, num, time } from './format.js';
import { startPlaylog, exportPlaylog, runStart, runResume, runInput, note } from './playlog.js';
import { menuTick, startMenu } from './menu.js';
import { Stage, faceOf } from './stage.js';
import { mudCloth } from './mud.js';
import { PipeBar } from './pipebar.js';

const $ = (q) => document.querySelector(q);
const stage = new Stage($('#stage'));
let s = load(); let rec = { best: {}, met: [], open: 0, ...loadRecords() };
const settings = loadSettings(); setAudio(settings); startSounds();
setDialogFace(({ title }) => `<h2>${title}</h2><button class="soap mini" data-act="close">とじる</button><div data-dlg="body"></div><div data-dlg="foot"></div>`);

let mode = 'title'; let S = null; let list = []; let pend = null; let aim = { x: 640, y: 330 }; let press = false; let acc = 0; let n = 0; let ghost = null; let ghostT = 0; let clock = 0; let mudA = 0.9; let duskNow = 0; let duskTo = 0; let info = null; let fresh = null; let weakSay = null; let weakT = 0; let est = {}; let estQ = []; let rate = 0; let day0 = now(); let after = []; let zoneLit = null; let lastSay = ''; let cover = null; let freeze = false;
const hillZones = () => s.zones;

// ---- 1回の遊び ----
function begin(mountain = 0, seed = Date.now() % 100000) { s = G.newGame(seed, mountain); runStart(seed, s, { opt: mountain }); day0 = now(); persist(); valley(); }
function persist() { save(s); saveRecords(rec); } // ?test の時は、store.js が別の所に保存する
function input(x) { const b = s; s = G.act(s, x); if (s !== b) runInput(x, s); }
function startSim(place) { S = G.simFor(s, place); list = []; n = 0; acc = 0; pend = null; ghost = null; }
// いま洗っている分を、1日の続きに書きもどす
function commit() {
  if (!S) return; const used = s.water - S.water > 1e-6;
  if (used) { const x = ['spray', S.place, list]; const t = G.settle(s, S); s = t; runInput(x, s); setMax(rec, 'drop', s.stats.best); addCount(rec, 'spray'); } else if (S.pipe.join() !== s.pipe.join()) input(['pipe', [...S.pipe]]);
  S = null;
}
function code(c, k = 1) { if (list.length && !Array.isArray(c) && list[list.length - 2] === c) list[list.length - 1] += k; else list.push(c, k); }
function repipe(p, id) {
  if (!G.canPipe(s, p)) return; const was = [...(S ? S.pipe : s.pipe)]; play(p.length >= was.length ? 'put' : 'out'); addCount(rec, 'pipe'); rec.miss = watch(rec.miss, s, ['pipe', p]);
  if (S && n > 0) { pend = [...p]; setPipe(S, p); code([...p]); } else { input(['pipe', [...p]]); if (S) startSim(S.place); }
  if (fresh === id) fresh = null; bar.set({ pipe: p, friends: s.friends, slots: G.slotsOf(s), fresh }); showInfo(null); diff = 0; const r0 = rateOf(was); prev = { ...est }; prevT = 3; reckon(); if (r0 > 0 && Math.abs(rate / r0 - 1) > 0.02) { diff = rate / r0; diffT = 4; drawRate(); } ghostGo(); persist();
}
let prev = {}; let prevT = 0; const turnOf = (k) => (prevT > 0 && prev[k] && est[k] && Math.min(prev[k], est[k]) < 999 ? (est[k] > prev[k] * 1.15 ? 'worse' : est[k] < prev[k] * 0.87 ? 'better' : '') : ''); let washT = 0; let diff = 0; let diffT = 0; let skip = null;
const pipeNow = () => S?.pipe ?? s?.pipe ?? [];

// うすい水の試し打ち：管を直すたびに 1.7 秒だけ。水はへらない
function ghostGo() { if (!S) return; ghost = newSim({ place: S.place, pipe: pipeNow(), water: 9, seed: 3, mountain: s.mountain, sky: G.skyOf(s) }); ghost.foes.forEach((b, i) => { const q = S.foes[i]; Object.assign(b, { x: q.x, y: q.y, dir: q.dir, clock: q.clock, open: q.open, ph: q.ph, gx: q.gx, gy: q.gy, hp: q.hp > 0 ? 1e15 : 0 }); }); ghost.aimer = { slip: 6, seed: 2, zone: S.wall ? litZone() : null }; ghostT = 1.7; }
let lastZone = null; // 「1秒に落ちる量」は、さいごに洗った所（まだなら手前の所）で測る
// (x, y) に一番近い、まだ泥のある所
const zoneAt = (x, y) => { let best = null; let bd = 1e9; MOUNTAINS[s.mountain].zones.forEach((z, i) => { if (hpNow(i) <= 0) return; for (const e of z.shape) { const [ex, ey, rx, ry] = toScene(e); const q = Math.hypot((x - ex) / rx, (y - ey) / ry); if (q < bd) { bd = q; best = i; } } }); return best; };
function aimZone() { if (!S?.wall) return; const z = zoneAt(1000 - aim.x, aim.y); if (z === null || z === litZone()) return; lastZone = z; rate = rateOf(pipeNow()); diffT = 0; drawRate(); }
const litZone = () => { if (lastZone !== null && s.zones[lastZone] > 0) return lastZone; const i = s.zones.findIndex((h) => h > 0); return i < 0 ? null : i; };

// 見込み：いまの管で何秒かかるか。1コマに1匹ずつ計算する
function reckon() { est = {}; speed = {}; estQ = mode === 'valley' ? [...G.present(s), ...s.zones.map((h, i) => (h > 0 ? i : -1)).filter((i) => i >= 0)] : []; const o = { ...s, pipe: pipeNow() }; void o; rate = rateOf(pipeNow()); drawRate(); }
const rateOf = (p) => measure({ ...s, pipe: p }, p, S?.place ?? 'mountain', S?.wall === false ? null : litZone(), 1.5);
const rateName = () => (S?.wall === false ? FRIENDS[S.place].name : litZone() === null ? '' : MOUNTAINS[s.mountain].zones[litZone()].name);
let speed = {}; let tagT = 0; const hpNow = (i) => (S?.wall ? Math.max(0, S.foes[i].hp) : s.zones[i]); // 山の所の、いまの残り
function freshTags(dt) { tagT += dt; if (tagT < 0.3 || mode !== 'valley' || !S || estQ.length) return; tagT = 0; for (const k of Object.keys(speed)) est[k] = hpNow(k) / speed[k]; s.zones.forEach((_, i) => zoneTag(i)); kids.forEach((k) => herdTag(k.id)); placeKids(); }
const put = (el, html) => { if (el.dataset.was !== html) { el.dataset.was = html; el.innerHTML = html; } };
function estStep() { const k = estQ.shift(); if (k === undefined) return; const o = { ...s, pipe: pipeNow() }; if (typeof k === 'number') { speed[k] = Math.max(0.01, measure(o, o.pipe, 'mountain', k, 1)); est[k] = hpNow(k) / speed[k]; } else est[k] = guess(o, k, 1.5); if (!estQ.length) herd(); else if (typeof k === 'string') herdTag(k); else zoneTag(k); }
const sec = (x) => (x > 999 ? 'まだ むり' : `約${Math.max(1, Math.ceil(x))}秒`);
function drawRate() { const name = s ? rateName() : ''; const moved = name !== drawRate.was; drawRate.was = name; bar.extra.innerHTML = `<span>${name ? `<i class="${moved ? 'moved' : ''}">${name}</i>が ` : ''}${stage.tall && name ? '<br>' : ''}1秒に落ちる量</span><b class="${diffT > 0 ? (diff > 1 ? 'up' : 'down') : ''}">${diffT > 0 ? `<em>${diff > 1 ? '▲' : '▼'}×${diff >= 10 ? Math.round(diff) : diff.toFixed(diff < 0.1 ? 2 : 1)}</em> ` : ''}${big(rate)}</b>`; }

// ---- 画面の移り変わり ----
function show(m) { mode = m; document.body.dataset.screen = m; const back = $('#soaps'); back.className = m === 'yard' ? 'back' : ''; back.innerHTML = m === 'yard' ? '<button class="soap blue mini" data-act="back">もどる</button>' : ''; bar.set({ pipe: pipeNow(), friends: s?.friends ?? [], slots: s ? G.slotsOf(s) : 3, fresh }); days(); }
let lock = 0; let signY = 0;
function valley() { press = false; lock = 0.35; stage.enterValley(); startSim('mountain'); stage.setHill(s.mountain, hillZones()); stage.wake = s.over ? 1 : 0; show('valley'); herd(); reckon(); }
function yard(id) { commit(); showInfo(null); weakSay = null; startSim(id); const f = FRIENDS[id]; stage.enterYard(id, S.foes.map((b) => b.hp / b.max)); show('yard'); $('#herd').innerHTML = ''; reckon(); note('場面', `洗う:${f.name}`); ghostT = 0; }
const later = (ms, fn) => after.push({ t: ms / 1000, fn });
function cleanKid(id) { stage.cleaned = 1; play('clean'); const b0 = S.foes[0]; for (const b of S.foes) { const p = { x: 1000 - b.x, y: b.y - 40 }; stage.burst(p.x, p.y, S.foes.length > 4 ? 5 : 26); stage.maskOf(`${id}${b.i}`, id).to('a', 0, 0, 0, 1e9); } void b0; commit(); addCount(rec, 'kids'); if (!rec.met.includes(id)) rec.met.push(id); fresh = id; persist(); banner(FRIENDS[id].name, 'ぴかぴか！ 仲間になった', 1700); const go = () => { if (skip?.go !== go) return; skip = null; $('#banner').hidden = true; valley(); showInfo(id, true); if (s.water < 0.05) night(); }; skip = { go, t: 0 }; later(1700, go); S = null; mode = 'glad'; }
function cleanZone(i) { press = false; const z = MOUNTAINS[s.mountain].zones[i]; commit(); const h = stage.hill.mud; const [x, y] = toScene(z.shape[0]); stage.flakes(h.to(z.id, 0, z.shape[0][0], z.shape[0][1], 1e9).filter((_, k) => k % 9 === 0).slice(0, 7), 16, -6, 0.92, z.trait); stage.burst(x, y, 30); stage.shake = 1; play('zone'); rec.miss = { ...rec.miss }; persist(); if (s.over) { finale(); return; } banner(`${z.name}が きれいになった！`, G.slotsOf(s) < 10 ? '管が 1つのびた' : 'あと少し', 2200); valley(); }
function night() { if (mode === 'night' || s.over) return; commit(); showInfo(null); mode = 'night'; duskTo = 1; play('night'); water(0); $('#herd').innerHTML = ''; later(1300, () => { const d0 = s.day; input(['night']); rec.laps.push(Math.round((now() - day0) / 1000)); day0 = now(); persist(); const d = MOUNTAINS[s.mountain].days; if (d0 === d) { fest(); return; } banner(`${s.day}日目`, d - s.day === 0 ? 'きょうが お祭りまえの さいごの日' : SKY[G.skyOf(s)]?.say ?? (d > s.day ? `お祭りまで あと${d - s.day}日` : ''), 1900, true); morning(); }); }
function morning() { valley(); play('morning'); duskTo = 0; }
// お祭りの夜（山がまだ残っている時）：ちょうちんの下で、仲間がおどる。つづけるを押すと、次の朝
function fest() { mode = 'fest'; party = null; duskTo = 0.55; const z = MOUNTAINS[s.mountain].zones; const done = s.zones.reduce((a, h, i) => a + 1 - h / z[i].hp, 0) / z.length; show('fest'); stage.enterValley(); stage.setHill(s.mountain, hillZones()); $('#herd').innerHTML = ''; play('finale'); banner('お祭りの夜', `山は ${Math.floor(done * 100)}% きれいになった。仲間は ${s.friends.length}匹。山の正体は、まだ夢の中`, 0); for (let i = 0; i < 5; i++) later(400 + i * 500, () => stage.burst(120 + i * 170, 90 + (i % 2) * 60, 22)); later(900, () => { if (mode === 'fest') $('#soaps').innerHTML = '<button class="soap green" data-act="fest" data-main>つづけて洗う</button>'; }); }
function finale() { mode = 'finale'; party = null; showInfo(null); stage.setHill(s.mountain, hillZones()); stage.clearHill(); rec.best[MOUNTAINS[s.mountain].id] = Math.min(rec.best[MOUNTAINS[s.mountain].id] ?? 999, s.won); rec.open = Math.max(rec.open, Math.min(MOUNTAINS.length - 1, s.mountain + 1)); persist(); show('finale'); $('#herd').innerHTML = ''; stage.cleaned = 1; later(600, () => { play('finale'); for (let i = 0; i < 4; i++) later(i * 420, () => stage.burst(140 + i * 190, 120 + (i % 2) * 90, 24)); }); later(1500, () => { const m = MOUNTAINS[s.mountain]; banner(`${m.name}は、${m.truth}だった！`, `${s.won}日で まるごと洗えた${s.won <= m.days ? '。お祭りに まにあった' : ''}`, 0); endSoaps(); }); }
function endSoaps() { const nx = s.mountain + 1; $('#soaps').innerHTML = `${MOUNTAINS[nx] ? `<button class="soap green" data-act="start:${nx}" data-main>つぎの山へ</button>` : ''}<button class="soap blue" data-act="start:${s.mountain}">もう一度あらう</button><button class="soap" data-act="title">はじめの絵</button>`; }
function banner(a, b = '', ms = 1500, sun = false) { const el = $('#banner'); el.className = sun ? 'sun' : ''; el.innerHTML = `${a}${b ? `<small>${b}</small>` : ''}`; el.hidden = false; banner.id = (banner.id ?? 0) + 1; const k = banner.id; if (ms) later(ms, () => { if (banner.id === k) el.hidden = true; }); }

// ---- 題名：画面ぜんぶの泥を、自分で洗う ----
function title() {
  commit(); S = null; stage.enterValley(); stage.setHill(s?.mountain ?? 0, s && !s.over ? s.zones : MOUNTAINS[s?.mountain ?? 0].zones.map((z) => z.hp)); stage.wake = 0; $('#banner').hidden = true; mode = 'title'; document.body.dataset.screen = 'title'; $('#herd').innerHTML = ''; $('#soaps').innerHTML = ''; $('#soaps').className = ''; bar.set({ pipe: [], friends: [], slots: 3 }); showInfo(null); makeCover();
}
function makeCover() {
  const cv = $('#cover'); const { w, h, d } = stage; cv.width = w * d; cv.height = h * d; cv.style.width = `${w}px`; cv.style.height = `${h}px`; cv.hidden = false; cv.className = ''; const c = cv.getContext('2d'); c.scale(d, d); mudCloth(c, w, h, 'mud', 11, 2.4);
  const g = c.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.7); g.addColorStop(0, 'rgba(255,225,180,.16)'); g.addColorStop(1, 'rgba(40,20,20,.42)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.textAlign = 'center'; const f = Math.min(44, w / 13); const ty = h * (stage.tall ? 0.68 : 0.74); c.font = `700 ${f}px "UD Digi Kyokasho NK-B","UD デジタル 教科書体 NK-B","Yu Gothic UI",sans-serif`; const wave = () => { c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(w / 2 - f * 5.6 + (i / 40) * f * 11.2, ty + f * 0.7 + Math.sin(i * 0.9) * f * 0.14); c.stroke(); };
  c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(60,35,25,.55)'; c.lineWidth = f * 0.26; c.strokeText('押しつづけて、洗ってみよう', w / 2, ty + 2); wave(); c.fillStyle = c.strokeStyle = '#fff1d2'; c.fillText('押しつづけて、洗ってみよう', w / 2, ty); c.lineWidth = f * 0.13; wave(); c.globalCompositeOperation = 'destination-out'; // 泥に指で書いた字
  { const q = stage.manPx(); c.fillStyle = '#000'; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; const r = q.r * (1 + 0.07 * Math.sin(a * 7) + 0.05 * Math.sin(a * 11 + 1)); c.lineTo(q.x + Math.cos(a) * r * 1.08, q.y + Math.sin(a) * r); } c.fill(); // だれが洗うのかが分かるよう、アライグマの顔の所だけ、先にふいてある
    c.lineWidth = f * 0.7; c.strokeStyle = '#000'; for (const k of [0, 1]) { c.beginPath(); c.moveTo(w * 0.3 + k * f * 0.3, h * 0.27 + k * f * 1.1); c.quadraticCurveTo(w * 0.42, h * 0.2 + k * f * 1.1, w * 0.56 - k * f * 0.6, h * 0.26 + k * f * 1.1); c.stroke(); } }
  cover = { c, grid: new Set(), all: 0, off: false, last: null }; for (let y = 0; y < 14; y++) for (let x = 0; x < 24; x++) cover.all++;
}
function rub(px, py) { const { w, h } = stage; const r = Math.min(104, w * 0.1); const c = cover.c; const pts = cover.last ? Array.from({ length: 6 }, (_, i) => [cover.last[0] + ((px - cover.last[0]) * (i + 1)) / 6, cover.last[1] + ((py - cover.last[1]) * (i + 1)) / 6]) : [[px, py]]; cover.last = [px, py]; for (const [x, y] of pts) { const g = c.createRadialGradient(x, y, r * 0.35, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.75, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); for (let b = 0; b < 14; b++) for (let a = 0; a < 24; a++) if (Math.hypot(((a + 0.5) * w) / 24 - x, ((b + 0.5) * h) / 14 - y) < r * 0.85) cover.grid.add(b * 24 + a); } if (cover.grid.size > cover.all * 0.34) uncover(); }
function uncover() { if (!cover || cover.off) return; cover.off = true; { const { w } = stage; const c = cover.c; c.fillStyle = '#000'; for (let x = 0, i = 0; x < w + 60; x += 46, i++) { c.beginPath(); c.ellipse(x, 0, 34, 24 + ((i * 53) % 60), 0, 0, 7); c.fill(); } } play('zone'); $('#cover').classList.add('off'); later(950, () => { $('#cover').hidden = true; }); later(250, titleSoaps); press = false; water(0); }
function titleSoaps() { if (mode !== 'title') return; const going = s && !s.over; const l = MOUNTAINS.slice(0, rec.open + 1).map((m, i) => `<button class="soap ${going ? 'mini' : 'green'}" data-act="start:${i}" ${going ? '' : i === rec.open ? 'data-main' : ''}>${rec.open || going ? m.name : 'はじめる'}<small>${rec.best[m.id] ? `いちばん早くて${rec.best[m.id]}日` : rec.open || going ? 'はじめから' : ''}</small></button>`).join(''); $('#soaps').innerHTML = `${going ? `<button class="soap green" data-act="resume" data-main>つづきから<small>${MOUNTAINS[s.mountain].name}・${s.day}日目</small></button>` : ''}${l}<button class="soap blue mini" data-act="help">遊び方</button><button class="soap blue mini" data-act="settings">設定</button>`; }
const TITLE = [...'どろ山まるあらい']; const TCOL = ['#8b5a34', '#a8703f', '#5f9a3f', '#f08a2c', '#ef5f7c', '#2c9fd0', '#7a5fc8', '#21a38b'];
function drawTitle(c) { // 黒いふち → 白いふち → 字、の順に全部の字を塗る（となりの字のふちで、点々がかくれない）
  c.save(); if (stage.tall) { c.translate(20, -520); c.scale(1.28, 1.28); } c.textAlign = 'center'; c.lineJoin = 'round';
  for (const pass of [0, 1, 2]) TITLE.forEach((ch, i) => { const up = i < 3; const x = up ? 246 + i * 128 : 160 + (i - 3) * 114; const y = (up ? 150 : 270) + Math.sin(clock * 1.6 + i) * 4; const f = up ? 124 : 112; c.save(); c.translate(x, y); c.rotate(Math.sin(i * 2.1) * 0.07); c.font = `900 ${f}px "HGP創英角ポップ体","HGSoeiKakupoptai","UD Digi Kyokasho NK-B","UD デジタル 教科書体 NK-B","Yu Gothic UI",sans-serif`; if (pass < 2) { c.lineWidth = pass ? 20 : 30; c.strokeStyle = pass ? '#fffdf4' : '#4a3340'; c.strokeText(ch, 0, 0); } else { const g = c.createLinearGradient(0, -f * 0.8, 0, f * 0.1); g.addColorStop(0, '#fff6d8'); g.addColorStop(0.35, TCOL[i]); g.addColorStop(1, TCOL[i]); c.fillStyle = g; c.fillText(ch, 0, 0); } c.restore(); });
  c.font = '800 30px "Arial Rounded MT Bold","UD Digi Kyokasho NK-B",sans-serif'; c.lineWidth = 9; c.strokeStyle = '#4a3340'; c.strokeText('Raccoon Rinse', 392, 320); c.fillStyle = '#fffdf4'; c.fillText('Raccoon Rinse', 392, 320); c.restore();
}

// ---- 景色にいる子（DOM のボタン。絵は canvas） ----
const SPOTS = [70, 205, 340, 475, 610, 735]; const TALL = [68, 211, 354, 497, 640, 783];
let kids = []; let seat = { at: [] };
function herd() { if (mode !== 'valley') return; const now6 = G.present(s); if (seat.m !== s.mountain || seat.seed !== s.seed) seat = { m: s.mountain, seed: s.seed, at: Array(6).fill(null) }; seat.at = seat.at.map((id) => (now6.includes(id) ? id : null)); for (const id of now6) if (!seat.at.includes(id)) seat.at[seat.at.indexOf(null)] = id; kids = seat.at.map((id, i) => ({ id, x: (stage.tall ? TALL : SPOTS)[i] })).filter((k) => k.id); const el = $('#herd'); const key = kids.map((k) => k.id).join() + s.zones.map((h) => +(h > 0)).join('') + s.mountain; if (el.dataset.key !== key || !el.firstChild) { el.dataset.key = key; el.innerHTML = s.zones.map((h, i) => (h > 0 ? `<span class="zt" data-z="${i}"></span>` : '')).join('') + kids.map((k) => `<button class="kid" data-act="go:${k.id}" aria-label="${FRIENDS[k.id].name}を洗う"><span class="tag"></span></button>`).join(''); } placeKids(); kids.forEach((k) => herdTag(k.id)); s.zones.forEach((_, i) => zoneTag(i)); }
function zoneTag(i) { const el = document.querySelector(`[data-z="${i}"]`); if (!el) return; const z = MOUNTAINS[s.mountain].zones[i]; const e = est[i]; const good = SKY[G.skyOf(s)]?.trait === z.trait; put(el, `<u class="t-${z.trait}"></u>${good ? skyIcon(G.skyOf(s)) : ''}<em class="${e > (S?.water ?? s.water) ? 'far' : ''}">${e === undefined ? '…' : sec(e)}</em>`); el.classList.toggle('good', good); el.dataset.turn = turnOf(i); el.classList.toggle('ask', weakSay === z.trait); }
function herdTag(id) { const el = document.querySelector(`[data-act="go:${id}"]`); if (!el) return; const f = FRIENDS[id]; const e = est[id]; const good = SKY[G.skyOf(s)]?.trait === f.trait; put(el.firstChild, `<u class="t-${f.trait}" title="${TRAITS[f.trait].name}"></u>${f.fx}<em class="${e > (S?.water ?? s.water) ? 'far' : ''}">${good ? skyIcon(G.skyOf(s)) : ''}${e === undefined ? '…' : sec(e)}</em>`); el.firstChild.classList.toggle('good', good); el.firstChild.dataset.turn = turnOf(id); el.classList.toggle('point', !s.friends.length && id === 'piglets'); }
function placeKids() { const { k } = stage.v; for (const el of document.querySelectorAll('[data-z]')) { const z = MOUNTAINS[s.mountain].zones[el.dataset.z]; const q = stage.hill && hpNow(el.dataset.z) < z.hp * 0.75 ? stage.hill.mud.spot(z.id) : null; const [x, y, , ry] = toScene(q ? [q.x, q.y, 1, 1] : z.shape[0]); const p = stage.toPx(1000 - x, y - ry * 0.35); el.style.left = `${Math.max(stage.tall ? 34 : 50, p.x) / Z}px`; el.style.top = `${Math.max(signY, p.y) / Z}px`; } for (const q of kids) { const el = document.querySelector(`[data-act="go:${q.id}"]`); if (!el) continue; const p = stage.toPx(1000 - q.x, 436); const w = stage.tall ? 51 : Math.max(68, 122 * k); const h = 74 * k + 26 * Z; el.style.width = `${w}px`; el.style.height = `${h}px`; el.style.left = `${p.x - w / 2}px`; el.style.top = `${p.y - h + (stage.tall ? 40 : stage.h < 430 ? 8 : 16 * Z)}px`; } }
// 終わりのお祭り：洗った仲間が、正体の背中にのる。上にちょうちん。のる場所は、正体の絵の一番上のふちを読んで決める
let party = null;
function seats() { const h = stage.hill; const v = h.body; const g = v.getContext('2d'); const d = g.getImageData(0, 0, v.width, v.height).data; const top = (px) => { for (let y = 0; y < v.height; y += 2) if (d[(y * v.width + px) * 4 + 3] > 200) return y; return -1; }; const on = []; for (let x = 4; x < v.width; x += 4) { const y = top(x); if (y < 0) continue; const [sx, sy] = toScene([h.box[0] + x / h.res, h.box[1] + y / h.res, 1, 1]); if (sy > 104 && sy < 330) on.push([sx, sy]); } const n = s.friends.length; return s.friends.map((id, i) => { const [x, y] = on[Math.floor(((i + 0.5) / n) * on.length)] ?? [400, 200]; return { id, x, y: y + 6 }; }); }
function drawParty(c) {
  if (!party) party = { t: 0, at: mode === 'fest' ? s.friends.map((id, i) => ({ id, x: 40 + ((i + 0.5) / s.friends.length) * 760, y: 424 + (i % 2) * 8 })) : seats() }; party.t += 1 / 60; const t = party.t;
  c.strokeStyle = '#6a4a3a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-200, 30); for (let i = 0; i < 6; i++) c.quadraticCurveTo(-100 + i * 240, 66, 20 + i * 240, 34); c.stroke();
  for (let i = 0; i < 22; i++) { const x = -190 + i * 66; const u = (((x + 220) % 240) + 240) % 240 / 240; const y = 33 + Math.sin(u * Math.PI) * 17; c.save(); c.translate(x, y); c.rotate(Math.sin(clock * 1.7 + i) * 0.09); c.fillStyle = ['#ef5f5f', '#ffd35a', '#ff9a4a', '#fff3dc'][i % 4]; c.strokeStyle = '#7a3a34'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 20, 12, 15, 0, 0, 7); c.fill(); c.stroke(); c.globalAlpha = 0.4; c.beginPath(); c.moveTo(-10, 13); c.lineTo(10, 13); c.moveTo(-12, 20); c.lineTo(12, 20); c.moveTo(-10, 27); c.lineTo(10, 27); c.stroke(); c.globalAlpha = 1; c.fillStyle = '#5a3a34'; c.fillRect(-6, 3, 12, 4); c.fillRect(-6, 33, 12, 4); c.restore(); }
  for (const [i, q] of party.at.entries()) { const u = Math.min(1, Math.max(0, (t - 0.5 - i * 0.09) / 0.45)); if (u <= 0) continue; const drop = (1 - u) ** 2 * 260; const hop = u < 1 ? 0 : Math.abs(Math.sin(clock * 3.2 + i * 0.8)) * 9; const f = FRIENDS[q.id]; const k = 0.5 * Math.min(1.15, 62 / Math.max(46, { elephant: 84, polarbear: 92, kangaroo: 86, flamingo: 84, octopus: 78, fugu: 68, owl: 70 }[q.id] ?? 56)) * 1.25; stage.animal(c, q.id, `p${q.id}`, { t: clock + i, go: 0, open: true, i: 0, fly: f.move === 'flit' || f.move === 'dart' || f.move === 'school' ? 1 : 0, shut: 0, happy: true }, { x: q.x, y: q.y - drop - hop - (f.move === 'school' || f.move === 'dart' ? 22 : 0), face: i % 2 ? 1 : -1, k, clean: true }); }
}
function drawKids(c) { if (mode === 'finale' || mode === 'fest') { drawParty(c); return; } if (mode !== 'valley') return; for (const [i, q] of kids.entries()) { const f = FRIENDS[q.id]; const low = { hummingbird: 42, sardines: 50, bat: 20, owl: 4, fugu: 6, parrot: 4, woodpecker: 18 }[q.id] ?? 0; const kk = Math.min(0.78, 62 / Math.max(46, { elephant: 104, polarbear: 104, kangaroo: 92, flamingo: 96, octopus: 86, fugu: 72, owl: 74, woodpecker: 62, monkey: 76 }[q.id] ?? 56)); const left = (s.left[q.id]?.reduce((a, b) => a + b, 0) ?? f.hp) / f.hp; const o = { t: clock + i, go: 0, open: true, i: 0, fly: low ? 1 : 0, shut: (clock * 0.23 + i * 0.37) % 1 > 0.97 ? 1 : 0 }; const hop = Math.abs(Math.sin(clock * 2 + i * 1.7)) * 3; const m = f.n > 1 ? Math.min(f.n, 3) : 1; for (let j = 0; j < m; j++) { const key = `v${q.id}`; stage.maskOf(key, q.id).to('a', left, 10, -30, 1e9); stage.animal(c, q.id, key, { ...o, i: j }, { x: q.x + (j - (m - 1) / 2) * 34, y: 410 - low - hop, face: 1, k: kk * (m > 1 ? 0.8 : 1) * 1.15, left }); } } }

// ---- 文・日・説明の札 ----
function days() { if (!s) return; const d = MOUNTAINS[s.mountain].days; const el = $('#days'); const key = `${s.day}/${d}/${s.mountain}`; if (el.dataset.key === key) return; el.dataset.key = key; document.body.classList.toggle('day1', s.day === 1); el.dataset.left = s.day > d ? '' : s.day === d ? 'きょうまで' : `あと${d - s.day}日`; el.innerHTML = s.day > d ? [0, 1, 2].map((i) => `<i class="late">${i ? '' : `<b>${s.day}日目</b>`}${skyIcon(G.skyOf(s, s.day + i))}</i>`).join('') : Array.from({ length: d }, (_, i) => { const on = i + 1 === s.day; const past = i + 1 < s.day; return `<i><svg viewBox="0 0 24 36"><path d="M12 15 C6 20 4 29 2 34 L7 31 L12 35 L17 31 L22 34 C20 29 18 20 12 15Z" fill="${past ? '#cfd6dc' : '#fff'}" stroke="#8a7a90" stroke-width="1.5"/><circle cx="12" cy="10" r="8.5" fill="${past ? '#d9dfe4' : on ? '#fff3a8' : '#fff'}" stroke="#8a7a90" stroke-width="1.5"/><path d="M5 17 h14" stroke="${i === d - 1 ? '#e8447a' : '#58b6c9'}" stroke-width="3"/>${past ? '<path d="M7 10h3M14 10h3" stroke="#6a5a70" stroke-width="1.6"/>' : '<circle cx="9" cy="10" r="1.5" fill="#4a3340"/><circle cx="15" cy="10" r="1.5" fill="#4a3340"/>'}${on ? '<path d="M9 13 q3 3 6 0" stroke="#4a3340" stroke-width="1.4" fill="none"/>' : ''}</svg>${on || i === d - 1 ? `<b>${on ? i + 1 : '祭'}</b>` : ''}${past ? '' : skyIcon(G.skyOf(s, i + 1))}</i>`; }).join(''); }
const skyIcon = (k) => (k ? `<svg class="sky" viewBox="0 0 14 15"><title>${SKY[k].say}</title>${SKYPIC[k]}</svg>` : '');
const GOAL = 'お祭りまでに、あの どろ山を まるごと洗おう';
const weakText = () => G.nextTask({ ...s, over: false, friends: [...s.friends, '-'], pipe: [...pipeNow(), ...Array(10)] }, { weak: weakSay }).text;
function say() { const nd = s && mode === 'valley' && !weakSay ? nudge(rec.miss, { ...s, pipe: pipeNow() }) : null; bar.hint(weakSay && s && (mode === 'valley' || mode === 'yard') ? G.helpers({ ...s, pipe: pipeNow() }, weakSay) : nd?.glow?.({ ...s, pipe: pipeNow() }) ?? []); let t = ''; if (!s) return; if (mode === 'valley') { const i = s.zones.findIndex((h, k) => h > 0 && est[k] < S?.water * 0.95); t = !s.friends.length && s.day === 1 && clock % 9 < 4.5 ? GOAL : weakSay ? weakText() : nd?.tell ?? G.nextTask({ ...s, pipe: pipeNow() }, { reach: i >= 0 ? i : null, weak: weakSay }).text; zoneLit = !press && t.endsWith('落とせる') ? i : null; } else if (mode === 'yard') t = weakSay ? weakText() : S && S.water < 0.05 ? 'タンクの水が なくなった' : 'よごれた所を、押しつづけて洗おう'; else if (mode === 'night') t = '日が くれた。タンクに水をためよう'; else if (mode === 'fest') t = 'お祭りの日が きた！'; else if (mode === 'finale') t = `${MOUNTAINS[s.mountain].truth}が 目をさました`; else t = 'ぴかぴか！'; if (t !== lastSay) { lastSay = t; $('#say span').textContent = t; } }
function showInfo(id, isNew = false) { info = id; const el = $('#info'); if (!id) { el.hidden = true; return; } const f = FRIENDS[id]; el.innerHTML = `<img alt="" src="${faceOf(id)}"><h3>${f.fx}<small>${f.name}</small></h3><p>${f.say}</p>`; el.hidden = false; const L = bar.L.info; el.classList.toggle('low', !!L); el.style.cssText = L ? `left:${L.x}px;width:${L.w}px;bottom:${L.b}px;height:${L.h}px` : ''; if (isNew) play('press'); }

// ---- 毎コマ ----
function frame(ms) {
  menuTick(ms); if (freeze) return; const dt = Math.min(0.05, ms / 1000); clock += dt; lock -= dt; if (!document.hidden) { rec.playSec += dt; tune.tick(); }
  for (const a of [...after]) { a.t -= dt; if (a.t <= 0) { after.splice(after.indexOf(a), 1); a.fn(); } }
  duskNow += (duskTo - duskNow) * Math.min(1, dt * 4); weakT -= dt; if (weakT < 0) weakSay = null;
  const can = S && (mode === 'valley' || mode === 'yard') && !dialogOpen(); const fire = can && press && lock <= 0 && S.water > 0;
  if (can) { const busy = !S.wall || fire || S.drops.length || S.queue.length; if (busy) { acc += dt; let guard = 0; while (acc >= DT && guard++ < 5 && S) { acc -= DT; if (n % G.HOLD === 0) { const c = G.encode(aim.x, aim.y, press && lock <= 0 && S.water > 0); code(c); S.now = G.decode(c); if (S.now) S.keep = S.now; } n++; step(S, S.keep ?? { x: 640, y: 330 }, !!S.now); stage.read(S); sounds(S); ends(); } } if (S) { stage.peel(S); stage.flush(S, dt); } }
  if (ghost && ghostT > 0 && !fire) { ghostT -= dt; for (let i = 0; i < 2 && i < dt / DT; i++) { if (ghost.n % 20 === 0) ghost.aim2 = aimAt(ghost, ghost.aimer); if (ghostT > 0.35) step(ghost, ghost.aim2, true); else step(ghost, ghost.aim2, false); for (const e of ghost.ev) if (e.k === 'pop') stage.event(e, ghost); } } else ghost = null;
  water(fire ? 1 : 0, S ? Math.min(1, Math.log10(1 + (rate || 1)) / 7) : 0); estStep(); if (!fire) freshTags(dt); if (diffT > 0 && (diffT -= dt) <= 0) drawRate(); prevT -= dt; if (skip && mode === 'glad') skip.t += dt; if (mode !== 'title') say(); washT = fire && mode === 'valley' ? 0.9 : washT - dt; $('#herd').classList.toggle('washing', washT > 0);
  const want = s && mode !== 'title' ? 0.82 * (s.zones.filter((h) => h > 0).length / s.zones.length) : 0.5; mudA += (want - mudA) * Math.min(1, dt * 1.5);
  stage.draw({ sim: S && !(S.wall && mode === 'finale') ? S : null, ghost: ghostT > 0 && !fire ? ghost : null, aim: fire ? aim : ghost && ghostT > 0 ? ghost.aim2 ?? aim : aim, fire: fire || (ghost && ghostT > 0.35), water: S?.water ?? s?.water ?? G.TANK, tank: G.TANK, mudA, sky: s && mode !== 'title' && mode !== 'finale' ? G.skyOf(s) : null, dusk: duskNow, wake: mode === 'finale' ? 1 : 0, zoneLit: mode === 'valley' ? zoneLit : null, glad: mode === 'glad' || mode === 'finale' || mode === 'fest', sleep: mode === 'night', before: mode === 'title' ? drawTitle : drawKids }, dt);
}
function sounds(sim) { let hit = 0; let pop = 0; for (const e of sim.ev) { if (e.k === 'hit') { hit = Math.max(hit, Math.log10(1 + e.v)); if (e.weak) { weakSay = e.weak; weakT = 5; } else if (weakSay && e.b.trait === weakSay) weakSay = null; } if (e.k === 'pop') pop++; } if (pop) play('pop', pop); else if (hit && sim.n % 4 === 0) play(weakSay ? 'weak' : 'hit', hit); }
function ends() { if (!S) return; if (S.wall) { const i = S.foes.findIndex((b, k) => b.hp <= 0 && s.zones[k] > 0); if (i >= 0) { cleanZone(i); return; } } else if (S.over === 'clean') { cleanKid(S.place); return; } if (S.over === 'dry') { persist(); const was = S.wall; commit(); if (!was) { later(500, () => { valley(); night(); }); mode = 'glad2'; } else { startSim('mountain'); night(); } } }

// ---- 押した所 ----
const cv = $('#stage');
const point = (e) => { const p = stage.toWorld(e.clientX, e.clientY); aim = { x: Math.max(0, Math.min(992, p.x)), y: Math.max(0, Math.min(470, p.y)) }; };
cv.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; if (mode === 'glad' && skip?.t > 0.5) { skip.go(); return; } wake(); cv.setPointerCapture(e.pointerId); point(e); press = true; showInfo(null); if (mode === 'valley') aimZone(); });
addEventListener('pointermove', (e) => { if (e.target === cv || press) { point(e); if (press && mode === 'valley') aimZone(); } });
let kidHold = 0; let kidLong = false; // 子の上では、短く押しても長く押しても、その子の所へ行く（水は出さない）。点線の丸の中の押しつづけだけは、山を洗う
const inRing = (q) => { if (zoneLit === null) return false; const w = stage.toWorld(q.clientX, q.clientY); return stage.ring(zoneLit).some(([x, y, rx, ry]) => Math.hypot((1000 - w.x - x) / rx, (w.y - y) / ry) < 1); };
$('#herd').addEventListener('pointerdown', (e) => { const el = e.target.closest('.kid'); kidLong = false; if (e.button !== 0 || !el) return; wake(); const a = el.dataset.act; const q = { clientX: e.clientX, clientY: e.clientY }; const hill = !e.target.closest('.tag') && inRing(q); clearTimeout(kidHold); kidHold = setTimeout(() => { if (mode !== 'valley') return; kidLong = true; if (hill) { point(q); press = true; showInfo(null); aimZone(); } else { play('press'); act(a); } }, hill ? 200 : 260); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { clearTimeout(kidHold); if (kidLong) press = false; });
for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(k, () => { press = false; }); addEventListener('blur', () => { press = false; });
const cov = $('#cover'); cov.addEventListener('pointerdown', (e) => { wake(); cov.setPointerCapture(e.pointerId); cover.last = null; cover.on = true; rub(e.clientX, e.clientY); play('wash'); }); cov.addEventListener('pointermove', (e) => { if (cover?.on) { rub(e.clientX, e.clientY); if (Math.random() < 0.14) play('wash'); } }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) cov.addEventListener(k, () => { if (cover) cover.on = false; });
addEventListener('keydown', (e) => { if (dialogOpen()) return; if (mode === 'title' && cover && !cover.off && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); wake(); uncover(); } else if (e.key === 'Escape' && mode === 'yard') act('back'); else if (e.key === 'Escape') showInfo(null); });
const bar = new PipeBar($('#bar'), { change: repipe, plan: (p) => { if (!p) { drawRate(); return; } const v = p.join() === pipeNow().join() ? rate : rateOf(p); bar.extra.innerHTML = `<span>ここに置くと</span><b class="${v > rate * 1.02 ? 'up' : v < rate * 0.98 ? 'down' : ''}">${v > rate * 1.02 ? '▲' : v < rate * 0.98 ? '▼' : ''}${big(v)}</b>`; }, tap: (id) => { if (id && id === info && hovered === id) { hovered = null; return; } hovered = null; if (id === info) showInfo(null); else showInfo(id); } });

$('#bar').addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse' || e.buttons) return; const id = e.target.closest?.('[data-fr]')?.dataset.fr; if (id && id !== info && (mode === 'valley' || mode === 'yard')) { showInfo(id); hovered = id; } });
$('#bar').addEventListener('pointerout', (e) => { const id = e.target.closest?.('[data-fr]')?.dataset.fr; if (id && hovered === id && info === id && !e.relatedTarget?.closest?.(`[data-fr="${id}"]`)) { showInfo(null); hovered = null; } });
let hovered = null; // マウスを乗せて出した説明（押して出した物は、はなれても残す）

function act(a) {
  if (a === 'help') openGlossary(info ? `f:${info}` : 'cycle', null, { met: rec.met }); else if (a === 'settings') openSettings(); else if (a === 'back') { if (mode === 'yard') { commit(); persist(); valley(); if (s.water < 0.05) night(); } } else if (a === 'fest') { $('#soaps').innerHTML = ''; $('#banner').hidden = true; morning(); } else if (a === 'title') title(); else if (a === 'resume') { $('#soaps').innerHTML = ''; runResume(s); day0 = now(); valley(); if (s.water < 0.05) night(); } else if (a.startsWith('start:')) { const i = Number(a.slice(6)); if (s && !s.over && mode === 'title' && s.day > 1 && armed !== a) { armed = a; const b = document.querySelector(`[data-act="${a}"] small`); if (b) b.textContent = 'もう一度押すと、はじめから'; later(3000, () => { armed = ''; }); return; } armed = ''; $('#banner').hidden = true; fresh = null; stage.masks.clear(); begin(i); } else if (a.startsWith('go:') && mode === 'valley' && !press) { const id = a.slice(3); if (S.water > 0.05 && G.present(s).includes(id)) yard(id); }
}
let armed = '';
document.addEventListener('click', (e) => { if (kidLong) { kidLong = false; if (e.target.closest('.kid')) return; } const el = e.target.closest('[data-act]'); if (!el || el.disabled) return; wake(); if (e.detail > 0) el.blur(); const a = el.dataset.act; // マウスや指で押した時は、後に枠を残さない
   if (!a.startsWith('fr:') && el.tagName === 'BUTTON') play('press'); act(a); });

function openSettings() {
  openDialog({ title: '設定', kind: 'settings', body: (el) => {
    el.innerHTML = `<label><span>効果音の大きさ</span><input type="range" min="0" max="1" step="0.05" value="${settings.volume}" data-act="volume"></label><label><span>曲と水の音</span><input type="range" min="0" max="1" step="0.05" value="${settings.bgm}" data-act="bgm"></label><label><span>音を切る</span><input type="checkbox" ${settings.mute ? 'checked' : ''} data-act="mute"></label>
      <div class="row"><span>はじめの絵</span><button class="soap blue mini" data-act="to-title">もどる</button></div><div class="row"><span>保存</span><button class="soap mini" data-act="export">書き出す</button><button class="soap mini" data-act="import">読み込む</button></div><textarea data-io rows="2" placeholder="書き出した文字列"></textarea><div class="row"><span>操作の記録</span><button class="soap mini" data-act="playlog">書き出す</button></div><div class="row"><span>ぜんぶ消す</span><button class="soap mini" data-act="reset">消して始める</button></div>
      <p>洗った子 ${num(rec.counts.kids ?? 0)}匹　1つぶの強さ 最大 ${big(rec.max.drop ?? 0)}　遊んだ時間 ${time(rec.playSec)}　版 ${VERSION}</p>`;
    const io = el.querySelector('[data-io]'); const on = (k, ev, fn) => el.querySelector(`[data-act="${k}"]`).addEventListener(ev, fn);
    on('volume', 'input', (e) => { settings.volume = Number(e.target.value); setAudio(settings); saveSettings(settings); }); on('bgm', 'input', (e) => { settings.bgm = Number(e.target.value); setAudio(settings); saveSettings(settings); }); on('mute', 'change', (e) => { settings.mute = e.target.checked; setAudio(settings); saveSettings(settings); });
    on('to-title', 'click', () => { closeDialog('title'); persist(); title(); }); on('export', 'click', () => { if (s) { io.value = exportText(s); io.select(); } }); on('import', 'click', () => { try { s = importText(io.value); S = null; stage.masks.clear(); runResume(s); persist(); closeDialog('import'); $('#cover').hidden = true; $('#banner').hidden = true; if (s.over) { stage.enterValley(); finale(); } else valley(); } catch (err) { io.value = ''; io.placeholder = err.message; } }); on('playlog', 'click', exportPlaylog);
    const reset = el.querySelector('[data-act=reset]'); let at = -1e9; reset.addEventListener('click', () => { if (performance.now() - at > 3000) { at = performance.now(); reset.textContent = 'もう一度押すと消える'; return; } wipe(); s = null; S = null; rec = { ...rec, best: {}, met: [], open: 0, counts: {}, max: {}, laps: [], miss: {} }; persistRec(); closeDialog('reset'); title(); });
  } });
}
function persistRec() { saveRecords(rec); }

// ---- 確かめの場面 ----
const mid = (k, over = {}) => { const f = ['piglets', 'fugu', 'octopus', 'owl', 'hedgehog', 'squirrel', 'flamingo', 'hummingbird', 'parrot', 'elephant', 'bat', 'chameleon', 'turtle', 'skunk', 'sardines', 'monkey', 'frog', 'polarbear', 'kangaroo', 'woodpecker'].slice(0, k); const g = G.newGame(3); return { ...g, friends: f, ...over }; };
const hp = (...k) => MOUNTAINS[0].zones.map((z, i) => z.hp * (k[i] ?? 1));
const at = (st, fn) => { s = st; rec.met = [...s.friends]; $('#cover').hidden = true; $('#banner').hidden = true; after = []; duskNow = duskTo = 0; press = false; fresh = null; stage.masks.clear(); stage.hill = null; showInfo(null); mudA = 0.82 * (s.zones.filter((h) => h > 0).length / s.zones.length); valley(); fn?.(); };
scene('start', '始まり（泥の画面）', () => { s = null; rec = { ...rec, best: {}, open: 0, met: [] }; title(); });
scene('title', '題名（泥が落ちた後）', () => { s = null; rec = { ...rec, best: {}, open: 0, met: [] }; title(); cover.off = true; $('#cover').hidden = true; titleSoaps(); });
scene('first', '1日目の景色', () => at(G.newGame(1)));
scene('play', '遊んでいる所', () => at(mid(6, { day: 4, water: 31, pipe: ['owl', 'fugu', 'octopus'], zones: hp(0, 0.7) })));
scene('yard', '1匹を洗う', () => at(mid(6, { day: 4, water: 31, pipe: ['owl', 'fugu', 'octopus'], zones: hp(0, 0.7) }), () => yard(G.present(s)[0])));
scene('yard1', '初めの子を洗う', () => at(G.newGame(1), () => yard('piglets')));
scene('late', '管が長い', () => at(mid(17, { day: 9, water: 22, pipe: ['turtle', 'flamingo', 'elephant', 'hummingbird', 'parrot', 'octopus'], zones: hp(0, 0, 0, 0, 0.5) })));
scene('fest', 'お祭りの夜（間に合わなかった）', () => { at(mid(13, { day: 11, water: 40, pipe: ['owl', 'fugu', 'octopus'], zones: hp(0, 0, 0, 0.4) })); fest(); });
scene('over', 'お祭りの後', () => at(mid(20, { day: 13, water: 40, pipe: ['owl', 'fugu', 'octopus'], zones: hp(0, 0, 0, 0, 0.6) })));
scene('full', '管が一番長い（8つ）・仲間20匹', () => at(mid(20, { day: 10, water: 12, pipe: ['elephant', 'piglets', 'kangaroo', 'octopus', 'chameleon', 'bat', 'sardines', 'squirrel'], zones: hp(0, 0, 0, 0, 0, 0.3) })));
scene('rabbit', 'ふたご山', () => at({ ...mid(3, { pipe: ['piglets', 'fugu'] }), mountain: 1, zones: MOUNTAINS[1].zones.map((z) => z.hp) }));
scene('whale', 'しおふき山', () => at({ ...mid(9, { pipe: ['piglets', 'fugu'], day: 6 }), mountain: 2, zones: MOUNTAINS[2].zones.map((z, i) => (i < 3 ? 0 : z.hp)) }));
scene('info', '説明の札', () => { SCENES.play.setup(); showInfo('octopus'); });
scene('night', '夜', () => { SCENES.play.setup(); duskNow = duskTo = 1; mode = 'night'; $('#herd').innerHTML = ''; banner('5日目', 'お祭りまで あと5日', 0, true); });
for (const [i, k] of ['end', 'end2', 'end3'].entries()) scene(k, '正体が起きる：' + MOUNTAINS[i].truth, () => { at({ ...mid([14, 17, 20][i], { day: 10, won: 10, over: true }), mountain: i, zones: [0, 0, 0, 0, 0, 0] }); finale(); });
scene('help', '遊び方と仲間帳', () => { SCENES.play.setup(); return () => openGlossary('cycle', null, { met: rec.met }); });
scene('settings', '設定', () => { SCENES.play.setup(); return () => openSettings(); });
window.__go = (name) => { closeDialog('go'); SCENES[name].setup()?.(); };
window.__dbg = () => ({ mode, water: S?.water ?? s?.water, day: s?.day, friends: s?.friends, pipe: pipeNow(), zones: s?.zones, drops: S?.drops.length, foes: S?.foes.map((b) => ({ x: b.x, y: b.y, hp: b.hp, px: b.zone ? stage.toPx(b.els[0][0], b.els[0][1]) : stage.toPx(b.x + b.cs[0][0] * (b.dir ?? 1), b.y + b.cs[0][1]) })), est, rate });
window.__tick = (sec) => { for (let i = 0; i < sec * 60; i++) frame(1000 / 60); };
window.__freeze = (v) => { freeze = v; };

// ---- 始める ----
let Z = 1; // 大きい画面では、字と押す所も大きくする
function size() { stage.fit(); Z = Math.max(1, Math.min(1.5, innerWidth / 1366, innerHeight / 657)); document.body.style.setProperty('--z', Z.toFixed(3)); kids = []; bar.layout(innerWidth, stage.panel); signY = $('#say').getBoundingClientRect().bottom + 15 * Z; if (s) drawRate(); document.body.classList.toggle('tall', stage.tall); const so = $('#soaps'); document.body.style.setProperty('--panel', `${stage.panel}px`); so.style.bottom = `${stage.panel + 20}px`; if (s || mode === 'title') stage.setHill(s?.mountain ?? 0, s && !s.over ? s.zones : s?.over ? s.zones : MOUNTAINS[0].zones.map((z) => z.hp)); if (mode === 'finale') { stage.clearHill(); party = null; } if (stage.scene === 'yard' && S && !S.wall) stage.enterYard(S.place, S.foes.map((b) => b.hp / b.max)); herd(); if (mode === 'title' && cover && !cover.off) makeCover(); if (info) showInfo(info); }
if (s && !s.over) runResume(s);
title(); size(); addEventListener('resize', size);
if (TEST && SCENES[SCENE]) { const f = SCENES[SCENE].setup(); f?.(); }
if (!TEST) startPlaylog(); startMenu({ on: () => (document.body.dataset.screen === 'title' || document.body.dataset.screen === 'finale' ? $('#soaps') : null) });
window.__scenes = Object.entries(SCENES).map(([name, v]) => ({ name, note: v.note })); window.__ready = true;
let saveIn = 5000; loop((ms) => { frame(ms); saveIn -= ms; if (saveIn <= 0) { saveIn = 5000; persistRec(); } });
addEventListener('pagehide', () => { if (S && mode !== 'title') { commit(); persist(); } });
// canvas の中の物の場所（画面の採点と、押して通す確かめが使う）
window.__rateOk = () => Math.abs(rate - rateOf(pipeNow())) < Math.max(1, rate * 0.02) && document.querySelector('.extra i').textContent === rateName();
window.__spots = () => { const box = (x, y, w, h) => { const p = stage.toPx(1000 - x, y); return { x: p.x, y: p.y, w: w * stage.v.k, h: h * stage.v.k }; }; const out = { タンク: box(1003, 354, 62, 136) }; for (const z of MOUNTAINS[s?.mountain ?? 0].zones) { const [x, y, rx, ry] = toScene(z.shape[0]); out[z.name] = box(x, y, rx * 2, ry * 2); } const n = pipeNow().length; if (s && n < G.slotsOf(s)) { const q = bar.slotAt(n); { const b0 = bar.benchAt(0); out.巣穴 = { x: b0.x, y: innerHeight - stage.panel + b0.y, w: b0.r * 2, h: b0.r * 2 }; } out.空き = { x: q.x, y: innerHeight - stage.panel + q.y, w: q.r * 2, h: q.r * 2 }; } return out; };
// 今の画面を文字で返す（AI と確かめの道具が読む）
window.describeUI = () => { const q = s ? `${MOUNTAINS[s.mountain].name}・${s.day}日目・天気 ${SKY[G.skyOf(s)]?.name ?? 'はれ'}・水 ${(S?.water ?? s.water).toFixed(1)}秒・管 ${pipeNow().map((id) => FRIENDS[id].fx).join('→') || 'なし'}（${pipeNow().length}/${G.slotsOf(s)}）・待ち ${s.friends.filter((id) => !pipeNow().includes(id)).map((id) => FRIENDS[id].fx).join('、') || 'なし'}・山 ${MOUNTAINS[s.mountain].zones.map((z, i) => `${z.name}(${TRAITS[z.trait].name}) ${big((S?.wall ? S.foes[i].hp : s.zones[i]) || 0)}`).join('、')}・来ている子 ${G.present(s).map((id) => `${FRIENDS[id].fx}(${TRAITS[FRIENDS[id].trait].name}) ${big((s.left[id] ?? [FRIENDS[id].hp]).reduce((a, b) => a + b, 0))}`).join('、')}` : 'まだ始めていない'; return `場面 ${mode}｜${q}｜文「${$('#say span').textContent}」`; };
