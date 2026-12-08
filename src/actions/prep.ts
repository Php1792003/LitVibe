"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertUser, isStaff } from "@/lib/auth";
import { checkPrepAccess } from "@/lib/prep-access";
import { checkContent, logActivity, logModeration, notify, notifyMany } from "@/lib/services";
import { deleteStoredFile } from "@/lib/storage";
import { fail, handleActionError, success, type ActionState } from "@/lib/action-utils";
import { PREP_QUESTION_TYPES } from "@/lib/constants";
import type { PrepQuestion } from "@/lib/outline-ai";

const questionItemSchema = z
  .object({
    id: z.string().min(1),
    section: z.string().trim().max(120).default("Nội dung soạn bài"),
    prompt: z.string().trim().min(4, "Câu hỏi tối thiểu 4 ký tự").max(800),
    type: z.enum(PREP_QUESTION_TYPES),
    options: z.array(z.string().trim().min(1)).optional(),
    hint: z.string().trim().max(300).optional(),
    required: z.boolean().default(true),
  })
  .refine((q) => q.type !== "MULTIPLE_CHOICE" || (Array.isArray(q.options) && q.options.length >= 2), {
    message: "Câu trắc nghiệm cần ít nhất 2 phương án trả lời.",
  });

function parseQuestionsJson(json: string): { ok: true; data: PrepQuestion[] } | { ok: false; error: string; errors: Record<string, string> } {
  let rawList: unknown;
  try {
    rawList = JSON.parse(json);
  } catch {
    return { ok: false, error: "Dữ liệu danh sách câu hỏi không hợp lệ.", errors: { questionsJson: "Dữ liệu không hợp lệ." } };
  }
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return { ok: false, error: "Form cần có ít nhất 1 câu hỏi.", errors: { questionsJson: "Thêm ít nhất 1 câu hỏi." } };
  }
  if (rawList.length > 25) {
    return { ok: false, error: "Mỗi đề cương tối đa 25 câu hỏi.", errors: { questionsJson: "Tối đa 25 câu hỏi." } };
  }
  const validated: PrepQuestion[] = [];
  const errors: Record<string, string> = {};
  for (let i = 0; i < rawList.length; i++) {
    const res = questionItemSchema.safeParse(rawList[i]);
    if (!res.success) {
      const msg = res.error.issues[0]?.message ?? "Chưa hợp lệ";
      errors[`question_${i}`] = `Câu ${i + 1}: ${msg}`;
    } else {
      validated.push(res.data);
    }
  }
  if (Object.keys(errors).length > 0) {
    return { ok: false, error: Object.values(errors)[0], errors };
  }
  return { ok: true, data: validated };
}

const createOutlineSchema = z.object({
  title: z.string().trim().min(3, "Nhập tiêu đề đề cương").max(160),
  lessonPeriod: z.string().trim().max(120).optional().default(""),
  description: z.string().trim().max(500).optional().default(""),
  assignedTeacherId: z.string().min(1, "Chọn giáo viên được phân công dạy tiết Ngữ văn này"),
  dueDate: z.string().optional().default(""),
  rawText: z.string().trim().max(30000).optional().default(""),
  sourceFileKey: z.string().optional().default(""),
  sourceFileName: z.string().optional().default(""),
  questionsJson: z.string().min(2),
});

