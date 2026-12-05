import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required" },
        { status: 400 }
      );
    }

    const identifier = username.trim();
    let emailToAuth = identifier;

    const supabase = await createServerClient();

    // If identifier is not an email, look up email via profile username
    if (!identifier.includes("@")) {
      const adminClient = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );

      // Look up the profile by username to get the user ID (exact or lowercased)
      const candidates = Array.from(new Set([identifier, identifier.toLowerCase()]));
      const { data: profile, error: profileError } = await adminClient
        .from("profiles")
        .select("id")
        .in("username", candidates)
        .limit(1)
        .maybeSingle();

      if (profileError || !profile) {
        return NextResponse.json(
          { error: "Invalid username or password" },
          { status: 401 }
        );
      }

      // Look up the user's email from auth.users using the profile ID
      const { data: authUser, error: authUserError } =
        await adminClient.auth.admin.getUserById(profile.id);

      if (authUserError || !authUser?.user?.email) {
        return NextResponse.json(
          { error: "Invalid username or password" },
          { status: 401 }
        );
      }

      emailToAuth = authUser.user.email;
    }

    // Now sign in using the cookie-aware server client so session cookies are set
    const { data: signInData, error: signInError } =
      await supabase.auth.signInWithPassword({
        email: emailToAuth,
        password,
      });

    if (signInError) {
      return NextResponse.json(
        { error: "Invalid username or password" },
        { status: 401 }
      );
    }

    let headerProfile = null;
    if (signInData.user?.id) {
      const { data: profileData } = await supabase
        .from("profiles")
        .select("username, avatar_url, is_verified, role")
        .eq("id", signInData.user.id)
        .maybeSingle();
      headerProfile = profileData ?? null;
    }

    return NextResponse.json({
      success: true,
      session: signInData.session,
      profile: headerProfile,
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
}
