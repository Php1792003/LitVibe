"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertUser } from "@/lib/auth";
import { evaluateAchievements } from "@/lib/achievements";
import { deleteStoredFile } from "@/lib/storage";
import { logActivity, logModeration, notify } from "@/lib/services";
import { fail, handleActionError, success, type ActionState } from "@/lib/action-utils";
import { MATERIAL_TYPES, SUBMISSION_GENRES } from "@/lib/constants";
import { buildSearchText, excerpt, slugify, toEmbedUrl } from "@/lib/utils";

// ───────────────────── 1. Submission Review (Approve / Revision / Reject) ─────────────────────
const reviewSchema = z.object({
  submissionId: z.string().min(1),
  decision: z.enum(["APPROVED", "REVISION", "REJECTED"]),
  feedback: z.string().trim().max(2000).optional().default(""),
  isFeatured: z.string().optional(),
});

export async function reviewSubmissionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const teacher = await assertUser(["TEACHER", "ADMIN"]);
    const data = reviewSchema.parse(Object.fromEntries(formData));
    const sub = await prisma.writingSubmission.findUnique({
      where: { id: data.submissionId },
      include: { author: { include: { profile: true } }, publishedWork: true },
    });
    if (!sub) return fail("Không tìm thấy bài gửi.");

    if ((data.decision === "REVISION" || data.decision === "REJECTED") && data.feedback.length < 5) {
      return fail("Vui lòng nhập nhận xét/góp ý cụ thể để học sinh biết cách hoàn thiện.", {
        feedback: "Nhập góp ý tối thiểu 5 ký tự.",
      });
    }

    await prisma.writingSubmission.update({
      where: { id: sub.id },
      data: {
        status: data.decision,
        teacherFeedback: data.feedback || null,
        reviewerId: teacher.id,
        reviewedAt: new Date(),
      },
    });

    if (data.decision === "APPROVED") {
      const authorName = sub.author.profile?.displayName ?? sub.author.fullName;
      const workData = {
        authorId: sub.authorId,
        title: sub.title,
        excerpt: excerpt(sub.description || sub.content || sub.title, 180),
        genre: sub.genre,
        searchText: buildSearchText(sub.title, sub.description, sub.topic, sub.content, authorName),
        isFeatured: data.isFeatured === "on",
        status: "VISIBLE",
        publishedAt: new Date(),
      };
      const work = await prisma.publishedWork.upsert({
        where: { submissionId: sub.id },
        update: workData,
        create: { submissionId: sub.id, ...workData },
      });

      await notify(sub.authorId, {
        type: "SUBMISSION_APPROVED",
        title: "Chúc mừng! Tác phẩm đã được duyệt",
        message: `${teacher.displayName} đã phê duyệt và công bố "${sub.title}" trên Diễn đàn đọc.`,
        link: `/forum/${work.id}`,
      });
      await logActivity(sub.authorId, "PUBLISH", `đã công bố tác phẩm "${sub.title}"`, `/forum/${work.id}`);
      await logModeration(teacher.id, "APPROVE_SUBMISSION", "SUBMISSION", sub.id, data.feedback || "Đã duyệt và công bố");
      await evaluateAchievements(sub.authorId);
    } else if (data.decision === "REVISION") {
      if (sub.publishedWork) {
        await prisma.publishedWork.update({ where: { id: sub.publishedWork.id }, data: { status: "HIDDEN" } });
      }
      await notify(sub.authorId, {
        type: "SUBMISSION_REVISION",
        title: "Giáo viên yêu cầu chỉnh sửa bài viết",
        message: `Bài "${sub.title}" có góp ý mới từ ${teacher.displayName}: ${data.feedback.slice(0, 120)}`,
        link: `/studio/${sub.id}/edit`,
      });
      await logModeration(teacher.id, "REQUEST_REVISION", "SUBMISSION", sub.id, data.feedback);
    } else {
      if (sub.publishedWork) {
        await prisma.publishedWork.update({ where: { id: sub.publishedWork.id }, data: { status: "HIDDEN" } });
      }
      await notify(sub.authorId, {
        type: "SUBMISSION_REJECTED",
        title: "Tác phẩm chưa được phê duyệt",
        message: `Bài "${sub.title}" chưa phù hợp để công bố. Xem góp ý từ ${teacher.displayName}.`,
        link: `/studio/${sub.id}`,
      });
      await logModeration(teacher.id, "REJECT_SUBMISSION", "SUBMISSION", sub.id, data.feedback);
    }

    revalidatePath("/teacher");
    revalidatePath("/teacher/submissions");
    revalidatePath(`/teacher/submissions/${sub.id}`);
    revalidatePath("/forum");
    revalidatePath("/studio");
    revalidatePath("/dashboard");

    return success(
      data.decision === "APPROVED"
        ? "Đã duyệt và công bố tác phẩm lên Diễn đàn đọc!"
        : data.decision === "REVISION"
          ? "Đã gửi yêu cầu chỉnh sửa tới học sinh!"
          : "Đã cập nhật trạng thái từ chối bài viết.",
    );
  } catch (err) {
    return handleActionError(err);
  }
}

