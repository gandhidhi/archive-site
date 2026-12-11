import { type Context, Hono } from "hono";
import { csrf } from "hono/csrf";
import { requireAdmin } from "./access";
import * as db from "./db";
import { parseCollectionForm, parseWorkForm } from "./forms";
import { captureThumbnail, captureThumbnails, saveUploadedThumbnail } from "./thumbs";
import type { AppEnv } from "./types";
import { CollectionFormPage, CollectionsPage, WorkFormPage, WorksListPage } from "./views/admin";
import { HomePage, NotFoundPage, WorkPage } from "./views/public";

const app = new Hono<AppEnv>();

const PUBLIC_CACHE = "public, max-age=60";

// ---------- 公開側 ----------

async function renderYear(c: Context<AppEnv>, year: number | null, slug?: string) {
  const years = await db.publishedYears(c.env.DB);
  const y = year ?? years[0] ?? null;
  const collections = y ? await db.publishedCollections(c.env.DB, y, slug) : [];
  if ((year && !years.includes(year)) || (slug && collections.length === 0)) return c.notFound();
  const works = await db.publishedWorks(
    c.env.DB,
    collections.map((col) => col.id),
  );
  c.header("Cache-Control", PUBLIC_CACHE);
  return c.html(
    <HomePage
      siteName={c.env.SITE_NAME}
      repoUrl={c.env.REPO_URL}
      year={y}
      years={years}
      collections={collections}
      works={works}
      single={Boolean(slug)}
    />,
  );
}

app.get("/", (c) => renderYear(c, null));
app.get("/:year{[0-9]{4}}", (c) => renderYear(c, Number(c.req.param("year"))));
app.get("/:year{[0-9]{4}}/:slug{[a-z0-9-]+}", (c) => renderYear(c, Number(c.req.param("year")), c.req.param("slug")));

app.get("/works/:id", async (c) => {
  const found = await db.publishedWork(c.env.DB, c.req.param("id"));
  if (!found) return c.notFound();
  const siblings = await db.publishedWorks(c.env.DB, [found.collection.id]);
  const i = siblings.findIndex((w) => w.id === found.work.id);
  c.header("Cache-Control", PUBLIC_CACHE);
  return c.html(
    <WorkPage
      siteName={c.env.SITE_NAME}
      repoUrl={c.env.REPO_URL}
      work={found.work}
      collection={found.collection}
      prev={siblings[i - 1] ?? null}
      next={siblings[i + 1] ?? null}
      origin={new URL(c.req.url).origin}
    />,
  );
});

app.get("/thumbs/*", async (c) => {
  const key = c.req.path.slice("/thumbs/".length);
  if (!key.startsWith("works/")) return c.notFound();
  const obj = await c.env.THUMBS.get(key);
  if (!obj) return c.notFound();
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  // キーに撮影時刻が入っているので、長くキャッシュしてよい
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  return new Response(obj.body, { headers });
});

// ---------- 管理画面 ----------

const admin = new Hono<AppEnv>();
admin.use("*", requireAdmin);
admin.use("*", csrf());

admin.get("/", async (c) => {
  const collections = await db.allCollections(c.env.DB);
  const current = collections.find((col) => col.id === c.req.query("c")) ?? collections[0] ?? null;
  const works = current ? await db.worksOfCollection(c.env.DB, current.id) : [];
  return c.html(
    <WorksListPage
      email={c.get("adminEmail")}
      collections={collections}
      current={current}
      works={works}
      flash={c.req.query("msg")}
    />,
  );
});

admin.get("/works/new", async (c) => {
  const collections = await db.allCollections(c.env.DB);
  const collection_id = c.req.query("c") ?? collections[0]?.id ?? "";
  return c.html(<WorkFormPage email={c.get("adminEmail")} collections={collections} work={{ collection_id }} />);
});

