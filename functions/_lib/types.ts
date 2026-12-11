export interface Env {
  DB: D1Database;
  PHOTOS: R2Bucket;
  FAMILY_ACCESS_CODE?: string;
  ACCESS_CODE_DISABLED?: string;
  STORAGE_LIMIT_BYTES?: string;
  GOOGLE_LOGIN_ENABLED?: string;
  BIRTH_DATE?: string;
  APP_NAME?: string;
  ADMIN_ACCESS_CODE?: string;
  /** 로컬 시드 전용. 배포 환경에는 넣지 않습니다. */
  ALLOW_DEV_SEED?: string;
}

export interface PhotoRow {
  id: string;
  media_kind: string;
  status: string;
  uploader_name: string;
  uploaded_at: string;
  taken_at: string | null;
  taken_date: string;
  memo: string | null;
  display_key: string | null;
  thumb_key: string | null;
  original_key: string | null;
  display_bytes: number;
  thumb_bytes: number;
  original_bytes: number;
  width: number | null;
  height: number | null;
  display_content_type: string | null;
  thumb_content_type: string | null;
  original_content_type: string | null;
  display_pruned_at: string | null;
  batch_id?: string | null;
  member_id?: string | null;
  sort_order?: number | null;
  like_count?: number;
  comment_count?: number;
  liked_by_me?: number;
}
