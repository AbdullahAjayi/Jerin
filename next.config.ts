import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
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
  webpack: (config) => {
    // Next.js disables built-in CSS extraction if a top-level `.css` rule is added,
    // so append @tailwindcss/turbopack directly to Next's existing global CSS oneOf rule.
    for (const rule of config.module.rules) {
      if (rule && typeof rule === "object" && Array.isArray(rule.oneOf)) {
        for (const one of rule.oneOf) {
          if (
            one &&
            one.test instanceof RegExp &&
            one.test.test("globals.css") &&
            !one.test.test("globals.module.css") &&
            Array.isArray(one.use)
          ) {
            one.use.push({ loader: require.resolve("@tailwindcss/turbopack") });
          }
        }
      }
    }
    return config;
  },
};

export default nextConfig;
