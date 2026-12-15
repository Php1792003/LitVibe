import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canAccessClassChat, serializeChatReactions } from "@/lib/chat-access";
import { CHAT_REACTION_EMOJI_SET } from "@/lib/chat-constants";
import { rateLimit } from "@/lib/services";

export async function POST(
  req: Request,
  context: { params: Promise<{ classId: string; messageId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });

  const { classId, messageId } = await context.params;
  if (!(await canAccessClassChat(user, classId))) {
    return NextResponse.json({ error: "Bạn không thuộc phòng chat của lớp này." }, { status: 403 });
  }

  if (!rateLimit(`chat-react:${user.id}`, 60, 60 * 1000)) {
    return NextResponse.json({ error: "Bạn thao tác quá nhanh, vui lòng chờ giây lát." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const emoji = typeof body?.emoji === "string" ? body.emoji.trim() : "";
  if (!CHAT_REACTION_EMOJI_SET.has(emoji)) {
    return NextResponse.json({ error: "Biểu cảm không hợp lệ." }, { status: 400 });
  }

  const msg = await prisma.classChatMessage.findFirst({
    where: { id: messageId, classId, isDeleted: false },
    select: { id: true },
  });
  if (!msg) {
    return NextResponse.json({ error: "Tin nhắn không tồn tại hoặc đã bị thu hồi." }, { status: 404 });
  }

  const existing = await prisma.classChatReaction.findUnique({
    where: {
      messageId_userId_emoji: {
        messageId: msg.id,
        userId: user.id,
        emoji,
      },
    },
    select: { id: true },
  });

  let added = false;
  if (existing) {
    await prisma.classChatReaction.delete({ where: { id: existing.id } });
  } else {
    await prisma.classChatReaction.create({
      data: {
        messageId: msg.id,
        userId: user.id,
        emoji,
      },
    });
    added = true;
  }

  const rows = await prisma.classChatReaction.findMany({
    where: { messageId: msg.id },
    orderBy: { createdAt: "asc" },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          profile: { select: { displayName: true } },
        },
      },
    },
  });

  return NextResponse.json({
    ok: true,
    added,
    reactions: serializeChatReactions(rows, user.id),
  });
}
