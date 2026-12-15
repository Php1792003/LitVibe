import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });

  const url = new URL(req.url);
  const clientVersion = url.searchParams.get("v") ?? "";

  // Single fast indexed scan of unread notifications computes unread, unreadChat & unreadChatByClass in one shot
  const [unreadRows, latestNoti] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id, isRead: false },
      select: { type: true, link: true, createdAt: true },
    }),
    prisma.notification.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true },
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

  const version = `${unread}:${unreadChat}:${latestNoti?.id ?? ""}:${latestNoti?.createdAt.getTime() ?? 0}:${latestUnreadMs}`;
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

  const items = await prisma.notification.findMany({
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
  });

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