export async function createOutlineAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser();
    const raw = Object.fromEntries(formData);
    const data = createOutlineSchema.parse(raw);

    // Collect selected class IDs (supports ticking multiple classes for Teacher/Admin)
    let targetClassIds: string[] = [];
    if (user.role === "STUDENT") {
      if (!user.classId) return fail("Tài khoản của bạn chưa được gán vào lớp học.");
      targetClassIds = [user.classId];
    } else {
      const fromArray = formData.getAll("classIds").map((v) => String(v).trim()).filter(Boolean);
      const single = String(formData.get("classId") ?? "").trim();
      targetClassIds = Array.from(new Set(fromArray.length > 0 ? fromArray : single ? [single] : []));
      if (targetClassIds.length === 0) {
        return fail("Vui lòng chọn ít nhất một lớp để giao đề cương.", { classIds: "Chọn ít nhất 1 lớp." });
      }
    }

    const [classes, teacher] = await Promise.all([
      prisma.class.findMany({ where: { id: { in: targetClassIds } }, orderBy: { name: "asc" } }),
      prisma.user.findUnique({ where: { id: data.assignedTeacherId }, include: { role: true } }),
    ]);

    if (classes.length === 0) return fail("Không tìm thấy lớp học đã chọn.");
    if (!teacher || (teacher.role.key !== "TEACHER" && teacher.role.key !== "ADMIN")) {
      return fail("Giáo viên phụ trách không hợp lệ.");
    }

    // Teacher RBAC: may only assign outlines to classes they are assigned to teach
    if (user.role === "TEACHER") {
      const unauthorized = classes.filter((c) => c.homeroomTeacherId !== user.id);
      if (unauthorized.length > 0) {
        return fail(`Bạn chỉ có thể giao đề cương cho các lớp được phân công giảng dạy (không có quyền với lớp ${unauthorized.map((c) => c.name).join(", ")}).`);
      }
    }

    const parsedQ = parseQuestionsJson(data.questionsJson);
    if (!parsedQ.ok) return fail(parsedQ.error, parsedQ.errors);
    const parsedQuestions = parsedQ.data;

    const questionsStr = JSON.stringify(parsedQuestions);
    const dueDate = data.dueDate ? new Date(data.dueDate) : null;
    const createdIds: string[] = [];

    const outlineRawText = data.rawText || (data.sourceFileName ? `Đề cương đính kèm: ${data.sourceFileName}` : data.title);

    for (const klass of classes) {
      const assignedTeacherId =
        user.role === "ADMIN" && !formData.get("overrideTeacher")
          ? data.assignedTeacherId
          : user.role === "TEACHER"
            ? user.id
            : data.assignedTeacherId;

      const outline = await prisma.studyOutline.create({
        data: {
          title: data.title,
          lessonPeriod: data.lessonPeriod || null,
          description: data.description || null,
          classId: klass.id,
          assignedTeacherId,
          createdById: user.id,
          dueDate,
          rawText: outlineRawText,
          sourceFileKey: data.sourceFileKey || null,
          sourceFileName: data.sourceFileName || null,
          questions: questionsStr,
          status: "OPEN",
        },
      });
      createdIds.push(outline.id);

      if (isStaff(user.role)) {
        const students = await prisma.user.findMany({
          where: { classId: klass.id, role: { key: "STUDENT" }, status: "ACTIVE" },
          select: { id: true },
        });
        await notifyMany(
          students.map((s) => s.id),
          {
            type: "SYSTEM",
            title: `Đề cương soạn bài mới: ${outline.title}`,
            message: `${user.displayName} đã giao form soạn bài cho lớp ${klass.name}${outline.lessonPeriod ? ` (${outline.lessonPeriod})` : ""}.`,
            link: `/prep/${outline.id}`,
          },
        );
        await logModeration(user.id, "CREATE_OUTLINE", "OUTLINE", outline.id, `${outline.title} (Lớp ${klass.name})`);
      } else if (teacher.id !== user.id) {
        await notify(teacher.id, {
          type: "SYSTEM",
          title: "Học sinh vừa tạo form soạn bài từ đề cương",
          message: `${user.displayName} (lớp ${klass.name}) đã tải đề cương "${outline.title}" và chọn bạn là giáo viên phụ trách.`,
          link: `/teacher/prep/${outline.id}`,
        });
      }
    }

    revalidatePath("/prep");
    revalidatePath("/teacher/prep");

    const classNames = classes.map((c) => c.name).join(", ");
    return success(
      classes.length > 1
        ? `Đã giao form soạn bài cho ${classes.length} lớp (${classNames})!`
        : `Đã tạo và giao form soạn bài cho lớp ${classNames}!`,
      { id: createdIds[0], ids: createdIds, count: createdIds.length },
    );
  } catch (err) {
    return handleActionError(err);
  }
}

