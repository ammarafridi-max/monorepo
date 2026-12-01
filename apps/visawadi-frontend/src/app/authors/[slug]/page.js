import { notFound } from 'next/navigation';
import { nullOn404 } from '@travel-suite/frontend-shared/services/apiClient';
import { getAuthorBySlugApi, getAuthorsApi } from '@travel-suite/frontend-shared/services/apiAuthors';
import { getPublishedBlogsApi } from '@travel-suite/frontend-shared/services/apiBlog';
import Image from 'next/image';
import Container from '@travel-suite/frontend-shared/components/shared/layout/Container';
import PostGrid from '@/components/blog/PostGrid';
import Breadcrumbs from '@/components/design-system/Breadcrumbs';
import { buttonClass } from '@/components/design-system/Button';
import { PROSE_TEXT } from '@/components/design-system/Prose';
import { Section, SectionHeading, SUBHEADING } from '@/components/design-system/Shell';
import {
  SITE_URL,
  buildBreadcrumbList,
  buildGraph,
  buildOrganization,
  buildPerson,
  buildProfilePage,
  buildWebsite,
} from '@/lib/schema';

export const revalidate = 3600;

export async function generateStaticParams() {
  try {
    const authors = await getAuthorsApi();
    return (authors || [])
      .map((a) => a?.authorProfile?.slug)
      .filter(Boolean)
      .map((slug) => ({ slug }));
  } catch {
    return [];
  }
}

function clampDescription(text, max = 155) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' '))}...`;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const author = await getAuthorBySlugApi(slug).catch(nullOn404);

  if (!author) {
    return { title: 'Author Not Found', robots: { index: false, follow: false } };
  }

  const profile = author.authorProfile || {};
  const title = author.name;
  const description = clampDescription(
    profile.bio || `Visa guides written by ${author.name} for VisaWadi.`,
  );
  const canonical = `${SITE_URL}/authors/${slug}`;

  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      type: 'profile',
      url: canonical,
      title,
      description,
      images: [profile.avatarUrl || `${SITE_URL}/og-image.png`],
    },
  };
}

export default async function Page({ params }) {
  const { slug } = await params;
  const author = await getAuthorBySlugApi(slug).catch(nullOn404);
  if (!author) notFound();

  const profile = author.authorProfile || {};
  const canonical = `${SITE_URL}/authors/${slug}`;
  const description = profile.bio || `Visa guides written by ${author.name} for VisaWadi.`;

  const data = await getPublishedBlogsApi({ page: 1, limit: 50, author: author._id }).catch(
    () => ({ blogs: [] }),
  );
  const posts = data?.blogs || [];

  const breadcrumbPaths = [
    { label: 'Home', path: '/' },
    { label: author.name, path: `/authors/${slug}` },
  ];

  const graph = buildGraph([
    buildOrganization(),
    buildWebsite(),
    buildProfilePage({ canonical, title: author.name, description, slug }),
    buildPerson({
      name: author.name,
      slug,
      jobTitle: profile.jobTitle,
      bio: profile.bio,
      image: profile.avatarUrl,
      sameAs: profile.sameAs,
      expertise: profile.expertise,
    }),
  ]);

  const credentials = profile.credentials || [];
  const expertise = profile.expertise || [];
  const sameAs = profile.sameAs || [];
  const bioParagraphs = (profile.bio || '')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildBreadcrumbList({ paths: breadcrumbPaths })),
        }}
      />

      <section className="pt-4 md:pt-6">
        <Container>
          <Breadcrumbs paths={breadcrumbPaths} />
          <div className="mt-3 flex flex-col gap-5 md:mt-6 md:flex-row md:items-start md:gap-8">
            {profile.avatarUrl && (
              <Image
                src={profile.avatarUrl}
                alt={author.name}
                width={128}
                height={128}
                className="h-24 w-24 shrink-0 rounded-full object-cover md:h-28 md:w-28"
              />
            )}
            <div className="min-w-0">
              <h1 className="text-[30px] font-medium leading-[1.08] tracking-[-0.035em] text-ink md:text-[clamp(2rem,3.4vw,3rem)]">
                {author.name}
              </h1>
              {profile.jobTitle && (
                <p className="mt-1.5 text-[15px] font-medium text-brand-600 md:text-base">
                  {profile.jobTitle}
                </p>
              )}
              {bioParagraphs.length > 0 && (
                <div className={`mt-3.5 flex max-w-[680px] flex-col gap-3 md:mt-5 ${PROSE_TEXT}`}>
                  {bioParagraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              )}
              {sameAs.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-2">
                  {sameAs.map((url) => (
                    <li key={url}>
                      <a
                        href={url}
                        rel="me noopener noreferrer"
                        target="_blank"
                        className={buttonClass({ variant: 'outline', size: 'sm' })}
                      >
                        {hostLabel(url)}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Container>
      </section>

      {(credentials.length > 0 || expertise.length > 0) && (
        <section className="pt-8 md:pt-12">
          <Container className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
            {credentials.length > 0 && (
              <div className="rounded-card border border-line bg-surface px-5 py-5 md:px-7 md:py-7">
                <h2 className="text-[15px] font-semibold text-ink md:text-base">Background</h2>
                <ul className={`mt-3 flex list-disc flex-col gap-2 pl-5 ${PROSE_TEXT}`}>
                  {credentials.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {expertise.length > 0 && (
              <div className="rounded-card border border-line bg-surface px-5 py-5 md:px-7 md:py-7">
                <h2 className="text-[15px] font-semibold text-ink md:text-base">Writes about</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {expertise.map((item) => (
                    <li
                      key={item}
                      className="rounded-full bg-brand-100 px-3 py-1.5 text-[13px] font-medium text-ink-soft"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Container>
        </section>
      )}

      <Section>
        <SectionHeading title={posts.length ? `Articles by ${author.name}` : 'Articles'} />
        {posts.length ? (
          <PostGrid posts={posts} className="mt-4 md:mt-9" />
        ) : (
          <p className={`mt-3 ${SUBHEADING}`}>No published articles yet.</p>
        )}
      </Section>
    </>
  );
}

function hostLabel(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
