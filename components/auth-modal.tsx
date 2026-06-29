"use client";

import {
  Dialog,
  DialogContent,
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
        <div className="flex flex-col items-center mb-6">
          <div className="bg-neutral-900 border border-neutral-800 rounded-full p-4 mb-5">
            <UserPlus className="w-6 h-6 text-neutral-400" strokeWidth={1.5} />
          </div>
          <h2 className="text-2xl font-black tracking-tighter text-white text-center uppercase">
            Create Account
          </h2>
          <p className="text-sm text-neutral-400 text-center mt-2">
            Join Rap Battle Archives to start rating matches.
          </p>
        </div>
        
        <SignUpForm />
      </DialogContent>
    </Dialog>
  );
}
