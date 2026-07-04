"use client";

import { usePathname } from "next/navigation";
import { ReactNode } from "react";

export function FooterWrapper({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  
  // Hide the footer on specific routes like /admin or /auth
  const hideFooter = pathname.startsWith("/admin") || pathname.startsWith("/auth") || pathname.startsWith("/login") || pathname.startsWith("/signup");

  if (hideFooter) return null;

  return <>{children}</>;
}
