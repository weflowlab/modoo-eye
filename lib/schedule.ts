// 예약 발행 글 목록 — 5분마다 도는 작업(/next/cron/publish)이 "발행 시각이 막 지난 글"을 찾는 데 쓴다.
// DB 를 5분마다 깨우지 않으려고 목록을 Next 데이터 캐시에 들고 있는다. DB 는 이럴 때만 읽는다:
//   · 글을 저장·삭제할 때 (저장 훅이 SCHEDULE_TAG 를 무효로 만든다)
//   · 예약 글이 발행 시각을 지나 페이지를 새로 만든 직후 (그 글을 목록에서 빼려고)
//   · 새로 배포한 뒤 처음 한 번
import { unstable_cache } from "next/cache";
import { getPayload } from "payload";
import config from "@payload-config";

export const SCHEDULE_TAG = "scheduled-posts";

export type ScheduledPost = { at: string; category: string; slug: string };

export const getScheduledPosts = unstable_cache(
  async (): Promise<ScheduledPost[]> => {
    const payload = await getPayload({ config });
    const { docs } = await payload.find({
      collection: "posts",
      where: { and: [{ _status: { equals: "published" } }, { publishedAt: { greater_than: new Date().toISOString() } }] },
      depth: 1,
      limit: 200,
      pagination: false,
    });
    return docs.map((d) => ({
      at: String(d.publishedAt),
      category: (d.category && typeof d.category === "object" ? d.category.slug : "") || "",
      slug: d.slug || "",
    }));
  },
  ["scheduled-posts"],
  { tags: [SCHEDULE_TAG] },
);
