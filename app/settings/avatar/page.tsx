import { createClient } from "@/lib/supabase/server";
import { AvatarForm } from "./avatar-form";
import { redirect } from "next/navigation";

export default async function AvatarSettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return (
    <div>
      <AvatarForm user={user} profile={profile} />
    </div>
  );
}
