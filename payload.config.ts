// Payload CMS 설정. 관리자(/admin)와 REST API(/api)는 Next.js 안에서 함께 동작한다.
// DB: 개발은 로컬 SQLite 파일, 운영은 DATABASE_URI 로 Turso(libSQL) 등에 연결.
import path from "path";
import { fileURLToPath } from "url";
import { buildConfig } from "payload";
import { sqliteAdapter } from "@payloadcms/db-sqlite";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { vercelBlobStorage } from "@payloadcms/storage-vercel-blob";
import { s3Storage } from "@payloadcms/storage-s3";
import { STORAGE_BUCKET, fileUrl, s3ClientConfig, storageEnabled } from "./lib/objectStorage";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { ko } from "@payloadcms/translations/languages/ko";
import sharp from "sharp";

import { Users } from "./collections/Users";
import { Media } from "./collections/Media";
import { Categories } from "./collections/Categories";
import { Doctors } from "./collections/Doctors";
import { Posts } from "./collections/Posts";
import { PageViews } from "./collections/PageViews";
import { Clinic } from "./globals/Clinic";
import { HomePage } from "./globals/HomePage";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

export default buildConfig({
  // 관리자 UI
  admin: {
    user: Users.slug,
    theme: "light", // 기기 다크 모드와 무관하게 항상 흰 화면 (계정 메뉴의 테마 선택도 사라진다)
    importMap: { baseDir: path.resolve(dirname) },
    meta: {
      // 탭 제목은 "화면 이름 | 모두의안과 웹블로그 관리자페이지" (title 까지 넣으면 로그인 화면에서 같은 문구가 두 번 붙는다)
      titleSuffix: "| 모두의안과 웹블로그 관리자페이지",
      description: "모두의안과 웹블로그 관리자페이지입니다.",
      icons: [{ rel: "icon", type: "image/x-icon", url: "/favicon.ico" }], // 메인 페이지(app/icon.png)와 같은 원형 심볼
      // 공유 미리보기: 사이트와 같은 로고 이미지 (public/og.png = app/(frontend)/opengraph-image.png 복사본)
      openGraph: {
        title: "모두의안과 웹블로그 관리자페이지",
        description: "모두의안과 웹블로그 관리자페이지입니다.",
        siteName: "모두의안과 웹블로그",
        images: [{ url: `${process.env.NEXT_PUBLIC_SERVER_URL || ""}/og.png`, width: 1200, height: 630, alt: "모두의안과 웹블로그" }],
      },
    },
    // 로그인 화면 로고 / 왼쪽 메뉴 로고를 병원 로고로 교체 (스타일은 app/(payload)/custom.scss)
    components: {
      graphics: {
        Logo: "@/components/admin/Logo#Logo",
        Icon: "@/components/admin/Icon#Icon",
      },
      // 유입 관리: 왼쪽 메뉴 링크 + /admin/traffic 화면 (방문 기록 집계)
      afterNavLinks: ["@/components/admin/TrafficNavLink#TrafficNavLink"],
      afterDashboard: ["@/components/admin/DashboardTrafficLink#DashboardTrafficLink"], // "콘텐츠·설정" 아래 "통계 > 유입 관리" 카드
      views: {
        traffic: {
          Component: "@/components/admin/TrafficView#TrafficView",
          path: "/traffic",
          exact: true,
          // 커스텀 화면은 탭 제목이 기본 "Payload" 라서 화면 이름으로 바꾼다 → "유입 관리 | 모두의안과 웹블로그 관리자페이지"
          meta: { title: "유입 관리", description: "모두의안과 웹블로그 방문 통계", openGraph: { title: "유입 관리" } },
        },
      },
    },
    // 미리보기 창 기기 크기 (글 작성 중 미리보기)
    livePreview: {
      breakpoints: [
        { label: "모바일", name: "mobile", width: 390, height: 844 },
        { label: "태블릿", name: "tablet", width: 820, height: 1180 },
        { label: "데스크톱", name: "desktop", width: 1440, height: 900 },
      ],
    },
  },
  // 관리자 UI 한국어. 기본 번역에서 조사가 어색한 문구("글를")는 조사가 필요 없는 형태로 바꾼다
  i18n: {
    supportedLanguages: { ko },
    fallbackLanguage: "ko",
    translations: {
      ko: {
        general: {
          aboutToDelete: "{{label}} <1>{{title}}</1> 항목을 삭제하려고 합니다. 계속하시겠습니까?",
          aboutToDeleteCount_one: "{{label}} {{count}}개를 삭제하려고 합니다.",
          aboutToDeleteCount_many: "{{label}} {{count}}개를 삭제하려고 합니다.",
          aboutToDeleteCount_other: "{{label}} {{count}}개를 삭제하려고 합니다.",
          deletedCountSuccessfully: "{{label}} {{count}}개를 삭제했습니다.",
        },
      },
    },
  },
  collections: [Posts, Categories, Doctors, Media, Users, PageViews],
  globals: [Clinic, HomePage],
  editor: lexicalEditor(),
  // 이메일 발송은 쓰지 않는다 (비밀번호 변경은 관리자 계정 메뉴에서, 분실 시 개발자가 재설정).
  // 어댑터를 비워 두면 매 요청마다 경고가 찍히므로 아무것도 보내지 않는 어댑터를 둔다.
  email: () => ({
    name: "none",
    defaultFromAddress: "noreply@modooeye.kr",
    defaultFromName: "모두의안과 블로그",
    sendEmail: async () => undefined,
  }),
  secret: process.env.PAYLOAD_SECRET || "",
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
  // DB: DATABASE_URI 가 Postgres 주소(Neon)면 Postgres, 없으면 로컬 SQLite 파일(payload.db).
  db: process.env.DATABASE_URI?.startsWith("postgres")
    ? postgresAdapter({ pool: { connectionString: process.env.DATABASE_URI } })
    : sqliteAdapter({
        client: { url: process.env.DATABASE_URI || "file:./payload.db", authToken: process.env.DATABASE_AUTH_TOKEN },
        // SQLite 는 쓰기 잠금이 하나뿐이라, 요청 하나가 트랜잭션 안에서 실패하면 잠금이 풀리지 않고 서버 전체가 멈추는 일이 있었다.
        transactionOptions: false,
      }),
  // 이미지 저장소 (lib/objectStorage.ts 참고)
  //  1) Neon Object Storage 접속 정보가 있으면 버킷 'modoo-media' 의 media/ 아래 — 고객 계정 이관 때 함께 넘어간다
  //  2) 없고 BLOB_READ_WRITE_TOKEN 이 있으면 예전 Vercel Blob (옮기는 동안의 대비)
  //  3) 둘 다 없으면 public/media (로컬 개발용)
  // 1) 의 사진 주소는 사이트 도메인 /files/media/<파일명> — next.config rewrites 가 버킷으로 넘기고 Vercel CDN 이 캐시한다.
  // 저장소 플러그인이 media 에 'prefix' 칸을 쓴다. 이 프로젝트는 마이그레이션 파일이 없어서, 배포 전에 운영 DB 에 직접 넣었다:
  //   ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "prefix" varchar DEFAULT 'media';  (빠뜨리면 배포 직후 블로그가 500 — kpsc 때 겪음)
  plugins: storageEnabled
    ? [
        s3Storage({
          collections: {
            media: {
              prefix: "media",
              disablePayloadAccessControl: true,
              generateFileURL: ({ filename, prefix }) => fileUrl(`${prefix ? `${prefix}/` : ""}${filename}`),
            },
          },
          bucket: STORAGE_BUCKET,
          config: s3ClientConfig,
        }),
      ]
    : process.env.BLOB_READ_WRITE_TOKEN
      ? [
          vercelBlobStorage({
            // 공개 블로그라 접근 제어가 필요 없으니 이미지 주소를 Blob CDN 주소로 바로 쓴다 (Payload 서버를 거치지 않음)
            collections: { media: { disablePayloadAccessControl: true } },
            token: process.env.BLOB_READ_WRITE_TOKEN,
          }),
        ]
      : [],
  sharp,
  // 프론트/미리보기에서 쓰는 공개 URL
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL || "http://localhost:3000",
});
