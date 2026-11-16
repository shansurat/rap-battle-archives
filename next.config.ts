import type { NextConfig } from "next";
import { join } from "path";

const nextConfig: NextConfig = {
  cacheComponents: true,
  turbopack: {
    root: join(__dirname),
  },
  images: {
    formats: ["image/avif", "image/webp"],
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
    optimizePackageImports: [
      "@radix-ui/react-icons",
      "lucide-react",
      "framer-motion",
      "date-fns",
      "recharts",
      "radix-ui",
    ],
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },

  async redirects() {
    return [
      {
        source: "/admin/videos",
        destination: "/admin/youtube-videos",
        permanent: false,
      },
      {
        source: "/admin/video",
        destination: "/admin/youtube-videos",
        permanent: false,
      },
      {
        source: "/admin/channels",
        destination: "/admin/youtube-channels",
        permanent: false,
      },
      {
        source: "/admin/channel",
        destination: "/admin/youtube-channels",
        permanent: false,
      },
      {
        source: "/admin/tournament-series",
        destination: "/admin/tournaments",
        permanent: false,
      },
      {
        source: "/admin/event-series",
        destination: "/admin/events",
        permanent: false,
      },
      {
        source: "/admin/league",
        destination: "/admin/organizations",
        permanent: false,
      },
      {
        source: "/admin/battle",
        destination: "/admin/battles",
        permanent: false,
      },
      {
        source: "/admin/emcee",
        destination: "/admin/emcees",
        permanent: false,
      },
      {
        source: "/admin/crew",
        destination: "/admin/crews",
        permanent: false,
      },
      {
        source: "/admin/judge",
        destination: "/admin/judges",
        permanent: false,
      },
      {
        source: "/admin/tournament",
        destination: "/admin/tournaments",
        permanent: false,
      },
      {
        source: "/admin/event",
        destination: "/admin/events",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
