"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function createCrew(formData: FormData) {
  const supabase = await createClient();

  const crew_id = String(formData.get("crew_id") || "").trim();
  if (!crew_id) {
    console.error("Validation Error: Crew ID is missing");
    return "Crew ID is required.";
  }
  const name = String(formData.get("name") || "").trim();
  if (!name) {
    console.error("Validation Error: Crew name is missing");
    return "Crew name is required.";
  }

  const aliasesRaw = String(formData.get("aliases") || "").trim();
  const aliases = aliasesRaw
    ? aliasesRaw
        .split(",")
        .map((alias) => alias.trim())
        .filter(Boolean)
    : null;

  const description = String(formData.get("description") || "").trim();
  const region = String(formData.get("region") || "").trim();
  const country = String(formData.get("country") || "").trim();
  const foundedYearRaw = String(formData.get("founded_year") || "").trim();
  const founded_year = foundedYearRaw ? Number(foundedYearRaw) : null;

  // NOTE: If you are using a <select> instead of a checkbox, change "on" to "true"
  const is_active =
    formData.get("is_active") === "on" || formData.get("is_active") === "true";

  const socialPlatforms = formData
    .getAll("social_platform")
    .map((value) => String(value || "").trim());
  const socialUrls = formData
    .getAll("social_url")
    .map((value) => String(value || "").trim());

  const logoFile = formData.get("logo") as File | null;

  let logo_url: string | null = null;

  // 1. UPLOAD LOGO CHECK
  if (logoFile && logoFile.size > 0) {
    console.log("Attempting to upload logo...");
    const fileExt = logoFile.name.split(".").pop()?.toLowerCase() || "png";
    const filePath = `crews/${crypto.randomUUID()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, logoFile, {
        contentType: logoFile.type || "image/png",
        upsert: false,
      });

    if (uploadError) {
      console.error("🚨 STORAGE UPLOAD FAILED:", uploadError.message);
      return `Logo upload failed: ${uploadError.message}`;
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);

    logo_url = publicUrlData.publicUrl;
    console.log("Logo uploaded successfully:", logo_url);
  }

  // 2. CREW INSERT CHECK
  console.log("Attempting to insert crew into database...");
  const { data: createdCrew, error: crewInsertError } = await supabase
    .from("crews")
    .insert([
      {
        id: crew_id,
        name,
        aliases,
        logo_url,
        description: description || null,
        region: region || null,
        country: country || null,
        founded_year,
        is_active,
      },
    ])
    .select("id")
    .single();

  if (crewInsertError || !createdCrew) {
    console.error(
      "🚨 CREW INSERT FAILED:",
      crewInsertError?.message || crewInsertError,
    );
    return `Crew insert failed: ${crewInsertError?.message || "Unknown error"}`;
  }

  console.log("Crew inserted successfully with ID:", createdCrew.id);

  // 3. SOCIALS INSERT CHECK
  const socialsToInsert = socialPlatforms
    .map((platform, index) => ({
      platform: platform,
      url: socialUrls[index] || "",
    }))
    .filter((social) => social.platform && social.url)
    .map((social) => ({
      crew_id: createdCrew.id,
      platform: social.platform,
      url: social.url,
    }));

  if (socialsToInsert.length > 0) {
    console.log("Attempting to insert socials...");
    const { error: socialsInsertError } = await supabase
      .from("crew_socials")
      .insert(socialsToInsert);

    if (socialsInsertError) {
      console.error("🚨 SOCIALS INSERT FAILED:", socialsInsertError.message);
      return `Socials insert failed: ${socialsInsertError.message}`;
    }
    console.log("Socials inserted successfully.");
  }

  // If everything passed, redirect!
  console.log("All data saved! Redirecting to /admin/crews...");
  redirect("/admin/crews");
}
