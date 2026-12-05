"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { assertUser } from "@/lib/auth";

export async function markNotificationRead(id: string) {
  const user = await assertUser();
  await prisma.notification.updateMany({ where: { id, userId: user.id }, data: { isRead: true } });
}

export async function markAllNotificationsRead() {
  const user = await assertUser();
  await prisma.notification.updateMany({ where: { userId: user.id, isRead: false }, data: { isRead: true } });
  revalidatePath("/notifications");
}

export async function deleteNotification(formData: FormData) {
  const user = await assertUser();
  const id = String(formData.get("id") ?? "");
  await prisma.notification.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/notifications");
}
