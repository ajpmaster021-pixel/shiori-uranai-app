import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Disable Turbopack to avoid issues with Japanese characters in the path
  experimental: {},
};

export default nextConfig;
