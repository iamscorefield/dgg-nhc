import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Portals and auth pages are NOT disallowed here on purpose: they carry an
// X-Robots-Tag: noindex header (next.config.ts), and Google can only see that
// header on pages it is allowed to crawl.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/r"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
