# 設計: トイアツメ（学生アーカイブサイトの一覧サイト）（v0.6）

#[[file:requirements.md]]

> 技術構成は案A（Cloudflare Workers ＋ D1 ＋ R2）に決定（12/11）。比較した案B（GitHub Pages のみ）・案C（GitHub Pages ＋ Supabase）は notes に回す予定。

## アーキテクチャ概要

```
 閲覧者 ──▶ archive-site.proto-ixd.org（Worker: 公開ページ、キャッシュ付き）
 運用者 ──▶ archive-site.proto-ixd.org/admin（Cloudflare Access で Google ログイン）
                       │
              ┌────────┴────────┐
              ▼                 ▼
         D1（作品データ）   R2（サムネイル画像）
```

- codraft と同じ Cloudflare の仕組みなので、アカウント・ドメイン・知見を流用できる
- Worker は1つ。公開ページと管理画面を同じ Worker で返す
- 管理画面のログインは Cloudflare Access（Zero Trust 無料枠、50人まで）で、許可したメールアドレスだけを通す。アプリ側に認証を作らずに済む
- Worker 側でも `/admin` と管理用 API では Access の JWT（`Cf-Access-Jwt-Assertion`）を検証し、Access の設定漏れに備える
- 変更は即時反映。公開ページは短いキャッシュ（例: 60秒）をかけ、更新時に破棄する

## 権限

| 対象 | 閲覧者 | 運用者（Access 通過） |
|---|---|---|
| 公開中の作品（status = published） | 読み取り | 読み書き |
| 下書き（draft） | 見えない | 読み書き |
| 学籍番号・学生の本名 | 見えない | 読み書き |
| サムネイル | 読み取り | アップロード・削除 |

## データモデル（D1）

### collections（コレクション = 年度＋授業）

| 列 | 型 | 説明 |
|---|---|---|
| id | text | 内部 ID |
| year | integer | 年度（例 2026） |
| slug | text | URL 用の授業名（例 `technology`）。年度の中で一意 |
| course_name | text | 授業名（例「テクノロジー」） |
| description | text | その授業・課題の説明（任意） |
| status | text | `published` / `draft` |
| sort_order | integer | 年度内の授業の並び順 |

- `(year, slug)` に一意制約

### works（作品。1人1作品なので学生の情報も持つ）

| 列 | 型 | 説明 |
|---|---|---|
| id | text | 作品ID（短いランダム文字列、URL に使う） |
| collection_id | text | コレクション（年度＋授業） |
| display_order | integer | コレクション内の表示順 |
| student_name | text | 学生名（フルネーム、公開） |
| student_number | text | 学籍番号（任意・公開側に出さない） |
| question | text | 問い（最終の問い。主タイトル） |
| description | text | 紹介文（任意） |
| url | text | アーカイブサイトの URL（未登録可） |
| thumbnail_key | text | R2 上の画像キー |
| thumbnail_status | text | `none` / `ok` / `failed` / `manual` |
| thumbnail_at | integer | 最後に撮影した日時 |
| status | text | `published` / `draft` |
| created_at / updated_at | integer | Unix ミリ秒（codraft に合わせる） |

- 同じコレクションの中で学籍番号が重複しないよう、`(collection_id, student_number)` に一意制約（学籍番号がある場合）

## 画面と URL

| URL | 内容 |
|---|---|
| `/` | トップ: 最新の公開年度の全授業を、授業ごとの見出しつきグリッドで表示。授業の絞り込み、年度の切り替え、詳細カード `<dialog>` |
| `/{年度}` | その年度の一覧（例 `/2026`） |
| `/{年度}/{授業}` | 授業単位の一覧（例 `/2026/technology`） |
| `/works/{id}` | 作品の詳細ページ（OGP つき） |
| `/thumbs/{key}` | R2 のサムネイルを配信（長いキャッシュ） |
| `/admin` | コレクションを選んで作品一覧（公開状態・URL 未登録・撮影失敗が分かる）、並べ替え |
| `/admin/collections` | コレクション（年度＋授業）の追加・編集 |
| `/admin/works/new`, `/admin/works/{id}` | 作品の追加・編集・削除 |

- 公開側はサーバーで HTML を組み立てて返す（JS なしでも一覧と詳細ページは見られる）。詳細カードは JS で開く
- デザインは参考サイトの構造（ヘッダー帯、注意書き、カードグリッド、詳細ダイアログ、展示概要、フッター）を踏襲し、パステルの背景色を順番に当てる。回転アニメは入れない

## 技術スタック

- Hono（Workers 上の軽量フレームワーク）＋ JSX でサーバー描画
- D1（SQL を直接書く。表が2つだけなので Drizzle は使わない）、R2
- 管理画面のフォームは素の HTML フォーム＋少しの JS（並べ替えと画像縮小のみ）
- Biome、TypeScript、pnpm（codraft に合わせる）
- デプロイ: wrangler（GitHub Actions から main への push 時に自動デプロイ）

（12/11 決定）codraft の TanStack Start ではなく、画面が少ないので Hono にする。

## サムネイル

- 作品の URL のトップページを Cloudflare Browser Rendering（Workers から操作するヘッドレスブラウザ）で撮影する
  - 画面サイズ 1280×800、読み込み完了から数秒待って撮影、WebP に変換して R2 へ
  - 撮影の時機: URL を登録・変更して保存したとき、「撮り直す」ボタン、初回の一括撮影
  - 一括撮影は管理画面の「未撮影のサムネイルをまとめて撮影」ボタン。1回6件まで、ブラウザを使い回して順に撮る（残りはもう一度押す）
- 失敗（タイムアウト、相手サイトのエラー、真っ白）は `thumbnail_status = failed` として一覧に出し、手動アップロードで代えられる
- 学生のサイトが後で変わっても、撮り直すまでは前の画像を表示する

## 初期データの取り込み

- `scripts/import_excel.py` で Excel から SQL を作り、`wrangler d1 execute` で投入する。コレクション「2026年度 テクノロジー」に入れる
- 「最初の問い：…／最終の問い：…」の回答は最終の問いだけを取り出す
- コレクションは非公開で作り、URL のある作品は公開、URL のない作品は非公開で入れる。学生名を入力してからコレクションを公開する
- Excel の現状: 28行。URL なし5行、重複1組（野菜キャラクターの行）、学籍番号・氏名は空

## 公開リポジトリとしての注意

- リポジトリ `gandhidhi/archive-site` は public。フッターと「このサイトについて」からリンクする
- コミットしないもの: `.dev.vars`、`.wrangler/`、Excel、取り込み用 JSON、学籍番号を含むデータ
- Cloudflare の API トークンは GitHub Actions の Secrets にだけ置く
- `wrangler.jsonc` の D1 の database_id や Access の AUD は秘密ではないが、Access のチームドメインと合わせて環境変数で渡す
- README は学生が読む前提で、構成（どのファイルが何をするか）と、変更がどう公開されるか（push → Actions → Cloudflare）を平易に書く