export async function recallOutlineAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser(["TEACHER", "ADMIN"]);
    const id = String(formData.get("id") ?? "");
    const outline = await prisma.studyOutline.findUnique({
      where: { id },
      include: { class: true },
    });
    if (!outline) return fail("Không tìm thấy đề cương cần thu hồi.");
    if (
      user.role === "TEACHER" &&
      outline.assignedTeacherId !== user.id &&
      outline.createdById !== user.id &&
      outline.class.homeroomTeacherId !== user.id
    ) {
      return fail("Bạn không có quyền thu hồi đề cương của giáo viên khác.");
    }
    if (outline.status === "RECALLED") return fail("Đề cương này đã được thu hồi trước đó.");

    await prisma.studyOutline.update({ where: { id: outline.id }, data: { status: "RECALLED" } });

    const students = await prisma.user.findMany({
      where: { classId: outline.classId, role: { key: "STUDENT" }, status: "ACTIVE" },
      select: { id: true },
    });
    await notifyMany(
      students.map((s) => s.id),
      {
        type: "SYSTEM",
        title: `Đã thu hồi đề cương: ${outline.title}`,
        message: `${user.displayName} đã thu hồi bài soạn lớp ${outline.class.name}. Bạn không cần nộp bài tập này.`,
        link: "/prep",
      },
    );
    await logModeration(user.id, "RECALL_OUTLINE", "OUTLINE", outline.id, `Thu hồi lớp ${outline.class.name}: ${outline.title}`);

    revalidatePath("/prep");
    revalidatePath(`/prep/${outline.id}`);
    revalidatePath("/teacher/prep");
    revalidatePath(`/teacher/prep/${outline.id}`);
    revalidatePath("/", "layout");
    return success(`Đã thu hồi đề cương "${outline.title}" khỏi lớp ${outline.class.name}!`);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function restoreOutlineAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser(["TEACHER", "ADMIN"]);
    const id = String(formData.get("id") ?? "");
    const outline = await prisma.studyOutline.findUnique({
      where: { id },
      include: { class: true },
    });
    if (!outline) return fail("Không tìm thấy đề cương.");
    if (
      user.role === "TEACHER" &&
      outline.assignedTeacherId !== user.id &&
      outline.createdById !== user.id &&
      outline.class.homeroomTeacherId !== user.id
    ) {
      return fail("Bạn không có quyền mở lại đề cương này.");
    }

    await prisma.studyOutline.update({ where: { id: outline.id }, data: { status: "OPEN" } });

    const students = await prisma.user.findMany({
      where: { classId: outline.classId, role: { key: "STUDENT" }, status: "ACTIVE" },
      select: { id: true },
    });
    await notifyMany(
      students.map((s) => s.id),
      {
        type: "SYSTEM",
        title: `Mở lại đề cương soạn bài: ${outline.title}`,
        message: `${user.displayName} đã mở lại bài soạn cho lớp ${outline.class.name}.`,
        link: `/prep/${outline.id}`,
      },
    );
    await logModeration(user.id, "RESTORE_OUTLINE", "OUTLINE", outline.id, `Mở lại lớp ${outline.class.name}: ${outline.title}`);

    revalidatePath("/prep");
    revalidatePath(`/prep/${outline.id}`);
    revalidatePath("/teacher/prep");
    revalidatePath(`/teacher/prep/${outline.id}`);
    revalidatePath("/", "layout");
    return success(`Đã giao lại đề cương cho lớp ${outline.class.name}!`);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateOutlineQuestionsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser(["TEACHER", "ADMIN"]);
    const id = String(formData.get("id") ?? "");
    const questionsJson = String(formData.get("questionsJson") ?? "[]");

    const outline = await prisma.studyOutline.findUnique({ where: { id }, include: { class: true } });
    if (!outline) return fail("Không tìm thấy đề cương.");
    if (
      user.role === "TEACHER" &&
      outline.assignedTeacherId !== user.id &&
      outline.createdById !== user.id &&
      outline.class.homeroomTeacherId !== user.id
    ) {
      return fail("Bạn không có quyền chỉnh sửa câu hỏi của đề cương này.");
    }

    const parsedQ = parseQuestionsJson(questionsJson);
    if (!parsedQ.ok) return fail(parsedQ.error, parsedQ.errors);
    const parsedQuestions = parsedQ.data;

    await prisma.studyOutline.update({
      where: { id: outline.id },
      data: { questions: JSON.stringify(parsedQuestions) },
    });
    await logModeration(user.id, "UPDATE_OUTLINE_QUESTIONS", "OUTLINE", outline.id, `Cập nhật ${parsedQuestions.length} câu hỏi`);

    revalidatePath(`/teacher/prep/${outline.id}`);
    revalidatePath(`/prep/${outline.id}`);
    revalidatePath("/prep");
    return success(`Đã lưu ${parsedQuestions.length} câu hỏi cho đề cương!`);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteOutlineAction(formData: FormData) {
  const user = await assertUser(["TEACHER", "ADMIN"]);
  const id = String(formData.get("id") ?? "");
  const outline = await prisma.studyOutline.findUnique({ where: { id }, include: { class: true } });
  if (!outline) return;
  if (
    user.role === "TEACHER" &&
    outline.assignedTeacherId !== user.id &&
    outline.createdById !== user.id &&
    outline.class.homeroomTeacherId !== user.id
  ) {
    return;
  }

  // Only remove the physical file if no other class outline still references it
  if (outline.sourceFileKey) {
    const others = await prisma.studyOutline.count({
      where: { sourceFileKey: outline.sourceFileKey, id: { not: outline.id } },
    });
    if (others === 0) await deleteStoredFile(outline.sourceFileKey);
  }
  await prisma.studyOutline.delete({ where: { id } });
  await logModeration(user.id, "DELETE_OUTLINE", "OUTLINE", id, `${outline.title} (Lớp ${outline.class.name})`);
  revalidatePath("/prep");
  revalidatePath("/teacher/prep");
  revalidatePath("/", "layout");
  redirect("/teacher/prep");
}

