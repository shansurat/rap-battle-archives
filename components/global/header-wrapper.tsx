"use client";

import { usePathname } from "next/navigation";
import { ReactNode } from "react";

export function HeaderWrapper({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  
  // Hide the header on specific routes like /admin or /auth
  const hideHeader = pathname.startsWith("/admin") || pathname.startsWith("/auth") || pathname.startsWith("/login") || pathname.startsWith("/signup");

  if (hideHeader) return null;

  return <>{children}</>;
}
