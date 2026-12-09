import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/auth",
        "/profile",
        "/wallet",
        "/payment",
        "/welcome",
        "/reset-password",
        "/forgot-password",
      ],
    },
    sitemap: "https://www.quicktopupgh.com/sitemap.xml",
  };
}
