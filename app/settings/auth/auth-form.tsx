"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const authFormSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type AuthFormValues = z.infer<typeof authFormSchema>;

export function AuthForm({ user }: { user: any }) {
  const [isPending, setIsPending] = useState(false);
  const supabase = createClient();
  const router = useRouter();

  const form = useForm<AuthFormValues>({
    resolver: zodResolver(authFormSchema),
    mode: "onChange",
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(data: AuthFormValues) {
    setIsPending(true);

    // 1. Verify current password
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: data.currentPassword,
    });

    if (authError) {
      toast.error("Authentication failed", { description: "Incorrect current password." });
      setIsPending(false);
      return;
    }

    // 2. Update to new password
    const { error: updateError } = await supabase.auth.updateUser({
      password: data.newPassword,
    });

    if (updateError) {
      toast.error("Failed to update password", { description: updateError.message });
      setIsPending(false);
      return;
    }

    toast.success("Password updated successfully");
    form.reset();
    setIsPending(false);
    router.refresh();
  }

  return (
    <div className="max-w-md w-full">
      <h2 className="text-xl text-neutral-300 font-sans mb-6">Change password</h2>
      
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="space-y-1.5">
          <Label className="text-neutral-300 text-sm">Current password</Label>
          <Input
            type="password"
            {...form.register("currentPassword")}
            className="h-12 md:h-10 rounded-none border-neutral-800 bg-neutral-900/50 text-white focus:border-neutral-600 transition-colors"
          />
          {form.formState.errors.currentPassword && (
            <p className="text-red-500 text-xs mt-1">{form.formState.errors.currentPassword.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label className="text-neutral-300 text-sm">New password</Label>
          <Input
            type="password"
            {...form.register("newPassword")}
            className="h-12 md:h-10 rounded-none border-neutral-800 bg-neutral-900/50 text-white focus:border-neutral-600 transition-colors"
          />
          {form.formState.errors.newPassword && (
            <p className="text-red-500 text-xs mt-1">{form.formState.errors.newPassword.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label className="text-neutral-300 text-sm">Confirm new password</Label>
          <Input
            type="password"
            {...form.register("confirmPassword")}
            className="h-12 md:h-10 rounded-none border-neutral-800 bg-neutral-900/50 text-white focus:border-neutral-600 transition-colors"
          />
          {form.formState.errors.confirmPassword && (
            <p className="text-red-500 text-xs mt-1">{form.formState.errors.confirmPassword.message}</p>
          )}
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            disabled={isPending || !form.formState.isValid}
            className="rounded-none font-semibold w-full md:w-auto h-12 md:h-10 bg-white text-black hover:bg-neutral-200"
          >
            {isPending ? "Changing..." : "Change"}
          </Button>
        </div>
      </form>
    </div>
  );
}
