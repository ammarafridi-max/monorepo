import Image from "next/image";
import Link from "next/link";
import { cloudinaryUrl } from "@travel-suite/frontend-shared/utils/cloudinary";

function formatDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function authorName(author) {
  const name = typeof author === "string" ? author : author?.name;
  return typeof name === "string" && name.trim() ? name.trim() : null;
}

function initials(name) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function topicOf(post) {
  if (post.category) return post.category;
  const first = (post.tags ?? [])[0];
  return (typeof first === "string" ? first : first?.name) || null;
}

export default function PostCard({ post, headingLevel = "h3", sizes }) {
  const Heading = headingLevel;
  const date = formatDate(post.publishedAt || post.createdAt);
  const read = post.readingTime ? `${post.readingTime} min read` : null;
  const author = authorName(post.author);
  const topic = topicOf(post);

  return (
    <Link
      href={`/blog/${post.slug}`}
      className="group flex h-full flex-col rounded-tile border border-line bg-surface p-2 text-ink transition duration-300 hover:-translate-y-0.5 hover:shadow-sheet focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 md:rounded-card md:p-2.5"
    >
      <div className="relative h-[150px] shrink-0 overflow-hidden rounded-[14px] bg-brand-100 md:aspect-[16/10] md:h-auto md:rounded-2xl">
        {post.coverImageUrl && (
          <Image
            src={cloudinaryUrl(post.coverImageUrl, { width: 800 })}
            alt=""
            fill
            sizes={sizes ?? "(min-width: 1024px) 27vw, (min-width: 768px) 42vw, 90vw"}
            className="object-cover"
          />
        )}
        {topic && (
          <span className="absolute left-2.5 top-2.5 inline-flex h-6 max-w-[calc(100%-20px)] items-center truncate rounded-full bg-surface px-2.5 text-[11px] font-semibold text-ink md:left-3 md:top-3 md:h-[26px] md:px-[11px] md:text-xs">
            {topic}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-2 pb-2 pt-3 md:px-3 md:pb-2.5 md:pt-[18px]">
        <Heading className="text-[15.5px] font-semibold leading-[1.3] tracking-[-0.015em] md:text-[19px] md:tracking-[-0.02em]">
          {post.title}
        </Heading>
        {post.excerpt && (
          <p className="mt-2 hidden text-sm leading-[1.6] text-ink-body md:line-clamp-2">
            {post.excerpt}
          </p>
        )}

        <p className="mt-2 text-xs text-ink-body md:hidden">
          {[date, read].filter(Boolean).join(" · ")}
        </p>

        <div className="mt-auto hidden items-center justify-between gap-3 pt-[18px] text-[13px] text-ink-body md:flex">
          <span className="flex min-w-0 items-center gap-[9px]">
            {author && (
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-semibold text-brand-600"
              >
                {initials(author)}
              </span>
            )}
            <span className="truncate">
              {author && <span className="font-semibold text-ink">{author}</span>}
              {author && date && " · "}
              {date}
            </span>
          </span>
          {read && <span className="shrink-0">{read}</span>}
        </div>
      </div>
    </Link>
  );
}
