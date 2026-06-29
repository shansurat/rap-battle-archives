"use client";

import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { CheckSquare } from "@/components/ui/icons";
import { Checkbox } from "@/components/ui/checkbox";
import { Eye, EyeOff } from "lucide-react";

interface SignUpFormProps extends React.ComponentPropsWithoutRef<"div"> {
}

export function SignUpForm({
  className,
  ...props
}: SignUpFormProps) {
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

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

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
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/settings`,
        },
      });
      if (error) throw error;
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
      <form onSubmit={handleSignUp}>
        <div className="flex flex-col gap-5">
          <div className="grid gap-2">
            <Label htmlFor="email" className="text-[10px] font-bold tracking-[0.15em] uppercase text-neutral-500">Email address</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-black border border-neutral-800 text-white rounded-none h-12 px-4 focus-visible:ring-0 focus-visible:border-neutral-600 transition-colors"
            />
          </div>
          <div className="grid gap-2">
            <div className="flex items-center">
              <Label htmlFor="password" className="text-[10px] font-bold tracking-[0.15em] uppercase text-neutral-500">Password</Label>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-black border border-neutral-800 text-white rounded-none h-12 px-4 pr-10 focus-visible:ring-0 focus-visible:border-neutral-600 transition-colors"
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
          <div className="grid gap-2">
            <div className="flex items-center">
              <Label htmlFor="repeat-password" className="text-[10px] font-bold tracking-[0.15em] uppercase text-neutral-500">Repeat Password</Label>
            </div>
            <div className="relative">
              <Input
                id="repeat-password"
                type={showRepeatPassword ? "text" : "password"}
                required
                value={repeatPassword}
                onChange={(e) => setRepeatPassword(e.target.value)}
                className="bg-black border border-neutral-800 text-white rounded-none h-12 px-4 pr-10 focus-visible:ring-0 focus-visible:border-neutral-600 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowRepeatPassword(!showRepeatPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white transition-colors"
              >
                {showRepeatPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          
          <div className="flex flex-col gap-4 mt-2">
            <div className="flex items-start space-x-3">
              <Checkbox 
                id="terms" 
                checked={acceptedTerms}
                onCheckedChange={(checked) => setAcceptedTerms(checked as boolean)}
                className="mt-1 rounded-none border-neutral-700 bg-black data-[state=checked]:bg-white data-[state=checked]:text-black data-[state=checked]:border-white"
              />
              <Label 
                htmlFor="terms" 
                className="text-xs text-neutral-400 leading-snug font-normal cursor-pointer"
              >
                <span>I&apos;m at least 16 years old and accept the <span className="font-bold text-white">Terms of Use</span>.</span>
              </Label>
            </div>
            <div className="flex items-start space-x-3">
              <Checkbox 
                id="privacy" 
                checked={acceptedPrivacy}
                onCheckedChange={(checked) => setAcceptedPrivacy(checked as boolean)}
                className="mt-1 rounded-none border-neutral-700 bg-black data-[state=checked]:bg-white data-[state=checked]:text-black data-[state=checked]:border-white"
              />
              <Label 
                htmlFor="privacy" 
                className="text-xs text-neutral-400 leading-snug font-normal cursor-pointer"
              >
                <span>I accept the <span className="font-bold text-white">Privacy Policy</span> and consent to the processing of my personal information in accordance with it.</span>
              </Label>
            </div>
          </div>

          {error && <p className="text-sm text-neutral-400 font-medium">{error}</p>}
          
          <div className="flex items-center gap-4 mt-2">
            <Button 
              type="submit" 
              disabled={isLoading}
              className="w-full bg-white text-black hover:bg-neutral-200 rounded-none h-12 text-xs tracking-widest uppercase font-bold transition-colors px-6"
            >
              {isLoading ? "Wait..." : "Sign Up"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
