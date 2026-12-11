import { describe, expect, it } from "vitest";
import { parseCollectionForm, parseUrl, parseWorkForm } from "../src/forms";

describe("parseUrl", () => {
  it("空は null、http(s) はそのまま、それ以外は不正", () => {
    expect(parseUrl("")).toBeNull();
    expect(parseUrl("https://example.github.io/a/")).toBe("https://example.github.io/a/");
    expect(parseUrl("ftp://x")).toBeUndefined();
    expect(parseUrl("not a url")).toBeUndefined();
  });
});

describe("parseWorkForm", () => {
  const base = { collection_id: "c1", question: "なぜ？", student_name: " 山田 花子 ", url: "https://a.example/" };

  it("前後の空白を除き、学籍番号が空なら null", () => {
    const r = parseWorkForm({ ...base, student_number: "", status: "published" });
    expect(r.ok && r.value).toMatchObject({ student_name: "山田 花子", student_number: null, status: "published" });
  });

  it("URL のない作品は公開できない", () => {
    const r = parseWorkForm({ ...base, url: "", status: "published" });
    expect(r.ok).toBe(false);
  });

  it("URL のない作品は非公開なら保存できる", () => {
    const r = parseWorkForm({ ...base, url: "", status: "draft" });
    expect(r.ok && r.value.url).toBeNull();
  });

  it("問いは必須", () => {
    expect(parseWorkForm({ ...base, question: "  " }).ok).toBe(false);
  });
});

describe("parseCollectionForm", () => {
  it("URL 用の名前は半角英数字とハイフンのみ", () => {
    expect(parseCollectionForm({ year: "2026", slug: "technology", course_name: "テクノロジー" }).ok).toBe(true);
    expect(parseCollectionForm({ year: "2026", slug: "テクノ", course_name: "テクノロジー" }).ok).toBe(false);
    expect(parseCollectionForm({ year: "99", slug: "a", course_name: "x" }).ok).toBe(false);
  });
});
