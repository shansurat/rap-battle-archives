"use server";

import { revalidatePath } from "next/cache";

export async function revalidateBattlesCache() {
  revalidatePath("/battles");
}
