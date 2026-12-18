import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // cacheComponents (and partialPrefetching, which needs it) are off on purpose:
  // pages that read the database render on every request, marked with
  // `await connection()`. Nothing here needs a cached static shell, and the
  // admin must always see what it just saved.
  // Listing photos are served by Cloudinary.
  images: { remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
