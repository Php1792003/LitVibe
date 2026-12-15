import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import {
  CHAT_MESSAGE_INCLUDE,
  canAccessClassChat,
  canModerateClassChat,
  serializeChatMessage,
  syncNotificationsOnMessageRecall,
} from "@/lib/chat-access";
import { deleteStoredFile } from "@/lib/storage";
import { logModeration, notifyMany } from "@/lib/services";

export async function PATCH(req: Request, context: { params: Promise<{ classId: string; messageId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });

  const { classId, messageId } = await context.params;
  if (!(await canModerateClassChat(user, classId))) {
    return NextResponse.json({ error: "Chỉ giáo viên phụ trách lớp hoặc quản trị viên mới có thể ghim tin nhắn." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const action = body?.action;
  if (action !== "PIN" && action !== "UNPIN") {
    return NextResponse.json({ error: "Thao tác không hợp lệ." }, { status: 400 });
  }

  const existing = await prisma.classChatMessage.findFirst({
    where: { id: messageId, classId, isDeleted: false },
    include: {
      class: {
        select: {
          name: true,
          students: { where: { role: { key: "STUDENT" }, status: "ACTIVE" }, select: { id: true } },
        },
      },
    },
  });
  if (!existing) return NextResponse.json({ error: "Không tìm thấy tin nhắn." }, { status: 404 });

  const updated = await prisma.classChatMessage.update({
    where: { id: existing.id },
    data: { isPinned: action === "PIN" },
    include: CHAT_MESSAGE_INCLUDE,
  });

  if (action === "PIN") {
    const recipientIds = existing.class.students.map((s) => s.id).filter((id) => id !== user.id);
    await notifyMany(recipientIds, {
      type: "SYSTEM",
      title: `Tin nhắn mới được ghim ở Lớp ${existing.class.name}`,
      message: existing.content ? existing.content.slice(0, 140) : existing.attachmentName || "Tệp đính kèm mới",
      link: `/chat?classId=${classId}&msg=${existing.id}`,
    });
  }

  return NextResponse.json({ ok: true, message: serializeChatMessage(updated, user.id) });
}

export async function DELETE(_req: Request, context: { params: Promise<{ classId: string; messageId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });

  const { classId, messageId } = await context.params;
  if (!(await canAccessClassChat(user, classId))) {
    return NextResponse.json({ error: "Bạn không có quyền truy cập phòng chat này." }, { status: 403 });
  }

  const existing = await prisma.classChatMessage.findFirst({
    where: { id: messageId, classId },
    select: {
      id: true,
      senderId: true,
      content: true,
      attachmentKey: true,
      attachmentName: true,
      attachmentKind: true,
      isDeleted: true,
      class: { select: { name: true } },
      sender: { select: { fullName: true, profile: { select: { displayName: true } } } },
    },
  });
  if (!existing) return NextResponse.json({ error: "Không tìm thấy tin nhắn." }, { status: 404 });

  const isMod = await canModerateClassChat(user, classId);
  if (existing.senderId !== user.id && !isMod) {
    return NextResponse.json({ error: "Bạn chỉ có thể thu hồi tin nhắn của chính mình." }, { status: 403 });
  }

  if (existing.attachmentKey) {
    await deleteStoredFile(existing.attachmentKey);
  }

  const senderName = existing.sender.profile?.displayName ?? existing.sender.fullName;

  await Promise.all([
    prisma.classChatReaction.deleteMany({ where: { messageId: existing.id } }),
    prisma.classChatMessage.update({
      where: { id: existing.id },
      data: {
        isDeleted: true,
        isPinned: false,
        deletedById: user.id,
        attachmentKey: null,
        attachmentName: null,
        attachmentKind: null,
      },
    }),
    syncNotificationsOnMessageRecall({
      classId,
      className: existing.class.name,
      messageId: existing.id,
      senderName,
      content: existing.content,
      attachmentName: existing.attachmentName,
      attachmentKind: existing.attachmentKind,
      recalledBySelf: existing.senderId === user.id,
    }),
  ]);

  if (existing.senderId !== user.id && isMod) {
    await logModeration(user.id, "DELETE_CHAT_MESSAGE", "CLASS_CHAT_MESSAGE", existing.id, `Xóa tin nhắn trong phòng chat lớp`);
  }

  return NextResponse.json({ ok: true });
}
