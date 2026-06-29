import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";
import { redirect } from "next/navigation";

import { Suspense } from "react";
import { Loader2 } from "lucide-react";

async function ProfileSettingsContent() {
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

  return <ProfileForm user={user} profile={profile} />;
}

export default function ProfileSettingsPage() {
  return (
    <div>
      <Suspense fallback={<div className="flex justify-center p-8"><Loader2 className="animate-spin text-neutral-500 w-6 h-6" /></div>}>
        <ProfileSettingsContent />
      </Suspense>
    </div>
  );
}
