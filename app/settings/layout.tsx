"use client";

import { ReactNode, Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";

const tabs = [
  { name: "PROFILE", slug: "profile" },
  { name: "AUTH", slug: "auth" },
  { name: "AVATAR", slug: "avatar" },
];

export default function SettingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-black font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 md:py-8">
        <div className="pb-2 mb-2">
          <h1 className="text-xl md:text-[26px] font-normal text-neutral-300 tracking-wide font-sans">
            Account Settings
          </h1>
        </div>

        <nav className="sticky top-[49px] sm:top-[81px] z-30 pt-2 flex items-center gap-6 border-b border-neutral-800 pb-px mb-6 overflow-x-auto bg-black [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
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
          
          <button className="ml-auto relative pb-2 text-[11px] font-bold uppercase tracking-widest text-neutral-600 hover:text-red-400 transition-colors whitespace-nowrap">
            Deactivate account
          </button>
        </nav>

        <Suspense fallback={<div className="text-neutral-500 text-sm py-4">Loading...</div>}>
          {children}
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
