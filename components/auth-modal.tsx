"use client";

import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { LoginForm } from "./login-form";
import { SignUpForm } from "./sign-up-form";

interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  activeTab: "login" | "sign-up";
  onTabChange: (tab: "login" | "sign-up") => void;
}

export function AuthModal({ isOpen, onOpenChange, activeTab, onTabChange }: AuthModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px] p-8 bg-[#445566] border-none text-white shadow-2xl">
        {activeTab === "login" ? (
          <LoginForm onSwitch={() => onTabChange("sign-up")} />
        ) : (
          <SignUpForm onSwitch={() => onTabChange("login")} />
        )}
      </DialogContent>
    </Dialog>
  );
}
