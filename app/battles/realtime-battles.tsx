"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { revalidateBattlesCache } from "./actions";

export function RealtimeBattles() {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`battles_realtime_${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "battles" },
        async () => {
          // Revalidate the server cache
          await revalidateBattlesCache();
          // Trigger a soft refresh of the current route to fetch updated server data
          router.refresh();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [router]);

  return null;
}
