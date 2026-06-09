import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the workspace root to this folder (a stray lockfile exists in the home
  // directory, which would otherwise be inferred as the root).
  turbopack: {
    root: __dirname,
  },
  // Bills can be a few MB when uploaded as high-res images; allow generous
  // request bodies for the Server Action / route boundary.
  experimental: {
    serverActions: {
      bodySizeLimit: "25mb",
    },
  },
};

export default nextConfig;
