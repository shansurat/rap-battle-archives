"use client";

import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { useState } from "react";
import { CheckSquare } from "@/components/ui/icons";

export function ForgotPasswordForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/update-password`,
      });
      if (error) throw error;
      setSuccess(true);
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className={cn("flex flex-col items-center justify-center gap-4 text-center py-8 text-white", className)} {...props}>
        <CheckSquare className="h-12 w-12 text-green-500" />
        <h2 className="text-2xl font-black uppercase tracking-tighter">Check Your Email</h2>
        <p className="text-sm text-neutral-400">
          If you registered using your email and password, you will receive
          a password reset email.
        </p>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-6 w-full max-w-sm mx-auto text-white", className)} {...props}>
      <div className="flex flex-col space-y-2">
        <h1 className="text-2xl font-black uppercase tracking-tighter text-white">Reset Password</h1>
        <p className="text-sm text-neutral-400">
          Type in your email and we&apos;ll send you a link to reset your password.
        </p>
      </div>
      <form onSubmit={handleForgotPassword}>
        <div className="flex flex-col gap-5">
          <div className="grid gap-2">
            <Label htmlFor="email" className="text-[10px] font-bold tracking-[0.15em] uppercase text-neutral-500">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="m@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-black border border-neutral-800 text-white rounded-none h-12 px-4 focus-visible:ring-0 focus-visible:border-neutral-600 transition-colors"
            />
          </div>
          {error && <p className="text-sm text-neutral-400 font-medium">{error}</p>}
          <Button 
            type="submit" 
            className="w-full bg-white text-black hover:bg-neutral-200 rounded-none h-12 text-xs tracking-widest uppercase font-bold transition-colors" 
            disabled={isLoading}
          >
            {isLoading ? "Sending..." : "Send reset email"}
          </Button>
        </div>
        <div className="mt-6 text-center text-xs">
          <span className="text-neutral-500">Already have an account? </span>
          <Link
            href="/emcees"
            className="text-neutral-400 hover:text-white transition-colors underline-offset-4 hover:underline"
          >
            Return to Home
          </Link>
        </div>
      </form>
    </div>
  );
}
