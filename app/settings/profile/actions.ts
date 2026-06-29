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

export async function updateEmail(password: string, newEmail: string) {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !user.email) {
    return { error: "Unauthorized" };
  }

  // Attempt re-auth
  const { error: authError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password,
  });

  if (authError) {
    return { error: "Incorrect password" };
  }

  // Update email
  const { error: updateError } = await supabase.auth.updateUser(
    { email: newEmail }
  );

  if (updateError) {
    return { error: updateError.message };
  }
  
  return { success: true };
}
