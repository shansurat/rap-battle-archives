import { createClient } from "@/lib/supabase/server";
import { SiteHeader } from "./site-header";
import { Suspense } from "react";

async function ServerSiteHeaderContent() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  let profile = null;
  if (user) {
    const { data } = await supabase
      .from('profiles')
      .select('username, avatar_url, is_verified, role')
      .eq('id', user.id)
      .single();
    profile = data;
  }

  return (
    <SiteHeader 
      initialUserEmail={user?.email ?? null} 
      initialProfile={profile} 
    />
  );
}

export function ServerSiteHeader() {
  return (
    <Suspense fallback={<SiteHeader initialAuthLoaded={false} />}>
      <ServerSiteHeaderContent />
    </Suspense>
  );
}
