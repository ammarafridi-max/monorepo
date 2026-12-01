import PostCard from "@/components/blog/PostCard";

export default function PostGrid({ posts = [], headingLevel = "h3", className = "" }) {
  return (
    <ul className={`grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3 ${className}`}>
      {posts.map((post) => (
        <li key={post._id ?? post.slug}>
          <PostCard post={post} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  );
}
