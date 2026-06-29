"use client";

import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";

interface LoginFormProps extends React.ComponentPropsWithoutRef<"div"> {
}

export function LoginForm({
  className,
  ...props
}: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isUnconfirmed, setIsUnconfirmed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);

  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);
    setIsUnconfirmed(false);
    setResendSuccess(false);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        if (error.message.toLowerCase().includes("email not confirmed")) {
          setIsUnconfirmed(true);
        }
        throw error;
      }
      // Redirect to admin dashboard
      router.push("/admin/organizations");

    } catch (error: any) {
      setError(error.message || "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    const supabase = createClient();
    setIsResending(true);
    setResendSuccess(false);
    setError(null);

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/admin/organizations`
        }
      });
      
      if (error) throw error;
      setResendSuccess(true);
    } catch (error: any) {
      setError(error.message || "Failed to resend email");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-4 w-full text-white", className)} {...props}>
      <form onSubmit={handleLogin} className="flex flex-col sm:flex-row gap-4 items-end w-full">
        <div className="grid gap-2 w-full sm:flex-1">
          <Label htmlFor="email" className="text-[10px] font-bold tracking-[0.15em] uppercase text-neutral-500">Email address</Label>
          <Input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="bg-black border border-neutral-800 text-white rounded-none h-10 px-3 focus-visible:ring-1 focus-visible:ring-neutral-700 transition-colors w-full"
          />
        </div>
        <div className="grid gap-2 w-full sm:flex-1 relative">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-[10px] font-bold tracking-[0.15em] uppercase text-neutral-500">Password</Label>
            <Link
              href="/auth/forgot-password"
              className="text-[10px] tracking-wider text-neutral-500 hover:text-white transition-colors"
            >
              FORGOTTEN?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-black border border-neutral-800 text-white rounded-none h-10 px-3 pr-10 focus-visible:ring-1 focus-visible:ring-neutral-700 transition-colors w-full"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white transition-colors"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        
        <Button 
          type="submit" 
          disabled={isLoading || isResending}
          className="bg-white text-black hover:bg-neutral-200 rounded-none h-10 text-[10px] tracking-widest uppercase font-bold transition-colors px-6 w-full sm:w-auto"
        >
          {isLoading ? "Wait..." : "Sign In"}
        </Button>
      </form>
      
      {/* Error and Resend UI */}
      {(error || resendSuccess) && (
        <div className="flex flex-col sm:flex-row items-center gap-4 justify-between w-full border-t border-neutral-800 pt-4 mt-2">
          {error && <p className="text-xs text-neutral-400 font-medium">{error}</p>}
          {resendSuccess && <p className="text-xs text-green-500 font-medium">Verification email sent! Please check your inbox.</p>}
          
          {isUnconfirmed && !resendSuccess && (
            <Button
              type="button"
              onClick={handleResend}
              disabled={isResending}
              className="bg-transparent border border-white text-white hover:bg-white hover:text-black rounded-none h-8 text-[10px] tracking-widest uppercase font-bold transition-colors px-4 w-full sm:w-auto"
            >
              {isResending ? "Sending..." : "Resend Email"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
