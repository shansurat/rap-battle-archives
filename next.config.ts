import type { NextConfig } from "next";
import { join } from "path";

const nextConfig: NextConfig = {
  cacheComponents: true,
  turbopack: {
    root: join(__dirname),
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "aylxknwqjoxkmqmysocb.supabase.co",
        port: "",
        pathname: "/**",
      },
    ],
  },

  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
