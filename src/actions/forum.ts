"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertUser, isStaff } from "@/lib/auth";
import { evaluateAchievements } from "@/lib/achievements";
import { checkContent, getSetting, logActivity, notify, notifyMany, rateLimit } from "@/lib/services";
import { fail, handleActionError, success, type ActionState } from "@/lib/action-utils";
import { COMMENT_TYPES, REPORT_REASONS } from "@/lib/constants";

export async function toggleLikeAction(workId: string) {
  const user = await assertUser();
  const work = await prisma.publishedWork.findUnique({ where: { id: workId } });
  if (!work || work.status !== "VISIBLE") return { ok: false, liked: false, likeCount: 0 };

  const existing = await prisma.like.findUnique({ where: { userId_workId: { userId: user.id, workId } } });
  if (existing) {
    await prisma.$transaction([
      prisma.like.delete({ where: { id: existing.id } }),
      prisma.publishedWork.update({ where: { id: workId }, data: { likeCount: { decrement: 1 } } }),
    ]);
    revalidatePath(`/forum/${workId}`);
    revalidatePath("/forum");
    return { ok: true, liked: false, likeCount: Math.max(0, work.likeCount - 1) };
  }

  await prisma.$transaction([
    prisma.like.create({ data: { userId: user.id, workId } }),
    prisma.publishedWork.update({ where: { id: workId }, data: { likeCount: { increment: 1 } } }),
  ]);
  await evaluateAchievements(work.authorId);
  revalidatePath(`/forum/${workId}`);
  revalidatePath("/forum");
  return { ok: true, liked: true, likeCount: work.likeCount + 1 };
}

export async function shareWorkAction(workId: string) {
  await assertUser();
  const work = await prisma.publishedWork.findUnique({ where: { id: workId } });
  if (!work || work.status !== "VISIBLE") return { ok: false };
  await prisma.publishedWork.update({ where: { id: workId }, data: { shareCount: { increment: 1 } } });
  revalidatePath(`/forum/${workId}`);
  return { ok: true, shareCount: work.shareCount + 1 };
}

const commentSchema = z.object({
  workId: z.string().min(1),
  type: z.enum(COMMENT_TYPES).default("GENERAL"),
  content: z.string().trim().min(4, "Bình luận tối thiểu 4 ký tự").max(2000),
});

export async function postCommentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser();
    if (!rateLimit(`comment:${user.id}`, 20, 5 * 60 * 1000)) {
      return fail("Bạn bình luận quá nhanh, hãy chậm lại một chút nhé.");
    }
    const data = commentSchema.parse(Object.fromEntries(formData));
    const work = await prisma.publishedWork.findUnique({ where: { id: data.workId } });
    if (!work || work.status !== "VISIBLE") return fail("Không tìm thấy tác phẩm.");

    const premod = (await getSetting("commentPremoderation")) === "true";
    const filter = await checkContent(data.content);
    const shouldHold = !isStaff(user.role) && (premod || filter.flagged);

    await prisma.comment.create({
      data: {
        workId: work.id,
        authorId: user.id,
        type: data.type,
        content: data.content,
        status: shouldHold ? "PENDING" : "VISIBLE",
        flagged: filter.flagged,
      },
    });

    if (!shouldHold) {
      await prisma.publishedWork.update({ where: { id: work.id }, data: { commentCount: { increment: 1 } } });
      if (work.authorId !== user.id) {
        const isQ = data.type === "QUESTION";
        await notify(work.authorId, {
          type: isQ ? "NEW_QUESTION" : "NEW_COMMENT",
          title: isQ ? "Bạn đọc đặt câu hỏi cho bạn" : "Phản hồi tích cực mới",
          message: `${user.displayName} đã ${isQ ? "đặt câu hỏi" : "bình luận"} dưới tác phẩm "${work.title}".`,
          link: `/forum/${work.id}`,
        });
      }
      await logActivity(user.id, "COMMENT", `đã phản hồi tác phẩm "${work.title}"`, `/forum/${work.id}`);
      await evaluateAchievements(user.id);
    } else {
      // Alert teachers when flagged
      const teachers = await prisma.user.findMany({ where: { role: { key: "TEACHER" }, status: "ACTIVE" }, select: { id: true } });
      await notifyMany(
        teachers.map((t) => t.id),
        {
          type: "SYSTEM",
          title: filter.flagged ? "Bình luận bị hệ thống gắn cờ" : "Có bình luận mới chờ duyệt",
          message: `${user.displayName} vừa gửi bình luận dưới bài "${work.title}" cần kiểm duyệt.`,
          link: "/teacher/moderation",
        },
      );
    }

    revalidatePath(`/forum/${work.id}`);
    revalidatePath("/forum");
    revalidatePath("/teacher/moderation");

    return success(
      shouldHold
        ? filter.flagged
          ? "Bình luận của bạn chứa từ ngữ cần giáo viên kiểm tra trước khi hiển thị."
          : "Bình luận đã được gửi và đang chờ giáo viên duyệt."
        : "Đã đăng phản hồi tích cực!",
    );
  } catch (err) {
    return handleActionError(err);
  }
}

