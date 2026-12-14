import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin/", "/dashboard/", "/onboarding/", "/auth/", "/platform/api/", "/platform/profile/"],
    },
    sitemap: "https://www.palamalab.com/sitemap.xml",
    host: "https://www.palamalab.com",
  };
}
