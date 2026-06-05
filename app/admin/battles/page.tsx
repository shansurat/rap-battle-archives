"use client";

import { useAdminBattles } from "@/hooks/useAdminBattles";
import { BattlesTable } from "@/components/admin/tables/battles-table";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { BattleRow } from "@/types/admin";

export default function BattlesManagementPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { battles, isLoading, error } = useAdminBattles();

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
    />
  );
}