const replySchema = z.object({
  commentId: z.string().min(1),
  content: z.string().trim().min(2, "Phản hồi tối thiểu 2 ký tự").max(1500),
});

export async function postReplyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser();
    if (!rateLimit(`reply:${user.id}`, 25, 5 * 60 * 1000)) return fail("Bạn thao tác quá nhanh.");
    const data = replySchema.parse(Object.fromEntries(formData));
    const comment = await prisma.comment.findUnique({ where: { id: data.commentId }, include: { work: true } });
    if (!comment || comment.status !== "VISIBLE") return fail("Không tìm thấy bình luận.");

    const premod = (await getSetting("commentPremoderation")) === "true";
    const filter = await checkContent(data.content);
    const shouldHold = !isStaff(user.role) && (premod || filter.flagged);

    await prisma.commentReply.create({
      data: {
        commentId: comment.id,
        authorId: user.id,
        content: data.content,
        status: shouldHold ? "PENDING" : "VISIBLE",
        flagged: filter.flagged,
      },
    });

    if (!shouldHold && comment.authorId !== user.id) {
      await notify(comment.authorId, {
        type: "NEW_REPLY",
        title: "Có phản hồi mới cho bình luận của bạn",
        message: `${user.displayName} đã trả lời bình luận của bạn trong bài "${comment.work.title}".`,
        link: `/forum/${comment.workId}`,
      });
    }

    revalidatePath(`/forum/${comment.workId}`);
    revalidatePath("/teacher/moderation");
    return success(shouldHold ? "Trả lời đã gửi và đang chờ giáo viên kiểm duyệt." : "Đã gửi câu trả lời!");
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteOwnCommentAction(formData: FormData) {
  const user = await assertUser();
  const id = String(formData.get("id") ?? "");
  const c = await prisma.comment.findUnique({ where: { id } });
  if (!c) return;
  if (c.authorId !== user.id && !isStaff(user.role)) return;
  await prisma.comment.delete({ where: { id } });
  if (c.status === "VISIBLE") {
    await prisma.publishedWork.update({ where: { id: c.workId }, data: { commentCount: { decrement: 1 } } });
  }
  revalidatePath(`/forum/${c.workId}`);
}

export async function deleteOwnReplyAction(formData: FormData) {
  const user = await assertUser();
  const id = String(formData.get("id") ?? "");
  const r = await prisma.commentReply.findUnique({ where: { id }, include: { comment: true } });
  if (!r) return;
  if (r.authorId !== user.id && !isStaff(user.role)) return;
  await prisma.commentReply.delete({ where: { id } });
  revalidatePath(`/forum/${r.comment.workId}`);
}

const reportSchema = z
  .object({
    targetType: z.enum(["WORK", "COMMENT", "REPLY"]),
    targetId: z.string().min(1),
    reason: z.enum(REPORT_REASONS),
    details: z.string().trim().max(500, "Chi tiết tối đa 500 ký tự").optional().default(""),
  })
  .refine((d) => d.reason !== "Khác" || d.details.length >= 8, {
    path: ["details"],
    message: "Vui lòng mô tả cụ thể (tối thiểu 8 ký tự) khi chọn lí do Khác.",
  });

export async function createReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser();
    const data = reportSchema.parse(Object.fromEntries(formData));
    await prisma.report.create({
      data: {
        reporterId: user.id,
        targetType: data.targetType,
        targetId: data.targetId,
        reason: data.reason,
        details: data.details || null,
      },
    });
    const teachers = await prisma.user.findMany({ where: { role: { key: "TEACHER" }, status: "ACTIVE" }, select: { id: true } });
    await notifyMany(
      teachers.map((t) => t.id),
      {
        type: "SYSTEM",
        title: "Có báo cáo nội dung cần xem xét",
        message: `${user.displayName} đã báo cáo một nội dung (${data.reason}).`,
        link: "/teacher/moderation",
      },
    );
    revalidatePath("/teacher/moderation");
    return success("Cảm ơn bạn đã báo cáo! Giáo viên sẽ xem xét để giữ cộng đồng LitVibe văn minh.");
  } catch (err) {
    return handleActionError(err);
  }
}
