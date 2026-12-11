-- コレクション = 年度＋授業
CREATE TABLE collections (
  id TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  slug TEXT NOT NULL,
  course_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (year, slug)
);

-- 作品（1人1作品なので学生の情報も持つ）
CREATE TABLE works (
  id TEXT PRIMARY KEY,
  collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE RESTRICT,
  display_order INTEGER NOT NULL DEFAULT 0,
  student_name TEXT NOT NULL DEFAULT '',
  student_number TEXT,
  question TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url TEXT,
  thumbnail_key TEXT,
  thumbnail_status TEXT NOT NULL DEFAULT 'none' CHECK (thumbnail_status IN ('none', 'ok', 'failed', 'manual')),
  thumbnail_at INTEGER,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX works_collection_order ON works (collection_id, display_order);
CREATE UNIQUE INDEX works_collection_student_number ON works (collection_id, student_number) WHERE student_number IS NOT NULL AND student_number <> '';
