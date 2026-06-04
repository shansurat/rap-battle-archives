"use client";

import { useState } from "react";
import { Button } from "./ui/button";
import { AuthModal } from "./auth-modal";

export function AuthModalTrigger() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"login" | "sign-up">("login");

  const handleOpen = (tab: "login" | "sign-up") => {
    setActiveTab(tab);
    setIsOpen(true);
  };

  return (
    <>
      <div className="flex gap-2">
        <Button size="sm" variant={"outline"} onClick={() => handleOpen("login")}>
          Sign in
        </Button>
        <Button size="sm" variant={"default"} onClick={() => handleOpen("sign-up")}>
          Sign up
        </Button>
      </div>
      <AuthModal 
        isOpen={isOpen} 
        onOpenChange={setIsOpen} 
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />
    </>
  );
}
