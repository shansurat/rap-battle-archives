"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { revalidateBattlesCache } from "./actions";

const REVALIDATE_DEBOUNCE_MS = 5000;

interface RealtimeBattlePayload {
  eventType?: string;
  new?: { status?: string | null } | null;
  old?: { status?: string | null } | null;
}

export function shouldRevalidateBattleEvent(
  payload: RealtimeBattlePayload
): boolean {
  if (payload.eventType === "DELETE") return true;

  const newStatus = payload.new?.status ?? null;
  const oldStatus = payload.old?.status ?? null;

  if (payload.eventType === "INSERT") {
    return newStatus === "published";
  }

  if (payload.eventType === "UPDATE") {
    if (newStatus === "published" || oldStatus === "published") return true;
    // If neither status is present (partial payload), allow conservatively
    return !newStatus && !oldStatus;
  }

  return true;
}

export function RealtimeBattles() {
  const router = useRouter();
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();

    const scheduleRefresh = () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(async () => {
        debounceTimerRef.current = null;
        await revalidateBattlesCache();
        router.refresh();
      }, REVALIDATE_DEBOUNCE_MS);
    };

    const channel = supabase
      .channel(`battles_realtime_${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "battles" },
        (payload) => {
          if (!shouldRevalidateBattleEvent(payload as RealtimeBattlePayload)) {
            return;
          }
          scheduleRefresh();
        }
      )
      .subscribe();

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      supabase.removeChannel(channel);
    };
  }, [router]);

  return null;
}
