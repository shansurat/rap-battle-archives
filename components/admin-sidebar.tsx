"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Gavel,
  Globe2,
  Layers,
  Map,
  Mic2,
  Shield,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";

type AdminSidebarProps = {
  userEmail: string;
  role: string;
  collapsed: boolean;
  onToggle: () => void;
};

const sidebarGroups = [
  {
    title: "Organization",
    links: [
      { href: "/admin/leagues", label: "Leagues", icon: Shield },
      { href: "/admin/divisions", label: "Divisions", icon: Map },
      { href: "/admin/tournaments", label: "Tournaments", icon: Trophy },
    ],
  },
  {
    title: "Live Events",
    links: [
      { href: "/admin/event-series", label: "Event Series", icon: Layers },
      { href: "/admin/events", label: "Events", icon: Calendar },
      { href: "/admin/battles", label: "Battles", icon: Swords },
    ],
  },
  {
    title: "People",
    links: [
      { href: "/admin/emcees", label: "Emcees", icon: Mic2 },
      { href: "/admin/crews", label: "Crews", icon: Users },
      { href: "/admin/judges", label: "Judges", icon: Gavel },
    ],
  },
];

const publicLinks = [
  { href: "/emcees", label: "Public Roster", icon: Globe2 },
];

function getLinkClass(isActive: boolean, collapsed: boolean) {
  return isActive
    ? `flex w-full items-center rounded-md text-sm font-semibold bg-red-900 text-red-100 border border-red-700 ${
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
      <div className="pb-2.5 border-b border-zinc-800">
        <div className="flex items-center justify-between gap-2">
          {!collapsed ? (
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-red-400 font-bold">
                Admin Page
              </p>
              <h2 className="text-lg font-black text-white mt-1">Control Center</h2>
            </div>
          ) : (
            <div className="w-full text-center">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-red-900 text-red-100 font-black text-xs">
                RB
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="h-8 w-8 rounded-md border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors flex items-center justify-center"
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {!collapsed && (
          <p className="text-zinc-400 text-xs mt-1">Manage your battle archives.</p>
        )}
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
              <p className="px-1 text-xs font-bold uppercase text-zinc-500">
                {group.title}
              </p>
            )}
            <nav
              className="mt-2 flex flex-col gap-1.5"
              aria-label={group.title}
            >
              {group.links.map((item) => {
                const isActive = pathname === item.href;
                const Icon = item.icon as LucideIcon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={getLinkClass(isActive, collapsed)}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon size={16} />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      <div className="mt-3 border-t border-zinc-800 pt-3">
        {!collapsed && (
          <p className="text-zinc-500 text-xs uppercase font-bold px-1">Public</p>
        )}
        <nav className="mt-2 flex flex-col gap-1.5" aria-label="Public">
          {publicLinks.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon as LucideIcon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={getLinkClass(isActive, collapsed)}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={16} />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}