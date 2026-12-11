import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // `next dev` would otherwise write an AGENTS.md into the repository.
  agentRules: false,
  turbopack: { root: __dirname },
};

export default nextConfig;
