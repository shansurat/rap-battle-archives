"use client";

import { useEffect, useState } from "react";
import { AdminSidebar } from "@/components/admin-sidebar";

type AdminShellProps = {
  userEmail: string;
  role: string;
  children: React.ReactNode;
};

export function AdminShell({ userEmail, role, children }: AdminShellProps) {
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }

    return window.localStorage.getItem("admin.sidebar.collapsed") === "true";
  });

  useEffect(() => {
    window.localStorage.setItem("admin.sidebar.collapsed", String(collapsed));
  }, [collapsed]);

  return (
    <main className="min-h-screen w-full bg-zinc-950 text-zinc-100">
      <div className="flex min-h-screen w-full">
        <AdminSidebar
          userEmail={userEmail}
          role={role}
          collapsed={collapsed}
          onToggle={() => setCollapsed((prev) => !prev)}
        />

        <section className="flex-1 min-w-0 overflow-x-auto p-3 md:p-4 lg:p-5">
          {children}
        </section>
      </div>
    </main>
  );
}