// ───────────────────── 2. Moderation (Comments, Replies, Works, Reports) ─────────────────────
export async function moderateCommentAction(formData: FormData) {
  const teacher = await assertUser(["TEACHER", "ADMIN"]);
  const id = String(formData.get("id") ?? "");
  const action = String(formData.get("action") ?? ""); // APPROVE | HIDE | DELETE
  const comment = await prisma.comment.findUnique({ where: { id }, include: { work: true } });
  if (!comment) return;

  if (action === "APPROVE") {
    const wasHidden = comment.status !== "VISIBLE";
    await prisma.comment.update({ where: { id }, data: { status: "VISIBLE", flagged: false } });
    if (wasHidden) {
      await prisma.publishedWork.update({ where: { id: comment.workId }, data: { commentCount: { increment: 1 } } });
      if (comment.authorId !== comment.work.authorId) {
        await notify(comment.work.authorId, {
          type: comment.type === "QUESTION" ? "NEW_QUESTION" : "NEW_COMMENT",
          title: "Phản hồi mới dưới tác phẩm của bạn",
          message: `Có một phản hồi mới đã được duyệt dưới bài "${comment.work.title}".`,
          link: `/forum/${comment.workId}`,
        });
      }
    }
    await logModeration(teacher.id, "APPROVE_COMMENT", "COMMENT", id);
  } else if (action === "HIDE") {
    const wasVisible = comment.status === "VISIBLE";
    await prisma.comment.update({ where: { id }, data: { status: "HIDDEN" } });
    if (wasVisible) {
      await prisma.publishedWork.update({ where: { id: comment.workId }, data: { commentCount: { decrement: 1 } } });
    }
    await logModeration(teacher.id, "HIDE_COMMENT", "COMMENT", id);
  } else if (action === "DELETE") {
    if (comment.status === "VISIBLE") {
      await prisma.publishedWork.update({ where: { id: comment.workId }, data: { commentCount: { decrement: 1 } } });
    }
    await prisma.comment.delete({ where: { id } });
    await logModeration(teacher.id, "DELETE_COMMENT", "COMMENT", id);
  }
  revalidatePath("/teacher/moderation");
  revalidatePath(`/forum/${comment.workId}`);
}

export async function moderateReplyAction(formData: FormData) {
  const teacher = await assertUser(["TEACHER", "ADMIN"]);
  const id = String(formData.get("id") ?? "");
  const action = String(formData.get("action") ?? "");
  const reply = await prisma.commentReply.findUnique({ where: { id }, include: { comment: true } });
  if (!reply) return;

  if (action === "APPROVE") {
    await prisma.commentReply.update({ where: { id }, data: { status: "VISIBLE", flagged: false } });
    await logModeration(teacher.id, "APPROVE_REPLY", "REPLY", id);
  } else if (action === "HIDE") {
    await prisma.commentReply.update({ where: { id }, data: { status: "HIDDEN" } });
    await logModeration(teacher.id, "HIDE_REPLY", "REPLY", id);
  } else if (action === "DELETE") {
    await prisma.commentReply.delete({ where: { id } });
    await logModeration(teacher.id, "DELETE_REPLY", "REPLY", id);
  }
  revalidatePath("/teacher/moderation");
  revalidatePath(`/forum/${reply.comment.workId}`);
}

