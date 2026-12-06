import type { NextConfig } from "next";
import { BASE_PATH } from "./lib/site";

const nextConfig: NextConfig = {
  // GitHub Pages serves static files only, so the build has to be a static export
  // written to out/ rather than a Node server.
  output: "export",
  basePath: BASE_PATH,
  assetPrefix: BASE_PATH,
  poweredByHeader: false,
  // A build must not rewrite a tracked source file: AGENTS.md is maintained by hand,
  // and Next.js would otherwise append its own agent blocks to it on every dev or build run.
  agentRules: false,
  experimental: {
    agentUpgrade: false
  },
  trailingSlash: true,
  images: {
    unoptimized: true
  }
};

export default nextConfig;
