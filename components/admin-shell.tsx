"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AdminSidebar } from "@/components/admin-sidebar";

type AdminShellProps = {
  userEmail: string;
  role: string;
  children: React.ReactNode;
};

export function AdminShell({ userEmail, role, children }: AdminShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }

    return window.localStorage.getItem("admin.sidebar.collapsed") === "true";
  });

  useEffect(() => {
    window.localStorage.setItem("admin.sidebar.collapsed", String(collapsed));
  }, [collapsed]);

  const getAdminHeaderContent = (path: string) => {
    if (path === "/admin/overview") {
      return {
        title: "Admin Overview",
        description: "Quick access to management modules.",
      };
    }

    if (path === "/admin/emcees") {
      return {
        title: "Emcees",
        description: "View and manage the official roster entries.",
      };
    }

    if (path === "/admin/emcees/add") {
      return {
        title: "Add New Emcee",
        description: "Create a new roster entry and upload an avatar image.",
      };
    }

    if (path.startsWith("/admin/emcees/") && path !== "/admin/emcees/add") {
      return {
        title: "Edit Emcee",
        description: "Update roster details, profile metadata, and media.",
      };
    }

    if (path === "/admin/crews") {
      return {
        title: "Crews",
        description: "Manage crew records and member relationships.",
      };
    }

    if (path === "/admin/crews/add") {
      return {
        title: "Add New Crew",
        description: "Create a new crew and define its core details.",
      };
    }

    if (path === "/admin/judges") {
      return {
        title: "Judges",
        description: "Manage judge records and profile metadata.",
      };
    }

    if (path === "/admin/battles") {
      return {
        title: "Battles",
        description: "Track battle entries and related details.",
      };
    }

    if (path === "/admin/leagues") {
      return {
        title: "Leagues",
        description: "Maintain league records and coverage.",
      };
    }

    if (path === "/admin/tournaments") {
      return {
        title: "Tournaments",
        description: "Manage tournament entities and structure.",
      };
    }

    if (path === "/admin/events") {
      return {
        title: "Events",
        description: "Manage event entries and scheduling details.",
      };
    }

    if (path === "/admin/users") {
      return {
        title: "User Management",
        description: "Review users and role assignments.",
      };
    }

    if (path === "/admin/storage/images") {
      return {
        title: "Storage: Images",
        description: "Browse and manage uploaded image assets.",
      };
    }

    return {
      title: "Admin",
      description: "Manage archives and platform data.",
    };
  };

  const headerContent = getAdminHeaderContent(pathname);

  return (
    <main className="h-dvh w-full overflow-hidden bg-zinc-950 text-zinc-100">
      <div className="flex h-full w-full">
        <AdminSidebar
          userEmail={userEmail}
          role={role}
          collapsed={collapsed}
          onToggle={() => setCollapsed((prev) => !prev)}
        />

        <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <header className="z-[60] shrink-0 border-b border-zinc-800 bg-zinc-950/95 px-4 py-3 backdrop-blur md:px-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-white md:text-2xl">{headerContent.title}</h1>
                <p className="mt-1 text-xs text-zinc-400 md:text-sm">{headerContent.description}</p>
              </div>
              <div id="admin-header-actions" className="flex shrink-0 items-center gap-2" />
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-auto">
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
