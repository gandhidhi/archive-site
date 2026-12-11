import { newId } from "./ids";
import type { Collection, PublicWork, Status, ThumbnailStatus, Work } from "./types";

const PUBLIC_WORK_COLUMNS =
  "w.id, w.collection_id, w.display_order, w.student_name, w.question, w.description, w.url, w.thumbnail_key";

// ---------- 公開側 ----------

export async function publishedYears(db: D1Database): Promise<number[]> {
  const { results } = await db
    .prepare("SELECT DISTINCT year FROM collections WHERE status = 'published' ORDER BY year DESC")
    .all<{ year: number }>();
  return results.map((r) => r.year);
}

export async function publishedCollections(db: D1Database, year: number, slug?: string): Promise<Collection[]> {
  const sql = slug
    ? "SELECT * FROM collections WHERE status = 'published' AND year = ? AND slug = ? ORDER BY sort_order, course_name"
    : "SELECT * FROM collections WHERE status = 'published' AND year = ? ORDER BY sort_order, course_name";
  const stmt = slug ? db.prepare(sql).bind(year, slug) : db.prepare(sql).bind(year);
  return (await stmt.all<Collection>()).results;
}

export async function publishedWorks(db: D1Database, collectionIds: string[]): Promise<PublicWork[]> {
  if (collectionIds.length === 0) return [];
  const marks = collectionIds.map(() => "?").join(",");
  const { results } = await db
    .prepare(
      `SELECT ${PUBLIC_WORK_COLUMNS} FROM works w
       WHERE w.status = 'published' AND w.collection_id IN (${marks})
       ORDER BY w.display_order, w.created_at`,
    )
    .bind(...collectionIds)
    .all<PublicWork>();
  return results;
}

export async function publishedWork(
  db: D1Database,
  id: string,
): Promise<{ work: PublicWork; collection: Collection } | null> {
  const work = await db
    .prepare(
      `SELECT ${PUBLIC_WORK_COLUMNS} FROM works w JOIN collections c ON c.id = w.collection_id
       WHERE w.id = ? AND w.status = 'published' AND c.status = 'published'`,
    )
    .bind(id)
    .first<PublicWork>();
  if (!work) return null;
  const collection = await db
    .prepare("SELECT * FROM collections WHERE id = ?")
    .bind(work.collection_id)
    .first<Collection>();
  if (!collection) return null;
  return { work, collection };
}

// ---------- 管理画面 ----------

export async function allCollections(db: D1Database): Promise<Collection[]> {
  return (await db.prepare("SELECT * FROM collections ORDER BY year DESC, sort_order, course_name").all<Collection>())
    .results;
}

export async function getCollection(db: D1Database, id: string): Promise<Collection | null> {
  return db.prepare("SELECT * FROM collections WHERE id = ?").bind(id).first<Collection>();
}

export type CollectionInput = {
  year: number;
  slug: string;
  course_name: string;
  description: string;
  status: Status;
  sort_order: number;
};

export async function createCollection(db: D1Database, input: CollectionInput): Promise<string> {
  const id = newId();
  const now = Date.now();
  await db
    .prepare(
      `INSERT INTO collections (id, year, slug, course_name, description, status, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, input.year, input.slug, input.course_name, input.description, input.status, input.sort_order, now, now)
    .run();
  return id;
}

export async function updateCollection(db: D1Database, id: string, input: CollectionInput): Promise<void> {
  await db
    .prepare(
      `UPDATE collections SET year = ?, slug = ?, course_name = ?, description = ?, status = ?, sort_order = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(input.year, input.slug, input.course_name, input.description, input.status, input.sort_order, Date.now(), id)
    .run();
}

export async function countWorks(db: D1Database, collectionId: string): Promise<number> {
  const row = await db
    .prepare("SELECT COUNT(*) AS n FROM works WHERE collection_id = ?")
    .bind(collectionId)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export async function deleteCollection(db: D1Database, id: string): Promise<void> {
  await db.prepare("DELETE FROM collections WHERE id = ?").bind(id).run();
}

export async function worksOfCollection(db: D1Database, collectionId: string): Promise<Work[]> {
  return (
    await db
      .prepare("SELECT * FROM works WHERE collection_id = ? ORDER BY display_order, created_at")
      .bind(collectionId)
      .all<Work>()
  ).results;
}

export async function getWork(db: D1Database, id: string): Promise<Work | null> {
  return db.prepare("SELECT * FROM works WHERE id = ?").bind(id).first<Work>();
}

export type WorkInput = {
  collection_id: string;
  student_name: string;
  student_number: string | null;
  question: string;
  description: string;
  url: string | null;
  status: Status;
};

export async function createWork(db: D1Database, input: WorkInput): Promise<string> {
  const id = newId();
  const now = Date.now();
  const last = await db
    .prepare("SELECT COALESCE(MAX(display_order), 0) AS n FROM works WHERE collection_id = ?")
    .bind(input.collection_id)
    .first<{ n: number }>();
  await db
    .prepare(
      `INSERT INTO works (id, collection_id, display_order, student_name, student_number, question, description, url, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      input.collection_id,
      (last?.n ?? 0) + 1,
      input.student_name,
      input.student_number,
      input.question,
      input.description,
      input.url,
      input.status,
      now,
      now,
    )
    .run();
  return id;
}

export async function updateWork(db: D1Database, id: string, input: WorkInput): Promise<void> {
  await db
    .prepare(
      `UPDATE works SET collection_id = ?, student_name = ?, student_number = ?, question = ?, description = ?, url = ?, status = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(
      input.collection_id,
      input.student_name,
      input.student_number,
      input.question,
      input.description,
      input.url,
      input.status,
      Date.now(),
      id,
    )
    .run();
}

export async function deleteWork(db: D1Database, id: string): Promise<void> {
  await db.prepare("DELETE FROM works WHERE id = ?").bind(id).run();
}

export async function setThumbnail(
  db: D1Database,
  id: string,
  key: string | null,
  status: ThumbnailStatus,
): Promise<void> {
  if (key) {
    await db
      .prepare("UPDATE works SET thumbnail_key = ?, thumbnail_status = ?, thumbnail_at = ? WHERE id = ?")
      .bind(key, status, Date.now(), id)
      .run();
  } else {
    // 失敗したときは、前の画像があれば残す
    await db
      .prepare("UPDATE works SET thumbnail_status = ?, thumbnail_at = ? WHERE id = ?")
      .bind(status, Date.now(), id)
      .run();
  }
}

/** 同じコレクションの中で、ひとつ前（up）または後ろ（down）の作品と表示順を入れ替える */
export async function moveWork(db: D1Database, id: string, dir: "up" | "down"): Promise<void> {
  const work = await getWork(db, id);
  if (!work) return;
  const list = await worksOfCollection(db, work.collection_id);
  const i = list.findIndex((w) => w.id === id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await db.batch(
    list.map((w, index) => db.prepare("UPDATE works SET display_order = ? WHERE id = ?").bind(index + 1, w.id)),
  );
}
