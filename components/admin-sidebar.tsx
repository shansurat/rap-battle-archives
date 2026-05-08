"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Gavel,
  Layers,
  Map,
  Mic2,
  Network,
  Shield,
  Swords,
  Trophy,
  Users,
  Youtube,
  Circle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type AdminSidebarProps = {
  userEmail: string;
  role: string;
  collapsed: boolean;
  onToggle: () => void;
};

const sidebarGroups = [
  {
    title: "ORGANIZATION",
    links: [
      { href: "/admin/organizations", label: "Organizations", icon: Shield },
      { href: "/admin/divisions", label: "Divisions", icon: Map },
    ],
  },
  {
    title: "EVENTS",
    links: [
      { href: "/admin/events", label: "Events", icon: Calendar },
      { href: "/admin/event-series", label: "Event Series", icon: Layers },
    ],
  },
  {
    title: "TOURNAMENTS",
    links: [
      { href: "/admin/tournaments", label: "Tournaments", icon: Trophy },
      {
        href: "/admin/tournament-series",
        label: "Tournament Series",
        icon: Network,
      },
    ],
  },
  {
    title: "BATTLES",
    links: [
      { href: "/admin/battles", label: "Battles", icon: Swords },
      { href: "/admin/youtube-videos", label: "Videos", icon: Youtube },
      { href: "/admin/youtube-videos/transcriptions", label: "Transcriptions", icon: Mic2, isSub: true },
    ],
  },
  {
    title: "PEOPLE",
    links: [
      { href: "/admin/emcees", label: "Emcees", icon: Mic2 },
      { href: "/admin/crews", label: "Crews", icon: Users },
      { href: "/admin/judges", label: "Judges", icon: Gavel },
    ],
  },
];

function getLinkClass(isActive: boolean, collapsed: boolean) {
  return isActive
    ? `flex w-full items-center rounded-md text-sm font-semibold bg-red-900 text-white border border-red-700 ${
        collapsed ? "justify-center px-0 py-2" : "gap-2 px-3 py-2"
      }`
    : `flex w-full items-center rounded-md text-sm font-semibold text-zinc-300 hover:text-white transition-colors ${
        collapsed ? "justify-center px-0 py-2" : "gap-2 px-3 py-2"
      }`;
}

export function AdminSidebar({
  userEmail,
  role,
  collapsed,
  onToggle,
}: AdminSidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className={`z-[70] h-full shrink-0 border-r border-zinc-800 bg-zinc-950 p-2.5 flex flex-col transition-all duration-200 ${
        collapsed ? "w-[80px]" : "w-[250px]"
      }`}
    >
      <div className="h-[56px] shrink-0 border-b border-zinc-800 flex items-center">
        <div className="flex w-full items-center justify-center gap-2">
          {!collapsed ? (
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-red-400 font-bold">
                Admin Page
              </p>
              <h2 className="text-base font-black text-white leading-none">Control Center</h2>
            </div>
          ) : (
            <div className="w-full text-center">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-red-900 text-red-100 font-black text-xs">
                RB
              </span>
            </div>
          )}
        </div>
      </div>

      {!collapsed && (
        <div className="mt-3 p-2.5 rounded-lg border border-zinc-800 bg-zinc-900">
          <p className="text-zinc-500 text-xs uppercase font-bold">Signed in</p>
          <p className="font-semibold text-white text-sm break-all mt-1">{userEmail}</p>
          <span className="inline-flex mt-2 px-2 py-1 rounded text-xs font-bold uppercase bg-red-900 text-red-200">
            {role}
          </span>
        </div>
      )}

      <div className="mt-4 flex-1 overflow-y-auto">
        {sidebarGroups.map((group, index) => (
          <div
            key={group.title}
            className={index > 0 ? "mt-5" : ""}
          >
            {!collapsed && (
              <p className="px-1 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                {group.title}
              </p>
            )}
            <nav
              className="mt-2 flex flex-col gap-1.5"
              aria-label={group.title}
            >
              {group.links.map((item: any) => {
                const isActive = pathname === item.href;
                const Icon = item.icon as LucideIcon;
                const isSub = item.isSub;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      getLinkClass(isActive, collapsed),
                      !collapsed && isSub && "pl-9 text-zinc-400 hover:bg-zinc-900/50 border-transparent",
                      !collapsed && isSub && isActive && "bg-red-950/30 text-red-400 border-red-900/50"
                    )}
                    title={collapsed ? item.label : undefined}
                  >
                    {!collapsed ? (
                      isSub ? (
                        <div className="flex h-4 w-4 items-center justify-center">
                          <div className={cn(
                            "h-1 w-1 rounded-full bg-zinc-700 transition-colors",
                            isActive && "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"
                          )} />
                        </div>
                      ) : (
                        <Icon size={16} strokeWidth={2} className="shrink-0" />
                      )
                    ) : (
                      <Icon size={16} strokeWidth={2} className="shrink-0" />
                    )}
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      <div className="mt-3 border-t border-zinc-800 pt-2.5 flex items-center justify-center">
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="inline-flex h-7 w-7 items-center justify-center rounded text-zinc-500 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700/60 transition-colors"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
    </aside>
  );
}