// Payload 저장 훅에서 Next 페이지 캐시를 갱신한다.
// next/cache 를 최상위에서 import 하면 Payload CLI(generate:types 등)가 Next 런타임까지 로드해 깨지므로 지연 import.
// 글 저장 훅에서 부를 때는 예약 발행 목록 캐시(lib/schedule.ts)도 함께 무효로 만든다 — 예약 시각을 새로 정하거나 바꾼 것을 5분 작업이 알게
export async function revalidate(paths: string[], layout = false, schedule = false) {
  const { revalidatePath, revalidateTag } = await import("next/cache");
  if (schedule) revalidateTag("scheduled-posts", { expire: 0 });
  for (const p of paths) {
    if (layout) revalidatePath(p, "layout");
    else revalidatePath(p);
  }
}
