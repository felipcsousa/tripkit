import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The app uses no `next/image`, so the built-in optimizer adds no value.
  // Disabling it means `sharp` (a native module) is never loaded into the
  // server process — a direct RSS saving on Guara Cloud. See
  // docs/plans/2026-06-30-guara-cloud-perf-stage-a-design.md.
  images: { unoptimized: true },
  poweredByHeader: false,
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
