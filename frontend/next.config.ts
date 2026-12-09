import type { NextConfig } from "next";

const apiOrigin = (
  process.env.HITMAN360_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://hitman360-api-prod.onrender.com"
).replace(/\/$/, "");

const nextConfig: NextConfig = {
  // Keep browser API calls same-origin. This avoids CORS failures on Vercel
  // preview URLs, whose deployment hostnames change from build to build.
  async rewrites() {
    return [
      {
        source: "/api/proxy/:path*",
        destination: `${apiOrigin}/:path*`,
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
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
