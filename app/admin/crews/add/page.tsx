import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import CrewForm from "@/components/admin/crew-form";

async function createCrew(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const crew_id = String(formData.get("crew_id") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const aliasesRaw = String(formData.get("aliases") || "").trim();
  const aliases = aliasesRaw
    ? aliasesRaw.split(",").map((alias) => alias.trim()).filter(Boolean)
    : null;
  const description = String(formData.get("description") || "").trim();
  const region = String(formData.get("region") || "").trim();
  const country = String(formData.get("country") || "").trim();
  const foundedYearRaw = String(formData.get("founded_year") || "").trim();
  const founded_year = foundedYearRaw ? Number(foundedYearRaw) : null;
  const is_active = formData.get("is_active") === "on";
  const socialPlatforms = formData
    .getAll("social_platform")
    .map((value) => String(value || "").trim());
  const socialUrls = formData
    .getAll("social_url")
    .map((value) => String(value || "").trim());
  const logoFile = formData.get("logo") as File | null;

  let logo_url: string | null = null;

  if (!name) {
    return;
  }

  if (logoFile && logoFile.size > 0) {
    const fileExt = logoFile.name.split(".").pop()?.toLowerCase() || "png";
    const filePath = `crews/${crypto.randomUUID()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("images")
      .upload(filePath, logoFile, {
        contentType: logoFile.type || "image/png",
        upsert: false,
      });

    if (uploadError) {
      return;
    }

    const { data: publicUrlData } = supabase.storage
      .from("images")
      .getPublicUrl(filePath);

    logo_url = publicUrlData.publicUrl;
  }

  const { data: createdCrew, error: crewInsertError } = await supabase
    .from("crews")
    .insert([
      {
        id: crew_id || undefined,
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
    return;
  }

  const socialsToInsert = socialPlatforms
    .map((platformName, index) => ({
      platform_name: platformName,
      url: socialUrls[index] || "",
    }))
    .filter((social) => social.platform_name && social.url)
    .map((social) => ({
      crew_id: createdCrew.id,
      platform_name: social.platform_name,
      url: social.url,
    }));

  if (socialsToInsert.length > 0) {
    const { error: socialsInsertError } = await supabase
      .from("crews_socials")
      .insert(socialsToInsert);

    if (socialsInsertError) {
      return;
    }
  }

  redirect("/admin/crews");
}

export default function AddCrewPage() {
  return (
    <div className="w-full max-w-5xl py-4">
      <h1 className="text-2xl font-bold mb-1 text-white">Add New Crew</h1>
      <p className="text-sm text-zinc-400 mb-5">
        Create a new crew for emcee and battle participant affiliations.
      </p>

      <CrewForm action={createCrew} />
    </div>
  );
}
