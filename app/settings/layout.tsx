import { ReactNode, Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/global/site-header";
import { SiteFooter } from "@/components/global/site-footer";
import { SettingsTabs } from "./settings-tabs";
import { MobileNav } from "./mobile-nav";

import { Loader2 } from "lucide-react";

async function SettingsContent({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return (
    <div className="md:block px-4 py-6 md:p-0">
      {children}
    </div>
  );
}

export default function SettingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-black font-sans text-neutral-100 selection:bg-neutral-800 selection:text-white">
      <SiteHeader />

      <main className="flex-1 w-full max-w-7xl mx-auto px-0 md:px-4 sm:px-8 py-0 md:py-6 lg:py-8">
        <div className="hidden md:block pb-2 mb-2">
          <h1 className="text-xl md:text-[26px] font-normal text-neutral-300 tracking-wide font-sans">
            Account Settings
          </h1>
        </div>

        <SettingsTabs />

        {/* Mobile View: Back Button & Title */}
        <MobileNav />

        <Suspense fallback={<div className="flex justify-center p-8"><Loader2 className="animate-spin text-neutral-500 w-6 h-6" /></div>}>
          <SettingsContent>{children}</SettingsContent>
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}
