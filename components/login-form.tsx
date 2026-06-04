"use client";

import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";

interface LoginFormProps extends React.ComponentPropsWithoutRef<"div"> {
  onSwitch?: () => void;
}

export function LoginForm({
  className,
  onSwitch,
  ...props
}: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      // Redirect to admin dashboard
      router.push("/admin/organizations");

    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6 w-full text-white", className)} {...props}>
      <div className="flex flex-col space-y-1">
        <h1 className="text-lg font-bold tracking-widest uppercase text-white/90">
          Sign In
        </h1>
      </div>
      <form onSubmit={handleLogin}>
        <div className="flex flex-col gap-5">
          <div className="grid gap-2">
            <Label htmlFor="email" className="font-bold text-sm text-white/90">Email address</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-[#dce3ec] border-none text-black rounded-sm h-10 px-3 focus-visible:ring-2 focus-visible:ring-red-500"
            />
          </div>
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="font-bold text-sm text-white/90">Password</Label>
              <Link
                href="/auth/forgot-password"
                className="text-xs text-white/60 hover:text-white transition-colors"
              >
                Forgot?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-[#dce3ec] border-none text-black rounded-sm h-10 px-3 focus-visible:ring-2 focus-visible:ring-red-500"
            />
          </div>
          
          {error && <p className="text-sm text-red-400 font-medium">{error}</p>}
          
          <div className="flex items-center gap-4 mt-2">
            <Button 
              type="submit" 
              disabled={isLoading}
              className="bg-red-600 hover:bg-red-700 text-white font-bold tracking-widest uppercase rounded-sm px-6"
            >
              {isLoading ? "Wait..." : "Sign In"}
            </Button>
            {onSwitch && (
              <button 
                type="button" 
                onClick={onSwitch}
                className="text-sm text-white/60 hover:text-white transition-colors underline-offset-4 hover:underline"
              >
                Don&apos;t have an account? Sign up
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

