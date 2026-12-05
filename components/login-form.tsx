"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { GoogleIcon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";
import { dispatchAuthUpdated } from "@/lib/auth/events";

interface LoginFormProps extends React.ComponentPropsWithoutRef<"div"> {
  onSuccess?: () => void;
  redirectTo?: string;
  layout?: "compact" | "full";
}

export function LoginForm({
  className,
  onSuccess,
  redirectTo,
  layout = "full",
  ...props
}: LoginFormProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const router = useRouter();

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const currentPath = typeof window !== "undefined" ? window.location.pathname : "/";
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo || currentPath)}`,
        },
      });
      if (error) throw error;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to sign in with Google");
      setIsLoading(false);
    }
  };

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
        throw new Error(data.error || "Invalid credentials");
      }

      const supabase = createClient();
      if (data.session?.access_token && data.session?.refresh_token) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
        if (sessionError) {
          console.warn("Failed to sync browser auth session:", sessionError.message);
        }
      }

      const signedInEmail = data.session?.user?.email ?? null;
      if (signedInEmail) {
        dispatchAuthUpdated({
          email: signedInEmail,
          profile: data.profile ?? null,
        });
      }

      if (onSuccess) {
        onSuccess();
      }

      if (redirectTo) {
        router.push(redirectTo);
      } else if (!onSuccess) {
        router.push("/");
      }

      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  if (layout === "compact") {
    return (
      <div className={cn("flex flex-col gap-2.5 w-full text-foreground", className)} {...props}>
        <form onSubmit={handleLogin} className="flex flex-col gap-2.5 w-full">
          <div className="flex flex-col sm:flex-row gap-2.5 items-end w-full">
            <div className="grid gap-1 w-full sm:flex-1">
              <Label htmlFor="username-compact" className="text-[9px] font-bold tracking-[0.15em] uppercase text-muted-foreground">Username or Email</Label>
              <Input
                id="username-compact"
                name="username"
                autoComplete="username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="bg-background border border-input text-foreground rounded-none h-8 px-2.5 text-[11px] focus-visible:ring-1 focus-visible:ring-ring transition-colors w-full"
              />
            </div>
            
            <div className="grid gap-1 w-full sm:flex-1">
              <div className="flex items-center justify-between">
                <Label htmlFor="password-compact" className="text-[9px] font-bold tracking-[0.15em] uppercase text-muted-foreground">Password</Label>
                <Link
                  href="/auth/forgot-password"
                  className="text-[9px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  Forgotten?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password-compact"
                  name="password"
                  autoComplete="current-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-background border border-input text-foreground rounded-none h-8 px-2.5 pr-8 text-[11px] focus-visible:ring-1 focus-visible:ring-ring transition-colors w-full"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <Button 
              type="submit" 
              disabled={isLoading}
              className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-none h-8 text-[9px] tracking-widest uppercase font-bold transition-colors px-5 w-full sm:w-auto shrink-0"
            >
              {isLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : "Sign In"}
            </Button>
          </div>
        </form>
        
        {error && (
          <div className="flex items-center w-full border-t border-border pt-2 mt-0.5">
            <p className="text-[10px] text-destructive font-medium">{error}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-6 w-full text-foreground", className)} {...props}>
      <Button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={isLoading}
        className="w-full bg-card border border-border hover:bg-accent hover:text-accent-foreground text-foreground rounded-none h-12 text-xs tracking-widest uppercase font-bold transition-all flex items-center justify-center gap-3"
      >
        <GoogleIcon size={18} />
        Continue with Google
      </Button>

      <div className="relative -my-1">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-[9px] uppercase tracking-widest">
          <span className="bg-card px-3 text-muted-foreground font-bold">Or sign in with</span>
        </div>
      </div>

      <form onSubmit={handleLogin} className="flex flex-col gap-5">
        <div className="grid gap-2">
          <Label htmlFor="username" className="text-[10px] font-bold tracking-[0.15em] uppercase text-muted-foreground">
            Username or Email
          </Label>
          <Input
            id="username"
            name="username"
            autoComplete="username"
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="handle or name@example.com"
            className="bg-background border border-input text-foreground rounded-none h-12 px-4 focus-visible:ring-1 focus-visible:ring-ring transition-colors"
          />
        </div>

        <div className="grid gap-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-[10px] font-bold tracking-[0.15em] uppercase text-muted-foreground">
              Password
            </Label>
            <Link
              href="/auth/forgot-password"
              className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              name="password"
              autoComplete="current-password"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-background border border-input text-foreground rounded-none h-12 px-4 pr-10 focus-visible:ring-1 focus-visible:ring-ring transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-none">
            <p className="text-xs text-destructive font-medium">{error}</p>
          </div>
        )}

        <Button 
          type="submit" 
          disabled={isLoading}
          className="w-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 rounded-none h-12 text-xs tracking-widest uppercase font-bold transition-colors px-6 mt-2"
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Signing In...
            </span>
          ) : (
            "Sign In"
          )}
        </Button>
      </form>
    </div>
  );
}
