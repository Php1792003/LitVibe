import Link from "next/link";
import type { Metadata } from "next";
import { Bell, CheckCheck, MessageCircleMore, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/client";
import { deleteNotification, markAllNotificationsRead } from "@/actions/notifications";
import { cn, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Thông báo" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const items = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const unread = items.filter((i) => !i.isRead).length;

  return (
    <div>
      <PageHeader
        eyebrow="Hộp thư thông báo"
        title="Thông báo của bạn"
        description="Cập nhật khi bài viết được duyệt, có góp ý từ giáo viên hoặc tương tác từ bạn đọc."
        actions={
          unread > 0 ? (
            <form action={markAllNotificationsRead}>
              <SubmitButton variant="outline" size="sm">
                <CheckCheck /> Đánh dấu tất cả đã đọc ({unread})
              </SubmitButton>
            </form>
          ) : null
        }
      />
      {items.length === 0 ? (
        <EmptyState icon={Bell} title="Chưa có thông báo nào" description="Các thông báo về học tập, duyệt bài và bình luận sẽ xuất hiện tại đây." />
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {items.map((n) => {
            const isChat = n.type === "CLASS_CHAT";
            return (
              <div key={n.id} className={cn("flex items-start justify-between gap-4 px-5 py-4", !n.isRead && "bg-orange-50/40")}>
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span
                    className={cn(
                      "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full",
                      isChat
                        ? !n.isRead
                          ? "bg-navy text-orange"
                          : "bg-navy-50 text-navy-500"
                        : !n.isRead
                          ? "bg-orange-100 text-orange-700"
                          : "bg-cream-200 text-muted",
                    )}
                  >
                    {isChat ? <MessageCircleMore className="size-4" /> : <Bell className="size-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.isRead && <span className="size-2 rounded-full bg-orange" />}
                      <p className="text-sm font-semibold text-navy">{n.title}</p>
                      <span className="text-xs text-muted">· {timeAgo(n.createdAt)}</span>
                    </div>
                    <p
                      className={cn(
                        "mt-1 text-sm text-muted",
                        n.message.includes("Tin nhắn đã được thu hồi") && "italic text-muted/85",
                      )}
                    >
                      {n.message}
                    </p>
                    {n.link && (
                      <Link href={n.link} className="mt-1.5 inline-block text-xs font-semibold text-orange-700 hover:underline">
                        {isChat ? "Mở phòng thảo luận →" : "Mở chi tiết →"}
                      </Link>
                    )}
                  </div>
                </div>
                <form action={deleteNotification}>
                  <input type="hidden" name="id" value={n.id} />
                  <button className="rounded-md p-1.5 text-muted hover:bg-cream hover:text-rose" aria-label="Xóa thông báo">
                    <Trash2 className="size-4" />
                  </button>
                </form>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
