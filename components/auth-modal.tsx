"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { LoginForm } from "./login-form";
import { RegisterForm } from "./register-form";
import { cn } from "@/lib/utils";

interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: "login" | "register";
  onTabChange?: (tab: "login" | "register") => void;
  redirectTo?: string;
}

export function AuthModal({
  isOpen,
  onOpenChange,
  defaultTab = "login",
  onTabChange,
  redirectTo,
}: AuthModalProps) {
  const [activeTab, setActiveTab] = useState<"login" | "register">(defaultTab);

  // Sync activeTab when modal opens or defaultTab changes
  useEffect(() => {
    if (isOpen) {
      setActiveTab(defaultTab);
    }
  }, [isOpen, defaultTab]);

  const handleTabSwitch = (tab: "login" | "register") => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        className="bg-card border-border text-card-foreground max-w-[450px] p-6 sm:p-8 rounded-none [&>button]:right-6 [&>button]:top-6 gap-0 max-h-[90vh] overflow-y-auto"
      >
        <div className="mb-6 flex flex-col items-center text-center gap-4">
          <Image src="/bersus.svg" alt="Bersus Logo" width={110} height={40} className="w-[110px] h-auto invert dark:invert-0" priority />
          <DialogTitle className="sr-only">
            {activeTab === "login" ? "Sign In to Bersus" : "Register Bersus Account"}
          </DialogTitle>

          {/* Mode Switcher Tabs */}
          <div className="flex w-full border-b border-border mt-2">
            <button
              type="button"
              onClick={() => handleTabSwitch("login")}
              className={cn(
                "flex-1 pb-3 text-xs font-bold uppercase tracking-[0.2em] transition-colors border-b-2 -mb-[1px]",
                activeTab === "login"
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch("register")}
              className={cn(
                "flex-1 pb-3 text-xs font-bold uppercase tracking-[0.2em] transition-colors border-b-2 -mb-[1px]",
                activeTab === "register"
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              Register
            </button>
          </div>
        </div>

        {activeTab === "login" ? (
          <LoginForm 
            layout="full"
            onSuccess={() => onOpenChange(false)}
            redirectTo={redirectTo}
          />
        ) : (
          <RegisterForm />
        )}
      </DialogContent>
    </Dialog>
  );
}
