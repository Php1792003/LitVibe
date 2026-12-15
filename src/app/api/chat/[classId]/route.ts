import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import {
  CHAT_MESSAGE_INCLUDE,
  canAccessClassChat,
  getUnreadChatCountsByClass,
  markClassChatNotificationsRead,
  notifyClassChatMessage,
  serializeChatMessage,
} from "@/lib/chat-access";
import { checkContent, notifyMany, rateLimit } from "@/lib/services";

const sendSchema = z.object({
  content: z.string().trim().max(2000, "Tin nhắn tối đa 2000 ký tự.").default(""),
  replyToId: z.string().trim().optional().nullable(),
  attachmentKey: z.string().trim().optional().nullable(),
  attachmentName: z.string().trim().max(200).optional().nullable(),
  attachmentKind: z.enum(["IMAGE", "DOCUMENT"]).optional().nullable(),
});

export async function GET(req: Request, context: { params: Promise<{ classId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });

  const { classId } = await context.params;
  if (!(await canAccessClassChat(user, classId))) {
    return NextResponse.json({ error: "Bạn không có quyền truy cập phòng chat của lớp này." }, { status: 403 });
  }

  const cls = await prisma.class.findUnique({
    where: { id: classId },
    select: { id: true, chatMuted: true },
  });
  if (!cls) return NextResponse.json({ error: "Không tìm thấy lớp học." }, { status: 404 });

  const url = new URL(req.url);
  const limit = Math.min(200, Math.max(20, Number(url.searchParams.get("limit") ?? 120) || 120));
  const markRead = url.searchParams.get("markRead") === "1";
  const clientVersion = url.searchParams.get("v") ?? "";

  // Ultra-fast fingerprint check + unread counts (avoids heavy 5-table joins & DB writes when room is idle)
  const [latestMsg, msgCount, deletedCount, pinnedCount, reactionCount, unreadChatByClass] = await Promise.all([
    prisma.classChatMessage.findFirst({
      where: { classId },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true },
    }),
    prisma.classChatMessage.count({ where: { classId } }),
    prisma.classChatMessage.count({ where: { classId, isDeleted: true } }),
    prisma.classChatMessage.count({ where: { classId, isPinned: true, isDeleted: false } }),
    prisma.classChatReaction.count({ where: { message: { classId } } }),
    getUnreadChatCountsByClass(user.id),
  ]);

  // Only issue a DB write if this room actually has unread notifications for this user!
  if (markRead && (unreadChatByClass[classId] ?? 0) > 0) {
    await markClassChatNotificationsRead(user.id, classId);
    delete unreadChatByClass[classId];
  }

  const version = `${latestMsg?.id ?? ""}:${msgCount}:${deletedCount}:${pinnedCount}:${reactionCount}:${cls.chatMuted ? 1 : 0}`;
  if (clientVersion && clientVersion === version) {
    return NextResponse.json({
      ok: true,
      unchanged: true,
      version,
      chatMuted: cls.chatMuted,
      unreadChatByClass,
    });
  }

  const [recentDesc, pinnedRows] = await Promise.all([
    prisma.classChatMessage.findMany({
      where: { classId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: CHAT_MESSAGE_INCLUDE,
    }),
    prisma.classChatMessage.findMany({
      where: { classId, isPinned: true, isDeleted: false },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: CHAT_MESSAGE_INCLUDE,
    }),
  ]);

  const messages = recentDesc.reverse().map((m) => serializeChatMessage(m, user.id));
  const pinnedMessages = pinnedRows.map((m) => serializeChatMessage(m, user.id));

  return NextResponse.json({
    ok: true,
    unchanged: false,
    version,
    chatMuted: cls.chatMuted,
    messages,
    pinnedMessages,
    unreadChatByClass,
  });
}

