import { raw } from "hono/html";
import type { Collection, PublicWork } from "../types";
import { Layout } from "./layout";

const VISUALS = ["yellow", "pink", "lilac", "lime", "blue", "orange"] as const;

export function thumbUrl(key: string | null): string | null {
  return key ? `/thumbs/${key}` : null;
}

type Site = { siteName: string; repoUrl: string };

type HomeProps = Site & {
  year: number | null;
  years: number[];
  collections: Collection[];
  works: PublicWork[];
  /** 授業単位のページのとき true */
  single?: boolean;
};

export function HomePage({ siteName, repoUrl, year, years, collections, works, single }: HomeProps) {
  const total = works.length;
  const title =
    single && collections[0]
      ? `${collections[0].year}年度 ${collections[0].course_name}｜${siteName}`
      : year
        ? `${year}年度｜${siteName}`
        : siteName;
  // 詳細カード（モーダル）用のデータ。学籍番号は含めない
  const dialogData = works.map((w) => ({
    id: w.id,
    student: w.student_name,
    question: w.question,
    description: w.description,
    url: w.url,
    thumb: thumbUrl(w.thumbnail_key),
  }));

  return (
    <Layout
      title={title}
      siteName={siteName}
      repoUrl={repoUrl}
      description="学生が自分の中から「問い」を見つけ、一次資料を集め、共有するためにつくったアーカイブサイトの一覧です。"
      scripts={["/app.js"]}
    >
      <section class="intro">
        <div class="notice">
          <p>
            <strong>このサイトについて</strong>
            {
              "学生が研究を進めるために、自分の中から「問い」を見つけ、その問いに答えるための一次資料を自分で集め、ほかの人と共有するためにつくったアーカイブサイトを集めています。"
            }
          </p>
        </div>
        {years.length > 0 && (
          <nav class="year-nav" aria-label="年度">
            {years.map((y) => (
              <a href={`/${y}`} aria-current={y === year ? "page" : undefined}>
                {y}年度
              </a>
            ))}
          </nav>
        )}
      </section>

      {collections.length === 0 && <p class="empty">まだ公開中の作品はありません。</p>}

      {collections.length > 1 && (
        <nav class="course-nav" aria-label="授業で絞り込む">
          <span class="course-nav-label">授業</span>
          {collections.map((c) => (
            <a href={`/${c.year}/${c.slug}`}>{c.course_name}</a>
          ))}
        </nav>
      )}

      {collections.map((c) => {
        const list = works.filter((w) => w.collection_id === c.id);
        return (
          <section class="collection" aria-labelledby={`c-${c.id}`}>
            <div class="collection-head">
              <h2 id={`c-${c.id}`}>
                <span class="collection-year">{c.year}年度</span>
                {single ? c.course_name : <a href={`/${c.year}/${c.slug}`}>{c.course_name}</a>}
              </h2>
              <p class="work-count">{list.length} WORKS</p>
            </div>
            {c.description && <p class="collection-desc">{c.description}</p>}
            <div class="works-grid">
              {list.map((w, i) => (
                <WorkCard work={w} index={i} />
              ))}
            </div>
          </section>
        );
      })}

      {total > 0 && (
        <dialog id="work-dialog" class="work-dialog" aria-labelledby="dialog-title">
          <div class="dialog-bar">
            <span>QUESTION &amp; ARCHIVE</span>
            <button type="button" class="dialog-close" data-close aria-label="詳細を閉じる">
              ✕
            </button>
          </div>
          <div class="dialog-thumb" data-slot="thumb"></div>
          <div class="dialog-body">
            <p class="dialog-label">問い</p>
            <h2 id="dialog-title" data-slot="question">
              問い
            </h2>
            <p class="dialog-student" data-slot="student"></p>
            <p class="dialog-desc" data-slot="description"></p>
            <div class="dialog-actions">
              <a class="button-primary" data-slot="url" href="/" target="_blank" rel="noopener">
                アーカイブサイトを開く ↗<span class="sr-only">（新しいタブで開く）</span>
              </a>
              <a class="button-secondary" data-slot="detail" href="/">
                詳細ページへ
              </a>
            </div>
          </div>
        </dialog>
      )}
      <script type="application/json" id="works-data">
        {raw(JSON.stringify(dialogData).replace(/</g, "\\u003c"))}
      </script>
    </Layout>
  );
}

function WorkCard({ work, index }: { work: PublicWork; index: number }) {
  const visual = VISUALS[index % VISUALS.length];
  const thumb = thumbUrl(work.thumbnail_key);
  return (
    <article class="work-card">
      <a class="work-open" href={`/works/${work.id}`} data-work-id={work.id} aria-haspopup="dialog">
        <span class={`work-art art-${visual}`} aria-hidden="true">
          <span class="work-number">NO. {String(index + 1).padStart(2, "0")}</span>
          {thumb ? (
            <img class="work-screenshot" src={thumb} alt="" loading="lazy" decoding="async" />
          ) : (
            <span class="work-noimage">?</span>
          )}
        </span>
        <span class="work-body">
          <span class="work-question">{work.question}</span>
          <span class="work-student">{work.student_name}</span>
        </span>
      </a>
    </article>
  );
}

type WorkPageProps = Site & {
  work: PublicWork;
  collection: Collection;
  prev: PublicWork | null;
  next: PublicWork | null;
  origin: string;
};

export function WorkPage({ siteName, repoUrl, work, collection, prev, next, origin }: WorkPageProps) {
  const thumb = thumbUrl(work.thumbnail_key);
  return (
    <Layout
      title={`${work.question}｜${work.student_name}｜${siteName}`}
      siteName={siteName}
      repoUrl={repoUrl}
      description={work.description || work.question}
      ogImage={thumb ? origin + thumb : undefined}
    >
      <nav class="breadcrumb" aria-label="現在地">
        <a href="/">{siteName}</a> / <a href={`/${collection.year}`}>{collection.year}年度</a> /{" "}
        <a href={`/${collection.year}/${collection.slug}`}>{collection.course_name}</a>
      </nav>
      <article class="work-detail">
        <div class="work-detail-thumb">
          {thumb ? (
            <img src={thumb} alt={`${work.student_name}さんのアーカイブサイトのトップページ`} />
          ) : (
            <span class="work-noimage">?</span>
          )}
        </div>
        <div class="work-detail-body">
          <p class="dialog-label">問い</p>
          <h1>{work.question}</h1>
          <dl class="work-meta">
            <div>
              <dt>作者</dt>
              <dd>{work.student_name}</dd>
            </div>
            <div>
              <dt>授業</dt>
              <dd>
                {collection.year}年度 {collection.course_name}
              </dd>
            </div>
          </dl>
          {work.description && <p class="dialog-desc">{work.description}</p>}
          {work.url && (
            <a class="button-primary" href={work.url} target="_blank" rel="noopener">
              アーカイブサイトを開く ↗<span class="sr-only">（新しいタブで開く）</span>
            </a>
          )}
        </div>
      </article>
      <nav class="pager" aria-label="前後の作品">
        {prev ? <a href={`/works/${prev.id}`}>← {prev.question}</a> : <span />}
        {next ? <a href={`/works/${next.id}`}>{next.question} →</a> : <span />}
      </nav>
    </Layout>
  );
}

export function NotFoundPage({ siteName, repoUrl }: Site) {
  return (
    <Layout title={`見つかりません｜${siteName}`} siteName={siteName} repoUrl={repoUrl}>
      <p class="empty">
        ページが見つかりませんでした。<a href="/">トップへ戻る</a>
      </p>
    </Layout>
  );
}
