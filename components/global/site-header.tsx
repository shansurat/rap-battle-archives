"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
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
  initialProfile?: {
    username: string | null;
    avatar_url: string | null;
    is_verified: boolean;
    role: string | null;
  } | null;
  initialAuthLoaded?: boolean;
} = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null>(initialUserEmail);
  const [userProfile, setUserProfile] = useState(initialProfile);
  const [authLoaded, setAuthLoaded] = useState(initialAuthLoaded);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"login" | "register">("login");
  const [isScrolled, setIsScrolled] = useState(false);

  const closedAuthParamRef = useRef<string | null>(null);

  const openAuthModal = (tab: "login" | "register") => {
    closedAuthParamRef.current = null;
    setAuthModalTab(tab);
    setIsAuthModalOpen(true);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      params.set("auth", tab);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }
  };

  const handleModalClose = (open: boolean) => {
    setIsAuthModalOpen(open);
    if (!open && typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const currentAuth = params.get("auth");
      if (currentAuth) {
        closedAuthParamRef.current = currentAuth;
        params.delete("auth");
        const newQuery = params.toString();
        const newUrl = newQuery ? `${pathname}?${newQuery}` : pathname;
        router.replace(newUrl, { scroll: false });
      }
    }
  };

  const handleModalTabChange = (tab: "login" | "register") => {
    closedAuthParamRef.current = null;
    setAuthModalTab(tab);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      params.set("auth", tab);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }
  };

  const isTransparentRoute = pathname.startsWith("/battle/") || pathname.startsWith("/events/");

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

  useEffect(() => {
    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      // Only fetch if it's a sign in/out event, avoid fetching on INITIAL_SESSION since server already provided it
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setUserEmail(session?.user?.email ?? null);
        if (session?.user) {
          const { data } = await supabase
            .from("profiles")
            .select("username, avatar_url, is_verified, role")
            .eq("id", session.user.id)
            .single();
          setUserProfile(data);
        } else {
          setUserProfile(null);
        }
      }
    });

    return () => subscription.unsubscribe();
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

  const navItems = [
    { name: "Roster", href: "/emcees" },
    { name: "Crews", href: "/crews" },
    { name: "Leagues", href: "/leagues" },
    { name: "Battles", href: "/battles" },
    { name: "Tournaments", href: "/tournaments" },
    { name: "Events", href: "/events" },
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
                const isActive = pathname.startsWith(item.href);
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
          onAuthQuery={(tab) => {
            setAuthModalTab(tab);
            setIsAuthModalOpen(true);
          }}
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
