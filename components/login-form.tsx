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
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "An error occurred");
      }

      // The server-side route already set the session cookies.
      // Refresh the client-side auth state by refreshing the page.
      router.refresh();
      window.location.href = "/emcees";

    } catch (error: any) {
      setError(error.message || "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-2.5 w-full text-white", className)} {...props}>
      <form onSubmit={handleLogin} className="flex flex-col gap-2.5 w-full">
        {/* Horizontal input row */}
        <div className="flex flex-col sm:flex-row gap-2.5 items-end w-full">
          <div className="grid gap-1 w-full sm:flex-1">
            <Label htmlFor="username" className="text-[9px] font-bold tracking-[0.15em] uppercase text-neutral-500">Username</Label>
            <Input
              id="username"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="bg-black border border-neutral-800 text-white rounded-none h-7 px-2 text-[11px] focus-visible:ring-1 focus-visible:ring-neutral-700 transition-colors w-full"
            />
          </div>
          
          <div className="grid gap-1 w-full sm:flex-1">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-[9px] font-bold tracking-[0.15em] uppercase text-neutral-500">Password</Label>
              <Link
                href="/auth/forgot-password"
                className="text-[9px] text-neutral-500 hover:text-white transition-colors"
              >
                Forgotten?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-black border border-neutral-800 text-white rounded-none h-7 px-2 pr-7 text-[11px] focus-visible:ring-1 focus-visible:ring-neutral-700 transition-colors w-full"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              </button>
            </div>
          </div>

          <label className="hidden sm:flex items-center gap-1.5 cursor-pointer group shrink-0 pb-1.5">
            <input type="checkbox" className="w-3 h-3 appearance-none border border-neutral-700 bg-black checked:bg-white checked:border-white transition-colors cursor-pointer" />
            <span className="text-[9px] text-neutral-500 group-hover:text-neutral-300 transition-colors select-none whitespace-nowrap">Remember me</span>
          </label>

          <Button 
            type="submit" 
            disabled={isLoading}
            className="bg-white text-black hover:bg-neutral-200 rounded-none h-7 text-[9px] tracking-widest uppercase font-bold transition-colors px-5 w-full sm:w-auto shrink-0"
          >
            {isLoading ? "..." : "Sign In"}
          </Button>
        </div>
      </form>
      
      {/* Error UI */}
      {error && (
        <div className="flex items-center w-full border-t border-neutral-800 pt-2.5 mt-0.5">
          <p className="text-[10px] text-neutral-400 font-medium">{error}</p>
        </div>
      )}
    </div>
  );
}
