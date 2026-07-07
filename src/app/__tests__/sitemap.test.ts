import { describe, it, expect } from "vitest";
import sitemap from "../sitemap";
import { getAllBlogPosts } from "@/domains/blog";

const origin = process.env.NEXT_PUBLIC_APP_ORIGIN || "https://tripkit.com.br";

describe("sitemap", () => {
  it("returns an array of URL entries", () => {
    const entries = sitemap();
    expect(Array.isArray(entries)).toBe(true);
    expect(entries.length).toBeGreaterThan(0);
  });

  it("includes the blog index URL", () => {
    const entries = sitemap();
    const blogIndex = entries.find((e) => e.url === `${origin}/blog`);
    expect(blogIndex).toBeDefined();
    expect(blogIndex?.lastModified).toBeInstanceOf(Date);
  });

  it("includes one entry per blog post slug with a lastModified date", () => {
    const entries = sitemap();
    const posts = getAllBlogPosts();

    for (const post of posts) {
      const entry = entries.find((e) => e.url === `${origin}/blog/${post.slug}`);
      expect(entry).toBeDefined();
      expect(entry?.lastModified).toBeInstanceOf(Date);
    }
  });

  it("every entry has a url, lastModified, changeFrequency, and priority", () => {
    for (const entry of sitemap()) {
      expect(typeof entry.url).toBe("string");
      expect(entry.url.startsWith(origin)).toBe(true);
      expect(entry.lastModified).toBeInstanceOf(Date);
      expect(entry.changeFrequency).toBeDefined();
      expect(typeof entry.priority).toBe("number");
    }
  });
});