// ───────────────────── Student Prep Submission ─────────────────────

export async function savePrepSubmissionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser();
    const outlineId = String(formData.get("outlineId") ?? "");
    const intent = String(formData.get("intent") ?? "draft") === "submit" ? "submit" : "draft";

    const outline = await prisma.studyOutline.findUnique({
      where: { id: outlineId },
      include: { class: true, assignedTeacher: { include: { profile: true } } },
    });
    if (!outline) return fail("Không tìm thấy đề cương soạn bài.");
    if (outline.status !== "OPEN") {
      return fail("Đề cương này đã được giáo viên thu hồi hoặc đóng lại, không thể nộp bài.");
    }
    if (user.role === "STUDENT" && user.classId !== outline.classId) {
      return fail("Đề cương này dành cho lớp khác.");
    }

    const questions: PrepQuestion[] = JSON.parse(outline.questions || "[]");
    const answers: Record<string, string> = {};
    const errors: Record<string, string> = {};

    for (const q of questions) {
      const val = String(formData.get(`ans_${q.id}`) ?? "").trim();
      answers[q.id] = val;
      if (intent === "submit" && q.required && !val) {
        errors[q.id] = "Vui lòng trả lời câu hỏi bắt buộc này trước khi nộp bài.";
      }
    }

    if (Object.keys(errors).length > 0) {
      return fail(`Còn ${Object.keys(errors).length} câu hỏi bắt buộc chưa được trả lời.`, errors);
    }

    const existing = await prisma.prepSubmission.findUnique({
      where: { outlineId_studentId: { outlineId: outline.id, studentId: user.id } },
    });

    const nextStatus = intent === "submit" ? "SUBMITTED" : existing?.status === "REVIEWED" ? "REVIEWED" : "DRAFT";

    const submission = await prisma.prepSubmission.upsert({
      where: { outlineId_studentId: { outlineId: outline.id, studentId: user.id } },
      update: {
        answers: JSON.stringify(answers),
        status: nextStatus,
        submittedAt: intent === "submit" ? new Date() : existing?.submittedAt ?? null,
      },
      create: {
        outlineId: outline.id,
        studentId: user.id,
        answers: JSON.stringify(answers),
        status: nextStatus,
        visibility: "PRIVATE", // Always private by default per student!
        submittedAt: intent === "submit" ? new Date() : null,
      },
    });

    if (intent === "submit") {
      // Notify the exact literature teacher assigned to that lesson/period
      await notify(outline.assignedTeacherId, {
        type: "NEW_SUBMISSION",
        title: "Học sinh đã nộp bài soạn theo đề cương",
        message: `${user.displayName} (Lớp ${outline.class.name}) vừa nộp bài soạn "${outline.title}"${outline.lessonPeriod ? ` · ${outline.lessonPeriod}` : ""}.`,
        link: `/teacher/prep/${outline.id}/${submission.id}`,
      });
      await logActivity(
        user.id,
        "PREP_SUBMIT",
        `đã nộp bài soạn "${outline.title}"`,
        `/prep/submissions/${submission.id}`,
      );
    }

    revalidatePath("/prep");
    revalidatePath(`/prep/${outline.id}`);
    revalidatePath(`/prep/submissions/${submission.id}`);
    revalidatePath(`/teacher/prep`);
    revalidatePath(`/teacher/prep/${outline.id}`);

    const teacherName = outline.assignedTeacher.profile?.displayName ?? outline.assignedTeacher.fullName;
    return success(
      intent === "submit"
        ? `Đã nộp bài soạn và gửi thông báo tới ${teacherName}! (Bài soạn đang ở chế độ riêng tư)`
        : "Đã lưu bản nháp bài soạn!",
      { submissionId: submission.id, status: nextStatus },
    );
  } catch (err) {
    return handleActionError(err);
  }
}

