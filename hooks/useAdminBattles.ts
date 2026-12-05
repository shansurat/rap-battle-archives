import useSWR, { useSWRConfig } from "swr";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { BattleRow } from "@/types/admin";
import { mapBattleRow, battleSelectQuery } from "@/lib/admin/mappers";

const fetchSingleBattle = async (battleId: string): Promise<BattleRow | null> => {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("battles")
    .select(battleSelectQuery)
    .eq("id", battleId)
    .maybeSingle();

  if (error || !data) {
    console.error("Realtime: Error fetching single battle:", error);
    return null;
  }
  return mapBattleRow(data);
};

export const fetchBattles = async (): Promise<BattleRow[]> => {
  console.log("Realtime Debug: fetchBattles is executing a full list fetch of all battles from Supabase!");
  const supabase = createClient();
  let allData: any[] = [];
  const PAGE_SIZE = 1000;
  let from = 0;
  let to = PAGE_SIZE - 1;
  let hasMore = true;

  console.log("Realtime Debug: fetchBattles started!");
  while (hasMore) {
    console.log(`Realtime Debug: Fetching from ${from} to ${to}...`);
    try {
      const { data, error } = await supabase
        .from("battles")
        .select(battleSelectQuery)
        .order("created_at", { ascending: false })
        .range(from, to);

      console.log(`Realtime Debug: Fetch returned. Error:`, error ? error.message : null, `Data length:`, data ? data.length : 0);

      if (error) {
        throw new Error(error.message || "Unable to fetch battles.");
      }

      if (data && data.length > 0) {
        allData = [...allData, ...data];
      if (data.length < PAGE_SIZE) {
        hasMore = false;
      } else {
        from += PAGE_SIZE;
        to += PAGE_SIZE;
      }
    } else {
      hasMore = false;
    }
    } catch (err) {
      console.error("Realtime Debug: Catch block error:", err);
      throw err;
    }
  }

  console.log("Realtime Debug: fetchBattles completed! Total items:", allData.length);
  return allData.map(mapBattleRow);
};

export function useAdminBattles() {
  const {
    data: battles = [],
    error,
    isLoading,
    mutate,
  } = useSWR<BattleRow[], Error>("admin-battles-v5", fetchBattles, {
    dedupingInterval: 30_000,
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    keepPreviousData: true,
  });

  const { mutate: globalMutate } = useSWRConfig();

  useEffect(() => {
    const supabase = createClient();
    console.log("Realtime: Initializing battles subscription...");

    const handleRealtimeChange = async (battleId: string, isDelete: boolean) => {
      console.log(`Realtime: Processing update for battle ${battleId} (isDelete: ${isDelete})`);
      if (isDelete) {
        mutate((current) => {
          if (!current) return [];
          return current.filter((b) => b.id !== battleId);
        }, false);

        globalMutate((key) => Array.isArray(key) && (key[0] === "event_battles" || key[0] === "tournament_battles"), undefined, { revalidate: true });
      } else {
        const updatedBattle = await fetchSingleBattle(battleId);
        if (updatedBattle) {
          mutate((current) => {
            if (!current) return [updatedBattle];
            const exists = current.some((b) => b.id === battleId);
            if (exists) {
              return current.map((b) => (b.id === battleId ? updatedBattle : b));
            } else {
              return [updatedBattle, ...current];
            }
          }, false);
        } else {
          mutate((current) => {
            if (!current) return [];
            return current.filter((b) => b.id !== battleId);
          }, false);
        }

        globalMutate((key) => Array.isArray(key) && (key[0] === "event_battles" || key[0] === "tournament_battles"), undefined, { revalidate: true });
      }
    };

    const realtimeDebounceMap = new Map<string, NodeJS.Timeout>();
    let fullRefreshTimer: NodeJS.Timeout | null = null;
    const triggerFullRefresh = () => {
      if (fullRefreshTimer) {
        clearTimeout(fullRefreshTimer);
      }
      fullRefreshTimer = setTimeout(() => {
        fullRefreshTimer = null;
        mutate();
      }, 250);
    };

    const triggerRealtimeUpdate = (battleId: string, isDelete: boolean) => {
      const existingTimer = realtimeDebounceMap.get(battleId);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }

      const timer = setTimeout(() => {
        realtimeDebounceMap.delete(battleId);
        handleRealtimeChange(battleId, isDelete);
      }, 150);

      realtimeDebounceMap.set(battleId, timer);
    };

    const channel = supabase
      .channel(`admin-battles-realtime-${Math.random()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "battles" },
        (payload) => {
          console.log("Realtime: Change received on battles table:", payload);
          const battleId = payload.eventType === "DELETE" ? payload.old?.id : payload.new?.id;
          if (battleId) {
            triggerRealtimeUpdate(battleId, payload.eventType === "DELETE");
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "battle_participants" },
        (payload) => {
          console.log("Realtime: Change received on battle_participants table:", payload);
          const battleId = payload.eventType === "DELETE" ? payload.old?.battle_id : payload.new?.battle_id;
          if (battleId) {
            triggerRealtimeUpdate(battleId, false);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "battle_youtube_parts" },
        (payload) => {
          console.log("Realtime: Change received on battle_youtube_parts table:", payload);
          const battleId = payload.eventType === "DELETE" ? payload.old?.battle_id : payload.new?.battle_id;
          if (battleId) {
            triggerRealtimeUpdate(battleId, false);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "battle_judgments" },
        (payload) => {
          console.log("Realtime: Change received on battle_judgments table:", payload);
          const battleId = payload.eventType === "DELETE" ? payload.old?.battle_id : payload.new?.battle_id;
          if (battleId) {
            triggerRealtimeUpdate(battleId, false);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "events" },
        () => {
          triggerFullRefresh();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "event_organizations" },
        () => {
          triggerFullRefresh();
        }
      )
      .subscribe((status, err) => {
        console.log(`Realtime: Subscription status is ${status}`, err || "");
      });

    return () => {
      console.log("Realtime: Cleaning up battles subscription...");
      if (fullRefreshTimer) {
        clearTimeout(fullRefreshTimer);
      }
      realtimeDebounceMap.forEach((timer) => clearTimeout(timer));
      realtimeDebounceMap.clear();
      supabase.removeChannel(channel);
    };
  }, [globalMutate, mutate]);

  return { battles, error, isLoading, mutate };
}
