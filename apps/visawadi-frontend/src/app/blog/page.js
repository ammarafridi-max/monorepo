import { getPublishedBlogsApi } from "@travel-suite/frontend-shared/services/apiBlog";
import {
  SITE_URL,
  buildBlog,
  buildBreadcrumbList,
  buildGraph,
  buildOrganization,
  buildWebPage,
  buildWebsite,
} from "@/lib/schema";
import Pagination from "@/components/blog/Pagination";
import PostGrid from "@/components/blog/PostGrid";
import PageHeader from "@/components/design-system/PageHeader";
import { Section, SUBHEADING } from "@/components/design-system/Shell";

const meta = {
  title: "Visa Guides, Tips, Requirements and Updates",
  description:
    "Read practical visa travel guides, travel insurance tips, and updates to help you prepare stronger documentation for your next application.",
  canonical: `${SITE_URL}/blog`,
};

const hero = {
  subtitle:
    "Practical guides on visa requirements, documents, flight reservations and travel insurance, written to help you prepare a strong application.",
};

const breadcrumbPaths = [
  { label: "Home", path: "/" },
  { label: "Blog", path: "/blog" },
];

const pageNumberFrom = (searchParams) =>
  Math.max(1, Number(searchParams?.page || 1) || 1);

const canonicalForPage = (page) =>
  page > 1 ? `${meta.canonical}?page=${page}` : meta.canonical;

export async function generateMetadata({ searchParams }) {
  const page = pageNumberFrom(await searchParams);
  const canonical = canonicalForPage(page);
  const title = page > 1 ? `${meta.title} | Page ${page}` : meta.title;

  return {
    title,
    description: meta.description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      url: canonical,
      title,
      description: meta.description,
      images: [`${SITE_URL}/og-image.png`],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: meta.description,
      images: [`${SITE_URL}/og-image.png`],
    },
  };
}

export const revalidate = 3600;

export default async function Page({ searchParams }) {
  const resolvedSearchParams = await searchParams;
  const currentPage = pageNumberFrom(resolvedSearchParams);
  const canonical = canonicalForPage(currentPage);

  let blogs = [];
  let pagination = null;
  try {
    const data = await getPublishedBlogsApi({ page: currentPage, limit: 15 });
    blogs = data?.blogs || [];
    pagination = data?.pagination || null;
  } catch {}

  const schema = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildWebPage({
      canonical,
      title: meta.title,
      description: meta.description,
    }),
    buildBlog({
      canonical: meta.canonical,
      title: meta.title,
      description: meta.description,
    }),
  ]);
  const breadcrumbJsonLd = buildBreadcrumbList({ paths: breadcrumbPaths });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <PageHeader
        breadcrumbPaths={breadcrumbPaths}
        title="Visa guides and "
        titleAccent="updates"
        lede={hero.subtitle}
      />

      <Section className="!pt-8 md:!pt-12">
        <h2 className="sr-only">Latest guides</h2>
        {blogs.length ? (
          <PostGrid posts={blogs} />
        ) : (
          <p className={SUBHEADING}>No guides to show right now. Please check back shortly.</p>
        )}
        <Pagination pagination={pagination} currentPage={currentPage} basePath="/blog" />
      </Section>
    </>
  );
}