admin.post("/works", async (c) => {
  const form = await c.req.parseBody();
  const parsed = parseWorkForm(form);
  if (!parsed.ok) {
    const collections = await db.allCollections(c.env.DB);
    return c.html(
      <WorkFormPage
        email={c.get("adminEmail")}
        collections={collections}
        work={{ ...(form as Record<string, string>), collection_id: String(form.collection_id ?? "") }}
        error={parsed.error}
      />,
      400,
    );
  }
  const id = await db.createWork(c.env.DB, parsed.value);
  if (parsed.value.url) c.executionCtx.waitUntil(captureThumbnail(c.env, id));
  return c.redirect(
    `/admin/works/${id}?msg=${encodeURIComponent("作品を追加しました。サムネイルを撮影しています。")}`,
    303,
  );
});

admin.get("/works/:id", async (c) => {
  const work = await db.getWork(c.env.DB, c.req.param("id"));
  if (!work) return c.notFound();
  const collections = await db.allCollections(c.env.DB);
  return c.html(
    <WorkFormPage email={c.get("adminEmail")} collections={collections} work={work} flash={c.req.query("msg")} />,
  );
});

admin.post("/works/:id", async (c) => {
  const id = c.req.param("id");
  const before = await db.getWork(c.env.DB, id);
  if (!before) return c.notFound();
  const form = await c.req.parseBody();
  const parsed = parseWorkForm(form);
  if (!parsed.ok) {
    const collections = await db.allCollections(c.env.DB);
    return c.html(
      <WorkFormPage
        email={c.get("adminEmail")}
        collections={collections}
        work={{ ...before, ...(form as Record<string, string>) }}
        error={parsed.error}
      />,
      400,
    );
  }
  await db.updateWork(c.env.DB, id, parsed.value);
  let msg = "保存しました。";
  if (parsed.value.url && parsed.value.url !== before.url) {
    c.executionCtx.waitUntil(captureThumbnail(c.env, id));
    msg = "保存しました。URL が変わったのでサムネイルを撮影しています。";
  }
  return c.redirect(`/admin/works/${id}?msg=${encodeURIComponent(msg)}`, 303);
});

admin.post("/works/:id/capture", async (c) => {
  const id = c.req.param("id");
  const ok = await captureThumbnail(c.env, id);
  const msg = ok ? "サムネイルを撮り直しました。" : "撮影に失敗しました。画像をアップロードしてください。";
  return c.redirect(`/admin/works/${id}?msg=${encodeURIComponent(msg)}`, 303);
});

admin.post("/works/:id/thumbnail", async (c) => {
  const id = c.req.param("id");
  const form = await c.req.parseBody();
  const file = form.file;
  const error = file instanceof File ? await saveUploadedThumbnail(c.env, id, file) : "画像を選んでください。";
  return c.redirect(`/admin/works/${id}?msg=${encodeURIComponent(error ?? "画像を保存しました。")}`, 303);
});

admin.post("/works/:id/move", async (c) => {
  const id = c.req.param("id");
  const form = await c.req.parseBody();
  await db.moveWork(c.env.DB, id, form.dir === "up" ? "up" : "down");
  const work = await db.getWork(c.env.DB, id);
  return c.redirect(`/admin?c=${work?.collection_id ?? ""}`, 303);
});

admin.post("/works/:id/delete", async (c) => {
  const work = await db.getWork(c.env.DB, c.req.param("id"));
  if (!work) return c.notFound();
  await db.deleteWork(c.env.DB, work.id);
  if (work.thumbnail_key) await c.env.THUMBS.delete(work.thumbnail_key);
  return c.redirect(`/admin?c=${work.collection_id}&msg=${encodeURIComponent("作品を削除しました。")}`, 303);
});

