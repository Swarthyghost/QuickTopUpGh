import type { MetadataRoute } from "next";

// "Add to Home Screen" name, colours and icons.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "QuickTopUpGh",
    short_name: "QuickTopUp",
    description: "Pocket-friendly data, airtime and more in Ghana.",
    start_url: "/",
    display: "standalone",
    background_color: "#111318",
    theme_color: "#111318",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
