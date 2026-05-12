import Link from "next/link";
import { Mic2 } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-zinc-800 bg-zinc-950/80 backdrop-blur supports-[backdrop-filter]:bg-zinc-950/60 transition-all">
      <div className="container mx-auto max-w-7xl px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-6 md:gap-10">
          <Link href="/" className="flex items-center space-x-2 transition-colors hover:text-red-500">
            <Mic2 className="h-6 w-6 text-red-600" />
            <span className="inline-block font-black uppercase tracking-tighter text-lg text-white">
              Rap Battle Archives
            </span>
          </Link>
          <nav className="hidden md:flex gap-6">
            <Link
              href="/emcees"
              className="flex items-center text-sm font-medium text-zinc-300 transition-colors hover:text-red-500"
            >
              Roster
            </Link>
            <Link
              href="/crews"
              className="flex items-center text-sm font-medium text-zinc-300 transition-colors hover:text-red-500"
            >
              Crews
            </Link>
            <Link
              href="/leagues"
              className="flex items-center text-sm font-medium text-zinc-300 transition-colors hover:text-red-500"
            >
              Leagues
            </Link>
            <Link
              href="/battles"
              className="flex items-center text-sm font-medium text-zinc-300 transition-colors hover:text-red-500"
            >
              Battles
            </Link>
            <Link
              href="/tournaments"
              className="flex items-center text-sm font-medium text-zinc-300 transition-colors hover:text-red-500"
            >
              Tournaments
            </Link>
            <Link
              href="/events"
              className="flex items-center text-sm font-medium text-zinc-300 transition-colors hover:text-red-500"
            >
              Events
            </Link>
          </nav>
        </div>
        
        <div className="flex items-center justify-end space-x-4">
          <nav className="flex items-center space-x-2">
            <Link
              href="/admin/emcees"
              className="text-xs font-semibold uppercase tracking-wider text-zinc-500 hover:text-white transition-colors border border-zinc-800 px-3 py-1.5 rounded-md hover:bg-zinc-900"
            >
              Admin
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
