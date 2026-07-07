import { describe, it, expect } from "vitest";
import { getAllBlogPosts, getBlogPostBySlug } from "../index";

describe("Blog Domain", () => {
  it("should return all 10 blog posts", () => {
    const posts = getAllBlogPosts();
    expect(posts).toHaveLength(10);
  });

  it("should return posts sorted by date descending (latest first)", () => {
    const posts = getAllBlogPosts();
    const dates = posts.map((p) => new Date(p.publishedAt).getTime());
    const sortedDates = [...dates].sort((a, b) => b - a);
    expect(dates).toEqual(sortedDates);
  });

  it("should return a post by valid slug", () => {
    const slug = "ferramentas-organizar-viagens-em-grupo";
    const post = getBlogPostBySlug(slug);
    expect(post).toBeDefined();
    expect(post?.slug).toBe(slug);
    expect(post?.title).toContain("5 Ferramentas Essenciais");
  });

  it("should return undefined for an invalid slug", () => {
    const post = getBlogPostBySlug("slug-invalido-qualquer");
    expect(post).toBeUndefined();
  });

  it("should contain target SEO keywords in posts", () => {
    const posts = getAllBlogPosts();
    posts.forEach((post) => {
      expect(post.targetKeyword).toBeDefined();
      expect(post.targetKeyword.length).toBeGreaterThan(0);
      expect(post.sections.length).toBeGreaterThan(0);
    });
  });
});
