"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

type AdminSidebarProps = {
  userEmail: string;
  role: string;
  collapsed: boolean;
  onToggle: () => void;
};

const databaseManagementLinks = [
  { href: "/admin/emcees", label: "Emcees", short: "EM" },
  { href: "/admin/crews", label: "Crews", short: "CR" },
  { href: "/admin/crews/add", label: "Add Crew", short: "AC" },
  { href: "/admin/judges", label: "Judges", short: "JD" },
  { href: "/admin/battles", label: "Battles", short: "BT" },
  { href: "/admin/leagues", label: "Leagues", short: "LG" },
  { href: "/admin/tournaments", label: "Tournaments", short: "TR" },
  { href: "/admin/events", label: "Events", short: "EV" },
];

const publicLinks = [{ href: "/emcees", label: "Public Roster", short: "PR" }];

function getLinkClass(isActive: boolean, collapsed: boolean) {
  return isActive
    ? `block w-full rounded-md text-sm font-semibold bg-red-900 text-red-100 border border-red-700 ${
        collapsed ? "px-0 py-2 text-center" : "px-3 py-2"
      }`
    : `block w-full rounded-md text-sm font-semibold bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800 hover:text-white transition-colors ${
        collapsed ? "px-0 py-2 text-center" : "px-3 py-2"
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
      className={`sticky top-0 self-start h-screen border-r border-zinc-800 bg-zinc-950 p-2.5 flex flex-col transition-all duration-200 ${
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
        {!collapsed && (
          <p className="text-zinc-500 text-xs uppercase font-bold px-1">
            Database Management
          </p>
        )}
        <nav className="mt-2 flex flex-col gap-1.5" aria-label="Database Management">
          {databaseManagementLinks.map((item) => {
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={getLinkClass(isActive, collapsed)}
                title={collapsed ? item.label : undefined}
              >
                {collapsed ? item.short : item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-3 border-t border-zinc-800 pt-3">
        {!collapsed && (
          <p className="text-zinc-500 text-xs uppercase font-bold px-1">Public</p>
        )}
        <nav className="mt-2 flex flex-col gap-1.5" aria-label="Public">
          {publicLinks.map((item) => {
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={getLinkClass(isActive, collapsed)}
                title={collapsed ? item.label : undefined}
              >
                {collapsed ? item.short : item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}