"use client";
import Image from "next/image";

import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { LoginForm } from "./login-form";
import { SignUpForm } from "./sign-up-form";

import { UserPlus } from "lucide-react";

interface AuthModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AuthModal({ isOpen, onOpenChange }: AuthModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent 
        className="bg-neutral-950 border-neutral-800 text-white max-w-[450px] p-8 rounded-none [&>button]:right-6 [&>button]:top-6 data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-1/2 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-1/2 data-[state=open]:zoom-in-[105%] data-[state=closed]:zoom-out-[105%] data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 transition-all duration-200 ease-out gap-0"
      >
        <div className="mb-6 flex flex-col items-center text-center gap-5">
          <Image src="/rba.svg" alt="RBA Logo" width={110} height={40} className="w-[110px] h-auto" priority />
          <DialogTitle className="text-sm font-medium tracking-widest text-neutral-400 uppercase">
            Join Rap Battle Archives
          </DialogTitle>
        </div>
        
        <SignUpForm />
      </DialogContent>
    </Dialog>
  );
}
