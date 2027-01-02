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
- 上の真ん中に泥の帯（指で書いた1文、`#say`）、右上に てるてるぼうず10こ（日）
- 10日目をすぎても続けられる（負けはない）。山は洗い切ると次が開く。記録は山ごとの最短の日
- 音：水を入れたコップの音（ガラスの木琴）・泡・しずく

## 今（2027-01-01 22:20）
- 1.0.0 を 22:09 に公開し、同じ日に 1.0.1（右下の名前の動きの重なり）。https://stm28355-ux.github.io/raccoon-rinse/
- 下請けの確かめ2回は済み。見つかった物は docs/decisions.md、ふり返りは docs/retrospective.md。
- 人の点は 3・また遊びたい いいえ（1/2）。**直しは不要と決まり、1.0.1 で終わり。** 案だけを docs/retrospective.md の「直すなら」に書いた。
- 直すなら先に見る所：後ろの2つの山が、覚えた順だけでは間に合わない（山2 1/6・山3 0/6）。後ろ半分に新しい事がない。