export async function resolveReportAction(formData: FormData) {
  const teacher = await assertUser(["TEACHER", "ADMIN"]);
  const id = String(formData.get("id") ?? "");
  const resolution = String(formData.get("resolution") ?? "DISMISSED"); // RESOLVED_HIDE | RESOLVED | DISMISSED
  const report = await prisma.report.findUnique({ where: { id } });
  if (!report) return;

  if (resolution === "RESOLVED_HIDE") {
    if (report.targetType === "WORK") {
      await prisma.publishedWork.updateMany({ where: { id: report.targetId }, data: { status: "HIDDEN" } });
    } else if (report.targetType === "COMMENT") {
      const c = await prisma.comment.findUnique({ where: { id: report.targetId } });
      if (c && c.status === "VISIBLE") {
        await prisma.$transaction([
          prisma.comment.update({ where: { id: c.id }, data: { status: "HIDDEN" } }),
          prisma.publishedWork.update({ where: { id: c.workId }, data: { commentCount: { decrement: 1 } } }),
        ]);
      }
    } else if (report.targetType === "REPLY") {
      await prisma.commentReply.updateMany({ where: { id: report.targetId }, data: { status: "HIDDEN" } });
    }
  }

  await prisma.report.update({
    where: { id },
    data: { status: resolution === "DISMISSED" ? "DISMISSED" : "RESOLVED", resolvedById: teacher.id },
  });
  await logModeration(teacher.id, `REPORT_${resolution}`, report.targetType, report.targetId, report.reason);
  revalidatePath("/teacher/moderation");
  revalidatePath("/forum");
}

export async function toggleWorkVisibilityAction(formData: FormData) {
  const teacher = await assertUser(["TEACHER", "ADMIN"]);
  const id = String(formData.get("id") ?? "");
  const field = String(formData.get("field") ?? "");
  const work = await prisma.publishedWork.findUnique({ where: { id } });
  if (!work) return;

  if (field === "featured") {
    await prisma.publishedWork.update({ where: { id }, data: { isFeatured: !work.isFeatured } });
    await logModeration(teacher.id, work.isFeatured ? "UNFEATURE_WORK" : "FEATURE_WORK", "WORK", id);
  } else if (field === "status") {
    const next = work.status === "VISIBLE" ? "HIDDEN" : "VISIBLE";
    await prisma.publishedWork.update({ where: { id }, data: { status: next } });
    await logModeration(teacher.id, next === "HIDDEN" ? "HIDE_WORK" : "RESTORE_WORK", "WORK", id);
  }
  revalidatePath("/teacher/moderation");
  revalidatePath("/forum");
  revalidatePath(`/forum/${id}`);
  revalidatePath("/dashboard");
}

// ───────────────────── 3. Learning Materials & Exercises CRUD ─────────────────────
const materialSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(3, "Nhập tiêu đề học liệu").max(180),
  summary: z.string().trim().min(10, "Tóm tắt tối thiểu 10 ký tự").max(500),
  content: z.string().trim().min(20, "Nội dung tối thiểu 20 ký tự").max(60000),
  type: z.enum(MATERIAL_TYPES),
  categoryId: z.string().min(1, "Chọn bài học / chủ đề"),
  genre: z.string().trim().max(80).optional().default(""),
  workAuthor: z.string().trim().max(100).optional().default(""),
  videoUrl: z.string().trim().max(300).optional().default(""),
  durationMinutes: z.coerce.number().int().min(1).max(240).optional().or(z.literal("")),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("PUBLISHED"),
  fileKey: z.string().optional().default(""),
  fileName: z.string().optional().default(""),
  fileSize: z.coerce.number().int().optional().or(z.literal("")),
});

