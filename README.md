# 仕事タスク管理（こむぎのタスク帳）

月の定例タスクと、新しく入ったタスクをチームで管理するWebアプリです。

- 定例タスク：毎月◯日／毎月第◯週◯曜（最終週も可）／毎週◯曜／月初／月末。土日祝は前後の平日にずらせます。
- 今月から再来月までの締切を表示し、「あと◯日」のカウントダウンと経過バーが出ます。
- 完了チェックはメンバーごとに付きます（調整さん式で名前を選ぶだけ）。
- 毎朝8時ごろ、締切が近い自分の未完了タスクをスマホに通知します。

> ⚠️ URLを知っている人は誰でも中身を見られます。施設名・先生名・患者情報など、社外秘になりうる内容は書かない運用にしてください。

---

## 準備するもの
- Googleアカウント（Firebase用・無料プランのままでOK）
- GitHubアカウント

所要時間の目安は30〜40分です。すべてブラウザだけで設定できます。

---

## 手順1　Firebaseプロジェクトを作る
1. https://console.firebase.google.com を開き「プロジェクトを作成」。
2. 名前は自由（例：`task-app`）。Googleアナリティクスはオフで大丈夫です。

## 手順2　Webアプリを登録して設定値をコピー
1. プロジェクトのトップで「</>（ウェブ）」アイコンを押し、アプリ名（例：`task-app`）を入れて登録します。Firebase Hostingのチェックは不要です。
2. 表示される `firebaseConfig = { apiKey: ..., ... }` の中身を、このフォルダの **firebase-config.js** の「ここに貼る」部分に書き写します。

## 手順3　データベース（Firestore）を作る
1. 左メニュー「構築」→「Firestore Database」→「データベースを作成」。
2. 場所は `asia-northeast1（東京）`、「本番環境モード」で作成。
3. 「ルール」タブを開き、このフォルダの **firestore.rules** の中身を全部貼り付けて「公開」。

## 手順4　匿名ログインを有効にする
1. 「構築」→「Authentication」→「始める」。
2. 「ログイン方法」タブ →「匿名」を有効にして保存。

## 手順5　通知用の鍵を作る
1. 左上の歯車 →「プロジェクトの設定」→「Cloud Messaging」タブ。
2. 下の方の「ウェブプッシュ証明書」で「鍵ペアを生成」。
3. 出てきた長い文字列を **firebase-config.js** の `VAPID_KEY` に貼ります。

## 手順6　GitHubにアップロードして公開
1. GitHubで「New repository」。名前は例：`task-app`、**Public** で作成。
2. 「uploading an existing file」から、このフォルダの中身を全部ドラッグして「Commit changes」。
   - `.github` フォルダは隠しフォルダなので、Macだと見えずにアップされないことがあります。アップ後に `.github/workflows/remind.yml` が無ければ、「Add file」→「Create new file」でファイル名に `.github/workflows/remind.yml` と入れ、同じ名前のファイルの中身を貼って保存してください。
3. リポジトリの「Settings」→「Pages」→ Branch を `main`、フォルダ `/(root)` にして「Save」。
4. 1〜2分で `https://ユーザー名.github.io/task-app/` が使えるようになります。

## 手順7　FirebaseにGitHubのドメインを許可
1. Firebase「Authentication」→「設定」タブ →「承認済みドメイン」→「ドメインの追加」。
2. `ユーザー名.github.io` を追加。

## 手順8　毎朝の通知を動かす
1. Firebase「プロジェクトの設定」→「サービスアカウント」→「新しい秘密鍵を生成」でJSONファイルをダウンロード。
   - 🔒 **このJSONは絶対にGitHubへアップロードしないでください。** 次の「Secret」にだけ入れます。
2. GitHubのリポジトリ「Settings」→「Secrets and variables」→「Actions」。
   - 「Secrets」タブ →「New repository secret」：名前 `FIREBASE_SERVICE_ACCOUNT`、値にJSONファイルの中身を全部貼る。
   - 「Variables」タブ →「New repository variable」：名前 `APP_URL`、値に公開URL（例 `https://ユーザー名.github.io/task-app/`）。
3. 「Actions」タブで、ワークフローを有効にするボタンが出ていれば押します。
4. 「毎朝のリマインド」→「Run workflow」で手動実行すると、すぐにテスト送信できます。

---

## 使い方（メンバー全員）
1. 公開URLを開き、最初に自分の名前を選びます（いなければ追加）。
2. **iPhoneの場合**：Safariで開き、共有ボタン →「ホーム画面に追加」。ホーム画面のアイコンから開き、「設定」→「この端末で通知をオンにする」。
   - iPhoneはホーム画面に追加して開かないと通知が使えません（iOS 16.4以降）。
3. **Androidの場合**：Chromeで開いて「設定」→「この端末で通知をオンにする」。

## 知っておくこと
- 通知は毎朝8時ごろ（GitHubの混雑で数分〜数十分遅れることがあります）。時刻は `.github/workflows/remind.yml` の `cron` で変えられます（UTC表記。`0 23 * * *` = 日本時間8時）。
- リポジトリに60日間更新がないと、GitHubが定期実行を自動で止めます。止まったら「Actions」タブから再度有効にしてください。
- 土日祝のずらしに使う祝日データは2026〜2027年分です。2028年分は `logic.js` の `HOL` に追加してください。
- 料金：このくらいの人数・量ならFirebase・GitHubとも無料枠に収まります。

## ファイル構成
| ファイル | 役割 |
|---|---|
| index.html | アプリ本体 |
| logic.js | 締切日の計算（アプリと通知で共用） |
| firebase-config.js | Firebaseの設定値（手順2・5で書き換え） |
| firebase-messaging-sw.js | 通知を受け取る仕組み |
| manifest.webmanifest / icon-*.png | ホーム画面追加用 |
| firestore.rules | データベースのルール（手順3で貼り付け） |
| scripts/remind.mjs, package.json | 毎朝の通知スクリプト |
| .github/workflows/remind.yml | 毎朝8時に通知スクリプトを動かす設定 |
