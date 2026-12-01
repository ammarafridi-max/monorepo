import { notFound } from 'next/navigation';
import { nullOn404 } from '@travel-suite/frontend-shared/services/apiClient';
import { getPublishedBlogsApi } from '@travel-suite/frontend-shared/services/apiBlog';
import { getBlogTagBySlugApi, getBlogTagsApi } from '@travel-suite/frontend-shared/services/apiBlogTags';
import {
  SITE_URL,
  buildCollectionPage,
  buildBreadcrumbList,
  buildGraph,
  buildOrganization,
  buildWebPage,
  buildWebsite,
} from '@/lib/schema';
import Pagination from '@/components/blog/Pagination';
import PostGrid from '@/components/blog/PostGrid';
import PageHeader from '@/components/design-system/PageHeader';
import { Section, SUBHEADING } from '@/components/design-system/Shell';

export const revalidate = 300;

export async function generateStaticParams() {
  try {
    const tags = await getBlogTagsApi();
    return (tags || [])
      .map((tag) => tag?.slug)
      .filter(Boolean)
      .map((slug) => ({ slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const tag = await getBlogTagBySlugApi(slug).catch(nullOn404);

  if (!tag) {
    return { title: 'Blog Tag Not Found', robots: { index: false, follow: false } };
  }

  const title = tag.metaTitle || `${tag.name} | Blog Tag`;
  const description =
    tag.metaDescription ||
    tag.description ||
    `Explore published blog posts under the ${tag.name} tag.`;
  const canonical = `${SITE_URL}/blog/tags/${tag.slug || slug}`;

  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: { url: canonical, title, description, images: [`${SITE_URL}/og-image.png`] },
    twitter: { card: 'summary_large_image', title, description, images: [`${SITE_URL}/og-image.png`] },
  };
}

export default async function Page({ params, searchParams }) {
  const { slug } = await params;
  const resolvedSearchParams = await searchParams;
  const currentPage = Math.max(1, Number(resolvedSearchParams?.page || 1) || 1);

  const tag = await getBlogTagBySlugApi(slug).catch(nullOn404);
  if (!tag) notFound();

  const data = await getPublishedBlogsApi({
    page: currentPage,
    limit: 15,
    tag: tag.name,
  }).catch(() => ({ blogs: [], pagination: null }));

  const blogs = data?.blogs || [];
  const pagination = data?.pagination || null;

  const title = tag.metaTitle || `${tag.name} | Blog Tag`;
  const description =
    tag.metaDescription ||
    tag.description ||
    `Explore published blog posts under the ${tag.name} tag.`;
  const canonical = `${SITE_URL}/blog/tags/${tag.slug || slug}`;

  const breadcrumbPaths = [
    { label: 'Home', path: '/' },
    { label: 'Blog', path: '/blog' },
    { label: 'Tags', path: '/blog/tags' },
    { label: tag.name, path: `/blog/tags/${tag.slug || slug}` },
  ];

  const graph = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildCollectionPage({
      canonical,
      title,
      description,
      items: (blogs || [])
        .filter((post) => post?.slug)
        .map((post) => ({ url: `${SITE_URL}/blog/${post.slug}`, name: post.title })),
    }),
  ]);
  const breadcrumbJsonLd = buildBreadcrumbList({ paths: breadcrumbPaths });

  const basePath = `/blog/tags/${tag.slug || slug}`;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <PageHeader breadcrumbPaths={breadcrumbPaths} title={tag.name} lede={tag.description} />

      <Section className="!pt-8 md:!pt-12">
        {blogs.length ? (
          <>
            <h2 className="sr-only">Guides tagged {tag.name}</h2>
            <PostGrid posts={blogs} />
            <Pagination pagination={pagination} currentPage={currentPage} basePath={basePath} />
          </>
        ) : (
          <p className={SUBHEADING}>No published posts found for this tag yet.</p>
        )}
      </Section>
    </>
  );
}
