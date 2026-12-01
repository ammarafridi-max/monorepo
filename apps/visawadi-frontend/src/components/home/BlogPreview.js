import Link from "next/link";
import { getPublishedBlogsApi } from "@travel-suite/frontend-shared/services/apiBlog";
import PostGrid from "@/components/blog/PostGrid";
import { Section, HEADING, SUBHEADING } from "@/components/design-system/Shell";

const LINK =
  "inline-flex min-h-11 shrink-0 items-center font-semibold text-brand-600 underline-offset-[5px] hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2";

export default async function BlogPreview({ heading, description }) {
  let posts = [];
  try {
    const data = await getPublishedBlogsApi({ limit: 3 });
    posts = data?.blogs || [];
  } catch {
    posts = [];
  }

  if (!posts.length) return null;

  return (
    <Section>
      <div className="flex items-baseline justify-between gap-x-10 gap-y-5 md:flex-wrap md:items-end">
        <div className="min-w-0 md:flex-[1_1_420px]">
          <h2 className={HEADING}>{heading}</h2>
          {description && (
            <p className={`mt-3 hidden md:block ${SUBHEADING}`}>{description}</p>
          )}
        </div>
        <Link href="/blog" className={`${LINK} text-[13.5px] md:text-[15px] md:underline`}>
          <span className="md:hidden">See all</span>
          <span className="hidden md:inline">Read the blog</span>
        </Link>
      </div>

      <PostGrid posts={posts} className="mt-3 md:mt-9" />
    </Section>
  );
}
