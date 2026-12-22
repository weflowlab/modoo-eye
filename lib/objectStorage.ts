/* ==========================================================================
   이미지 파일 저장소 — Neon Object Storage (S3 호환)
   - modoo-eye-db 와 같은 Neon 프로젝트(main 브랜치)의 버킷 'modoo-media'(공개 읽기).
   - Vercel Blob 대신 이걸 쓰는 이유: 고객 계정으로 프로젝트를 이관할 때 Blob 스토어는 우리 팀에 남아
     따라가지 않지만, Vercel 에서 만든 Neon 의 버킷은 파일·주소 그대로 함께 넘어간다
     (2026-11-12 특장맨 이관 시험, 2026-12-08 kpsc·12-09 푸른안과와 같은 방식).
   - 사진 주소는 사이트 도메인의 /files/… 로 쓴다. next.config 의 rewrites 가 버킷 주소로 넘기고,
     Vercel CDN 이 캐시해 Neon(싱가포르, CDN 없음)까지 매번 가지 않게 한다.
   - 접속 정보(환경변수, Neon 콘솔 Settings → Credentials 에서 storage:read·write, 만료 없음으로 만든 키):
       AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY / AWS_ENDPOINT_URL_S3 / AWS_REGION(ap-southeast-1)
   ========================================================================== */

import { S3Client } from "@aws-sdk/client-s3";

export const STORAGE_BUCKET = "modoo-media";

/** 사이트에서 사진을 부르는 경로의 앞머리 — /files/<키> → 버킷의 <키> (next.config rewrites) */
export const FILES_PATH = "/files";

/** 버킷 접속 정보가 다 있으면 Neon Object Storage 를 쓴다 (없으면 쓰는 곳이 예전 방식으로 돌아간다) */
export const storageEnabled = !!(
  process.env.AWS_ENDPOINT_URL_S3 &&
  process.env.AWS_ACCESS_KEY_ID &&
  process.env.AWS_SECRET_ACCESS_KEY
);

/** S3 클라이언트 설정 — Neon 은 경로 방식 주소만 받는다(forcePathStyle 필수) */
export const s3ClientConfig = {
  region: process.env.AWS_REGION || "ap-southeast-1",
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  },
  forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED" as const,
};

let client: S3Client | null = null;
export function s3(): S3Client {
  if (!client) client = new S3Client(s3ClientConfig);
  return client;
}

/** 버킷 안 키 → 사이트에서 쓰는 주소 */
export function fileUrl(key: string): string {
  return `${FILES_PATH}/${key}`;
}

/** 업로드 때 붙이는 캐시 기준 — 파일 이름이 매번 달라(Payload 가 같은 이름이면 -1 을 붙인다) 오래 캐시해도 된다 */
export const FILE_CACHE_CONTROL = "public, max-age=86400, s-maxage=31536000";
