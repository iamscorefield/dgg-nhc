import type { NextConfig } from "next";

// Logged-in areas and account pages must never appear in search results.
const NOINDEX_PATHS = ["/admin/:path*", "/intern/:path*", "/startup/:path*", "/auth/:path*"];

const nextConfig: NextConfig = {
  async headers() {
    return [
      ...NOINDEX_PATHS.flatMap((source) => [
        { source, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      ]),
      // Also cover the bare portal roots (/admin, /intern, /startup).
      ...["/admin", "/intern", "/startup"].map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      })),
    ];
  },
};

export default nextConfig;