// ───────────────────── Teacher Review & Privacy/Sharing Controls ─────────────────────

const teacherReviewSchema = z.object({
  submissionId: z.string().min(1),
  teacherRating: z.string().trim().max(80).optional().default(""),
  teacherFeedback: z.string().trim().min(3, "Nhập nhận xét tối thiểu 3 ký tự").max(3000),
});

export async function reviewPrepSubmissionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const teacher = await assertUser(["TEACHER", "ADMIN"]);
    const raw = Object.fromEntries(formData);
    const data = teacherReviewSchema.parse(raw);

    const submission = await prisma.prepSubmission.findUnique({
      where: { id: data.submissionId },
      include: { outline: true, student: { include: { profile: true } } },
    });
    if (!submission) return fail("Không tìm thấy bài soạn.");

    const questions: PrepQuestion[] = JSON.parse(submission.outline.questions || "[]");
    const questionNotes: Record<string, string> = {};
    for (const q of questions) {
      const note = String(formData.get(`note_${q.id}`) ?? "").trim();
      if (note) questionNotes[q.id] = note;
    }

    await prisma.prepSubmission.update({
      where: { id: submission.id },
      data: {
        teacherRating: data.teacherRating || null,
        teacherFeedback: data.teacherFeedback,
        questionNotes: JSON.stringify(questionNotes),
        status: "REVIEWED",
        reviewedById: teacher.id,
        reviewedAt: new Date(),
      },
    });

    await notify(submission.studentId, {
      type: "SUBMISSION_APPROVED",
      title: "Giáo viên đã nhận xét bài soạn của bạn",
      message: `${teacher.displayName} vừa đánh giá bài soạn "${submission.outline.title}"${data.teacherRating ? ` (${data.teacherRating})` : ""}.`,
      link: `/prep/submissions/${submission.id}`,
    });
    await logModeration(teacher.id, "REVIEW_PREP", "PREP_SUBMISSION", submission.id, data.teacherRating || "Đã nhận xét");

    revalidatePath(`/teacher/prep/${submission.outlineId}`);
    revalidatePath(`/teacher/prep/${submission.outlineId}/${submission.id}`);
    revalidatePath(`/prep/submissions/${submission.id}`);
    revalidatePath("/prep");
    return success("Đã lưu nhận xét và gửi thông báo cho học sinh!");
  } catch (err) {
    return handleActionError(err);
  }
}

