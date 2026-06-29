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

export async function uploadAvatarAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const file = formData.get("file") as File;
  if (!file) return { error: "No file provided" };

  // 1. cleanup
  const { data: oldFiles } = await supabase.storage.from("avatars").list(user.id);
  if (oldFiles && oldFiles.length > 0) {
    const filesToRemove = oldFiles.map((x) => `${user.id}/${x.name}`);
    await supabase.storage.from("avatars").remove(filesToRemove);
  }

  // 2. upload
  const fileExt = file.name.split('.').pop() || 'webp';
  const fileName = `${user.id}/avatar_${Date.now()}.${fileExt}`;
  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(fileName, file, { upsert: true });

  if (uploadError) return { error: uploadError.message };

  // 3. get public url
  const { data: { publicUrl } } = supabase.storage
    .from("avatars")
    .getPublicUrl(fileName);

  // 4. update profile
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: publicUrl })
    .eq("id", user.id);

  if (updateError) return { error: updateError.message };

  return { publicUrl };
}

export async function removeAvatarAction() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  // 1. cleanup
  const { data: oldFiles } = await supabase.storage.from("avatars").list(user.id);
  if (oldFiles && oldFiles.length > 0) {
    const filesToRemove = oldFiles.map((x) => `${user.id}/${x.name}`);
    await supabase.storage.from("avatars").remove(filesToRemove);
  }

  // 2. update profile
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: null })
    .eq("id", user.id);

  if (updateError) return { error: updateError.message };

  return { success: true };
}
