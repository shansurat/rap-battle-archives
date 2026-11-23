"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Users, Swords } from "@/components/ui/icons";
import { LeagueEmcee } from "./types";

interface RosterTabProps {
  emcees: LeagueEmcee[];
}

export function RosterTab({ emcees }: RosterTabProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredEmcees = useMemo(() => {
    let result = [...emcees];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((e) => e.stage_name.toLowerCase().includes(q));
    }

    return result;
  }, [emcees, searchQuery]);

  if (emcees.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 border border-border bg-card rounded-none text-center px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
        <Users className="w-8 h-8 text-muted-foreground/40 mb-3" />
        <p className="text-sm font-bold uppercase tracking-wider text-foreground">
          No emcees listed
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          No emcees are currently registered under this league roster.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 px-4 sm:px-8 md:px-0 pt-6 md:pt-0">
      {/* Search Input */}
      <div className="flex items-center justify-between gap-4 border-b border-border/40 pb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search emcees..."
            className="w-full bg-card border border-border pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring rounded-none transition-all"
          />
        </div>
        <span className="text-xs font-mono text-muted-foreground">
          {filteredEmcees.length} {filteredEmcees.length === 1 ? "Emcee" : "Emcees"}
        </span>
      </div>

      {/* Emcees Grid */}
      {filteredEmcees.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filteredEmcees.map((emcee) => (
            <Link
              key={emcee.id}
              href={`/emcee/${emcee.slug}`}
              className="group flex flex-col border border-border bg-card hover:bg-accent/40 hover:border-foreground/30 transition-all rounded-none overflow-hidden"
            >
              {/* Avatar Photo */}
              <div className="relative aspect-square w-full bg-muted overflow-hidden">
                {emcee.avatarUrl ? (
                  <Image
                    src={emcee.avatarUrl}
                    alt={emcee.stage_name}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex items-center justify-center w-full h-full text-lg font-black uppercase text-muted-foreground bg-muted">
                    {emcee.stage_name.charAt(0)}
                  </div>
                )}
                {emcee.battlesCount > 0 && (
                  <div className="absolute bottom-2 right-2 bg-black/80 backdrop-blur-sm text-[9px] font-mono font-bold text-white px-1.5 py-0.5 border border-white/10 rounded-none flex items-center gap-1">
                    <Swords className="w-2.5 h-2.5" />
                    <span>{emcee.battlesCount}</span>
                  </div>
                )}
              </div>

              {/* Stage Name & Status */}
              <div className="p-3 flex flex-col gap-1">
                <span className="text-xs font-black uppercase tracking-tight text-foreground truncate group-hover:text-foreground">
                  {emcee.stage_name}
                </span>

                <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                  <span
                    className={
                      emcee.isActive ? "text-green-500/90" : "text-muted-foreground/60"
                    }
                  >
                    {emcee.isActive ? "Active" : "Inactive"}
                  </span>
                  {emcee.debutYear && (
                    <span className="text-muted-foreground/60">
                      est. {emcee.debutYear}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center p-8 border border-border bg-card rounded-none text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            No emcees found matching &quot;{searchQuery}&quot;
          </p>
        </div>
      )}
    </div>
  );
}
