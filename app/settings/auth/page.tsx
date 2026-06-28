import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AuthForm } from "./auth-form";

export const metadata = {
  title: "Auth Settings",
  description: "Manage your authentication and password.",
};

export default async function AuthSettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="pt-2">
      <AuthForm user={user} />
    </div>
  );
}
