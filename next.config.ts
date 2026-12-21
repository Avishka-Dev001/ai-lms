import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enables forbidden() so wrong-role access returns a real 403 with src/app/forbidden.tsx.
  experimental: { authInterrupts: true },
  serverExternalPackages: ["mammoth", "word-extractor"],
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
