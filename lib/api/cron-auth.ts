import { timingSafeEqual } from "node:crypto";
import { createClient } from "@/lib/supabase/server";

export function hasValidCronSecret(
  request: Request,
  expectedSecret: string | undefined = process.env.CRON_SECRET
): boolean {
  if (!expectedSecret) return false;

  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false;

  const provided = Buffer.from(authHeader.slice("Bearer ".length), "utf8");
  const expected = Buffer.from(expectedSecret, "utf8");

  if (provided.length !== expected.length) return false;
  return timingSafeEqual(provided, expected);
}

/**
 * Authorizes either a scheduled cron request carrying `Authorization: Bearer $CRON_SECRET`
 * (checked first in constant time to avoid unnecessary Supabase Auth roundtrips) or an
 * authenticated browser user session.
 */
export async function isAuthorizedCronOrUser(request: Request): Promise<boolean> {
  if (hasValidCronSecret(request)) {
    return true;
  }

  const supabaseServer = await createClient();
  const {
    data: { user },
  } = await supabaseServer.auth.getUser();

  return Boolean(user);
}
