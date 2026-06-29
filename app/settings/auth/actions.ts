"use server";

import { createClient } from "@/lib/supabase/server";

export async function updatePasswordAction(currentPassword: string, newPassword: string) {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !user.email) {
    return { error: "Unauthorized" };
  }

  // Update to new password using Supabase's secure password change
  const { error: updateError } = await supabase.auth.updateUser({
    password: newPassword,
    // @ts-ignore - Some versions of supabase-js types might not have this yet
    current_password: currentPassword,
  });

  if (updateError) {
    return { error: updateError.message };
  }
  
  return { success: true };
}
