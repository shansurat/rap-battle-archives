import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;
type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

export type AdminAuthResult =
  | {
      ok: true;
      supabase: ServerSupabaseClient;
      adminClient: AdminSupabaseClient;
      user: User;
      role: "admin" | "superadmin";
    }
  | {
      ok: false;
      status: 401 | 403 | 500;
      error: string;
    };

/**
 * Verifies the current request has an authenticated Supabase user with an admin or superadmin role.
 * Intended for App Router `/api/admin/*` handlers where Next.js proxy does not redirect on auth failure.
 */
export async function requireAdminUser(): Promise<AdminAuthResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      status: 401,
      error: "Unauthorized",
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Failed to verify admin profile role:", profileError);
    return {
      ok: false,
      status: 500,
      error: "Failed to verify user permissions.",
    };
  }

  const role = profile?.role;
  if (role !== "admin" && role !== "superadmin") {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: Admin access required.",
    };
  }

  return {
    ok: true,
    supabase,
    adminClient: createAdminClient(),
    user,
    role,
  };
}
