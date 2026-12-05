"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertUser } from "@/lib/auth";
import { evaluateAchievements } from "@/lib/achievements";
import { deleteStoredFile } from "@/lib/storage";
import { logActivity, notifyMany } from "@/lib/services";
import { fail, handleActionError, success, type ActionState } from "@/lib/action-utils";
import { EDITABLE_STATUSES, SUBMISSION_GENRES, type SubmissionStatus } from "@/lib/constants";
import { countWords } from "@/lib/utils";

const submissionSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(3, "Tiêu đề tối thiểu 3 ký tự").max(160),
  description: z.string().trim().max(400).optional().default(""),
  genre: z.enum(SUBMISSION_GENRES),
  topic: z.string().trim().max(100).optional().default(""),
  content: z.string().max(40000).optional().default(""),
  challengeId: z.string().optional().default(""),
  intent: z.enum(["draft", "submit"]).optional().default("draft"),
});

export async function saveSubmissionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser();
    const raw = Object.fromEntries(formData);
    const data = submissionSchema.parse(raw);
    const intent = data.intent;
    const challengeId = data.challengeId ? data.challengeId : null;

    let submissionId = data.id || "";
    let existing = submissionId
      ? await prisma.writingSubmission.findUnique({ where: { id: submissionId }, include: { attachments: true } })
      : null;

    if (existing) {
      if (existing.authorId !== user.id && user.role !== "ADMIN") {
        return fail("Bạn chỉ có thể chỉnh sửa tác phẩm của chính mình.");
      }
      if (user.role === "STUDENT" && !EDITABLE_STATUSES.includes(existing.status as SubmissionStatus)) {
        return fail("Tác phẩm đang chờ duyệt hoặc đã duyệt, không thể chỉnh sửa lúc này.");
      }
    }

    const words = countWords(data.content);
    const isMediaGenre = ["VIDEO_DIEN_CAM", "PODCAST", "TRANH_MINH_HOA"].includes(data.genre);
    if (intent === "submit") {
      const hasAttachment = (existing?.attachments.length ?? 0) > 0;
      if (!isMediaGenre && words < 15) {
        return fail("Bài viết cần ít nhất 15 từ trước khi gửi giáo viên phê duyệt.", {
          content: "Hãy viết thêm nội dung (tối thiểu 15 từ) trước khi gửi duyệt.",
        });
      }
      if (isMediaGenre && words < 5 && !hasAttachment) {
        return fail("Với thể loại đa phương tiện, hãy tải tệp minh họa/video/âm thanh hoặc viết lời giới thiệu trước khi gửi duyệt.");
      }
    }

    const nextStatus: SubmissionStatus = intent === "submit" ? "PENDING" : existing?.status === "REVISION" ? "REVISION" : "DRAFT";

    if (existing) {
      await prisma.writingSubmission.update({
        where: { id: existing.id },
        data: {
          title: data.title,
          description: data.description || null,
          genre: data.genre,
          topic: data.topic || null,
          content: data.content,
          wordCount: words,
          challengeId,
          status: nextStatus,
          submittedAt: intent === "submit" ? new Date() : existing.submittedAt,
        },
      });
      submissionId = existing.id;
    } else {
      const created = await prisma.writingSubmission.create({
        data: {
          authorId: user.id,
          title: data.title,
          description: data.description || null,
          genre: data.genre,
          topic: data.topic || null,
          content: data.content,
          wordCount: words,
          challengeId,
          status: nextStatus,
          submittedAt: intent === "submit" ? new Date() : null,
        },
      });
      submissionId = created.id;
      existing = { ...created, attachments: [] };
    }

    if (intent === "submit") {
      // Notify class homeroom teacher or all teachers
      let teacherIds: string[] = [];
      if (user.classId) {
        const klass = await prisma.class.findUnique({ where: { id: user.classId } });
        if (klass?.homeroomTeacherId) teacherIds.push(klass.homeroomTeacherId);
      }
      if (teacherIds.length === 0) {
        const teachers = await prisma.user.findMany({ where: { role: { key: "TEACHER" }, status: "ACTIVE" }, select: { id: true } });
        teacherIds = teachers.map((t) => t.id);
      }
      await notifyMany(teacherIds, {
        type: "NEW_SUBMISSION",
        title: "Có tác phẩm mới chờ duyệt",
        message: `${user.displayName} vừa gửi bài "${data.title}".`,
        link: `/teacher/submissions/${submissionId}`,
      });
      await logActivity(user.id, "SUBMIT", `đã gửi bài "${data.title}" chờ giáo viên duyệt`, `/studio/${submissionId}`);
    }

    await evaluateAchievements(user.id);
    revalidatePath("/studio");
    revalidatePath(`/studio/${submissionId}`);
    revalidatePath(`/studio/${submissionId}/edit`);
    revalidatePath("/teacher/submissions");
    revalidatePath("/dashboard");

    return success(
      intent === "submit"
        ? "Đã gửi tác phẩm cho giáo viên phê duyệt!"
        : "Đã lưu bản nháp thành công!",
      { id: submissionId, status: nextStatus },
    );
  } catch (err) {
    return handleActionError(err);
  }
}

export async function withdrawSubmissionAction(formData: FormData) {
  const user = await assertUser();
  const id = String(formData.get("id") ?? "");
  const sub = await prisma.writingSubmission.findUnique({ where: { id } });
  if (!sub || sub.authorId !== user.id || sub.status !== "PENDING") return;
  await prisma.writingSubmission.update({ where: { id }, data: { status: "DRAFT" } });
  revalidatePath("/studio");
  revalidatePath(`/studio/${id}`);
  revalidatePath("/teacher/submissions");
}

export async function deleteSubmissionAction(formData: FormData) {
  const user = await assertUser();
  const id = String(formData.get("id") ?? "");
  const sub = await prisma.writingSubmission.findUnique({ where: { id }, include: { attachments: true } });
  if (!sub) return;
  if (sub.authorId !== user.id && user.role !== "ADMIN") return;
  if (user.role === "STUDENT" && !EDITABLE_STATUSES.includes(sub.status as SubmissionStatus)) return;

  for (const att of sub.attachments) await deleteStoredFile(att.storageKey);
  await prisma.writingSubmission.delete({ where: { id } });
  revalidatePath("/studio");
  redirect("/studio");
}

export async function deleteAttachmentAction(attachmentId: string) {
  const user = await assertUser();
  const att = await prisma.writingAttachment.findUnique({
    where: { id: attachmentId },
    include: { submission: true },
  });
  if (!att) return { ok: false, error: "Không tìm thấy tệp." };
  if (att.submission.authorId !== user.id && user.role !== "ADMIN") {
    return { ok: false, error: "Không có quyền xóa tệp này." };
  }
  if (user.role === "STUDENT" && !EDITABLE_STATUSES.includes(att.submission.status as SubmissionStatus)) {
    return { ok: false, error: "Không thể xóa tệp khi bài đang chờ duyệt hoặc đã duyệt." };
  }
  await deleteStoredFile(att.storageKey);
  await prisma.writingAttachment.delete({ where: { id: att.id } });
  revalidatePath(`/studio/${att.submissionId}/edit`);
  revalidatePath(`/studio/${att.submissionId}`);
  return { ok: true };
}
