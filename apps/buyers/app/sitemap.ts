import type { MetadataRoute } from "next";

const SITE = "https://www.quicktopupgh.com";

// Public pages only; account, payment and admin pages are left out on purpose.
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] = [
    { path: "", priority: 1, changeFrequency: "daily" },
    { path: "/buy", priority: 0.9, changeFrequency: "daily" },
    { path: "/results", priority: 0.7, changeFrequency: "weekly" },
    { path: "/gift-cards", priority: 0.7, changeFrequency: "weekly" },
    { path: "/utilities", priority: 0.7, changeFrequency: "weekly" },
    { path: "/signup", priority: 0.5, changeFrequency: "monthly" },
    { path: "/login", priority: 0.4, changeFrequency: "monthly" },
  ];

  const lastModified = new Date();
  return pages.map(({ path, priority, changeFrequency }) => ({
    url: `${SITE}${path}`,
    lastModified,
    changeFrequency,
    priority,
  }));
}
