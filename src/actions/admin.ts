"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertUser } from "@/lib/auth";
import { invalidateSettingsCache, logModeration } from "@/lib/services";
import { deleteStoredFile } from "@/lib/storage";
import { fail, handleActionError, success, type ActionState } from "@/lib/action-utils";
import { ROLES, type SettingKey } from "@/lib/constants";
import { slugify } from "@/lib/utils";

// ───────────────────── 1. Users ─────────────────────
const createUserSchema = z.object({
  fullName: z.string().trim().min(2, "Nhập họ tên").max(80),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_.]{3,24}$/, "3–24 ký tự thường không dấu, số, . hoặc _"),
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự").max(72),
  roleKey: z.enum(ROLES),
  classId: z.string().optional().default(""),
});

export async function createUserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await assertUser(["ADMIN"]);
    const data = createUserSchema.parse(Object.fromEntries(formData));
    const exists = await prisma.user.findFirst({ where: { OR: [{ email: data.email }, { username: data.username }] } });
    if (exists) {
      return fail(
        "Email hoặc tên đăng nhập đã tồn tại.",
        exists.email === data.email
          ? { email: "Email này đã được sử dụng." }
          : { username: "Tên đăng nhập này đã được sử dụng." },
      );
    }

    const role = await prisma.role.findUniqueOrThrow({ where: { key: data.roleKey } });
    const created = await prisma.user.create({
      data: {
        fullName: data.fullName,
        username: data.username,
        email: data.email,
        passwordHash: await bcrypt.hash(data.password, 10),
        roleId: role.id,
        classId: data.roleKey === "STUDENT" && data.classId ? data.classId : null,
        profile: { create: { displayName: data.fullName } },
      },
    });
    await logModeration(admin.id, "CREATE_USER", "USER", created.id, `${data.username} (${data.roleKey})`);
    revalidatePath("/admin/users");
    revalidatePath("/admin");
    return success(`Đã tạo tài khoản @${data.username}!`);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateUserAdminAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await assertUser(["ADMIN"]);
    const userId = String(formData.get("userId") ?? "");
    const roleKey = String(formData.get("roleKey") ?? "");
    const classId = String(formData.get("classId") ?? "");
    const status = String(formData.get("status") ?? "ACTIVE");

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) return fail("Không tìm thấy tài khoản.");
    if (target.id === admin.id && (status !== "ACTIVE" || roleKey !== "ADMIN")) {
      return fail("Không thể tự khóa hoặc hạ quyền tài khoản Quản trị viên đang đăng nhập.");
    }

    const role = await prisma.role.findUnique({ where: { key: roleKey } });
    if (!role) return fail("Vai trò không hợp lệ.");

    await prisma.user.update({
      where: { id: userId },
      data: {
        roleId: role.id,
        classId: roleKey === "STUDENT" && classId ? classId : null,
        status: status === "LOCKED" ? "LOCKED" : "ACTIVE",
      },
    });
    await logModeration(admin.id, "UPDATE_USER", "USER", userId, `role=${roleKey}, status=${status}`);
    revalidatePath("/admin/users");
    revalidatePath("/teacher/students");
    return success(`Đã cập nhật tài khoản @${target.username}!`);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function resetUserPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await assertUser(["ADMIN"]);
    const userId = String(formData.get("userId") ?? "");
    const newPassword = String(formData.get("newPassword") ?? "");
    if (newPassword.length < 8) {
      return fail("Mật khẩu mới tối thiểu 8 ký tự.", { newPassword: "Tối thiểu 8 ký tự" });
    }
    if (newPassword.length > 72) {
      return fail("Mật khẩu tối đa 72 ký tự.", { newPassword: "Tối đa 72 ký tự" });
    }
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await bcrypt.hash(newPassword, 10) },
    });
    await logModeration(admin.id, "RESET_PASSWORD", "USER", userId);
    return success("Đã đặt lại mật khẩu!");
  } catch (err) {
    return handleActionError(err);
  }
}

