"use client";

import { useState, useEffect, useRef, useCallback, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import {
  AUTH_UPDATED_EVENT,
  type AuthUpdatedEventDetail,
  type HeaderUserProfile,
} from "@/lib/auth/events";
import { AuthModal } from "@/components/auth-modal";
import { toast } from "sonner";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { HeaderUserMenu } from "./header-user-menu";
import { HeaderMobileMenu } from "./header-mobile-menu";

function AuthQueryListener({
  closedAuthParamRef,
  onAuthQuery,
}: {
  closedAuthParamRef: React.RefObject<string | null>;
  onAuthQuery: (tab: "login" | "register") => void;
}) {
  const searchParams = useSearchParams();
  const auth = searchParams.get("auth");

  useEffect(() => {
    if (!auth) {
      closedAuthParamRef.current = null;
      return;
    }

    if ((auth === "login" || auth === "register") && closedAuthParamRef.current !== auth) {
      onAuthQuery(auth);
    }
  }, [auth, onAuthQuery, closedAuthParamRef]);

  return null;
}

export function SiteHeader({
  initialUserEmail = null,
  initialProfile = null,
  initialAuthLoaded = true,
}: {
  initialUserEmail?: string | null;
  initialProfile?: HeaderUserProfile | null;
  initialAuthLoaded?: boolean;
} = {}) {
  const pathname = usePathname();
  const [userEmail, setUserEmail] = useState<string | null>(initialUserEmail);
  const [userProfile, setUserProfile] = useState(initialProfile);
  const [authLoaded, setAuthLoaded] = useState(initialAuthLoaded);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"login" | "register">("login");
  const [isScrolled, setIsScrolled] = useState(false);

  const closedAuthParamRef = useRef<string | null>(null);
  const initialUserEmailRef = useRef(initialUserEmail);
  initialUserEmailRef.current = initialUserEmail;

  const syncAuthQueryParam = useCallback(
    (tab: "login" | "register" | null) => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);
      if (tab) {
        params.set("auth", tab);
      } else {
        params.delete("auth");
      }
      const newQuery = params.toString();
      const newUrl = newQuery ? `${pathname}?${newQuery}` : pathname;
      window.history.replaceState(window.history.state, "", newUrl);
    },
    [pathname]
  );

  const openAuthModal = (tab: "login" | "register") => {
    closedAuthParamRef.current = null;
    setAuthModalTab(tab);
    setIsAuthModalOpen(true);
    syncAuthQueryParam(tab);
  };

  const handleModalClose = (open: boolean) => {
    setIsAuthModalOpen(open);
    if (!open && typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const currentAuth = params.get("auth");
      if (currentAuth) {
        closedAuthParamRef.current = currentAuth;
        syncAuthQueryParam(null);
      }
    }
  };

  const handleModalTabChange = (tab: "login" | "register") => {
    closedAuthParamRef.current = null;
    setAuthModalTab(tab);
    syncAuthQueryParam(tab);
  };

  const handleAuthQuery = useCallback((tab: "login" | "register") => {
    setAuthModalTab(tab);
    setIsAuthModalOpen(true);
  }, []);

  const isTransparentRoute =
    pathname.startsWith("/battle/") ||
    pathname.startsWith("/emcee/") ||
    pathname.startsWith("/event/") ||
    (pathname.startsWith("/events/") && pathname !== "/events/all");

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  // Sync updated server props after router.refresh() (login, logout, or profile/avatar edits)
  useEffect(() => {
    setUserEmail(initialUserEmail);
    setUserProfile(initialProfile);
    setAuthLoaded(initialAuthLoaded);
  }, [initialUserEmail, initialProfile, initialAuthLoaded]);

  useEffect(() => {
    const handleAuthUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<AuthUpdatedEventDetail>;
      if (customEvent.detail) {
        setUserEmail(customEvent.detail.email);
        setUserProfile(customEvent.detail.profile);
        setAuthLoaded(true);
      }
    };

    window.addEventListener(AUTH_UPDATED_EVENT, handleAuthUpdated);

    const supabase = createClient();
    let isMounted = true;

    const syncProfileForSession = async (session: { user?: { id: string; email?: string | null } } | null) => {
      if (!session?.user) {
        if (!isMounted) return;
        setUserEmail(null);
        setUserProfile(null);
        setAuthLoaded(true);
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("username, avatar_url, is_verified, role")
        .eq("id", session.user.id)
        .maybeSingle();

      if (!isMounted) return;
      setUserEmail(session.user.email ?? null);
      if (data) {
        setUserProfile(data);
      }
      setAuthLoaded(true);
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_OUT") {
        if (!isMounted) return;
        setUserEmail(null);
        setUserProfile(null);
        setAuthLoaded(true);
        return;
      }

      if (event === "SIGNED_IN" || event === "USER_UPDATED" || event === "TOKEN_REFRESHED") {
        await syncProfileForSession(session);
        return;
      }

      if (event === "INITIAL_SESSION") {
        const sessionEmail = session?.user?.email ?? null;
        if (sessionEmail !== initialUserEmailRef.current) {
          await syncProfileForSession(session);
        }
      }
    });

    return () => {
      isMounted = false;
      window.removeEventListener(AUTH_UPDATED_EVENT, handleAuthUpdated);
      subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    // Clear local state instantly to avoid being "stuck"
    setUserEmail(null);
    setUserProfile(null);

    const shouldRedirect = pathname.startsWith("/settings") || pathname.startsWith("/admin");

    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await fetch("/api/auth/logout", { method: "POST" });

      toast.success("Signed out successfully");

      // Hard refresh to completely wipe in-memory SWR caches and stale Supabase singleton state
      if (shouldRedirect) {
        window.location.href = "/";
      } else {
        window.location.reload();
      }
    } catch {
      toast.error("Failed to sign out completely");
      window.location.reload();
    }
  };

  const navItems: Array<{ name: string; href: string; matchPrefixes?: string[] }> = [
    { name: "Battles", href: "/battles", matchPrefixes: ["/battle/"] },
    { name: "Emcees", href: "/emcees", matchPrefixes: ["/emcee/"] },
    { name: "Events", href: "/events", matchPrefixes: ["/event/"] },
    { name: "Tournaments", href: "/tournaments", matchPrefixes: ["/tournament/"] },
    { name: "Leagues", href: "/leagues", matchPrefixes: ["/league/"] },
  ];

  return (
    <>
      <header
        className={cn(
          "sticky top-0 left-0 right-0 z-50 w-full transition-all duration-300",
          isMobileMenuOpen
            ? "border-transparent bg-transparent"
            : isTransparentRoute && !isScrolled
              ? "border-b border-border/20 bg-background/70 backdrop-blur-xl supports-[backdrop-filter]:bg-background/40 md:border-transparent md:bg-transparent md:backdrop-blur-none supports-[backdrop-filter]:md:bg-transparent"
              : "border-b border-border bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60"
        )}
      >
        <div className="relative z-50 container mx-auto max-w-7xl px-4 sm:px-8 h-12 sm:h-20 flex items-center justify-between">
          <div className="flex items-center gap-8 lg:gap-12">
            <Link href="/" className="flex items-center group transition-transform">
              <Image
                src="/bersus.svg"
                alt="Bersus"
                width={110}
                height={40}
                className={cn(
                  "w-[80px] lg:w-[110px] h-auto group-hover:opacity-80 transition-opacity",
                  isTransparentRoute && !isScrolled ? "" : "invert dark:invert-0"
                )}
                priority
              />
            </Link>

            <nav className="hidden lg:flex items-center gap-1">
              {navItems.map((item) => {
                const isActive =
                  pathname.startsWith(item.href) ||
                  Boolean(item.matchPrefixes?.some((prefix) => pathname.startsWith(prefix)));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "relative px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] transition-all duration-300 rounded-none group",
                      isActive
                        ? "text-foreground"
                        : isTransparentRoute && !isScrolled
                          ? "text-neutral-200 hover:text-white drop-shadow-md"
                          : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {isActive && (
                      <div className="absolute inset-0 bg-muted/60 rounded-none -z-10 animate-in fade-in zoom-in-95 duration-300" />
                    )}
                    <span className="relative">
                      {item.name}
                      {isActive && (
                        <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 bg-foreground rounded-none" />
                      )}
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <ThemeSwitcher />
            <HeaderUserMenu
              authLoaded={authLoaded}
              userEmail={userEmail}
              userProfile={userProfile}
              isTransparentRoute={isTransparentRoute}
              isScrolled={isScrolled}
              onOpenAuthModal={openAuthModal}
              onLogout={handleLogout}
            />

            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden z-50 p-2 flex justify-center items-center w-10 h-10 group outline-none ml-1 relative text-foreground"
              aria-label="Toggle mobile menu"
            >
              <span
                className={cn(
                  "w-5 h-[2px] bg-foreground transition-all duration-300 absolute",
                  isMobileMenuOpen ? "rotate-45" : "-translate-y-1.5"
                )}
              />
              <span
                className={cn(
                  "w-5 h-[2px] bg-foreground transition-all duration-300 absolute",
                  isMobileMenuOpen ? "opacity-0" : "opacity-100"
                )}
              />
              <span
                className={cn(
                  "w-5 h-[2px] bg-foreground transition-all duration-300 absolute",
                  isMobileMenuOpen ? "-rotate-45" : "translate-y-1.5"
                )}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Full-Screen Mobile Menu Overlay */}
      <HeaderMobileMenu
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        navItems={navItems}
        pathname={pathname}
        authLoaded={authLoaded}
        userEmail={userEmail}
        userProfile={userProfile}
        onOpenAuthModal={openAuthModal}
        onLogout={handleLogout}
      />

      <Suspense fallback={null}>
        <AuthQueryListener
          closedAuthParamRef={closedAuthParamRef}
          onAuthQuery={handleAuthQuery}
        />
      </Suspense>
      <AuthModal
        isOpen={isAuthModalOpen}
        onOpenChange={handleModalClose}
        defaultTab={authModalTab}
        onTabChange={handleModalTabChange}
      />
    </>
  );
}
