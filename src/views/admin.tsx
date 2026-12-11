import { raw } from "hono/html";
import type { Child } from "hono/jsx";
import type { Collection, Work } from "../types";
import { thumbUrl } from "./public";

function AdminLayout({ title, email, children }: { title: string; email: string; children: Child }) {
  return (
    <>
      {raw("<!DOCTYPE html>")}
      <html lang="ja">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta name="robots" content="noindex" />
          <title>{title}｜管理画面</title>
          <link rel="stylesheet" href="/styles.css" />
          <link rel="stylesheet" href="/admin.css" />
        </head>
        <body class="admin">
          <header class="admin-header">
            <a href="/admin" class="admin-brand">
              トイアツメ 管理画面
            </a>
            <nav>
              <a href="/admin">作品</a>
              <a href="/admin/collections">コレクション</a>
              <a href="/" target="_blank" rel="noopener">
                公開ページ ↗
              </a>
            </nav>
            <span class="admin-user">{email}</span>
          </header>
          <main class="admin-main">{children}</main>
          <script src="/admin.js" defer></script>
        </body>
      </html>
    </>
  );
}

function Flash({ message }: { message?: string }) {
  return message ? (
    <p class="flash" role="status">
      {message}
    </p>
  ) : null;
}

const THUMB_LABEL: Record<Work["thumbnail_status"], string> = {
  none: "未撮影",
  ok: "自動撮影",
  failed: "撮影失敗",
  manual: "手動",
};

