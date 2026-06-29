"use client";

import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function UpdatePasswordForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      router.push("/settings");
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6 w-full max-w-sm mx-auto text-white", className)} {...props}>
      <div className="flex flex-col space-y-2">
        <h1 className="text-2xl font-black uppercase tracking-tighter text-white">Reset Password</h1>
        <p className="text-sm text-neutral-400">
          Please enter your new password below.
        </p>
      </div>
      <form onSubmit={handleUpdatePassword}>
        <div className="flex flex-col gap-5">
          <div className="grid gap-2">
            <Label htmlFor="password" className="text-[10px] font-bold tracking-[0.15em] uppercase text-neutral-500">New Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-black border border-neutral-800 text-white rounded-none h-12 px-4 focus-visible:ring-0 focus-visible:border-neutral-600 transition-colors"
            />
          </div>
          {error && <p className="text-sm text-neutral-400 font-medium">{error}</p>}
          <Button 
            type="submit" 
            className="w-full bg-white text-black hover:bg-neutral-200 rounded-none h-12 text-xs tracking-widest uppercase font-bold transition-colors" 
            disabled={isLoading}
          >
            {isLoading ? "Saving..." : "Save new password"}
          </Button>
        </div>
      </form>
    </div>
  );
}
