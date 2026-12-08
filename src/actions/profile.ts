"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertUser } from "@/lib/auth";
import { fail, handleActionError, success, type ActionState } from "@/lib/action-utils";

const profileSchema = z.object({
  displayName: z.string().trim().min(2, "Tên hiển thị tối thiểu 2 ký tự").max(80),
  bio: z.string().trim().max(500).optional().default(""),
  literaryInterests: z.string().trim().max(250).optional().default(""),
  favoriteAuthors: z.string().trim().max(250).optional().default(""),
  motto: z.string().trim().max(180).optional().default(""),
  avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default("#172D4C"),
  isPublic: z.string().optional(),
});

export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser();
    const data = profileSchema.parse(Object.fromEntries(formData));
    await prisma.authorProfile.upsert({
      where: { userId: user.id },
      update: {
        displayName: data.displayName,
        bio: data.bio || null,
        literaryInterests: data.literaryInterests || null,
        favoriteAuthors: data.favoriteAuthors || null,
        motto: data.motto || null,
        avatarColor: data.avatarColor,
        isPublic: data.isPublic === "on",
      },
      create: {
        userId: user.id,
        displayName: data.displayName,
        bio: data.bio || null,
        literaryInterests: data.literaryInterests || null,
        favoriteAuthors: data.favoriteAuthors || null,
        motto: data.motto || null,
        avatarColor: data.avatarColor,
        isPublic: data.isPublic === "on",
      },
    });
    revalidatePath("/profile");
    revalidatePath(`/authors/${user.username}`);
    revalidatePath("/dashboard");
    return success("Đã cập nhật Hồ sơ tác giả của bạn!");
  } catch (err) {
    return handleActionError(err);
  }
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Nhập mật khẩu hiện tại"),
    newPassword: z.string().min(8, "Mật khẩu mới tối thiểu 8 ký tự").max(72, "Mật khẩu tối đa 72 ký tự"),
    confirmPassword: z.string().min(1, "Nhập lại mật khẩu mới"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { path: ["confirmPassword"], message: "Mật khẩu xác nhận không khớp" })
  .refine((d) => d.newPassword !== d.currentPassword, { path: ["newPassword"], message: "Mật khẩu mới phải khác mật khẩu hiện tại" });

export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const current = await assertUser();
    const data = passwordSchema.parse(Object.fromEntries(formData));
    const user = await prisma.user.findUniqueOrThrow({ where: { id: current.id } });
    const ok = await bcrypt.compare(data.currentPassword, user.passwordHash);
    if (!ok) return fail("Mật khẩu hiện tại không đúng.", { currentPassword: "Mật khẩu hiện tại không đúng" });

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(data.newPassword, 10) },
    });
    return success("Đã đổi mật khẩu thành công!");
  } catch (err) {
    return handleActionError(err);
  }
}