export async function grantPeerPermissionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const teacher = await assertUser(["TEACHER", "ADMIN"]);
    const submissionId = String(formData.get("submissionId") ?? "");
    const reviewerId = String(formData.get("reviewerId") ?? "");
    const canReview = formData.get("canReview") !== "false";

    const [submission, reviewer] = await Promise.all([
      prisma.prepSubmission.findUnique({
        where: { id: submissionId },
        include: { outline: true, student: { include: { profile: true } } },
      }),
      prisma.user.findUnique({ where: { id: reviewerId }, include: { role: true, profile: true } }),
    ]);
    if (!submission) return fail("Không tìm thấy bài soạn.");
    if (submission.status === "DRAFT") return fail("Học sinh chưa nộp bài, chưa thể phân quyền đánh giá chéo.");
    if (!reviewer || reviewer.status !== "ACTIVE") return fail("Không tìm thấy học sinh được chọn.");
    if (reviewer.id === submission.studentId) return fail("Không thể phân quyền đánh giá cho chính tác giả bài soạn.");

    await prisma.prepPeerPermission.upsert({
      where: { submissionId_reviewerId: { submissionId: submission.id, reviewerId: reviewer.id } },
      update: { canReview, grantedById: teacher.id },
      create: { submissionId: submission.id, reviewerId: reviewer.id, grantedById: teacher.id, canReview },
    });

    const studentName = submission.student.profile?.displayName ?? submission.student.fullName;
    await notify(reviewer.id, {
      type: "SYSTEM",
      title: canReview ? "Bạn được phân quyền đánh giá bài soạn" : "Bạn được chia sẻ xem bài soạn",
      message: `${teacher.displayName} đã cấp quyền cho bạn ${canReview ? "xem và nhận xét" : "xem"} bài soạn "${submission.outline.title}" của ${studentName}.`,
      link: `/prep/submissions/${submission.id}`,
    });
    await logModeration(
      teacher.id,
      "GRANT_PREP_PEER",
      "PREP_SUBMISSION",
      submission.id,
      `Cấp quyền cho ${reviewer.fullName} (canReview=${canReview})`,
    );

    revalidatePath(`/teacher/prep/${submission.outlineId}/${submission.id}`);
    revalidatePath(`/prep/submissions/${submission.id}`);
    revalidatePath("/prep");
    return success(`Đã phân quyền cho ${reviewer.profile?.displayName ?? reviewer.fullName}!`);
  } catch (err) {
    return handleActionError(err);
  }
}

export async function revokePeerPermissionAction(formData: FormData) {
  const teacher = await assertUser(["TEACHER", "ADMIN"]);
  const submissionId = String(formData.get("submissionId") ?? "");
  const reviewerId = String(formData.get("reviewerId") ?? "");
  const submission = await prisma.prepSubmission.findUnique({ where: { id: submissionId } });
  if (!submission) return;
  await prisma.prepPeerPermission.deleteMany({ where: { submissionId, reviewerId } });
  await logModeration(teacher.id, "REVOKE_PREP_PEER", "PREP_SUBMISSION", submissionId, `Thu hồi quyền userId=${reviewerId}`);
  revalidatePath(`/teacher/prep/${submission.outlineId}/${submissionId}`);
  revalidatePath(`/prep/submissions/${submissionId}`);
  revalidatePath("/prep");
}

