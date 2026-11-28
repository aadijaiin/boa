import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ["pg", "mysql2", "unpdf", "xlsx", "@libsql/client", "libsql"],
  // sample packs are read from disk by the onboarding API, so ship them inside the functions
  outputFileTracingIncludes: {
    "/api/onboard/[id]/source": ["./public/samples/**/*"],
  },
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
