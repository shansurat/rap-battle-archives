"use client";

import { useState } from "react";
import { Button } from "./ui/button";
import { AuthModal } from "./auth-modal";

export function AuthModalTrigger() {
  const [isOpen, setIsOpen] = useState(false);
  const [defaultTab, setDefaultTab] = useState<"login" | "register">("login");

  const openAuth = (tab: "login" | "register") => {
    setDefaultTab(tab);
    setIsOpen(true);
  };

  return (
    <>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => openAuth("login")}
          className="rounded-none font-bold uppercase tracking-widest text-[10px]"
        >
          Sign in
        </Button>
        <Button
          size="sm"
          variant="default"
          onClick={() => openAuth("register")}
          className="rounded-none font-bold uppercase tracking-widest text-[10px]"
        >
          Register
        </Button>
      </div>
      <AuthModal 
        isOpen={isOpen} 
        onOpenChange={setIsOpen}
        defaultTab={defaultTab}
      />
    </>
  );
}