export async function saveMaterialAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const teacher = await assertUser(["TEACHER", "ADMIN"]);
    const data = materialSchema.parse(Object.fromEntries(formData));
    if (data.videoUrl && !toEmbedUrl(data.videoUrl)) {
      return fail("Đường dẫn video chưa hợp lệ.", {
        videoUrl: "Chỉ hỗ trợ đường dẫn YouTube (youtube.com / youtu.be) hoặc Vimeo.",
      });
    }
    if (data.type === "VIDEO" && !data.videoUrl) {
      return fail("Học liệu loại Video bài giảng cần có đường dẫn video.", {
        videoUrl: "Nhập đường dẫn YouTube hoặc Vimeo cho bài giảng video.",
      });
    }
    const searchText = buildSearchText(data.title, data.summary, data.workAuthor, data.genre, data.content);
    const payload = {
      title: data.title,
      summary: data.summary,
      content: data.content,
      type: data.type,
      categoryId: data.categoryId,
      genre: data.genre || null,
      workAuthor: data.workAuthor || null,
      videoUrl: data.videoUrl || null,
      durationMinutes: typeof data.durationMinutes === "number" ? data.durationMinutes : null,
      status: data.status,
      fileKey: data.fileKey || null,
      fileName: data.fileName || null,
      fileSize: typeof data.fileSize === "number" && data.fileSize > 0 ? data.fileSize : null,
      searchText,
    };

    if (data.id) {
      await prisma.learningMaterial.update({ where: { id: data.id }, data: payload });
      await logModeration(teacher.id, "UPDATE_MATERIAL", "MATERIAL", data.id, data.title);
      revalidatePath("/teacher/materials");
      revalidatePath("/library");
      return success("Đã cập nhật học liệu!", { id: data.id });
    }

    let slug = slugify(data.title) || `hoc-lieu-${Date.now()}`;
    const conflict = await prisma.learningMaterial.findUnique({ where: { slug } });
    if (conflict) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;

    const created = await prisma.learningMaterial.create({
      data: { ...payload, slug, createdById: teacher.id },
    });
    await logModeration(teacher.id, "CREATE_MATERIAL", "MATERIAL", created.id, data.title);
    revalidatePath("/teacher/materials");
    revalidatePath("/library");
    revalidatePath("/dashboard");
    return success("Đã tạo học liệu mới!", { id: created.id });
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteMaterialAction(formData: FormData) {
  const teacher = await assertUser(["TEACHER", "ADMIN"]);
  const id = String(formData.get("id") ?? "");
  const mat = await prisma.learningMaterial.findUnique({ where: { id } });
  if (!mat) return;
  if (mat.fileKey) await deleteStoredFile(mat.fileKey);
  await prisma.learningMaterial.delete({ where: { id } });
  await logModeration(teacher.id, "DELETE_MATERIAL", "MATERIAL", id, mat.title);
  revalidatePath("/teacher/materials");
  revalidatePath("/library");
  redirect("/teacher/materials");
}

const exerciseSchema = z.object({
  materialId: z.string().min(1),
  title: z.string().trim().min(3, "Nhập tên bài tập").max(160),
  description: z.string().trim().max(300).optional().default(""),
  kind: z.enum(["QUIZ", "ESSAY"]),
  essayPrompt: z.string().trim().max(1500).optional().default(""),
  questionsJson: z.string().optional().default("[]"),
});

