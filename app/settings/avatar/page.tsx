import { createClient } from "@/lib/supabase/server";
import { AvatarForm } from "./avatar-form";
import { redirect } from "next/navigation";

import { Suspense } from "react";
import { Loader2 } from "lucide-react";

async function AvatarSettingsContent() {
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

  return <AvatarForm user={user} profile={profile} />;
}

export default function AvatarSettingsPage() {
  return (
    <div>
      <Suspense fallback={<div className="flex justify-center p-8"><Loader2 className="animate-spin text-neutral-500 w-6 h-6" /></div>}>
        <AvatarSettingsContent />
      </Suspense>
    </div>
  );
}
