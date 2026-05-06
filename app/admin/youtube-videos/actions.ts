"use server";

import { createClient } from "@/lib/supabase/server";

type VideoActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

export async function createYoutubeVideoAction(formData: FormData): Promise<VideoActionResult> {
  const supabase = await createClient();

  const youtube_id = String(formData.get("youtube_id") || "").trim();
  const youtube_title = String(formData.get("youtube_title") || "").trim();
  const duration_seconds = Number(formData.get("duration_seconds")) || null;
  const view_count = Number(formData.get("view_count")) || 0;
  const published_at = String(formData.get("published_at") || "").trim() || null;

  if (!youtube_id) return { ok: false, error: "YouTube ID is required." };
  if (!youtube_title) return { ok: false, error: "Title is required." };

  const payload = {
    youtube_id,
    youtube_title,
    duration_seconds,
    view_count,
    published_at,
  };

  const { data, error } = await supabase
    .from("youtube_videos")
    .insert([payload])
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

export async function updateYoutubeVideoAction(formData: FormData): Promise<VideoActionResult> {
  const supabase = await createClient();

  const id = String(formData.get("id") || "").trim();
  const youtube_id = String(formData.get("youtube_id") || "").trim();
  const youtube_title = String(formData.get("youtube_title") || "").trim();
  const duration_seconds = Number(formData.get("duration_seconds")) || null;
  const view_count = Number(formData.get("view_count")) || 0;
  const published_at = String(formData.get("published_at") || "").trim() || null;

  if (!id) return { ok: false, error: "ID is required." };
  if (!youtube_id) return { ok: false, error: "YouTube ID is required." };
  if (!youtube_title) return { ok: false, error: "Title is required." };

  const payload = {
    youtube_id,
    youtube_title,
    duration_seconds,
    view_count,
    published_at,
  };

  const { error } = await supabase
    .from("youtube_videos")
    .update(payload)
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  return { ok: true, id };
}

export async function deleteYoutubeVideoAction(id: string): Promise<VideoActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("youtube_videos")
    .delete()
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
