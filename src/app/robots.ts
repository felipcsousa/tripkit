import type { MetadataRoute } from "next";

const origin = process.env.NEXT_PUBLIC_APP_ORIGIN || "https://tripkit.com.br";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/blog", "/blog/*", "/login"],
      disallow: [
        "/dashboard",
        "/trips",
        "/trips/*",
        "/travelers",
        "/travelers/*",
        "/payments",
        "/payments/*",
        "/api",
        "/api/*",
      ],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
