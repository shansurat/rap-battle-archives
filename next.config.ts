import type { NextConfig } from "next";
import { join } from "path";

const nextConfig: NextConfig = {
  cacheComponents: true,
  turbopack: {
    root: join(__dirname),
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "aylxknwqjoxkmqmysocb.supabase.co",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "img.youtube.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "i.ytimg.com",
        port: "",
        pathname: "/**",
      },
    ],
  },

  experimental: {
    optimizePackageImports: ["@radix-ui/react-icons", "lucide-react"],
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
