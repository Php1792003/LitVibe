"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth";
import { fail, handleActionError, type ActionState } from "@/lib/action-utils";
import { getSetting, logActivity, rateLimit } from "@/lib/services";
import type { RoleKey } from "@/lib/constants";

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Nhập email hoặc tên đăng nhập"),
  password: z.string().min(1, "Nhập mật khẩu"),
  next: z.string().optional(),
});

async function clientKey() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let target = "/dashboard";
  try {
    const data = loginSchema.parse(Object.fromEntries(formData));
    const ip = await clientKey();
    if (!rateLimit(`login:${ip}`, 10, 5 * 60 * 1000)) {
      return fail("Bạn đã thử đăng nhập quá nhiều lần. Vui lòng đợi vài phút.");
    }
    const id = data.identifier.toLowerCase();
    const user = await prisma.user.findFirst({
      where: { OR: [{ email: id }, { username: id }] },
      include: { role: true },
    });
    // Constant-ish time: always run bcrypt compare
    const ok = await bcrypt.compare(data.password, user?.passwordHash ?? "$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalid12");
    if (!user || !ok) return fail("Email/tên đăng nhập hoặc mật khẩu không đúng.");
    if (user.status !== "ACTIVE") return fail("Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.");

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await createSession({ id: user.id, role: user.role.key as RoleKey, fullName: user.fullName });
    if (data.next && data.next.startsWith("/") && !data.next.startsWith("//")) target = data.next;
  } catch (err) {
    return handleActionError(err);
  }
  redirect(target);
}

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(80),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_.]{3,24}$/, "3–24 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới"),
    email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
    classCode: z.string().trim().toUpperCase().min(4, "Nhập mã lớp do giáo viên cung cấp"),
    password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự").max(72),
    confirm: z.string(),
    agree: z.literal("on", { errorMap: () => ({ message: "Bạn cần đồng ý với Quy tắc cộng đồng" }) }),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Mật khẩu nhập lại không khớp" });

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    if ((await getSetting("allowRegistration")) !== "true") {
      return fail("Hệ thống đang tạm khóa đăng ký. Vui lòng liên hệ giáo viên.");
    }
    const ip = await clientKey();
    if (!rateLimit(`register:${ip}`, 5, 10 * 60 * 1000)) return fail("Bạn thao tác quá nhanh, vui lòng thử lại sau.");

    const data = registerSchema.parse(Object.fromEntries(formData));
    const klass = await prisma.class.findUnique({ where: { joinCode: data.classCode } });
    if (!klass) return fail("Mã lớp không tồn tại.", { classCode: "Mã lớp không đúng" });

    const exists = await prisma.user.findFirst({ where: { OR: [{ email: data.email }, { username: data.username }] } });
    if (exists) {
      return fail("Tài khoản đã tồn tại.", exists.email === data.email ? { email: "Email đã được sử dụng" } : { username: "Tên đăng nhập đã được sử dụng" });
    }
    const role = await prisma.role.findUniqueOrThrow({ where: { key: "STUDENT" } });
    const palette = ["#172D4C", "#B86D27", "#2A9D8F", "#7B5EA7", "#C8665A", "#3D7EA6"];
    const user = await prisma.user.create({
      data: {
        fullName: data.fullName,
        username: data.username,
        email: data.email,
        passwordHash: await bcrypt.hash(data.password, 10),
        roleId: role.id,
        classId: klass.id,
        profile: {
          create: {
            displayName: data.fullName,
            avatarColor: palette[Math.floor(Math.random() * palette.length)],
            bio: "Một người yêu chữ nghĩa vừa gia nhập LitVibe.",
          },
        },
      },
    });
    await logActivity(user.id, "JOIN", "đã gia nhập LitVibe", `/authors/${user.username}`);
    await createSession({ id: user.id, role: "STUDENT", fullName: user.fullName });
  } catch (err) {
    return handleActionError(err);
  }
  redirect("/dashboard?welcome=1");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
