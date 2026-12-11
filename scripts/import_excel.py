#!/usr/bin/env python3
"""
Google フォームの回答（Excel）から、D1 に入れる SQL を作る。

使い方:
  pip install openpyxl
  python3 scripts/import_excel.py 回答.xlsx --year 2026 --slug technology --course テクノロジー > data/import/seed.sql
  pnpm wrangler d1 execute toiatsume --local --file data/import/seed.sql    # 本番は --remote

- 列「問い」「アーカイブサイトのURL」を読む（列の位置ではなく見出しの名前で探す）
- 「最初の問い：…／最終の問い：…」の回答は、最終の問いだけを取り出す
- 同じ問い・同じ URL の重複行は1件にまとめる
- URL がない作品は非公開（draft）で入れる。コレクション自体も非公開で作るので、
  管理画面で学生名を入力してからコレクションを公開する
- 学生の情報を含むので、出力した SQL はリポジトリにコミットしない（.gitignore 済み）
"""

import argparse
import re
import secrets
import sys
import time

ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"


def new_id(n: int = 10) -> str:
    return "".join(secrets.choice(ALPHABET) for _ in range(n))


def sql(value) -> str:
    if value is None:
        return "NULL"
    if isinstance(value, int):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"


def normalize_question(text: str) -> str:
    text = (text or "").strip()
    m = re.search(r"最終の問い\s*[:：]\s*(.+)", text, flags=re.S)
    if m:
        text = m.group(1).strip()
    # 日本語の文中の改行はつなげる（空行は段落として残す）
    paragraphs = [re.sub(r"\s*\n\s*", "", p).strip() for p in re.split(r"\n\s*\n", text)]
    return "\n\n".join(p for p in paragraphs if p)


def normalize_url(url) -> str | None:
    url = (str(url).strip() if url else "")
    return url if url.startswith(("http://", "https://")) else None


def read_rows(path: str):
    import openpyxl

    ws = openpyxl.load_workbook(path, read_only=True).active
    rows = ws.iter_rows(values_only=True)
    header = [str(h or "").strip() for h in next(rows)]

    def find(*names):
        for i, h in enumerate(header):
            if any(n in h for n in names):
                return i
        sys.exit(f"列が見つかりません: {names}（見出し: {header}）")

    qi, ui = find("問い"), find("URL", "ＵＲＬ")
    for row in rows:
        if not row or not any(row):
            continue
        yield row[qi], row[ui]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("xlsx")
    ap.add_argument("--year", type=int, required=True)
    ap.add_argument("--slug", required=True)
    ap.add_argument("--course", required=True)
    args = ap.parse_args()

    now = int(time.time() * 1000)
    collection_id = new_id()
    out = [
        "-- 生成: scripts/import_excel.py（コミットしない）",
        "INSERT INTO collections (id, year, slug, course_name, description, status, sort_order, created_at, updated_at) "
        f"VALUES ({sql(collection_id)}, {args.year}, {sql(args.slug)}, {sql(args.course)}, '', 'draft', 0, {now}, {now});",
    ]
    seen = set()
    order = 0
    skipped = 0
    for raw_q, raw_url in read_rows(args.xlsx):
        question = normalize_question(str(raw_q or ""))
        url = normalize_url(raw_url)
        if not question:
            skipped += 1
            continue
        key = (question, url)
        if key in seen:
            skipped += 1
            continue
        seen.add(key)
        order += 1
        status = "published" if url else "draft"
        out.append(
            "INSERT INTO works (id, collection_id, display_order, student_name, question, url, status, created_at, updated_at) "
            f"VALUES ({sql(new_id())}, {sql(collection_id)}, {order}, '', {sql(question)}, {sql(url)}, {sql(status)}, {now}, {now});"
        )
    print("\n".join(out))
    print(f"{order} 件を出力しました（重複・空行 {skipped} 件を除外）", file=sys.stderr)


if __name__ == "__main__":
    main()
