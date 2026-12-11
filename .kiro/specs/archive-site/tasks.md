# 実装タスク一覧: トイアツメ（学生アーカイブサイトの一覧サイト）（v0.6）

#[[file:requirements.md]]
#[[file:design.md]]

【FR-x】は requirements.md の要件番号。手作業（yuki が行うもの）には（手動）と付ける。
技術構成は案A（Cloudflare Workers ＋ D1 ＋ R2）に決定（12/11）。

---

## フェーズ0: 仕様の確定
- [x] Q1 技術構成を決める（案A）
- [x] Q2〜Q5 を決める（フルネーム、1人1作品、自動撮影、年度ごと）
- [x] Q6〜Q10 を決める（回転なし、archive-site.proto-ixd.org、同意済み、問いは最終の1つ、年度＋授業）
- [x] Q11 フレームワーク（Hono）、Q12 リポジトリ（gandhidhi/archive-site、public）を決める
- [x] Q13 サイト名を決める（トイアツメ）
- [x] design.md を決定内容で更新する

## フェーズ1: リポジトリと土台
- [x] GitHub リポジトリ `gandhidhi/archive-site` を作成
- [x]（手動）リポジトリを public に切り替える
- [x] 学生向けの README（構成と公開の流れ）
- [x] `.kiro/specs/archive-site/` に3文書を置く
- [x] Hono ＋ wrangler の土台、Biome、TypeScript
- [x] D1 のスキーマとマイグレーション（collections = 年度＋授業、works）

## フェーズ2: 公開側【FR-1〜3】
- [x] トップページ（ヘッダー、説明、作品数、授業ごとのカードグリッド、授業の絞り込み、年度の切り替え）
- [x] 詳細カード（`<dialog>`、閉じる操作、フォーカス戻し）
- [x] 作品の詳細ページ（前後移動、OGP）
- [x] 参考サイトに寄せたスタイル（色・角丸・パステル背景）
- [ ] スマホ表示とキーボード操作の確認【NFR-2, 3】
  - メモ: スマホ幅の表示は確認済み。キーボード操作は公開後に実機で確認する

## フェーズ3: 管理画面【FR-4】
- [ ]（手動）Cloudflare Access のアプリ作成、許可するメールアドレスの登録
- [x] 作品一覧（状態表示）
- [x] 作品の追加・編集・削除フォーム
- [x] コレクション（年度＋授業）の追加・編集
- [x] サムネイルの自動撮影（Browser Rendering → R2）、撮り直し、失敗時の手動アップロード
  - メモ: 自動撮影は手元（wrangler dev）では動かない。本番で確認する
- [x] 表示順の並べ替え

## フェーズ4: データ投入【FR-5】
- [x] Excel → D1 の取り込みスクリプト（重複除去、URL 未登録は draft、最終の問いだけ取り出す）
- [ ] 28件のサムネイル一括撮影（2026年度 テクノロジーとして投入）
- [ ]（手動）管理画面で学生名を入力、URL 未登録の5件を埋める

## フェーズ5: 公開
- [x] サブドメイン `archive-site.proto-ixd.org` を Worker に割り当て（wrangler の custom_domain で自動）
- [x] 本番の D1・R2 作成（D1 `toiatsume` APAC、R2 `toiatsume-thumbs`）、スキーマ適用、2026年度テクノロジー27件の投入
- [x] 本番へのデプロイ（12/11、Mac の wrangler から。Worker `toiatsume`、archive-site.proto-ixd.org）
- [x] GitHub Actions で main への push 時に自動デプロイ（Secrets と Variables `DEPLOY_ENABLED=true` を入れると有効）
- [ ] 公開後の確認（全リンク、表示、スマホ）
