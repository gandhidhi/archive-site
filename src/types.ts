export type Bindings = {
  DB: D1Database;
  THUMBS: R2Bucket;
  BROWSER: Fetcher;
  ASSETS: Fetcher;
  SITE_NAME: string;
  REPO_URL: string;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  /** 開発時だけ .dev.vars で "1" にすると、Access なしで管理画面に入れる */
  DEV_ADMIN?: string;
};

export type Variables = { adminEmail: string };

export type AppEnv = { Bindings: Bindings; Variables: Variables };

export type Status = "published" | "draft";
export type ThumbnailStatus = "none" | "ok" | "failed" | "manual";

export type Collection = {
  id: string;
  year: number;
  slug: string;
  course_name: string;
  description: string;
  status: Status;
  sort_order: number;
  created_at: number;
  updated_at: number;
};

export type Work = {
  id: string;
  collection_id: string;
  display_order: number;
  student_name: string;
  student_number: string | null;
  question: string;
  description: string;
  url: string | null;
  thumbnail_key: string | null;
  thumbnail_status: ThumbnailStatus;
  thumbnail_at: number | null;
  status: Status;
  created_at: number;
  updated_at: number;
};

/** 公開側に渡してよい列だけ（学籍番号を含めない） */
export type PublicWork = Pick<
  Work,
  "id" | "collection_id" | "display_order" | "student_name" | "question" | "description" | "url" | "thumbnail_key"
>;
