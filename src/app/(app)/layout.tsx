import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Sidebar, MobileNavButton } from "@/components/shell/sidebar";
import { HeaderSearch, NotificationBell, UserMenu } from "@/components/shell/header-parts";
import { Footer } from "@/components/shell/footer";
import { AppColumn, AppMain } from "@/components/shell/app-frame";
import { getSetting } from "@/lib/services";
import { Megaphone } from "lucide-react";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const staff = user.role !== "STUDENT";

  const [notifications, unreadGroups, pendingReviews, pendingPreps, pendingComments, pendingReplies, openReports, announcement, schoolName] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { id: true, type: true, title: true, message: true, link: true, isRead: true, createdAt: true },
    }),
    prisma.notification.groupBy({
      by: ["type"],
      where: { userId: user.id, isRead: false },
      _count: true,
    }),
    staff ? prisma.writingSubmission.count({ where: { status: "PENDING" } }) : 0,
    staff
      ? prisma.prepSubmission.count({
          where: {
            status: "SUBMITTED",
            outline: {
              status: "OPEN",
              ...(user.role === "TEACHER" ? { assignedTeacherId: user.id } : {}),
            },
          },
        })
      : 0,
    staff ? prisma.comment.count({ where: { status: "PENDING" } }) : 0,
    staff ? prisma.commentReply.count({ where: { status: "PENDING" } }) : 0,
    staff ? prisma.report.count({ where: { status: "OPEN" } }) : 0,
    getSetting("announcement"),
    getSetting("schoolName"),
  ]);

  let unread = 0;
  let unreadChat = 0;
  for (const g of unreadGroups) {
    unread += g._count;
    if (g.type === "CLASS_CHAT") unreadChat += g._count;
  }

  return (
    <div className="min-h-screen">
      <Sidebar
        role={user.role}
        username={user.username}
        counts={{
          unreadChat,
          pendingReviews,
          pendingPreps,
          moderation: pendingComments + pendingReplies + openReports,
        }}
      />
      <AppColumn>
        <header className="sticky top-0 z-30 shrink-0 border-b border-line/80 bg-white/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
            <MobileNavButton />
            <HeaderSearch />
            <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
              <NotificationBell
                unread={unread}
                items={notifications.map((n) => ({
                  id: n.id,
                  type: n.type,
                  title: n.title,
                  message: n.message,
                  link: n.link,
                  isRead: n.isRead,
                  createdAt: n.createdAt.toISOString(),
                }))}
              />
              <UserMenu
                user={{ displayName: user.displayName, username: user.username, role: user.role, avatarUrl: user.avatarUrl, avatarColor: user.avatarColor, className: user.className }}
              />
            </div>
          </div>
        </header>
        {announcement && (
          <div className="shrink-0 border-b border-orange-100 bg-orange-50 px-4 py-2 text-center text-[13px] text-orange-700">
            <Megaphone className="mr-1.5 inline size-4 align-[-3px]" />
            {announcement}
          </div>
        )}
        <AppMain>{children}</AppMain>
        <Footer schoolName={schoolName} year={new Date().getFullYear()} />
      </AppColumn>
    </div>
  );
}