export async function createExerciseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const teacher = await assertUser(["TEACHER", "ADMIN"]);
    const data = exerciseSchema.parse(Object.fromEntries(formData));
    if (data.kind === "ESSAY" && data.essayPrompt.length < 10) {
      return fail("Nhập đề bài tự luận tối thiểu 10 ký tự.", { essayPrompt: "Đề bài quá ngắn." });
    }
    if (data.kind === "QUIZ") {
      try {
        const parsed = JSON.parse(data.questionsJson) as { question?: string; options?: string[]; answer?: number }[];
        if (!Array.isArray(parsed) || parsed.length === 0) {
          return fail("Cần ít nhất 1 câu hỏi trắc nghiệm có nội dung.", { questionsJson: "Nhập ít nhất 1 câu hỏi." });
        }
        for (let i = 0; i < parsed.length; i++) {
          const q = parsed[i];
          if (!q.question || q.question.trim().length < 4) {
            return fail(`Câu hỏi ${i + 1} cần tối thiểu 4 ký tự.`, { questionsJson: `Câu hỏi ${i + 1} quá ngắn.` });
          }
          const opts = Array.isArray(q.options) ? q.options.map((o) => String(o ?? "").trim()) : [];
          const nonEmpty = opts.filter(Boolean);
          if (nonEmpty.length < 2) {
            return fail(`Câu hỏi ${i + 1} cần ít nhất 2 phương án trả lời.`, { questionsJson: `Câu hỏi ${i + 1} thiếu phương án.` });
          }
          if (typeof q.answer !== "number" || !opts[q.answer]) {
            return fail(`Câu hỏi ${i + 1}: đáp án đúng đang trỏ vào ô trống.`, { questionsJson: `Chọn lại đáp án đúng cho Câu ${i + 1}.` });
          }
        }
      } catch {
        return fail("Dữ liệu câu hỏi không hợp lệ.");
      }
    }
    await prisma.exercise.create({
      data: {
        materialId: data.materialId,
        title: data.title,
        description: data.description || null,
        kind: data.kind,
        essayPrompt: data.kind === "ESSAY" ? data.essayPrompt : null,
        questions: data.kind === "QUIZ" ? data.questionsJson : "[]",
        createdById: teacher.id,
      },
    });
    revalidatePath(`/teacher/materials/${data.materialId}/edit`);
    revalidatePath("/library");
    return success("Đã thêm bài luyện tập!");
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteExerciseAction(formData: FormData) {
  await assertUser(["TEACHER", "ADMIN"]);
  const id = String(formData.get("id") ?? "");
  const materialId = String(formData.get("materialId") ?? "");
  await prisma.exercise.deleteMany({ where: { id } });
  revalidatePath(`/teacher/materials/${materialId}/edit`);
  revalidatePath("/library");
}

// ───────────────────── 4. Writing Challenges CRUD ─────────────────────
const challengeSchema = z
  .object({
    id: z.string().optional(),
    title: z.string().trim().min(4, "Tên thử thách tối thiểu 4 ký tự").max(160),
    prompt: z.string().trim().min(10, "Đề bài gợi mở tối thiểu 10 ký tự").max(600),
    description: z.string().trim().min(10, "Hướng dẫn chi tiết tối thiểu 10 ký tự").max(1000),
    genre: z.enum([...SUBMISSION_GENRES, ""]).optional().default(""),
    startsAt: z.string().min(1, "Chọn ngày bắt đầu"),
    endsAt: z.string().min(1, "Chọn ngày kết thúc"),
    isFeatured: z.string().optional(),
  })
  .refine((d) => new Date(d.endsAt) >= new Date(d.startsAt), {
    path: ["endsAt"],
    message: "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.",
  });

export async function saveChallengeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const teacher = await assertUser(["TEACHER", "ADMIN"]);
    const data = challengeSchema.parse(Object.fromEntries(formData));
    const isFeatured = data.isFeatured === "on";
    if (isFeatured) {
      await prisma.writingChallenge.updateMany({ where: { isFeatured: true }, data: { isFeatured: false } });
    }
    const payload = {
      title: data.title,
      prompt: data.prompt,
      description: data.description,
      genre: data.genre || null,
      startsAt: new Date(data.startsAt),
      endsAt: new Date(data.endsAt),
      isFeatured,
    };
    if (data.id) {
      await prisma.writingChallenge.update({ where: { id: data.id }, data: payload });
    } else {
      await prisma.writingChallenge.create({ data: { ...payload, createdById: teacher.id } });
    }
    revalidatePath("/teacher/challenges");
    revalidatePath("/discover");
    revalidatePath("/dashboard");
    return success("Đã lưu thử thách sáng tác!");
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteChallengeAction(formData: FormData) {
  await assertUser(["TEACHER", "ADMIN"]);
  const id = String(formData.get("id") ?? "");
  await prisma.writingChallenge.deleteMany({ where: { id } });
  revalidatePath("/teacher/challenges");
  revalidatePath("/discover");
}
