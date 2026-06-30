"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronRight, User, Shield, Image as ImageIcon } from "lucide-react";

export default function SettingsPage() {
  const router = useRouter();
  const [isMobile, setIsMobile] = useState<boolean | null>(null);

  useEffect(() => {
    const checkMobile = () => window.innerWidth < 768;
    
    // Initial check
    if (!checkMobile()) {
      router.replace("/settings/profile");
    } else {
      setIsMobile(true);
    }

    // Listen for resize to handle devtools resizing
    const handleResize = () => {
      if (!checkMobile()) {
        router.replace("/settings/profile");
      } else {
        setIsMobile(true);
      }
    };
    
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [router]);

  // Don't render anything while determining screen size to prevent flicker
  if (isMobile === null) return null;

  return (
    <div className="md:hidden flex flex-col pt-4 pb-8 -mx-4 sm:mx-0">
      <h2 className="text-xl text-neutral-300 font-sans mb-4 px-4 sm:px-0">Account Settings</h2>
      
      <div className="flex flex-col gap-1">
        <Link 
          href="/settings/profile" 
          className="flex items-center justify-between px-4 sm:px-0 py-4 rounded-none text-sm font-bold uppercase tracking-widest text-neutral-300 active:bg-neutral-900/50 hover:bg-neutral-900/50 transition-colors group"
        >
          <div className="flex items-center gap-3">
            <User className="w-5 h-5" />
            <span>Profile</span>
          </div>
          <ChevronRight className="w-5 h-5 text-neutral-600 group-hover:text-neutral-400 group-active:text-neutral-400 transition-colors" />
        </Link>

        <Link 
          href="/settings/avatar" 
          className="flex items-center justify-between px-4 sm:px-0 py-4 rounded-none text-sm font-bold uppercase tracking-widest text-neutral-300 active:bg-neutral-900/50 hover:bg-neutral-900/50 transition-colors group"
        >
          <div className="flex items-center gap-3">
            <ImageIcon className="w-5 h-5" />
            <span>Avatar</span>
          </div>
          <ChevronRight className="w-5 h-5 text-neutral-600 group-hover:text-neutral-400 group-active:text-neutral-400 transition-colors" />
        </Link>

        <Link 
          href="/settings/auth" 
          className="flex items-center justify-between px-4 sm:px-0 py-4 rounded-none text-sm font-bold uppercase tracking-widest text-neutral-300 active:bg-neutral-900/50 hover:bg-neutral-900/50 transition-colors group"
        >
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5" />
            <span>Authentication</span>
          </div>
          <ChevronRight className="w-5 h-5 text-neutral-600 group-hover:text-neutral-400 group-active:text-neutral-400 transition-colors" />
        </Link>
      </div>

    </div>
  );
}
