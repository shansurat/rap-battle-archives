"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LogOut,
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
  SquarePlay,
  Circle,
  type LucideIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { toast } from "sonner";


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
      { href: "/admin/youtube-videos", label: "Videos", icon: SquarePlay },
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
    ? `flex w-full items-center rounded-none text-sm font-semibold bg-purple-900 text-white border border-neutral-700 ${collapsed ? "justify-center px-0 py-2" : "gap-2 px-3 py-2"
    }`
    : `flex w-full items-center rounded-none text-sm font-semibold text-neutral-300 hover:text-white transition-colors ${collapsed ? "justify-center px-0 py-2" : "gap-2 px-3 py-2"
    }`;
}

export function AdminSidebar({
  userEmail,
  role,
  collapsed,
  onToggle,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const handleSignOut = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
      toast.success("Signed out successfully");
    } catch (error: any) {
      toast.error(error.message || "Failed to sign out");
    }
  };


  return (
    <aside
      className={`z-[70] h-full shrink-0 border-r border-neutral-900 bg-black flex flex-col transition-all duration-200 ${collapsed ? "w-[80px]" : "w-[250px]"
        }`}
    >
      <div className="h-[56px] shrink-0 border-b border-neutral-900 flex items-center">
        <div className="flex w-full items-center justify-center gap-2">
          {collapsed ? (
            <Image src="/bersus.svg" alt="RBA" width={55} height={20} className="w-[50px] h-auto opacity-90" />
          ) : (
            <Image src="/bersus.svg" alt="RBA" width={90} height={32} className="w-[80px] h-auto opacity-90" />
          )}
        </div>
      </div>

      {!collapsed && (
        <div className="p-2 border-b border-neutral-900">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-neutral-400 truncatez">{userEmail}</p>
            <button
              onClick={handleSignOut}
              className="p-2 rounded-none hover:bg-neutral-900 text-neutral-600 hover:text-neutral-300 transition-all group"
              title="Sign out"
            >
              <LogOut size={14} className="transition-transform" />
            </button>
          </div>
        </div>
      )}


      <div className="mt-4 flex-1 overflow-y-auto p-2">
        {sidebarGroups.map((group, index) => (
          <div
            key={group.title}
            className={index > 0 ? "mt-5" : ""}
          >
            {!collapsed && (
              <p className="px-1 text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-500">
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
                      !collapsed && isSub && "pl-9 text-neutral-400 hover:bg-neutral-900/50 border-transparent",
                      !collapsed && isSub && isActive && "bg-neutral-900 text-neutral-400 border-neutral-800"
                    )}
                    title={collapsed ? item.label : undefined}
                  >
                    {!collapsed ? (
                      isSub ? (
                        <div className="flex h-4 w-4 items-center justify-center">
                          <div className={cn(
                            "h-1 w-1 rounded-none bg-neutral-700 transition-colors",
                            isActive && "bg-white text-black -[0_0_8px_rgba(239,68,68,0.5)]"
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

      <div className="mt-3 border-t border-neutral-900 py-2.5 flex items-center justify-center">
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="inline-flex h-7 w-7 items-center justify-center rounded-none text-neutral-500 hover:text-neutral-200 focus-visible:outline-none transition-colors"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
    </aside>
  );
}