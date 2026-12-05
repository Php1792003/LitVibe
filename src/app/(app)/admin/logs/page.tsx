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
    include: { actor: { include: { profile: true, role: true } } },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quản trị · Minh bạch & An toàn"
        title="Nhật ký kiểm duyệt & quản trị"
        description="Ghi nhận lịch sử duyệt bài, xử lý bình luận, báo cáo vi phạm và thay đổi cấu hình hệ thống."
      />
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs uppercase text-muted">
              <tr>
                <th className="px-5 py-3">Thời gian</th>
                <th className="px-4 py-3">Người thực hiện</th>
                <th className="px-4 py-3">Hành động</th>
                <th className="px-4 py-3">Đối tượng</th>
                <th className="px-4 py-3">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">{formatDate(l.createdAt, true)}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-navy">{l.actor.profile?.displayName ?? l.actor.fullName}</td>
                  <td className="px-4 py-3"><Badge tone="blue">{l.action}</Badge></td>
                  <td className="px-4 py-3 text-xs text-muted">{l.targetType} · <code>{l.targetId.slice(0, 10)}</code></td>
                  <td className="px-4 py-3 text-xs text-ink">{l.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
