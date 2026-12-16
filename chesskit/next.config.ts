import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

const nextConfig = (phase: string): NextConfig => {
  const build = phase === PHASE_PRODUCTION_BUILD;
  return {
    output: build ? "export" : undefined,
    trailingSlash: false,
    reactStrictMode: true,
    experimental: { cpus: 1 },
    reactCompiler: true,
    images: { unoptimized: true },
    rewrites: build ? undefined : async () => [
      { source: "/sources", destination: "/sources/index.html" },
      { source: "/api/online/:path*", destination: "http://127.0.0.1:3118/api/online/:path*" },
    ],
  };
};

export default nextConfig;
