import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });

  const url = new URL(req.url);
  const clientVersion = url.searchParams.get("v") ?? "";

  // Two fast indexed queries: unread counts + latest 10 items (so content edits like recalled messages invalidate version immediately)
  const [unreadRows, items] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id, isRead: false },
      select: { type: true, link: true, createdAt: true },
    }),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        link: true,
        isRead: true,
        createdAt: true,
      },
    }),
  ]);

  const unread = unreadRows.length;
  let unreadChat = 0;
  const unreadChatByClass: Record<string, number> = {};
  let latestUnreadMs = 0;

  for (const r of unreadRows) {
    const ms = r.createdAt.getTime();
    if (ms > latestUnreadMs) latestUnreadMs = ms;
    if (r.type === "CLASS_CHAT") {
      unreadChat++;
      if (r.link && r.link.startsWith("/chat?classId=")) {
        const classId = r.link.slice("/chat?classId=".length).split("&")[0];
        if (classId) unreadChatByClass[classId] = (unreadChatByClass[classId] ?? 0) + 1;
      }
    }
  }

  const itemsSig = items
    .map((n) => `${n.id}:${n.isRead ? 1 : 0}:${n.createdAt.getTime()}:${n.title.length}:${n.message.length}`)
    .join("|");
  const version = `${unread}:${unreadChat}:${latestUnreadMs}:${itemsSig}`;

  if (clientVersion && clientVersion === version) {
    return NextResponse.json({
      ok: true,
      unchanged: true,
      version,
      unread,
      unreadChat,
      unreadChatByClass,
    });
  }

  return NextResponse.json({
    ok: true,
    unchanged: false,
    version,
    unread,
    unreadChat,
    unreadChatByClass,
    items: items.map((n) => ({
      ...n,
      createdAt: n.createdAt.toISOString(),
    })),
  });
}
