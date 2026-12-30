"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "../../lib/prisma";
import { CACHE_TAGS } from "../../lib/cache-tags";
import { requirePermission } from "../../lib/auth/permissions";
import { storeSettingsSchema } from "./schemas";

export async function updateStoreSettings(input: unknown) {
  await requirePermission("MANAGE_SETTINGS");
  const parsed = storeSettingsSchema.safeParse(input);
  if (!parsed.success) return { success: false, message: "Check the website settings." };

  const entries = Object.entries(parsed.data);
  await prisma.$transaction(entries.map(([key, value]) => prisma.storeSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  })));
  revalidatePath("/");
  revalidatePath("/admin/settings");
  revalidateTag(CACHE_TAGS.openingHours);
  return { success: true, message: "Website settings updated." };
}