"use client";

import { useState } from "react";
import { Button } from "./ui/button";
import { AuthModal } from "./auth-modal";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LoginForm } from "./login-form";

export function AuthModalTrigger() {
  const [isSignUpOpen, setIsSignUpOpen] = useState(false);
  const [isSignInOpen, setIsSignInOpen] = useState(false);

  return (
    <>
      <div className="flex gap-2">
        <Popover open={isSignInOpen} onOpenChange={setIsSignInOpen}>
          <PopoverTrigger asChild>
            <Button size="sm" variant={"outline"} className="rounded-none font-bold uppercase tracking-widest text-[10px]">
              Sign in
            </Button>
          </PopoverTrigger>
          <PopoverContent 
            align="end"
            sideOffset={12}
            className="w-[90vw] sm:w-[480px] p-3.5 bg-neutral-950 border border-neutral-800 text-white rounded-none shadow-2xl"
          >
            <LoginForm />
          </PopoverContent>
        </Popover>
        <Button size="sm" variant={"default"} onClick={() => setIsSignUpOpen(true)} className="rounded-none font-bold uppercase tracking-widest text-[10px]">
          Sign up
        </Button>
      </div>
      <AuthModal 
        isOpen={isSignUpOpen} 
        onOpenChange={setIsSignUpOpen} 
      />
    </>
  );
}