// ───────────────────── 2. Classes ─────────────────────
const classSchema = z.object({
  name: z.string().trim().min(2, "Tên lớp tối thiểu 2 ký tự (VD: 8A3)").max(30, "Tên lớp tối đa 30 ký tự"),
  schoolYear: z.string().trim().regex(/^\d{4}-\d{4}$/, "Định dạng năm học dạng YYYY-YYYY (VD: 2025-2026)"),
  joinCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,16}$/, "Mã lớp gồm 4–16 chữ hoa hoặc số, không khoảng trắng"),
  homeroomTeacherId: z.string().optional().default(""),
});

export async function createClassAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await assertUser(["ADMIN"]);
    const data = classSchema.parse(Object.fromEntries(formData));
    const conflict = await prisma.class.findFirst({ where: { OR: [{ name: data.name }, { joinCode: data.joinCode }] } });
    if (conflict) {
      return fail(
        "Tên lớp hoặc mã tham gia đã tồn tại.",
        conflict.name === data.name ? { name: "Tên lớp đã tồn tại." } : { joinCode: "Mã tham gia đã được lớp khác sử dụng." },
      );
    }
    const c = await prisma.class.create({
      data: {
        name: data.name,
        schoolYear: data.schoolYear,
        joinCode: data.joinCode,
        homeroomTeacherId: data.homeroomTeacherId || null,
      },
    });
    await logModeration(admin.id, "CREATE_CLASS", "CLASS", c.id, data.name);
    revalidatePath("/admin/classes");
    return success(`Đã tạo lớp ${data.name} (mã: ${data.joinCode})!`);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateClassAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await assertUser(["ADMIN"]);
    const id = String(formData.get("id") ?? "");
    if (!id) return fail("Không tìm thấy lớp học.");
    const data = classSchema.parse(Object.fromEntries(formData));

    const conflict = await prisma.class.findFirst({
      where: { id: { not: id }, OR: [{ name: data.name }, { joinCode: data.joinCode }] },
    });
    if (conflict) {
      return fail(
        "Tên lớp hoặc mã tham gia đã thuộc về lớp khác.",
        conflict.name === data.name ? { name: "Trùng tên lớp khác." } : { joinCode: "Trùng mã lớp khác." },
      );
    }

    await prisma.class.update({
      where: { id },
      data: { name: data.name, schoolYear: data.schoolYear, homeroomTeacherId: data.homeroomTeacherId || null, joinCode: data.joinCode },
    });
    await logModeration(admin.id, "UPDATE_CLASS", "CLASS", id, `${data.name} (${data.joinCode})`);
    revalidatePath("/admin/classes");
    revalidatePath("/teacher");
    revalidatePath("/teacher/students");
    return success(`Đã cập nhật thông tin lớp ${data.name}!`);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteClassAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await assertUser(["ADMIN"]);
    const id = String(formData.get("id") ?? "");
    const klass = await prisma.class.findUnique({
      where: { id },
      include: {
        studyOutlines: { select: { sourceFileKey: true } },
        _count: { select: { students: true } },
      },
    });
    if (!klass) return fail("Không tìm thấy lớp học cần xóa.");

    // Clean up any uploaded outline files belonging to this class
    for (const ol of klass.studyOutlines) {
      if (ol.sourceFileKey) await deleteStoredFile(ol.sourceFileKey);
    }

    // Detach students safely (keeps all student accounts intact) and delete class
    await prisma.$transaction([
      prisma.user.updateMany({ where: { classId: id }, data: { classId: null } }),
      prisma.class.delete({ where: { id } }),
    ]);

    await logModeration(
      admin.id,
      "DELETE_CLASS",
      "CLASS",
      id,
      `Đã xóa lớp ${klass.name} (gỡ liên kết ${klass._count.students} học sinh)`,
    );
    revalidatePath("/admin/classes");
    revalidatePath("/admin/users");
    revalidatePath("/admin");
    revalidatePath("/teacher");
    revalidatePath("/teacher/students");
    revalidatePath("/teacher/prep");
    revalidatePath("/prep");
    return success(`Đã xóa lớp ${klass.name}!`);
  } catch (err) {
    return handleActionError(err);
  }
}

