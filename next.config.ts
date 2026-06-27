import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // The customer directory route was renamed from /clientes to /travelers.
      // Keep these redirects so old bookmarks and external links keep working.
      { source: "/clientes", destination: "/travelers", permanent: true },
      { source: "/clientes/:id", destination: "/travelers/:id", permanent: true },
    ];
  },
};

export default nextConfig;
