// 예약 발행 — Vercel Cron 이 5분마다 부른다 (vercel.json 의 crons).
// 발행 시각이 지난 예약 글이 있으면 그 글 페이지와 목록·RSS·사이트맵을 새로 만든다.
// 이게 없으면 예약 글은 누가 다시 저장하기 전까지 목록에 늦게 뜨고, 발행 전에 누가 주소를 열었으면 404 가 남는다.
// 예약 글 목록은 캐시에서 읽으므로(lib/schedule.ts) 5분마다 DB 를 깨우지 않는다.
// Vercel 이 환경변수 CRON_SECRET 을 "Authorization: Bearer …" 로 붙여 부른다 — 그 값이 없거나 다르면 거절한다.
import { revalidatePath, revalidateTag } from "next/cache";
import { getScheduledPosts, SCHEDULE_TAG } from "@/lib/schedule";

export const dynamic = "force-dynamic";
// 멈춰도 60초에서 끊는다 — 2026-12-03 첫 실행이 서버 기동 때의 DB 잠금 대기로 300초를 다 쓰고 시간 초과된 일이 있었다
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const now = Date.now();
  const due = (await getScheduledPosts()).filter((p) => Date.parse(p.at) <= now);
  if (!due.length) return Response.json({ due: 0 });

  const paths = new Set(["/", "/posts", "/rss.xml", "/sitemap.xml"]);
  for (const p of due) {
    if (!p.category) continue;
    paths.add(`/${p.category}`);
    paths.add(`/${p.category}/${p.slug}`);
  }
  for (const p of paths) revalidatePath(p);
  // 방금 발행된 글을 예약 목록에서 빼도록, 다음 실행 때 DB 에서 목록을 새로 읽게 한다
  revalidateTag(SCHEDULE_TAG, { expire: 0 });

  return Response.json({ due: due.length, paths: [...paths] });
}
