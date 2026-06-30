"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

const tabs = [
  { name: "PROFILE", slug: "profile" },
  { name: "AUTH", slug: "auth" },
  { name: "AVATAR", slug: "avatar" },
];

export function SettingsTabs() {
  const pathname = usePathname();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <nav className="hidden md:flex sticky top-[49px] sm:top-[81px] z-30 pt-2 items-center gap-6 border-b border-neutral-800 pb-px mb-6 overflow-x-auto bg-black [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map((tab) => {
        const isActive = pathname.startsWith(`/settings/${tab.slug}`);
        return (
          <Link
            key={tab.slug}
            href={`/settings/${tab.slug}`}
            className={cn(
              "relative pb-2 text-[11px] font-bold uppercase tracking-widest transition-colors whitespace-nowrap",
              isActive
                ? "text-white"
                : "text-neutral-500 hover:text-white"
            )}
          >
            {tab.name}
            {isActive && (
              <div className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-white" />
            )}
          </Link>
        );
      })}

    </nav>
  );
}
