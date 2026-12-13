import type { NextConfig } from "next";

// GitHub Pages build only: `STATIC_EXPORT=1 NEXT_PUBLIC_BASE_PATH=/nail-art-studio next build`
// writes a static site to `out/`. Dev, CI and `next start` are unaffected.
const staticExport = process.env.STATIC_EXPORT === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // `next dev` would otherwise write an AGENTS.md into the repository.
  agentRules: false,
  turbopack: { root: __dirname },
  ...(staticExport ? { output: "export" as const, trailingSlash: true } : {}),
  ...(basePath ? { basePath } : {}),
};

export default nextConfig;