export function WorksListPage(props: {
  email: string;
  collections: Collection[];
  current: Collection | null;
  works: Work[];
  flash?: string;
}) {
  const { email, collections, current, works, flash } = props;
  return (
    <AdminLayout title="作品" email={email}>
      <Flash message={flash} />
      {collections.length === 0 ? (
        <p>
          まずは<a href="/admin/collections/new">コレクション（年度＋授業）を作成</a>してください。
        </p>
      ) : (
        <>
          <form method="get" action="/admin" class="inline-form">
            <label>
              コレクション{" "}
              <select name="c" data-autosubmit>
                {collections.map((c) => (
                  <option value={c.id} selected={c.id === current?.id}>
                    {c.year}年度 {c.course_name}
                    {c.status === "draft" ? "（非公開）" : ""}
                  </option>
                ))}
              </select>
            </label>
            <noscript>
              <button type="submit">切り替え</button>
            </noscript>
          </form>
          {current && (
            <>
              {current.status === "draft" && (
                <p class="notice-draft">
                  このコレクションは非公開です。学生名などを入力し終えたら、
                  <a href={`/admin/collections/${current.id}`}>コレクションの設定</a>で「公開」にしてください。
                </p>
              )}
              <div class="admin-toolbar">
                <h1>
                  {current.year}年度 {current.course_name}（{works.length}件）
                </h1>
                <div class="toolbar-actions">
                  <form method="post" action={`/admin/collections/${current.id}/capture`}>
                    <button type="submit">未撮影のサムネイルをまとめて撮影</button>
                  </form>
                  <a class="button-primary" href={`/admin/works/new?c=${current.id}`}>
                    ＋ 作品を追加
                  </a>
                </div>
              </div>
              <table class="admin-table">
                <thead>
                  <tr>
                    <th>順</th>
                    <th>サムネイル</th>
                    <th>学生名</th>
                    <th>問い</th>
                    <th>状態</th>
                    <th>並べ替え</th>
                  </tr>
                </thead>
                <tbody>
                  {works.map((w, i) => (
                    <tr>
                      <td>{i + 1}</td>
                      <td>
                        {w.thumbnail_key ? (
                          <img class="admin-thumb" src={thumbUrl(w.thumbnail_key) ?? ""} alt="" />
                        ) : (
                          <span class="admin-thumb empty" />
                        )}
                        <span class={`badge thumb-${w.thumbnail_status}`}>{THUMB_LABEL[w.thumbnail_status]}</span>
                      </td>
                      <td>{w.student_name || <span class="warn">未入力</span>}</td>
                      <td>
                        <a href={`/admin/works/${w.id}`}>{w.question}</a>
                        {!w.url && <span class="badge warn">URL 未登録</span>}
                      </td>
                      <td>
                        <span class={`badge status-${w.status}`}>{w.status === "published" ? "公開" : "非公開"}</span>
                      </td>
                      <td class="move">
                        <form method="post" action={`/admin/works/${w.id}/move`}>
                          <button type="submit" name="dir" value="up" disabled={i === 0} aria-label="上へ">
                            ↑
                          </button>
                          <button
                            type="submit"
                            name="dir"
                            value="down"
                            disabled={i === works.length - 1}
                            aria-label="下へ"
                          >
                            ↓
                          </button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      )}
    </AdminLayout>
  );
}

export function WorkFormPage(props: {
  email: string;
  collections: Collection[];
  work: Partial<Work> & { collection_id: string };
  error?: string;
  flash?: string;
}) {
  const { email, collections, work, error, flash } = props;
  const isNew = !work.id;
  return (
    <AdminLayout title={isNew ? "作品を追加" : "作品を編集"} email={email}>
      <p>
        <a href={`/admin?c=${work.collection_id}`}>← 作品一覧へ</a>
      </p>
      <h1>{isNew ? "作品を追加" : "作品を編集"}</h1>
      <Flash message={flash} />
      {error && (
        <p class="error" role="alert">
          {error}
        </p>
      )}
      <form method="post" action={isNew ? "/admin/works" : `/admin/works/${work.id}`} class="admin-form">
        <label>
          コレクション（年度＋授業）
          <select name="collection_id" required>
            {collections.map((c) => (
              <option value={c.id} selected={c.id === work.collection_id}>
                {c.year}年度 {c.course_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          学生名（フルネーム・公開されます）
          <input name="student_name" value={work.student_name ?? ""} />
        </label>
        <label>
          学籍番号（任意・公開されません）
          <input name="student_number" value={work.student_number ?? ""} />
        </label>
        <label>
          問い（最終の問い）
          <textarea name="question" rows={3} required>
            {work.question ?? ""}
          </textarea>
        </label>
        <label>
          紹介文（任意）
          <textarea name="description" rows={4}>
            {work.description ?? ""}
          </textarea>
        </label>
        <label>
          アーカイブサイトの URL
          <input name="url" type="url" value={work.url ?? ""} placeholder="https://..." />
          <small>保存すると、URL が新しく入った・変わったときにトップページを自動で撮影します。</small>
        </label>
        <fieldset>
          <legend>公開状態</legend>
          <label class="radio">
            <input type="radio" name="status" value="published" checked={work.status === "published"} /> 公開
          </label>
          <label class="radio">
            <input type="radio" name="status" value="draft" checked={work.status !== "published"} /> 非公開
          </label>
        </fieldset>
        <button type="submit" class="button-primary">
          保存
        </button>
      </form>

      {!isNew && (
        <>
          <section class="admin-section">
            <h2>サムネイル</h2>
            {work.thumbnail_key ? (
              <img class="admin-thumb-large" src={thumbUrl(work.thumbnail_key) ?? ""} alt="現在のサムネイル" />
            ) : (
              <p>まだありません。</p>
            )}
            <p>状態：{THUMB_LABEL[work.thumbnail_status ?? "none"]}</p>
            <form method="post" action={`/admin/works/${work.id}/capture`} class="inline-form">
              <button type="submit" disabled={!work.url}>
                URL から撮り直す
              </button>
            </form>
            <form
              method="post"
              action={`/admin/works/${work.id}/thumbnail`}
              enctype="multipart/form-data"
              class="inline-form"
              data-resize-upload
            >
              <label>
                画像をアップロード（長辺1200pxに縮小されます）
                <input type="file" name="file" accept="image/png,image/jpeg,image/webp" required />
              </label>
              <button type="submit">アップロード</button>
            </form>
          </section>
          <section class="admin-section danger">
            <h2>削除</h2>
            <form
              method="post"
              action={`/admin/works/${work.id}/delete`}
              data-confirm="この作品を削除します。元に戻せません。よろしいですか？"
            >
              <button type="submit" class="button-danger">
                この作品を削除
              </button>
            </form>
          </section>
        </>
      )}
    </AdminLayout>
  );
}

export function CollectionsPage(props: {
  email: string;
  collections: (Collection & { works: number })[];
  flash?: string;
}) {
  const { email, collections, flash } = props;
  return (
    <AdminLayout title="コレクション" email={email}>
      <Flash message={flash} />
      <div class="admin-toolbar">
        <h1>コレクション（年度＋授業）</h1>
        <a class="button-primary" href="/admin/collections/new">
          ＋ 追加
        </a>
      </div>
      <table class="admin-table">
        <thead>
          <tr>
            <th>年度</th>
            <th>授業</th>
            <th>URL</th>
            <th>作品数</th>
            <th>状態</th>
          </tr>
        </thead>
        <tbody>
          {collections.map((c) => (
            <tr>
              <td>{c.year}</td>
              <td>
                <a href={`/admin/collections/${c.id}`}>{c.course_name}</a>
              </td>
              <td>
                /{c.year}/{c.slug}
              </td>
              <td>
                <a href={`/admin?c=${c.id}`}>{c.works}</a>
              </td>
              <td>
                <span class={`badge status-${c.status}`}>{c.status === "published" ? "公開" : "非公開"}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminLayout>
  );
}

export function CollectionFormPage(props: {
  email: string;
  collection: Partial<Collection>;
  workCount: number;
  error?: string;
}) {
  const { email, collection: c, workCount, error } = props;
  const isNew = !c.id;
  return (
    <AdminLayout title={isNew ? "コレクションを追加" : "コレクションを編集"} email={email}>
      <p>
        <a href="/admin/collections">← コレクション一覧へ</a>
      </p>
      <h1>{isNew ? "コレクションを追加" : "コレクションを編集"}</h1>
      {error && (
        <p class="error" role="alert">
          {error}
        </p>
      )}
      <form method="post" action={isNew ? "/admin/collections" : `/admin/collections/${c.id}`} class="admin-form">
        <label>
          年度
          <input
            name="year"
            type="number"
            min="2000"
            max="2100"
            value={String(c.year ?? new Date().getFullYear())}
            required
          />
        </label>
        <label>
          授業名
          <input name="course_name" value={c.course_name ?? ""} required />
        </label>
        <label>
          URL 用の名前（半角英数字とハイフン。例 technology）
          <input name="slug" value={c.slug ?? ""} pattern="[a-z0-9-]+" required />
        </label>
        <label>
          説明（任意。授業や課題の説明）
          <textarea name="description" rows={4}>
            {c.description ?? ""}
          </textarea>
        </label>
        <label>
          年度内の並び順（小さいほど先）
          <input name="sort_order" type="number" value={String(c.sort_order ?? 0)} />
        </label>
        <fieldset>
          <legend>公開状態</legend>
          <label class="radio">
            <input type="radio" name="status" value="published" checked={c.status === "published"} /> 公開
          </label>
          <label class="radio">
            <input type="radio" name="status" value="draft" checked={c.status !== "published"} /> 非公開
          </label>
        </fieldset>
        <button type="submit" class="button-primary">
          保存
        </button>
      </form>
      {!isNew && (
        <section class="admin-section danger">
          <h2>削除</h2>
          {workCount > 0 ? (
            <p>作品が {workCount} 件あるため削除できません。先に作品を削除するか、別のコレクションへ移してください。</p>
          ) : (
            <form
              method="post"
              action={`/admin/collections/${c.id}/delete`}
              data-confirm="このコレクションを削除します。よろしいですか？"
            >
              <button type="submit" class="button-danger">
                このコレクションを削除
              </button>
            </form>
          )}
        </section>
      )}
    </AdminLayout>
  );
}
