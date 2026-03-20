import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import EmceeForm from "@/components/admin/emcee-form";

function createRandomEmceeId() {
  const shortId = crypto.randomUUID().replace(/-/g, "").substring(0, 6);
  return `emc-${shortId}`;
}

async function createEmcee(formData: FormData) {
  "use server";
  const supabase = await createClient();

  // Collect form data
  const emcee_id = String(formData.get("emcee_id") || "").trim();
  const slug = String(formData.get("slug") || "").trim();
  const stage_name = String(formData.get("stage_name") || "").trim();
  const real_name = String(formData.get("full_name") || "").trim();
  const aliases = String(formData.get("aliases") || "").trim();
  const hometown = String(formData.get("hometown") || "").trim();
  const bio = String(formData.get("bio") || "").trim();
  const birthdate = String(formData.get("birthdate") || "").trim();
  const sex = String(formData.get("sex") || "").trim();
  const rawStatus = String(formData.get("status") || "").trim().toLowerCase();
  const validStatuses = new Set(["published", "unlisted", "draft"]);
  const status = validStatuses.has(rawStatus) ? rawStatus : "draft";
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

  let avatarImageId: string | null = null;

  if (imageFile && imageFile.size > 0) {
    const fileExt = imageFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `emcees/avatars/${slug}.${fileExt}`;
    const bucketName = "images";

    const { error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(filePath, imageFile, {
        contentType: imageFile.type || "image/jpeg",
        upsert: true,
      });

    if (uploadError) {
      return;
    }

    const { data: publicUrlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(filePath);

    const publicUrl = publicUrlData.publicUrl;

    const { data: imageRecord, error: imageInsertError } = await supabase
      .from("images")
      .upsert(
        [
          {
            file_name: imageFile.name || `${slug}.${fileExt}`,
            storage_path: filePath,
            public_url: publicUrl,
            file_size_bytes: imageFile.size || null,
          },
        ],
        { onConflict: "storage_path" },
      )
      .select("id")
      .single();

    if (imageInsertError || !imageRecord) {
      return;
    }

    avatarImageId = imageRecord.id;
  }

  const emceePayload = {
    slug: slug || null,
    stage_name,
    real_name: real_name || null,
    aliases: aliases || null,
    hometown: hometown || null,
    bio_markdown: bio || null,
    birthdate: birthdate || null,
    sex: sex || null,
    status,
    debut_year,
    is_active,
    avatar: avatarImageId,
    is_official_roster,
  };

  let currentId = emcee_id || createRandomEmceeId();
  let createdEmcee: { id: string } | null = null;

  for (let attempt = 0; attempt < 10; attempt++) {
    const { data, error } = await supabase
      .from("emcees")
      .insert([
        {
          ...emceePayload,
          id: currentId,
        },
      ])
      .select("id")
      .single();

    if (!error && data) {
      createdEmcee = data;
      break;
    }

    const isIdConflict =
      error?.code === "23505" &&
      ((error.details && error.details.includes("Key (id)=")) ||
        (error.message && error.message.includes("(id)")));

    if (isIdConflict) {
      currentId = createRandomEmceeId();
      continue;
    }

    return;
  }

  if (!createdEmcee) {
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

export default function AddEmceePage() {
  return (
    <div className="w-full max-w-5xl p-4">
      <EmceeForm action={createEmcee} />
    </div>
  );
}
