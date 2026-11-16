import Link from "next/link";
import Image from "next/image";
import { ThemeSwitcher } from "@/components/theme-switcher";

export function SiteFooter() {
  return (
    <footer className="w-full border-t border-border bg-background flex py-8 sm:py-12 mt-auto">
      <div className="container mx-auto max-w-7xl px-4 sm:px-8 flex flex-col md:flex-row justify-between items-center gap-4 text-center md:text-left">
        <div className="flex flex-col gap-2">
          <Link href="/" className="inline-block hover:opacity-80 transition-opacity">
            <Image src="/bersus.svg" alt="Bersus" width={90} height={32} className="w-[80px] h-auto opacity-70 invert dark:invert-0" />
          </Link>
          <p className="text-xs text-muted-foreground">
            &copy; 2026 All rights reserved. Built for the culture.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center md:justify-end gap-4">
          <Link href="/emcees" className="text-xs text-muted-foreground hover:text-foreground transition-colors uppercase tracking-wider font-semibold">
            The Roster
          </Link>
          <Link href="/crews" className="text-xs text-muted-foreground hover:text-foreground transition-colors uppercase tracking-wider font-semibold">
            Crews
          </Link>
          <Link href="/leagues" className="text-xs text-muted-foreground hover:text-foreground transition-colors uppercase tracking-wider font-semibold">
            Leagues
          </Link>
          <Link href="/battles" className="text-xs text-muted-foreground hover:text-foreground transition-colors uppercase tracking-wider font-semibold">
            Battles
          </Link>
          <Link href="/tournaments" className="text-xs text-muted-foreground hover:text-foreground transition-colors uppercase tracking-wider font-semibold">
            Tournaments
          </Link>
          <Link href="/events" className="text-xs text-muted-foreground hover:text-foreground transition-colors uppercase tracking-wider font-semibold">
            Events
          </Link>
          <div className="ml-2 pl-4 border-l border-border hidden md:flex items-center">
            <ThemeSwitcher />
          </div>
        </div>
      </div>
    </footer>
  );
}
