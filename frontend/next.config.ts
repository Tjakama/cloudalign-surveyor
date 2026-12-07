import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // output: "export", // Removed to support dynamic API routes with Supabase & Prisma
  images: {
    unoptimized: true,
  },
  devIndicators: false,
};

export default nextConfig;
