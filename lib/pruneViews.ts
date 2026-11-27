// 방문 기록 보관 기간. 최근 1년치만 두고 그보다 오래된 기록은 지운다 (지우지 않으면 DB 용량이 계속 늘어난다).
// 따로 예약 작업을 두지 않고, 방문 기록이 들어올 때 하루에 한 번만 실행한다 (app/(frontend)/next/v/route.ts 가 응답을 보낸 뒤 호출).
// 유입 관리 화면은 최근 90일만 읽으므로(components/admin/TrafficView 의 DAYS) 화면에 보이는 숫자는 달라지지 않는다.
import type { Payload } from "payload";

export const KEEP_DAYS = 365;
const DAY = 86400000;

// 서버 인스턴스마다 마지막으로 지운 시각. 인스턴스가 새로 뜨면 한 번 더 돌 수 있지만, 지울 것이 없으면 바로 끝난다
let lastRun = 0;

export async function pruneOldPageViews(payload: Payload, now = Date.now()): Promise<void> {
  if (now - lastRun < DAY) return;
  lastRun = now;
  try {
    await payload.db.deleteMany({
      collection: "page-views",
      where: { createdAt: { less_than: new Date(now - KEEP_DAYS * DAY).toISOString() } },
    });
  } catch (err) {
    payload.logger.warn({ err }, "오래된 방문 기록을 지우지 못했습니다");
  }
}
