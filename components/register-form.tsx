"use client";

import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState, useEffect } from "react";
import { CheckSquare, GoogleIcon } from "@/components/ui/icons";
import { Checkbox } from "@/components/ui/checkbox";
import { Eye, EyeOff, Loader2, Check, X } from "lucide-react";
import { validateUsername } from "@/lib/utils/username";

interface RegisterFormProps extends React.ComponentPropsWithoutRef<"div"> {}

export function RegisterForm({ className, ...props }: RegisterFormProps) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showRepeatPassword, setShowRepeatPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Username validation state
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [isUsernameAvailable, setIsUsernameAvailable] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    if (!username) {
      setUsernameError(null);
      setIsUsernameAvailable(false);
      setIsCheckingUsername(false);
      return;
    }

    // Validate Instagram-style constraints immediately
    const validation = validateUsername(username);
    if (!validation.isValid) {
      setUsernameError(validation.error);
      setIsUsernameAvailable(false);
      setIsCheckingUsername(false);
      return;
    }

    setUsernameError(null);
    setIsCheckingUsername(true);
    setIsUsernameAvailable(false);

    const checkUsername = async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("profiles")
          .select("username")
          .eq("username", username)
          .maybeSingle();

        if (isCancelled) return;

        if (error) {
          setUsernameError("Error checking username availability.");
          setIsUsernameAvailable(false);
        } else if (data) {
          setUsernameError("This username is already taken.");
          setIsUsernameAvailable(false);
        } else {
          setUsernameError(null);
          setIsUsernameAvailable(true);
        }
      } catch (err: unknown) {
        if (!isCancelled) {
          setUsernameError("Network error. Please try again.");
          setIsUsernameAvailable(false);
        }
      } finally {
        if (!isCancelled) {
          setIsCheckingUsername(false);
        }
      }
    };

    const debounceTimer = setTimeout(() => {
      checkUsername();
    }, 400);

    return () => {
      isCancelled = true;
      clearTimeout(debounceTimer);
    };
  }, [username]);

  // Derived validation states
  const isUsernameValid = isUsernameAvailable && !usernameError && !isCheckingUsername;
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const isPasswordValid = password.length >= 6;
  const isRepeatPasswordValid = password === repeatPassword && repeatPassword.length > 0;
  const isTermsAccepted = acceptedTerms && acceptedPrivacy;
  
  const isFormValid = isUsernameValid && isEmailValid && isPasswordValid && isRepeatPasswordValid && isTermsAccepted;

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const currentPath = typeof window !== "undefined" ? window.location.pathname : "/";
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(currentPath)}`,
        },
      });
      if (error) throw error;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to sign in with Google");
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    if (usernameError || !isUsernameAvailable) {
      setError("Please choose a valid and available username.");
      setIsLoading(false);
      return;
    }

    if (password !== repeatPassword) {
      setError("Passwords do not match");
      setIsLoading(false);
      return;
    }
    
    if (!acceptedTerms || !acceptedPrivacy) {
      setError("You must accept the Terms of Use and Privacy Policy");
      setIsLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/settings`,
          data: {
            username: username,
          },
        },
      });
      if (error) throw error;
      
      // Supabase "Email Enumeration Protection" fake success check
      if (data.user && data.user.identities && data.user.identities.length === 0) {
        setError("This email is already registered. Please sign in instead.");
        setIsLoading(false);
        return;
      }
      
      setIsSuccess(true);
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className={cn("flex flex-col items-center justify-center gap-4 text-center py-8 text-white", className)} {...props}>
        <CheckSquare className="h-12 w-12 text-green-500" />
        <h2 className="text-2xl font-bold tracking-tight">Check your email</h2>
        <p className="text-sm text-white/70">
          We sent you a confirmation link. Please check your email to continue.
        </p>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-6 w-full text-white", className)} {...props}>
      <Button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={isLoading}
        className="w-full bg-black border border-neutral-800 hover:bg-neutral-900 hover:border-neutral-700 text-white rounded-none h-12 text-xs tracking-widest uppercase font-bold transition-all flex items-center justify-center gap-3"
      >
        <GoogleIcon size={18} />
        Continue with Google
      </Button>

      <div className="relative -my-1">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-neutral-800" />
        </div>
        <div className="relative flex justify-center text-[9px] uppercase tracking-widest">
          <span className="bg-neutral-950 px-3 text-neutral-500 font-bold">Or register with</span>
        </div>
      </div>

      <form onSubmit={handleRegister}>
        <div className="flex flex-col gap-5">
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Label htmlFor="username" className="text-[10px] font-bold tracking-[0.15em] uppercase text-neutral-500">Username</Label>
                <span className={cn("text-[9px] font-mono", username.length > 30 ? "text-red-400 font-bold" : "text-neutral-600")}>
                  {username.length}/30
                </span>
              </div>
              {username && (
                <div className="flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase">
                  {isCheckingUsername ? (
                    <span className="text-neutral-500 flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> Checking...</span>
                  ) : usernameError ? (
                    <span className="text-red-500 flex items-center gap-1"><X className="h-3 w-3" /> {usernameError === "This username is already taken." ? "Taken" : "Invalid"}</span>
                  ) : isUsernameAvailable ? (
                    <span className="text-green-500 flex items-center gap-1"><Check className="h-3 w-3" /> Available</span>
                  ) : null}
                </div>
              )}
            </div>
            <Input
              id="username"
              name="username"
              autoComplete="username"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              className={cn(
                "bg-black border border-neutral-800 text-white rounded-none h-12 px-4 focus-visible:ring-0 focus-visible:border-neutral-600 transition-colors",
                usernameError && "border-red-500/50 focus-visible:border-red-500",
                isUsernameAvailable && "border-green-500/50 focus-visible:border-green-500"
              )}
            />
            {usernameError && usernameError !== "This username is already taken." && (
              <p className="text-[10px] text-red-400 mt-1">{usernameError}</p>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email" className="text-[10px] font-bold tracking-[0.15em] uppercase text-neutral-500">Email address</Label>
            <Input
              id="email"
              name="email"
              autoComplete="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={cn(
                "bg-black border border-neutral-800 text-white rounded-none h-12 px-4 focus-visible:ring-0 focus-visible:border-neutral-600 transition-colors",
                email && !isEmailValid && "border-red-500/50 focus-visible:border-red-500"
              )}
            />
            {email && !isEmailValid && (
              <p className="text-[10px] text-red-400 mt-1">Invalid email format.</p>
            )}
          </div>
          <div className="grid gap-2">
            <div className="flex items-center">
              <Label htmlFor="password" className="text-[10px] font-bold tracking-[0.15em] uppercase text-neutral-500">Password</Label>
            </div>
            <div className="relative">
              <Input
                id="password"
                name="password"
                autoComplete="new-password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={cn(
                  "bg-black border border-neutral-800 text-white rounded-none h-12 px-4 pr-10 focus-visible:ring-0 focus-visible:border-neutral-600 transition-colors",
                  password && !isPasswordValid && "border-red-500/50 focus-visible:border-red-500"
                )}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {password && !isPasswordValid && (
              <p className="text-[10px] text-red-400 mt-1">Password must be at least 6 characters.</p>
            )}
          </div>
          <div className="grid gap-2">
            <div className="flex items-center">
              <Label htmlFor="repeat-password" className="text-[10px] font-bold tracking-[0.15em] uppercase text-neutral-500">Repeat Password</Label>
            </div>
            <div className="relative">
              <Input
                id="repeat-password"
                name="repeatPassword"
                autoComplete="new-password"
                type={showRepeatPassword ? "text" : "password"}
                required
                value={repeatPassword}
                onChange={(e) => setRepeatPassword(e.target.value)}
                className={cn(
                  "bg-black border border-neutral-800 text-white rounded-none h-12 px-4 pr-10 focus-visible:ring-0 focus-visible:border-neutral-600 transition-colors",
                  repeatPassword && !isRepeatPasswordValid && "border-red-500/50 focus-visible:border-red-500"
                )}
              />
              <button
                type="button"
                onClick={() => setShowRepeatPassword(!showRepeatPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white transition-colors"
              >
                {showRepeatPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {repeatPassword && !isRepeatPasswordValid && (
              <p className="text-[10px] text-red-400 mt-1">Passwords do not match.</p>
            )}
          </div>
          
          <div className="flex flex-col gap-3 mt-2">
            <div className="flex items-start gap-2.5">
              <Checkbox 
                id="terms" 
                checked={acceptedTerms}
                onCheckedChange={(checked) => setAcceptedTerms(checked as boolean)}
                className="shrink-0 mt-0.5 rounded-none border-neutral-700 bg-black data-[state=checked]:bg-white data-[state=checked]:text-black data-[state=checked]:border-white"
              />
              <Label 
                htmlFor="terms" 
                className="block text-xs text-neutral-400 leading-normal font-normal cursor-pointer select-none"
              >
                I&apos;m at least 16 years old and accept the <span className="font-bold text-white">Terms of Use</span>.
              </Label>
            </div>
            <div className="flex items-start gap-2.5">
              <Checkbox 
                id="privacy" 
                checked={acceptedPrivacy}
                onCheckedChange={(checked) => setAcceptedPrivacy(checked as boolean)}
                className="shrink-0 mt-0.5 rounded-none border-neutral-700 bg-black data-[state=checked]:bg-white data-[state=checked]:text-black data-[state=checked]:border-white"
              />
              <Label 
                htmlFor="privacy" 
                className="block text-xs text-neutral-400 leading-normal font-normal cursor-pointer select-none"
              >
                I accept the <span className="font-bold text-white">Privacy Policy</span> and consent to the processing of my personal information in accordance with it.
              </Label>
            </div>
          </div>

          {error && <p className="text-sm text-neutral-400 font-medium">{error}</p>}
          
          <div className="flex items-center gap-4 mt-2">
            <Button 
              type="submit" 
              disabled={isLoading || !isFormValid || isCheckingUsername}
              className="w-full bg-white text-black hover:bg-neutral-200 disabled:opacity-50 disabled:cursor-not-allowed rounded-none h-12 text-xs tracking-widest uppercase font-bold transition-colors px-6"
            >
              {isLoading ? "Wait..." : "Register"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
