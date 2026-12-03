// 카테고리 글 목록 페이지 (/retina, /glaucoma, ...). Payload categories 컬렉션의 slug 가 경로.
// 구성: 빵부스러기 > 제목 > 탭(전체 + 모든 주제, 현재 주제 활성) > 카드 그리드 + View more
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCategories, getCategory, getPostsByCategory } from "@/lib/payload";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { PageTitle } from "@/components/posts/PageTitle";
import { CategoryTabs } from "@/components/posts/CategoryTabs";
import { PostBrowser } from "@/components/posts/PostBrowser";

// 최대 1분에 한 번 다시 생성 (예약 발행 글 반영)
// 1시간 — 예약 발행 글이 발행 시각 뒤 1시간 안에 목록에 뜨게. 글을 저장하면 저장 훅이 바로 다시 만든다.
// 전에는 60초였는데, 로봇이 들를 때마다 1분마다 글 전체를 DB 에서 다시 읽어 전송량을 크게 쓴다 (weflow 에서 겪음, 2026-12-03)
export const revalidate = 3600;

// 모든 카테고리를 빌드 시 정적 생성
export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[category]">): Promise<Metadata> {
  const { category } = await params;
  const cat = await getCategory(decodeURIComponent(category));
  return cat ? { title: cat.name, description: cat.description } : {};
}

// params 를 최상위에서 읽어 없는 카테고리는 진짜 404 상태코드를 돌려준다 (SEO).
export default async function CategoryPage({ params }: PageProps<"/[category]">) {
  const { category } = await params;
  const cat = await getCategory(decodeURIComponent(category));
  if (!cat) notFound();

  const [posts, categories] = await Promise.all([getPostsByCategory(cat.slug), getCategories()]);

  return (
    // 레퍼런스: 컨테이너 py-12 md:py-16
    <div className="mx-auto w-full px-4 sm:px-6 lg:px-8 max-w-site-4xl py-12 md:py-16">
      <Breadcrumb items={[{ label: "홈", href: "/" }, { label: cat.name }]} />
      <PageTitle title={cat.name} />

      {/* 탭: 전체(/posts) + 모든 주제(/slug). 현재 주제가 활성 — 다른 주제로 바로 넘어가는 용도 */}
      {/* 탭(왼쪽) + 정렬 드롭박스(오른쪽) + 목록 */}
      <PostBrowser posts={posts} tabs={<CategoryTabs basePath={`/${cat.slug}`} categories={categories} current={cat.slug} mode="path" />} />
    </div>
  );
}

