import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A stray package-lock.json in the home directory confuses root detection.
  turbopack: { root: process.cwd() },
  experimental: { agentUpgrade: "security" },
};

export default nextConfig;
