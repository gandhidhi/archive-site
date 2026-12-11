import type { CollectionInput, WorkInput } from "./db";
import type { Status } from "./types";

type Form = Record<string, string | File | (string | File)[]>;

function text(form: Form, key: string): string {
  const v = form[key];
  return typeof v === "string" ? v.trim() : "";
}

function status(form: Form): Status {
  return text(form, "status") === "published" ? "published" : "draft";
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseUrl(raw: string): string | null | undefined {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : undefined;
  } catch {
    return undefined;
  }
}

export function parseWorkForm(form: Form): Parsed<WorkInput> {
  const question = text(form, "question");
  const collection_id = text(form, "collection_id");
  const url = parseUrl(text(form, "url"));
  if (!collection_id) return { ok: false, error: "コレクションを選んでください。" };
  if (!question) return { ok: false, error: "問いを入力してください。" };
  if (url === undefined) return { ok: false, error: "URL は http:// か https:// で始めてください。" };
  const value: WorkInput = {
    collection_id,
    student_name: text(form, "student_name"),
    student_number: text(form, "student_number") || null,
    question,
    description: text(form, "description"),
    url,
    status: status(form),
  };
  if (value.status === "published" && !value.url) {
    return { ok: false, error: "URL が未登録の作品は公開できません。非公開で保存してください。" };
  }
  return { ok: true, value };
}

export function parseCollectionForm(form: Form): Parsed<CollectionInput> {
  const year = Number.parseInt(text(form, "year"), 10);
  const slug = text(form, "slug").toLowerCase();
  const course_name = text(form, "course_name");
  if (!Number.isInteger(year) || year < 2000 || year > 2100)
    return { ok: false, error: "年度を正しく入力してください。" };
  if (!course_name) return { ok: false, error: "授業名を入力してください。" };
  if (!/^[a-z0-9-]+$/.test(slug)) return { ok: false, error: "URL 用の名前は半角英数字とハイフンにしてください。" };
  return {
    ok: true,
    value: {
      year,
      slug,
      course_name,
      description: text(form, "description"),
      status: status(form),
      sort_order: Number.parseInt(text(form, "sort_order"), 10) || 0,
    },
  };
}
