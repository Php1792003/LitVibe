import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { canModerateClassChat } from "@/lib/chat-access";
import { logModeration } from "@/lib/services";

export async function PATCH(req: Request, context: { params: Promise<{ classId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });

  const { classId } = await context.params;
  if (!(await canModerateClassChat(user, classId))) {
    return NextResponse.json({ error: "Chỉ giáo viên phụ trách lớp hoặc quản trị viên mới có quyền này." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const chatMuted = Boolean(body?.chatMuted);

  const updated = await prisma.class.update({
    where: { id: classId },
    data: { chatMuted },
    select: { id: true, name: true, chatMuted: true },
  });

  await logModeration(
    user.id,
    chatMuted ? "MUTE_CLASS_CHAT" : "UNMUTE_CLASS_CHAT",
    "CLASS",
    classId,
    `${chatMuted ? "Tạm khóa" : "Mở lại"} thảo luận phòng chat lớp ${updated.name}`,
  );

  return NextResponse.json({ ok: true, chatMuted: updated.chatMuted });
}
