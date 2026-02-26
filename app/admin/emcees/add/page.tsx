import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import EmceeForm from "@/components/admin/emcee-form";

async function createEmcee(formData: FormData) {
  "use server";
  const supabase = await createClient();

  // Collect form data
  const emcee_id = String(formData.get("emcee_id") || "").trim();
  const stage_name = String(formData.get("stage_name") || "").trim();
  const real_name = String(formData.get("full_name") || "").trim();
  const aliases = String(formData.get("aliases") || "").trim();
  const hometown = String(formData.get("hometown") || "").trim();
  const bio = String(formData.get("bio") || "").trim();
  const birthdate = String(formData.get("birthdate") || "").trim();
  const sex = String(formData.get("sex") || "").trim();
  const debutYearRaw = String(formData.get("debut_year") || "").trim();
  const debut_year = debutYearRaw ? Number(debutYearRaw) : null;
  const is_active = formData.get("is_active") === "on";
  const is_official_roster = formData.get("is_official_roster") === "on";
  const socialPlatforms = formData
    .getAll("social_platform")
    .map((value) => String(value || "").trim());
  const socialUrls = formData
    .getAll("social_url")
    .map((value) => String(value || "").trim());
  const crewIds = formData
    .getAll("crew_id")
    .map((value) => String(value || "").trim())
    .filter(Boolean);
  const is_active_member = formData.get("is_active_member") === "on";

  const imageFile = formData.get("image") as File | null;

  let imageUrl: string | null = null;

  if (imageFile && imageFile.size > 0) {
    const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `emcees/${crypto.randomUUID()}.${fileExt}`;
    const bucketName =
      process.env.SUPABASE_EMCEE_IMAGES_BUCKET || "images";

    const { error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(filePath, imageFile, {
        contentType: imageFile.type || "image/jpeg",
        upsert: false,
      });

    if (uploadError) {
      return;
    }

    const { data: publicUrlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(filePath);

    imageUrl = publicUrlData.publicUrl;
  }

  const { data: createdEmcee, error: emceeInsertError } = await supabase
    .from("emcees")
    .insert([
      {
        id: emcee_id || undefined,
        stage_name,
        real_name: real_name || null,
        aliases: aliases || null,
        hometown: hometown || null,
        bio_markdown: bio || null,
        birthdate: birthdate || null,
        sex: sex || null,
        debut_year,
        is_active,
        image_url: imageUrl,
        is_official_roster,
      },
    ])
    .select("id")
    .single();

  if (emceeInsertError || !createdEmcee) {
    return;
  }

  const socialsToInsert = socialPlatforms
    .map((platformName, index) => ({
      platform_name: platformName,
      url: socialUrls[index] || "",
    }))
    .filter((social) => social.platform_name && social.url)
    .map((social) => ({
      emcee_id: createdEmcee.id,
      platform_name: social.platform_name,
      url: social.url,
    }));

  if (socialsToInsert.length > 0) {
    const { error: socialsInsertError } = await supabase
      .from("emcee_socials")
      .insert(socialsToInsert);

    if (socialsInsertError) {
      return;
    }
  }

  if (crewIds.length > 0) {
    const crewLinksToInsert = crewIds.map((crewId) => ({
      emcee_id: createdEmcee.id,
      crew_id: crewId,
      is_active_member,
    }));

    const { error: crewsInsertError } = await supabase
      .from("emcee_crews")
      .insert(crewLinksToInsert);

    if (crewsInsertError) {
      return;
    }
  }

  redirect("/admin/emcees");
}

export default function AddEmcee() {
  return (
    <div className="w-full max-w-5xl py-4">
      <h1 className="text-2xl font-bold mb-1 text-white">Add New Emcee</h1>
      <p className="text-sm text-zinc-400 mb-5">
        Create a new roster entry and upload an avatar image.
      </p>

      <EmceeForm action={createEmcee} />
    </div>
  );
}
