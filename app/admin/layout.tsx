import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin-shell";

async function AdminLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = profile?.role || "user";

  return (
    <AdminShell userEmail={user.email || "Unknown user"} role={role}>
      {children}
    </AdminShell>
  );
}

function AdminLayoutFallback() {
  return (
    <main className="min-h-[100dvh] w-full bg-zinc-950 text-zinc-100">
      <div className="p-4 text-sm text-zinc-400">Loading admin...</div>
    </main>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AdminLayoutFallback />}>
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </Suspense>
  );
}

export const metadata = {
  title: "Admin — Rap Battle Archives",
  description: "Administration dashboard for Rap Battle Archives",
};