// ───────────────────── 3. Learning Categories ─────────────────────
const catSchema = z.object({
  name: z.string().trim().min(2, "Nhập tên danh mục").max(120),
  kind: z.enum(["UNIT", "TOPIC"]).default("UNIT"),
  description: z.string().trim().max(300).optional().default(""),
  order: z.coerce.number().int().min(0).max(999).default(0),
});

export async function createCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await assertUser(["ADMIN"]);
    const data = catSchema.parse(Object.fromEntries(formData));
    let slug = slugify(data.name) || `danh-muc-${Date.now()}`;
    if (await prisma.learningCategory.findUnique({ where: { slug } })) {
      slug = `${slug}-${Date.now().toString(36).slice(-3)}`;
    }
    const cat = await prisma.learningCategory.create({
      data: { name: data.name, slug, kind: data.kind, description: data.description || null, order: data.order },
    });
    await logModeration(admin.id, "CREATE_CATEGORY", "CATEGORY", cat.id, data.name);
    revalidatePath("/admin/categories");
    revalidatePath("/library");
    return success("Đã thêm danh mục học liệu!");
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteCategoryAction(formData: FormData) {
  const admin = await assertUser(["ADMIN"]);
  const id = String(formData.get("id") ?? "");
  const used = await prisma.learningMaterial.count({ where: { categoryId: id } });
  if (used > 0) return;
  await prisma.learningCategory.deleteMany({ where: { id } });
  await logModeration(admin.id, "DELETE_CATEGORY", "CATEGORY", id);
  revalidatePath("/admin/categories");
}

// ───────────────────── 4. System Settings ─────────────────────
const settingsSchema = z.object({
  siteName: z.string().trim().min(2, "Tên nền tảng tối thiểu 2 ký tự").max(60),
  schoolName: z.string().trim().min(2, "Tên trường tối thiểu 2 ký tự").max(120),
  announcement: z.string().trim().max(300, "Thông báo tối đa 300 ký tự").optional().default(""),
  bannedWords: z.string().trim().max(2000, "Danh sách từ ngữ tối đa 2000 ký tự").optional().default(""),
  maxImageMB: z.coerce.number().int().min(1, "Từ 1 đến 50 MB").max(50, "Từ 1 đến 50 MB"),
  maxVideoMB: z.coerce.number().int().min(5, "Từ 5 đến 200 MB").max(200, "Từ 5 đến 200 MB"),
  maxAudioMB: z.coerce.number().int().min(2, "Từ 2 đến 100 MB").max(100, "Từ 2 đến 100 MB"),
  maxDocumentMB: z.coerce.number().int().min(1, "Từ 1 đến 50 MB").max(50, "Từ 1 đến 50 MB"),
});

export async function updateSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await assertUser(["ADMIN"]);
    const validated = settingsSchema.parse(Object.fromEntries(formData));
    const values: Record<SettingKey, string> = {
      siteName: validated.siteName,
      schoolName: validated.schoolName,
      announcement: validated.announcement,
      bannedWords: validated.bannedWords,
      maxImageMB: String(validated.maxImageMB),
      maxVideoMB: String(validated.maxVideoMB),
      maxAudioMB: String(validated.maxAudioMB),
      maxDocumentMB: String(validated.maxDocumentMB),
      allowRegistration: formData.get("allowRegistration") === "on" ? "true" : "false",
      commentPremoderation: formData.get("commentPremoderation") === "on" ? "true" : "false",
      aiEnabled: formData.get("aiEnabled") === "on" ? "true" : "false",
    };

    await prisma.$transaction(
      Object.entries(values).map(([key, val]) =>
        prisma.systemSetting.upsert({
          where: { key },
          update: { value: val },
          create: { key, value: val },
        }),
      ),
    );
    invalidateSettingsCache();
    await logModeration(admin.id, "UPDATE_SETTINGS", "SYSTEM", "settings", "Cập nhật cấu hình hệ thống");
    revalidatePath("/admin/settings");
    revalidatePath("/", "layout");
    return success("Đã lưu cấu hình hệ thống LitVibe!");
  } catch (err) {
    return handleActionError(err);
  }
}
