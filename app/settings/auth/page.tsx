import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AuthForm } from "./auth-form";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";

export const metadata = {
  title: "Auth Settings",
  description: "Manage your authentication and password.",
};

async function AuthSettingsContent() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  return <AuthForm user={user} />;
}

export default function AuthSettingsPage() {
  return (
    <div>
      <Suspense fallback={<div className="flex justify-center p-8"><Loader2 className="animate-spin text-neutral-500 w-6 h-6" /></div>}>
        <AuthSettingsContent />
      </Suspense>
    </div>
  );
}