export async function updatePrepSharingAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const teacher = await assertUser(["TEACHER", "ADMIN"]);
    const submissionId = String(formData.get("submissionId") ?? "");
    const visibility = formData.get("visibility") === "CLASS_SHARED" ? "CLASS_SHARED" : "PRIVATE";
    const allowClassReview = formData.get("allowClassReview") === "on";

    const submission = await prisma.prepSubmission.findUnique({
      where: { id: submissionId },
      include: { outline: { include: { class: true } }, student: { include: { profile: true } } },
    });
    if (!submission) return fail("Không tìm thấy bài soạn.");
    if (visibility === "CLASS_SHARED" && submission.status === "DRAFT") {
      return fail("Chỉ có thể chia sẻ bài soạn sau khi học sinh đã nộp bài.");
    }

    const wasPrivate = submission.visibility !== "CLASS_SHARED";
    await prisma.prepSubmission.update({
      where: { id: submission.id },
      data: {
        visibility,
        allowClassReview: visibility === "CLASS_SHARED" ? allowClassReview : false,
      },
    });

    if (visibility === "CLASS_SHARED" && wasPrivate) {
      const classmates = await prisma.user.findMany({
        where: {
          classId: submission.outline.classId,
          role: { key: "STUDENT" },
          status: "ACTIVE",
          id: { not: submission.studentId },
        },
        select: { id: true },
      });
      const authorName = submission.student.profile?.displayName ?? submission.student.fullName;
      await notifyMany(
        classmates.map((c) => c.id),
        {
          type: "SYSTEM",
          title: `Bài soạn tham khảo lớp ${submission.outline.class.name}`,
          message: `${teacher.displayName} đã chia sẻ bài soạn "${submission.outline.title}" của ${authorName} cho cả lớp cùng xem${allowClassReview ? " và nhận xét" : ""}.`,
          link: `/prep/submissions/${submission.id}`,
        },
      );
    }

    await logModeration(
      teacher.id,
      visibility === "CLASS_SHARED" ? "SHARE_PREP_CLASS" : "UNSHARE_PREP_CLASS",
      "PREP_SUBMISSION",
      submission.id,
      `Lớp ${submission.outline.class.name} (allowClassReview=${allowClassReview})`,
    );

    revalidatePath(`/teacher/prep/${submission.outlineId}`);
    revalidatePath(`/teacher/prep/${submission.outlineId}/${submission.id}`);
    revalidatePath(`/prep/submissions/${submission.id}`);
    revalidatePath("/prep");
    return success(
      visibility === "CLASS_SHARED"
        ? `Đã chia sẻ bài soạn cho toàn bộ học sinh lớp ${submission.outline.class.name}!`
        : "Đã chuyển bài soạn về chế độ riêng tư.",
    );
  } catch (err) {
    return handleActionError(err);
  }
}

// ───────────────────── Peer Student Review Action ─────────────────────

const peerReviewSchema = z.object({
  submissionId: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  strength: z.string().trim().max(400).optional().default(""),
  suggestion: z.string().trim().max(400).optional().default(""),
  comment: z.string().trim().min(5, "Nhập nhận xét tối thiểu 5 ký tự").max(1500),
});

export async function submitPeerReviewAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser();
    const data = peerReviewSchema.parse(Object.fromEntries(formData));

    const submission = await prisma.prepSubmission.findUnique({
      where: { id: data.submissionId },
      include: { outline: true },
    });
    if (!submission) return fail("Không tìm thấy bài soạn.");

    const access = await checkPrepAccess(user, submission);
    if (!access.canReviewAsPeer) {
      return fail("Bạn chưa được giáo viên phân quyền đánh giá bài soạn này.");
    }

    const filter = await checkContent(`${data.strength} ${data.suggestion} ${data.comment}`);
    if (filter.flagged) {
      return fail("Nhận xét chứa từ ngữ chưa phù hợp. Hãy góp ý với tinh thần tích cực và tôn trọng bạn nhé!");
    }

    await prisma.prepPeerReview.upsert({
      where: { submissionId_reviewerId: { submissionId: submission.id, reviewerId: user.id } },
      update: {
        rating: data.rating,
        strength: data.strength || null,
        suggestion: data.suggestion || null,
        comment: data.comment,
      },
      create: {
        submissionId: submission.id,
        reviewerId: user.id,
        rating: data.rating,
        strength: data.strength || null,
        suggestion: data.suggestion || null,
        comment: data.comment,
      },
    });

    await notify(submission.studentId, {
      type: "NEW_COMMENT",
      title: "Bạn cùng lớp đã đánh giá bài soạn của bạn",
      message: `${user.displayName} đã gửi nhận xét (${data.rating}★) cho bài soạn "${submission.outline.title}".`,
      link: `/prep/submissions/${submission.id}`,
    });

    revalidatePath(`/prep/submissions/${submission.id}`);
    revalidatePath(`/teacher/prep/${submission.outlineId}/${submission.id}`);
    return success("Đã gửi đánh giá nhận xét cho bạn!");
  } catch (err) {
    return handleActionError(err);
  }
}
