# 割り勘アプリ
Status: built

## Why
食事や飲み会の会計を、幹事がその場でスマホを使って分ける。多く払う人や少なく払う人がいても合計がぴったり合い、結果をそのまま参加者に送れるようにする。

## What the user can do
- 合計金額、人数、端数の単位を入れると、1人ずつの支払額がすぐに出る。
- 参加者に名前を付け、特定の人の支払額を固定する。残りはほかの人で分ける。
- 結果を文章としてコピーし、メッセージアプリに貼り付ける。
- 最初からやり直す。

## Design
ブラウザだけで動く1ページのアプリ。サーバー、データベース、外部サービスは使わない。計算は画面から独立した部分に置く。入力内容はその端末のブラウザにだけ保存する。

構成: TypeScript、Vite、Vitest、Playwright。画面用のフレームワークは使わない。

計算の決まり(金額はすべて整数の円):
1. 1人目は必ず幹事で、幹事の額は固定できない。
2. 残額 = 合計 − 固定額の合計。
3. 固定されていない人(幹事を含む)の数で残額を割り、選んだ単位に切り上げた額を、幹事以外の固定されていない人が払う。
4. 幹事は、合計からほかの全員の額を引いた残りを払う。

## Acceptance criteria
- [x] AC1: 合計、人数、単位(1円、100円、500円)を入れると、ボタンを押さなくても全員の支払額が出て、その合計は会計と必ず一致する。10,000円を3人で分けると、1円単位では幹事3,332円とほか3,334円、100円単位では幹事3,200円とほか3,400円、500円単位では幹事3,000円とほか3,500円になる。Verify: 単体テストとブラウザ操作
- [x] AC2: 幹事以外の人の支払額を固定でき、残りをほかの人で分ける。20,000円、5人、1人を8,000円に固定、100円単位なら、ほかの4人は3,000円ずつになる。固定を空欄に戻すと、均等の計算に戻る。幹事以外を全員固定すると、幹事が残り全部を払う。0円の固定もできる。Verify: 単体テストとブラウザ操作
- [x] AC3: 計算できないときは、結果の代わりに理由と直し方を日本語で出し、入力は消さない。対象は、合計が空欄、0、負、小数、文字、または9,999,999円を超えるとき、人数が2〜30人の整数でないとき、固定額が0以上の整数でないとき、固定額の合計が会計を超えるとき、切り上げのせいで幹事の額が負になるとき(例: 1,000円、5人、500円単位。小さい単位を選ぶよう案内する)。未入力の最初の画面では、エラーではなく入力の案内を出す。Verify: 単体テストとブラウザ操作
- [x] AC4: スマホの日本語入力に合わせ、全角数字の「１００００」と、カンマ入りの「10,000」を10,000円として扱う。表示する金額には3桁ごとのカンマを付ける。Verify: 単体テストとブラウザ操作
- [x] AC5: 参加者に20文字までの名前を付けられる。空欄なら「幹事」「2人目」「3人目」…と表示する。`<b>太郎</b>`のような名前も、文字のまま表示する。Verify: ブラウザ操作
- [x] AC6: 人数を減らしてから増やしても、残っていた人の名前と固定額は変わらない。減らして消えた人の固定額は、計算に入らない。Verify: ブラウザ操作
- [x] AC7: 「結果をコピー」を押すと、合計と全員の名前と支払額が1人1行の文章としてコピーされ、コピーできたことが画面に出る。コピーできなかったときは、手で選んでコピーできるよう文章を画面に出す。計算できない間は押せない。Verify: クリップボードを使うブラウザ操作と、コピーを失敗させたブラウザ操作
- [x] AC8: ページを再読み込みしても、入力と結果が残る。「最初から」を押すと確認が出て、実行するとすべての入力が消え、再読み込みしても戻らない。取り消すと何も変わらない。保存内容が壊れているか、保存できない環境でも、アプリは使える。Verify: ブラウザ操作
- [x] AC9: 幅375pxと320pxの画面で横にスクロールせずに使える。30人で20文字の名前を付けても崩れない。すべての操作がキーボードだけでもでき、入力欄には読み上げ用の名前が付き、計算結果の変化とエラーが読み上げソフトに伝わる。Verify: 画面幅を変えたブラウザ操作、キーボード操作、スクリーンショット

## Out of scope
- 複数の会計をまとめる精算、ログイン、結果のリンク共有、過去の記録
- チップ、税金、円以外の通貨、日本語以外の表示
- インターネットへの公開、オフライン用のアプリ化

## Defaults and assumptions
- 単位の初期値は100円、人数の初期値は空欄。
- 人数は2〜30人、合計の上限は9,999,999円。
- 固定額は選んだ単位に合わせず、入力した額をそのまま使う。
- 人数を減らして隠れた人の入力は、増やすと戻る。人数を打ち直す途中(12→1→15など)で消えないようにするため。
- 人数の欄が正しくない間は、直前の人数の参加者を、支払額なしで表示し続ける。
- 20文字を超える名前は、黙って削らずにエラーを出す。支払額は表示したまま、直すまでコピーは押せない。
- カンマは3桁ごとの正しい位置だけ受け付ける。「1,5」のような入力は、別の金額として読まずにエラーにする。
- 「最初から」の確認には、ブラウザ標準の確認画面を使う。
- まだ一度も入力していない欄は、空でもエラーにせず、入力の案内を出し続ける。
- 別のタブで「最初から」を実行したら、開いているほかのタブの入力も消す。

## Needed from the user
None

## Build log
- Branch `feat/001-warikan` created from origin/main.
- Foundation done: Vite, Vitest, Playwright, ESLint; check and e2e pass.
- AC1〜AC9 implemented test-first, one at a time; all tests pass.
- Review: code-review found `-0` shown as "-0円" and the split error out of sight in long lists; both fixed with tests. Simplifications applied. Security review of the app: nothing found. Findings in `.claude/hooks/guard.mjs` and `scripts/merge-approved.mjs` are outside this spec; left for the user, listed in the pull request.
- Evaluator round 1: PASS on AC1-AC9 (app code at commit b4bf23d, unchanged since).
- Pull request #1 opened; CI try 1: all checks pass. Status set to built.
- After the pull request: unused fields no longer show an error, a reset in one tab clears the others, and two error messages are clearer; setup files updated.
- Evaluator round 2: FAIL on AC3, the rest pass. The reason for a field emptied again disappeared after a reload (caused by the unused-field change). Fixed with a test that failed first.
- Evaluator round 3: PASS on AC1-AC9 (app code at commit 974d5fe).