export async function POST(req: Request, context: { params: Promise<{ classId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });

  const { classId } = await context.params;
  if (!(await canAccessClassChat(user, classId))) {
    return NextResponse.json({ error: "Bạn không thuộc phòng chat của lớp này." }, { status: 403 });
  }

  if (!rateLimit(`chat:${user.id}`, 25, 60 * 1000)) {
    return NextResponse.json({ error: "Bạn gửi tin nhắn quá nhanh, vui lòng chậm lại một chút nhé." }, { status: 429 });
  }

  const cls = await prisma.class.findUnique({
    where: { id: classId },
    select: {
      id: true,
      name: true,
      chatMuted: true,
      homeroomTeacherId: true,
      students: { where: { role: { key: "STUDENT" }, status: "ACTIVE" }, select: { id: true } },
    },
  });
  if (!cls) return NextResponse.json({ error: "Không tìm thấy lớp học." }, { status: 404 });

  if (cls.chatMuted && user.role === "STUDENT") {
    return NextResponse.json(
      { error: "Giáo viên đang tạm khóa chat lớp. Chỉ giáo viên có thể gửi thông báo lúc này." },
      { status: 403 },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = sendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Nội dung tin nhắn không hợp lệ." },
      { status: 400 },
    );
  }

  const { content, replyToId, attachmentKey, attachmentName, attachmentKind } = parsed.data;
  if (!content && !attachmentKey) {
    return NextResponse.json({ error: "Hãy nhập nội dung tin nhắn hoặc chọn tệp đính kèm." }, { status: 400 });
  }

  if (attachmentKey && (!attachmentKey.startsWith("chat/") || attachmentKey.includes(".."))) {
    return NextResponse.json({ error: "Tệp đính kèm không hợp lệ." }, { status: 400 });
  }

  // Content safety check (văn hóa ứng xử học đường)
  if (content) {
    const check = await checkContent(content);
    if (check.flagged) {
      return NextResponse.json(
        { error: "Tin nhắn chứa từ ngữ chưa phù hợp với môi trường học đường. Hãy diễn đạt lịch sự hơn nhé!" },
        { status: 400 },
      );
    }
  }

  // Validate reply target belongs to this exact class room
  let validReplyId: string | null = null;
  let replyTargetSenderId: string | null = null;
  if (replyToId) {
    const target = await prisma.classChatMessage.findFirst({
      where: { id: replyToId, classId },
      select: { id: true, senderId: true },
    });
    if (target) {
      validReplyId = target.id;
      replyTargetSenderId = target.senderId;
    }
  }

  const created = await prisma.classChatMessage.create({
    data: {
      classId,
      senderId: user.id,
      content,
      replyToId: validReplyId,
      attachmentKey: attachmentKey || null,
      attachmentName: attachmentKey ? attachmentName || "Tệp đính kèm" : null,
      attachmentKind: attachmentKey ? attachmentKind || "DOCUMENT" : null,
    },
    include: CHAT_MESSAGE_INCLUDE,
  });

  const allRecipientIds = [
    ...cls.students.map((s) => s.id),
    ...(cls.homeroomTeacherId ? [cls.homeroomTeacherId] : []),
    ...(replyTargetSenderId ? [replyTargetSenderId] : []),
  ].filter((id) => id !== user.id);

  // Notify class students with a dedicated high-priority alert when teacher/admin writes @cả lớp / @all
  const isBroadcastAnnouncement = user.role !== "STUDENT" && /@(?:cả lớp|ca lop|all)\b/i.test(content);
  if (isBroadcastAnnouncement) {
    const studentRecipients = Array.from(new Set(cls.students.map((s) => s.id))).filter((id) => id !== user.id);
    await notifyMany(studentRecipients, {
      type: "SYSTEM",
      title: `Thông báo từ ${user.displayName} · Lớp ${cls.name}`,
      message: content.slice(0, 150),
      link: `/chat?classId=${cls.id}&msg=${created.id}`,
    });
  } else {
    const preview = content
      ? content.slice(0, 130)
      : attachmentKind === "IMAGE"
        ? `đã gửi một hình ảnh${attachmentName ? ` (${attachmentName})` : ""}`
        : `đã gửi tệp ${attachmentName || "đính kèm"}`;

    await notifyClassChatMessage({
      classId: cls.id,
      className: cls.name,
      messageId: created.id,
      senderId: user.id,
      senderName: user.displayName,
      recipientIds: allRecipientIds,
      replyToSenderId: replyTargetSenderId,
      preview,
    });
  }

  return NextResponse.json({
    ok: true,
    message: serializeChatMessage(created, user.id),
  });
}
