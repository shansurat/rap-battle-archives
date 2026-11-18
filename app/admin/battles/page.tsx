"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import { useAdminBattles } from "@/hooks/useAdminBattles";
import { BattlesTable } from "@/components/admin/tables/battles-table";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { BattleRow } from "@/types/admin";
import { updateBattleStatusAction } from "@/lib/actions/battles";

export default function BattlesManagementPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { battles, isLoading, error, mutate } = useAdminBattles();

  const openEditSheet = (battle: BattleRow) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", battle.id);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const openAddSheet = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("add-battle", "true");
    params.delete("view");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleUpdateBattleStatus = useCallback(
    async (battleId: string, nextStatus: "published" | "draft" | "unlisted") => {
      let previousStatus: string | undefined;

      // Optimistically update SWR cache for instantaneous feedback
      await mutate(
        (current) => {
          if (!current) return current;
          return current.map((b) => {
            if (b.id === battleId) {
              previousStatus = b.status;
              return { ...b, status: nextStatus };
            }
            return b;
          });
        },
        false
      );

      const res = await updateBattleStatusAction(battleId, nextStatus);
      if (!res.ok) {
        // Roll back on failure
        if (previousStatus !== undefined) {
          await mutate(
            (current) =>
              current
                ? current.map((b) =>
                    b.id === battleId ? { ...b, status: previousStatus! } : b
                  )
                : current,
            false
          );
        }
        toast.error(res.error || "Failed to update battle status.");
      }
    },
    [mutate]
  );

  if (error) {
    return (
      <div className="w-full p-4">
        <p className="text-neutral-400">Error loading battles: {error.message}</p>
      </div>
    );
  }

  return (
    <BattlesTable
      battles={battles}
      isLoading={isLoading}
      openEditSheet={openEditSheet}
      openAddSheet={openAddSheet}
      onUpdateBattleStatus={handleUpdateBattleStatus}
    />
  );
}
