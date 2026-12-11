import puppeteer, { type Browser } from "@cloudflare/puppeteer";
import { getWork, setThumbnail } from "./db";
import type { Bindings, Work } from "./types";

const VIEWPORT = { width: 1280, height: 800 };

async function shoot(env: Bindings, browser: Browser, work: Work): Promise<boolean> {
  if (!work.url) return false;
  const page = await browser.newPage();
  try {
    await page.setViewport(VIEWPORT);
    await page.goto(work.url, { waitUntil: "networkidle2", timeout: 25_000 });
    // アニメーションや遅れて出る画像を少し待つ
    await new Promise((r) => setTimeout(r, 1500));
    const image = (await page.screenshot({ type: "webp", quality: 80 })) as Uint8Array;
    const key = `works/${work.id}-${Date.now()}.webp`;
    await env.THUMBS.put(key, image, { httpMetadata: { contentType: "image/webp" } });
    if (work.thumbnail_key && work.thumbnail_key !== key) await env.THUMBS.delete(work.thumbnail_key);
    await setThumbnail(env.DB, work.id, key, "ok");
    return true;
  } catch (e) {
    console.error("capture failed", work.id, e);
    // 失敗しても前の画像は残す
    await setThumbnail(env.DB, work.id, null, "failed");
    return false;
  } finally {
    await page.close().catch(() => {});
  }
}

/**
 * 作品の URL のトップページを撮影して R2 に保存する（Cloudflare Browser Rendering）。
 * 複数の作品は、ひとつのブラウザを使い回して順に撮る。
 */
export async function captureThumbnails(env: Bindings, works: Work[]): Promise<{ ok: number; failed: number }> {
  const targets = works.filter((w) => w.url);
  const result = { ok: 0, failed: 0 };
  if (targets.length === 0) return result;
  let browser: Browser | undefined;
  try {
    browser = await puppeteer.launch(env.BROWSER);
    for (const work of targets) {
      if (await shoot(env, browser, work)) result.ok++;
      else result.failed++;
    }
  } catch (e) {
    console.error("browser launch failed", e);
    for (const work of targets.slice(result.ok + result.failed)) {
      await setThumbnail(env.DB, work.id, null, "failed");
      result.failed++;
    }
  } finally {
    await browser?.close().catch(() => {});
  }
  return result;
}

export async function captureThumbnail(env: Bindings, workId: string): Promise<boolean> {
  const work = await getWork(env.DB, workId);
  if (!work) return false;
  return (await captureThumbnails(env, [work])).ok === 1;
}

const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);

/** 手動アップロード（ブラウザ側で長辺1200pxに縮小済みの画像を受け取る） */
export async function saveUploadedThumbnail(env: Bindings, workId: string, file: File): Promise<string | null> {
  if (!ALLOWED_TYPES.has(file.type)) return "画像は WebP・JPEG・PNG にしてください。";
  if (file.size > MAX_UPLOAD_BYTES) return "画像が大きすぎます（3MB まで）。";
  const work = await getWork(env.DB, workId);
  if (!work) return "作品が見つかりません。";
  const ext = file.type.split("/")[1];
  const key = `works/${work.id}-${Date.now()}.${ext}`;
  await env.THUMBS.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  if (work.thumbnail_key) await env.THUMBS.delete(work.thumbnail_key);
  await setThumbnail(env.DB, work.id, key, "manual");
  return null;
}
