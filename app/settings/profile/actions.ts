"use server";

import { createClient } from "@/lib/supabase/server";

export async function updateProfile(userId: string, updates: any) {
  const supabase = await createClient();
  
  // Verify the session
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.id !== userId) {
    return { error: "Unauthorized" };
  }

  const { error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", userId);

  if (error) {
    console.error("Failed to update profile", error);
    return { error: error.message };
  }

  return { success: true };
}
