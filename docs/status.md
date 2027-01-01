# 今の状況（次の会話・毎時の回は、ここから続ける）

AIだけの22回目。1/1 20:31 に始めた（週 76%・5時間枠 48%。上限は両方 95%。GitHub の公開は許可済み）。企画は `docs/plan.md`、案の一覧は `../企画の候補-20270101.md`。

## できた物
- 心臓部 `src/core/`：friends（20匹と効き目）・pipe（管の決まり flow/read/total）・sim（1/60秒の計算。step・setPipe・newSim）・mountains（山3つ。shape は絵の単位、els は計算の世界）・game（newGame/act/settle/simFor/replaySpray/nextTask/slotsOf/present/coming）・guess（aimAt/measure/guess）・bot（PLAYERS 7人・playThrough）
- 道具：`tools/table.mjs 12`（ボットの表）・`tools/worth.mjs`（仲間の値打ち）・`tools/try.mjs <人> <種>`（1回の流れ）
- 絵 `src/ui/`：brush（水彩の筆）・animals（20匹と raccoon）・giants（犬・うさぎ・くじら、HILL）・mud（泥の膜。to(zone, 残り, x, y)）・scenery（景色と土）・stage（Stage：fit/toWorld/toPx/setHill/enterYard/enterValley/read/peel/flush/draw、faceOf(id, mud)）
- format.js に big（万・億・兆）

## 画面の決まり（main.js・pipebar.js・style.css をこの形で作る）
- mode：title（画面ぜんぶの泥。押している所が洗われ、35% で流れ落ちて石けんのボタンが出る）→ valley（山と6匹。山は押しつづけると直に洗う。子は DOM のボタン `data-act="go:<id>"`、札に効き目の名と「約○秒」）→ yard（1匹を洗う。左上に石けんの「もどる」）→ 水がなくなると night（日が暮れて次の日）→ 全部洗うと finale（正体が起きる）
- 下の段：管（仲間の丸窓。左→右）と、その下の巣穴（管に入っていない仲間）。引っぱって入れる・並べかえる、押すと説明の札、右クリックで出し入れ。仲間の丸窓の下に「つぶ×3」「強さ×2.0」。右はしに「1秒に○」（measure）
- 管を直すと、うすい水の試し打ち（ghost の sim）が 1.6 秒出る。水はへらない
- 手の記録：`['spray', 場所, [番号, 回数, …]]`。途中の管の直しは、番号の代わりに仲間の配列（回数1）。番号は encode(x, y, fire)、1つ＝3コマ
- 上の真ん中に泥の帯（指で書いた1文、`#say`）、右上に てるてるぼうず12こ（日）
- 12日目をすぎても続けられる（負けはない）。山は洗い切ると次が開く。記録は山ごとの最短の日
- 音：水を入れたコップの音（ガラスの木琴）・泡・しずく

## 次にやること
1. main.js・pipebar.js・style.css・index.html・音・用語集（仲間帳）・features・gains・audit・テスト・tools/ops.mjs・check.mjs を中身に合わせる → 0.2.0
2. 写真で見て直す（`node tools/shots.mjs <scratchpad>/shots`）→ 下請けの確かめ1回目（道具/遊ぶ下請け.md）→ 直す
3. 山2・3の釣り合い（bot に山の番号を渡す）・単調さ・得の表・採点（npm run ui）→ 下請け2回目 → 直す → 1.0.0
4. GitHub に公開（gh、Pages は main の /）→ 自動テストの結果を見る → 顔の写真 `--add`・顔/一覧.md・成績表・企画の棚・ふり返り・記憶
- 毎回の決まり：game-build の手順書に従う。試しの物は scratchpad に。lab.html・lab2.html は試しのページ（公開の前に消す）。
