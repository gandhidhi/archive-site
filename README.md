# トイアツメ

学生がつくった「アーカイブサイト」を一覧するサイトです。

学生は研究を進めるために、自分の中から「問い」を見つけ、その問いに答えるための一次資料を自分で集め、ほかの人と共有するためのアーカイブサイトをつくって公開しました。トイアツメは、その問いとアーカイブサイトを年度・授業ごとに並べて見られるようにしています。

公開先: https://archive-site.proto-ixd.org

## GitHub の役割

このリポジトリ（GitHub 上の保管場所）には、トイアツメをつくるためのコードと仕様書が入っています。

- **保管**：コードを GitHub に置いておけば、どのパソコンからでも同じものを取り出せます。
- **履歴**：変更のたびに「コミット」として記録が残ります。いつ、だれが、何を、なぜ変えたかを後から見られ、前の状態にも戻せます。
- **共有と確認**：変更は「プルリクエスト」として出し、内容を確かめてから取り込みます。
- **公開**：`main` ブランチに変更が入ると、GitHub Actions（自動で動く作業）が検査をして、Cloudflare に公開します。

作品のデータ（学生名や問い）はこのリポジトリには入れず、Cloudflare のデータベースに保存しています。公開リポジトリなので、鍵や個人情報はコミットしないでください。

## 仕組み

```
閲覧者 ──▶ Cloudflare Workers（このコード）──▶ D1（作品データ） / R2（サムネイル画像）
運用者 ──▶ /admin（Cloudflare Access でログイン）
```

| 場所 | 中身 |
|---|---|
| `.kiro/specs/archive-site/` | 仕様書（要件・設計・タスク）。仕様を先に文書で決めてから作る |
| `src/index.tsx` | URL ごとの処理（公開ページと管理画面） |
| `src/views/` | 画面の HTML（Hono の JSX） |
| `src/db.ts` | データベースの読み書き |
| `src/thumbs.ts` | サムネイルの自動撮影（Cloudflare Browser Rendering） |
| `src/access.ts` | 管理画面のログイン確認 |
| `public/` | CSS と、ブラウザで動く小さな JavaScript |
| `migrations/` | データベースの表の定義 |
| `scripts/import_excel.py` | フォームの回答（Excel）を取り込む SQL を作る |

## 開発の始め方

```sh
pnpm install
echo "DEV_ADMIN=1" > .dev.vars          # 手元だけ、ログインなしで管理画面に入れる
pnpm db:migrate:local
pnpm dev                                 # http://localhost:8787 、管理画面は /admin
```

検査: `pnpm typecheck`、`pnpm lint`、`pnpm test`

サムネイルの自動撮影は Cloudflare 上でだけ動きます（手元では「撮影失敗」になります）。

## 初めて公開するとき（運用者向け）

1. Cloudflare で D1 と R2 を作る
   ```sh
   pnpm wrangler d1 create toiatsume        # 出てきた database_id を wrangler.jsonc に書く
   pnpm wrangler r2 bucket create toiatsume-thumbs
   pnpm db:migrate:remote
   ```
2. Workers の Browser Rendering を有効にする（ダッシュボード）
3. Cloudflare Zero Trust → Access で、`archive-site.proto-ixd.org/admin` を守るアプリを作り、許可するメールアドレスを登録する。チームドメインと AUD を `wrangler.jsonc` の `ACCESS_TEAM_DOMAIN`・`ACCESS_AUD` に書く
4. `pnpm deploy`（`archive-site.proto-ixd.org` はカスタムドメインとして自動で割り当てられる）
5. GitHub の Settings → Secrets に `CLOUDFLARE_API_TOKEN`（Cloudflare の API トークン。秘密）、Variables に `CLOUDFLARE_ACCOUNT_ID`（秘密ではない）と `DEPLOY_ENABLED=true` を入れると、以後は `main` への push で自動公開される

### 作品データの取り込み

```sh
pip install openpyxl
python3 scripts/import_excel.py 回答.xlsx --year 2026 --slug technology --course テクノロジー > data/import/seed.sql
pnpm wrangler d1 execute toiatsume --remote --file data/import/seed.sql
```

コレクションは非公開で作られます。管理画面で学生名を入力し、「未撮影のサムネイルをまとめて撮影」を押してから、コレクションを公開にしてください。
