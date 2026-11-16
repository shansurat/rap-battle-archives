"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LoginForm } from "./login-form";
import { RegisterForm } from "./register-form";
import { cn } from "@/lib/utils";

interface AuthPageContainerProps {
  mode: "login" | "register";
  redirectTo?: string;
}

export function AuthPageContainer({ mode, redirectTo }: AuthPageContainerProps) {
  const isLogin = mode === "login";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-center items-center p-4 relative selection:bg-muted selection:text-foreground">
      {/* Subtle Top Bar Back Link */}
      <div className="absolute top-6 left-6 z-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors opacity-80 hover:opacity-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </Link>
      </div>

      <div className="w-full max-w-[440px] bg-card border border-border p-6 sm:p-8 shadow-2xl flex flex-col gap-6 my-12">
        <div className="flex flex-col items-center text-center gap-4">
          <Link href="/" className="transition-opacity hover:opacity-90">
            <Image
              src="/bersus.svg"
              alt="Bersus Logo"
              width={120}
              height={44}
              className="w-[120px] h-auto invert dark:invert-0"
              priority
            />
          </Link>
          
          <div className="flex flex-col gap-1">
            <h1 className="text-sm font-bold tracking-[0.2em] text-foreground uppercase">
              {isLogin ? "Sign In" : "Register Account"}
            </h1>
            <p className="text-xs text-muted-foreground">
              {isLogin
                ? "Access your Bersus account and preferences"
                : "Create an account to join the battle rap archives"}
            </p>
          </div>

          {/* Mode Switcher Header */}
          <div className="flex w-full border-b border-border mt-2">
            <Link
              href={redirectTo ? `/login?next=${encodeURIComponent(redirectTo)}` : "/login"}
              className={cn(
                "flex-1 pb-3 text-center text-xs font-bold uppercase tracking-[0.2em] transition-colors border-b-2 -mb-[1px]",
                isLogin
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className={cn(
                "flex-1 pb-3 text-center text-xs font-bold uppercase tracking-[0.2em] transition-colors border-b-2 -mb-[1px]",
                !isLogin
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              Register
            </Link>
          </div>
        </div>

        {isLogin ? (
          <LoginForm layout="full" redirectTo={redirectTo} />
        ) : (
          <RegisterForm />
        )}

        <div className="text-center pt-4 border-t border-neutral-900">
          {isLogin ? (
            <p className="text-xs text-neutral-500">
              Don&apos;t have an account?{" "}
              <Link href="/register" className="text-white hover:underline font-medium">
                Register here
              </Link>
            </p>
          ) : (
            <p className="text-xs text-neutral-500">
              Already have an account?{" "}
              <Link href="/login" className="text-white hover:underline font-medium">
                Sign In
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