/** 未撮影・撮影失敗の作品をまとめて撮る。1回あたり BATCH 件まで（残りはもう一度押す） */
const CAPTURE_BATCH = 6;
admin.post("/collections/:id/capture", async (c) => {
  const id = c.req.param("id");
  const pending = (await db.worksOfCollection(c.env.DB, id)).filter(
    (w) => w.url && (w.thumbnail_status === "none" || w.thumbnail_status === "failed"),
  );
  const batch = pending.slice(0, CAPTURE_BATCH);
  const { ok, failed } = await captureThumbnails(c.env, batch);
  const rest = pending.length - batch.length;
  const msg = `撮影しました（成功 ${ok} 件、失敗 ${failed} 件）。${rest > 0 ? `残り ${rest} 件はもう一度押してください。` : ""}`;
  return c.redirect(`/admin?c=${id}&msg=${encodeURIComponent(msg)}`, 303);
});

admin.get("/collections", async (c) => {
  const collections = await db.allCollections(c.env.DB);
  const withCounts = await Promise.all(
    collections.map(async (col) => ({ ...col, works: await db.countWorks(c.env.DB, col.id) })),
  );
  return c.html(<CollectionsPage email={c.get("adminEmail")} collections={withCounts} flash={c.req.query("msg")} />);
});

admin.get("/collections/new", (c) =>
  c.html(<CollectionFormPage email={c.get("adminEmail")} collection={{}} workCount={0} />),
);

function isUniqueError(e: unknown): boolean {
  return e instanceof Error && /UNIQUE/i.test(e.message);
}

admin.post("/collections", async (c) => {
  const form = await c.req.parseBody();
  const parsed = parseCollectionForm(form);
  const values = form as unknown as Record<string, string>;
  if (!parsed.ok) {
    return c.html(
      <CollectionFormPage email={c.get("adminEmail")} collection={values} workCount={0} error={parsed.error} />,
      400,
    );
  }
  try {
    await db.createCollection(c.env.DB, parsed.value);
  } catch (e) {
    if (!isUniqueError(e)) throw e;
    return c.html(
      <CollectionFormPage
        email={c.get("adminEmail")}
        collection={values}
        workCount={0}
        error="同じ年度に同じ URL 用の名前があります。"
      />,
      400,
    );
  }
  return c.redirect(`/admin/collections?msg=${encodeURIComponent("追加しました。")}`, 303);
});

admin.get("/collections/:id", async (c) => {
  const col = await db.getCollection(c.env.DB, c.req.param("id"));
  if (!col) return c.notFound();
  const workCount = await db.countWorks(c.env.DB, col.id);
  return c.html(<CollectionFormPage email={c.get("adminEmail")} collection={col} workCount={workCount} />);
});

admin.post("/collections/:id", async (c) => {
  const col = await db.getCollection(c.env.DB, c.req.param("id"));
  if (!col) return c.notFound();
  const form = await c.req.parseBody();
  const parsed = parseCollectionForm(form);
  const workCount = await db.countWorks(c.env.DB, col.id);
  const values = { ...col, ...(form as unknown as Record<string, string>) } as never;
  if (!parsed.ok) {
    return c.html(
      <CollectionFormPage email={c.get("adminEmail")} collection={values} workCount={workCount} error={parsed.error} />,
      400,
    );
  }
  try {
    await db.updateCollection(c.env.DB, col.id, parsed.value);
  } catch (e) {
    if (!isUniqueError(e)) throw e;
    return c.html(
      <CollectionFormPage
        email={c.get("adminEmail")}
        collection={values}
        workCount={workCount}
        error="同じ年度に同じ URL 用の名前があります。"
      />,
      400,
    );
  }
  return c.redirect(`/admin/collections?msg=${encodeURIComponent("保存しました。")}`, 303);
});

admin.post("/collections/:id/delete", async (c) => {
  const id = c.req.param("id");
  if ((await db.countWorks(c.env.DB, id)) > 0) {
    return c.redirect(`/admin/collections?msg=${encodeURIComponent("作品があるため削除できません。")}`, 303);
  }
  await db.deleteCollection(c.env.DB, id);
  return c.redirect(`/admin/collections?msg=${encodeURIComponent("削除しました。")}`, 303);
});

app.route("/admin", admin);

app.notFound((c) => c.html(<NotFoundPage siteName={c.env.SITE_NAME} repoUrl={c.env.REPO_URL} />, 404));

export default app;
