"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AdminSidebar } from "@/components/admin-sidebar";
import { OrganizationSheetManager } from "@/components/admin/organization-sheet-manager";
import { EventSheetManager } from "@/components/admin/event-sheet-manager";
import { BattleSheetManager } from "@/components/admin/battle-sheet-manager";
import { EmceeSheetManager } from "@/components/admin/emcee-sheet-manager";
import { TournamentSheetManager } from "@/components/admin/tournament-sheet-manager";
import { TournamentSeriesSheetManager } from "@/components/admin/tournament-series-sheet-manager";
import { EventSeriesSheetManager } from "@/components/admin/event-series-sheet-manager";
import { MergeEmceesSheet } from "@/components/admin/merge-emcees-sheet";

type AdminShellProps = {
  userEmail: string;
  role: string;
  children: React.ReactNode;
};

export function AdminShell({ userEmail, role, children }: AdminShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("admin.sidebar.collapsed");
      if (saved === "true") {
        setCollapsed(true);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("admin.sidebar.collapsed", String(collapsed));
    }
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

    if (path === "/admin/organizations") {
      return {
        title: "Organizations",
        description: "Maintain organization records and coverage.",
      };
    }

    if (path === "/admin/divisions") {
      return {
        title: "Divisions",
        description: "Manage division records and publishing state.",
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

    if (path === "/admin/battles") {
      return {
        title: "Battles",
        description: "Manage battle data, formats, participants, and visibility.",
      };
    }

    if (path === "/admin/event-series") {
      return {
        title: "Event Series",
        description: "Manage recurring event series and publishing state.",
      };
    }

    if (path === "/admin/tournament-series") {
      return {
        title: "Tournament Series",
        description: "Manage recurring tournament series and publishing state.",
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

    if (path === "/admin/youtube-videos") {
      return {
        title: "YouTube Videos",
        description: "Manage linked video metadata and statistics.",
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
          <header className="z-[60] h-[56px] shrink-0 border-b border-zinc-800 bg-zinc-950/95 px-3 backdrop-blur">
            <div className="flex h-full items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-white md:text-2xl">{headerContent.title}</h1>
              </div>
              <div id="admin-header-actions" className="flex shrink-0 items-center gap-2" />
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-auto">
            {children}
          </div>
        </section>
      </div>
      <OrganizationSheetManager />
      <EventSheetManager />
      <BattleSheetManager />
      <EmceeSheetManager />
      <TournamentSheetManager />
      <TournamentSeriesSheetManager />
      <EventSeriesSheetManager />
      <MergeEmceesSheet />
    </main>
  );
}
