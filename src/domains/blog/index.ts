import { BLOG_POSTS, type BlogPost } from "./articles";

export type { BlogPost, BlogSection } from "./articles";

export function getAllBlogPosts(): BlogPost[] {
  // Return posts sorted by date descending (latest first)
  return [...BLOG_POSTS].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
}

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}
