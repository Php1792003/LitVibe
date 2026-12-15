import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Nhật ký kiểm duyệt" };

export default async function AdminLogsPage() {
  await requireUser(["ADMIN"]);
  const logs = await prisma.moderationLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      action: true,
      targetType: true,
      targetId: true,
      note: true,
      createdAt: true,
      actor: { select: { fullName: true, profile: { select: { displayName: true } } } },
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quản trị · Minh bạch & An toàn"
        title="Nhật ký kiểm duyệt & quản trị"
        description="Ghi nhận lịch sử duyệt bài, xử lý bình luận, báo cáo vi phạm và thay đổi cấu hình hệ thống."
      />
      {/* Mobile Log Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {logs.map((l) => (
          <Card key={l.id} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone="blue">{l.action}</Badge>
              <span className="text-[11px] text-muted">{formatDate(l.createdAt, true)}</span>
            </div>
            <p className="mt-2.5 text-sm font-semibold text-navy">{l.actor.profile?.displayName ?? l.actor.fullName}</p>
            <p className="mt-0.5 text-xs text-muted">
              Đối tượng: {l.targetType} · <code className="rounded bg-cream px-1 py-0.5 text-[11px] text-navy">{l.targetId.slice(0, 10)}</code>
            </p>
            {l.note && <p className="mt-2 rounded-lg bg-paper px-3 py-2 text-xs leading-relaxed text-ink">{l.note}</p>}
          </Card>
        ))}
      </div>

      {/* Desktop Logs Table (>= md) */}
      <Card className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead className="border-b border-line bg-paper text-[11px] font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="whitespace-nowrap px-5 py-3.5">Thời gian</th>
                <th className="whitespace-nowrap px-4 py-3.5">Người thực hiện</th>
                <th className="whitespace-nowrap px-4 py-3.5">Hành động</th>
                <th className="whitespace-nowrap px-4 py-3.5">Đối tượng</th>
                <th className="whitespace-nowrap px-5 py-3.5">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.map((l) => (
                <tr key={l.id} className="transition-colors hover:bg-paper/60">
                  <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">{formatDate(l.createdAt, true)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-navy">{l.actor.profile?.displayName ?? l.actor.fullName}</td>
                  <td className="whitespace-nowrap px-4 py-3"><Badge tone="blue">{l.action}</Badge></td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">{l.targetType} · <code>{l.targetId.slice(0, 10)}</code></td>
                  <td className="px-5 py-3 text-xs text-ink">{l.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
