// 押して通す確かめ（手順13）。本物のブラウザ（画面なし）で、本物のマウスで始めから夜まで遊び、始める道・閉じる道・続きから・消す、を全部通す。
// 時計は __tick で早送りする。node tools/check.mjs（合わない所があれば終わりの番号が 1）
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';
import { read } from './replay.mjs';

const server = await serve(); const conn = await launch(); const errors = []; const bad = [];
const ok = (name, v) => { console.log(`${v ? '○' : '×'} ${name}`); if (!v) bad.push(name); };
try {
  const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank' }); const p = await attach(conn, targetId); await p.send('Runtime.enable');
  conn.on((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value).join(' ')); });
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  const open = async (q) => { await p.send('Page.navigate', { url: `http://localhost:${server.address().port}/${q}` }); await sleep(100); for (let i = 0; i < 80 && !(await p.evaluate('window.__ready === true').catch(() => false)); i++) await sleep(100); await p.evaluate('__freeze(false); 1'); };
  const mouse = (type, x, y, down = 0) => p.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !down ? 'none' : 'left', buttons: down, clickCount: 1 });
  const tick = (s) => p.evaluate(`__tick(${s}); 1`); const dbg = () => p.evaluate('__dbg()'); const has = (sel) => p.evaluate(`!!document.querySelector('${sel}')`);
  // 場所をさがし、その場所で一番上にある物が本当にそれかを見てから、本物のマウスで押す
  const at = async (sel) => { const r = await p.evaluate(`(() => { const e = document.querySelector('${sel}'); if (!e) return null; const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const t = document.elementFromPoint(x, y); return { x, y, ok: !!t && (e.contains(t) || t.contains(e)) }; })()`); if (!r) throw new Error(`押す物がない：${sel}`); if (!r.ok) throw new Error(`ほかの物にかくれて押せない：${sel}`); return r; };
  const click = async (sel) => { const a = await at(sel); await mouse('mouseMoved', a.x, a.y); await mouse('mousePressed', a.x, a.y, 1); await mouse('mouseReleased', a.x, a.y); await sleep(30); };
  const drag = async (a, b) => { await mouse('mouseMoved', a.x, a.y); await mouse('mousePressed', a.x, a.y, 1); for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', a.x + ((b.x - a.x) * i) / 6, a.y + ((b.y - a.y) * i) / 6, 1); await sleep(20); } await mouse('mouseReleased', b.x, b.y); await sleep(30); };
  const spot = (n) => p.evaluate(`__spots()['${n}'] ?? null`);
  const wash = async (sec, zone = null) => { let down = false; for (let t = 0; t < sec; t += 0.3) { const q = await dbg(); const f = zone === null ? q.foes?.find((b) => b.hp > 0) : q.foes?.[zone]; if (!f || f.hp <= 0 || !/valley|yard/.test(q.mode)) break; await mouse(down ? 'mouseMoved' : 'mouseMoved', f.px.x, f.px.y, down ? 1 : 0); if (!down) { await mouse('mousePressed', f.px.x, f.px.y, 1); down = true; } await tick(0.3); } if (down) await mouse('mouseReleased', 400, 200); await tick(0.2); };
  const esc = async () => { await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(80); };

  await open('?test=start');
  for (let y = 100; y < 640; y += 110) await drag({ x: 60, y }, { x: 1300, y: y + 40 }); await tick(1.5);
  ok('泥を洗うと、題名とボタンが出る', await has('#soaps [data-main]')); await click('#soaps [data-main]'); await tick(0.5);
  ok('はじめると、1日目の景色', (await dbg()).mode === 'valley' && (await dbg()).day === 1);
  ok('目当ての文が出ている', (await p.evaluate('document.querySelector("#say").textContent')).includes('まるごと洗おう') || (await p.evaluate('document.querySelector("#say").textContent')).includes('子ぶた'));
  await click('[data-act="go:piglets"]'); await tick(0.3); ok('子ぶたを押すと、庭へ行く', (await dbg()).mode === 'yard');
  await click('[data-act=back]'); ok('もどれる', (await dbg()).mode === 'valley'); await click('[data-act="go:piglets"]'); await tick(0.3); await wash(20); await tick(3);
  ok('洗うと仲間になる', (await dbg()).friends.join() === 'piglets'); ok('洗った後は景色にもどる', (await dbg()).mode === 'valley');
  await drag(await at('[data-fr=piglets]'), await spot('空き')); await tick(0.3); ok('引っぱると管に入る', (await dbg()).pipe.join() === 'piglets');
  await click('[data-fr=piglets]'); ok('押すと説明が出る', await p.evaluate('!document.querySelector("#info").hidden')); await esc(); ok('Esc で説明が消える', await p.evaluate('document.querySelector("#info").hidden'));
  const w0 = (await dbg()).water; await tick(2.5); ok('試し打ちでは、水がへらない', Math.abs((await dbg()).water - w0) < 1e-9);
  const t0 = (await dbg()).zones[0]; await wash(12, 0); ok('山を押すと、山のよごれが落ちる', (await dbg()).foes[0].hp < t0 || (await dbg()).zones[0] === 0);
  await click('#corner [data-act=help]'); ok('遊び方が開く', await has('.dlg')); await click('[data-gl=seed]'); ok('項目を選べる', (await p.evaluate('document.querySelector("[data-gl-view] h3").textContent')) === '玉の中');
  await p.evaluate('document.querySelector(".dlg-back").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))'); ok('窓の外で閉じる', !(await has('.dlg')));
  await click('#corner [data-act=settings]'); await esc(); ok('Esc で閉じる', !(await has('.dlg')));
  await wash(45, (await dbg()).zones[0] > 0 ? 0 : 1); await wash(45, 1); await tick(6);
  ok('水がなくなると、夜をこえて次の日になる', (await dbg()).day === 2 && (await dbg()).water > 39 && (await dbg()).mode === 'valley');
  await click('[data-act="go:fugu"]'); await tick(0.3); await wash(3); await tick(1.5); const mid = (await dbg()).foes[0].hp; await click('[data-act=back]'); await tick(0.3); await click('[data-act="go:fugu"]'); await tick(0.2);
  ok('途中でもどっても、洗った分は残る', Math.abs((await dbg()).foes[0].hp - mid) < 1); await wash(30); await tick(3);
  await drag(await at('[data-fr=fugu]'), await at('[data-fr=piglets]')); await tick(0.3); ok('前へも入れられる', (await dbg()).pipe.join() === 'fugu,piglets');
  const before = await dbg(); await open('?test'); for (let y = 100; y < 640; y += 110) await drag({ x: 60, y }, { x: 1300, y: y + 40 }); await tick(1.5); await click('[data-act=resume]'); await tick(0.4);
  const after = await dbg(); ok('読み込み直すと、続きから', after.day === before.day && after.pipe.join() === before.pipe.join() && Math.abs(after.water - before.water) < 0.01);
  const runs = await p.evaluate('JSON.parse(localStorage.getItem("raccoon-rinse-test-runs") || "[]")'); ok(`遊んだ回を組み立て直せる（${runs.length} 回）`, runs.length > 0 && runs.every((x) => read(x).same) && read(runs.at(-1)).steps.length > 6);
  const picked = () => p.evaluate('document.querySelector("[data-pick]")?.dataset.act ?? ""'); const key = async (k) => { await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k }); await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k }); };
  await click('#corner [data-act=settings]'); await key('ArrowDown'); const k1 = await picked(); await key('ArrowDown'); const k2 = await picked(); ok(`矢印キーで窓の中を選べる（${k1} → ${k2}）`, k1 && k2 && k1 !== k2);
  await click('.dlg [data-act=export]'); const text = await p.evaluate('document.querySelector("[data-io]").value'); await click('.dlg [data-act=reset]'); ok('消すボタンは1回では効かない', await has('.dlg')); await click('.dlg [data-act=reset]'); await tick(0.2); ok('2回目で消える', !(await has('.dlg')) && (await dbg()).day === undefined);
  await p.evaluate('__go("first")'); await click('#corner [data-act=settings]'); await p.evaluate(`document.querySelector("[data-io]").value = ${JSON.stringify(text)}; 1`); await click('.dlg [data-act=import]'); await tick(0.3); ok('書き出した物を読み込める', (await dbg()).pipe.join() === 'fugu,piglets' && (await dbg()).mode === 'valley');
  // 下請けに言われた所：子の上の長押しで水がへらない・手をはなすと山の「約○秒」がへる・並べかえると何倍かが出る・仲間になった後は押すと先へ
  await p.evaluate('__go("play")'); await tick(1); const kid = await at('[data-act="go:flamingo"]'); const wk = (await dbg()).water; await mouse('mouseMoved', kid.x, kid.y); await mouse('mousePressed', kid.x, kid.y, 1); await sleep(420); await tick(0.5); ok('子の上で押しつづけると、水を出さずに洗いに行く', (await dbg()).mode === 'yard' && (await dbg()).water === wk); await mouse('mouseReleased', kid.x, kid.y); await click('[data-act=back]'); await tick(0.8);
  const secOf = () => p.evaluate('Number(document.querySelector("[data-z=\'3\'] em").textContent.replace(/[^0-9]/g, ""))'); const s0 = await secOf(); await wash(8, 3); await tick(1.5); const s1 = await secOf(); ok(`洗うと、山の「約○秒」がへる（${s0} → ${s1}）`, s1 < s0);
  await drag(await at('[data-fr=hedgehog]'), await spot('空き')); await tick(0.2); ok('並べかえると、何倍になったかが出る', /[▲▼]×/.test(await p.evaluate('document.querySelector(".extra").textContent')));
  { const h = await at('[data-fr=piglets]'); await mouse('mouseMoved', 600, 300); await mouse('mouseMoved', h.x, h.y); await sleep(60); ok('仲間にマウスを乗せると、説明が出る', await p.evaluate('!document.querySelector("#info").hidden && document.querySelector("#info").textContent.includes("三びきの子ぶた")')); await mouse('mouseMoved', 600, 300); await sleep(60); ok('はなれると、説明が消える', await p.evaluate('document.querySelector("#info").hidden')); }
  ok('右下の数は、名前の相手と同じ物', await p.evaluate('__rateOk()'));
  // 名札のまん中を押して入れるか（管の欄の下にかくれていないか）を、3つの大きさで
  for (const [w, h] of [[375, 812], [812, 375], [1366, 657]]) { await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(200); await p.evaluate('__go("play")'); await tick(0.6); const t = await p.evaluate('(() => { const r = document.querySelector("[data-act=\'go:flamingo\'] .tag").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.7 }; })()'); await mouse('mouseMoved', t.x, t.y); await mouse('mousePressed', t.x, t.y, 1); await mouse('mouseReleased', t.x, t.y); await tick(0.3); ok(`名札を押して入れる（${w}×${h}）`, (await dbg()).mode === 'yard'); await click('[data-act=back]'); await tick(0.3); }
  // 間に合わなかった時のお祭りの夜 → つづけて洗う
  await p.evaluate('__go("fest")'); await tick(1.2); ok('お祭りの夜が出る', (await p.evaluate('document.querySelector("#banner").textContent')).includes('お祭りの夜')); await click('[data-act=fest]'); await tick(0.6); ok('つづけて洗える', (await dbg()).mode === 'valley' && !(await has('#banner:not([hidden])')));
  // 終わりまで：顔の残りを少しにして、洗い切る → 正体 → つぎの山
  await p.evaluate('__go("full")'); await wash(20, 5); await tick(4); ok('全部洗うと、正体が目をさます', (await dbg()).mode === 'finale'); await click('[data-act="start:1"]'); await tick(0.5); ok('つぎの山へ行ける', (await dbg()).mode === 'valley' && (await dbg()).day === 1 && (await dbg()).zones[0] === 3000);
  ok(`エラー 0（${errors.length}）`, !errors.length); if (errors.length) console.log(errors.join('\n'));
} catch (e) { ok(`最後まで通る：${e.message}`, false); if (errors.length) console.log(errors.join('\n')); } finally { await conn.close(); server.close(); }
process.exitCode = bad.length ? 1 : 0;
