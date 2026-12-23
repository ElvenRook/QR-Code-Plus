import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

/**
 * robots.txt
 *
 * Only the landing page is meant to be indexed. The workspace, API, auth
 * callbacks, redirect engine and utility pages are disallowed for crawlers;
 * private pages that remain linked (such as /login) also send a noindex meta
 * tag of their own.
 */
export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard",
          "/api/",
          "/auth/",
          "/r/",
          "/forgot-password",
          "/reset-password",
          "/unavailable",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
