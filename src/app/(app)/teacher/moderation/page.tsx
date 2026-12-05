import Link from "next/link";
import type { Metadata } from "next";
import { Check, Eye, EyeOff, Flag, Flame, ShieldCheck, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, EmptyState, LinkTabs, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConfirmSubmit, SubmitButton } from "@/components/ui/client";
import { moderateCommentAction, moderateReplyAction, resolveReportAction, toggleWorkVisibilityAction } from "@/actions/teacher";
import { genreLabel } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Kiểm duyệt bình luận & nội dung" };

export default async function TeacherModerationPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireUser(["TEACHER", "ADMIN"]);
  const { tab = "comments" } = await searchParams;

  const [pendingComments, pendingReplies, openReports, recentWorks] = await Promise.all([
    prisma.comment.findMany({
      where: { OR: [{ status: "PENDING" }, { flagged: true }] },
      orderBy: { createdAt: "desc" },
      include: { author: { include: { profile: true } }, work: { select: { id: true, title: true } } },
    }),
    prisma.commentReply.findMany({
      where: { OR: [{ status: "PENDING" }, { flagged: true }] },
      orderBy: { createdAt: "desc" },
      include: { author: { include: { profile: true } }, comment: { include: { work: { select: { id: true, title: true } } } } },
    }),
    prisma.report.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "desc" },
      include: { reporter: { include: { profile: true } } },
    }),
    prisma.publishedWork.findMany({
      orderBy: { publishedAt: "desc" },
      take: 30,
      include: { author: { include: { profile: true, class: true } } },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Giáo viên · Văn hóa cộng đồng"
        title="Kiểm duyệt bình luận & báo cáo"
        description="Xem xét bình luận bị gắn cờ, xử lý báo cáo vi phạm và quản lý các tác phẩm đang trưng bày trên Diễn đàn đọc."
      />

      <LinkTabs
        active={tab}
        tabs={[
          { key: "comments", label: "Bình luận cần duyệt", count: pendingComments.length + pendingReplies.length, href: "/teacher/moderation?tab=comments" },
          { key: "reports", label: "Báo cáo vi phạm", count: openReports.length, href: "/teacher/moderation?tab=reports" },
          { key: "works", label: "Tác phẩm trên Diễn đàn", count: recentWorks.length, href: "/teacher/moderation?tab=works" },
        ]}
      />

      {tab === "comments" && (
        <div className="space-y-4">
          {pendingComments.length === 0 && pendingReplies.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="Không có bình luận nào cần kiểm duyệt" description="Hệ thống sẽ tự động giữ lại bình luận có từ ngữ nhạy cảm tại đây." />
          ) : (
            <>
              {pendingComments.map((c) => (
                <Card key={c.id} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <Badge tone={c.flagged ? "red" : "orange"}>{c.flagged ? "Bị gắn cờ từ ngữ" : "Chờ duyệt"}</Badge>
                      <span className="font-semibold text-navy">{c.author.profile?.displayName ?? c.author.fullName}</span>
                      <span className="text-muted">trên bài</span>
                      <Link href={`/forum/${c.work.id}`} className="font-semibold text-orange-700 hover:underline">{c.work.title}</Link>
                      <span className="text-muted">· {timeAgo(c.createdAt)}</span>
                    </div>
                  </div>
                  <p className="mt-3 rounded-lg bg-paper p-3 text-sm text-ink">{c.content}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <form action={moderateCommentAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="action" value="APPROVE" />
                      <SubmitButton size="sm" variant="primary"><Check /> Duyệt hiển thị</SubmitButton>
                    </form>
                    <form action={moderateCommentAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="action" value="HIDE" />
                      <SubmitButton size="sm" variant="outline"><EyeOff /> Ẩn</SubmitButton>
                    </form>
                    <form action={moderateCommentAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="action" value="DELETE" />
                      <ConfirmSubmit size="sm" variant="danger" message="Xóa vĩnh viễn bình luận này?"><Trash2 /> Xóa</ConfirmSubmit>
                    </form>
                  </div>
                </Card>
              ))}
              {pendingReplies.map((r) => (
                <Card key={r.id} className="p-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge tone="purple">Trả lời bình luận</Badge>
                    <span className="font-semibold text-navy">{r.author.profile?.displayName ?? r.author.fullName}</span>
                    <span className="text-muted">· {timeAgo(r.createdAt)}</span>
                  </div>
                  <p className="mt-3 rounded-lg bg-paper p-3 text-sm text-ink">{r.content}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <form action={moderateReplyAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="action" value="APPROVE" />
                      <SubmitButton size="sm"><Check /> Duyệt</SubmitButton>
                    </form>
                    <form action={moderateReplyAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="action" value="DELETE" />
                      <ConfirmSubmit size="sm" variant="danger" message="Xóa câu trả lời này?"><Trash2 /> Xóa</ConfirmSubmit>
                    </form>
                  </div>
                </Card>
              ))}
            </>
          )}
        </div>
      )}

      {tab === "reports" && (
        <div className="space-y-4">
          {openReports.length === 0 ? (
            <EmptyState icon={Flag} title="Không có báo cáo nào đang mở" description="Cộng đồng đang hoạt động tích cực và văn minh." />
          ) : (
            openReports.map((rep) => (
              <Card key={rep.id} className="p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge tone="red">{rep.targetType}</Badge>
                  <span className="font-semibold text-navy">{rep.reason}</span>
                  <span className="text-muted">· Báo cáo bởi {rep.reporter.profile?.displayName ?? rep.reporter.fullName} · {timeAgo(rep.createdAt)}</span>
                </div>
                {rep.details && <p className="mt-2 text-sm text-ink">{rep.details}</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <form action={resolveReportAction}>
                    <input type="hidden" name="id" value={rep.id} />
                    <input type="hidden" name="resolution" value="RESOLVED_HIDE" />
                    <SubmitButton size="sm" variant="danger"><EyeOff /> Ẩn nội dung & Đóng báo cáo</SubmitButton>
                  </form>
                  <form action={resolveReportAction}>
                    <input type="hidden" name="id" value={rep.id} />
                    <input type="hidden" name="resolution" value="DISMISSED" />
                    <SubmitButton size="sm" variant="outline">Bỏ qua (hợp lệ)</SubmitButton>
                  </form>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "works" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-paper text-xs uppercase text-muted">
                <tr>
                  <th className="px-5 py-3">Tác phẩm</th>
                  <th className="px-4 py-3">Tác giả</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recentWorks.map((w) => (
                  <tr key={w.id}>
                    <td className="px-5 py-3.5">
                      <Link href={`/forum/${w.id}`} className="font-semibold text-navy hover:text-orange-700">{w.title}</Link>
                      <p className="text-xs text-muted">{genreLabel(w.genre)} · {w.likeCount} thích · {w.commentCount} bình luận</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted">
                      {w.author.profile?.displayName ?? w.author.fullName}
                      {w.author.class ? ` (${w.author.class.name})` : ""}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone={w.status === "VISIBLE" ? "green" : "red"}>{w.status === "VISIBLE" ? "Đang hiển thị" : "Đang ẩn"}</Badge>
                        {w.isFeatured && <Badge tone="orange"><Flame /> Nổi bật</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <form action={toggleWorkVisibilityAction}>
                          <input type="hidden" name="id" value={w.id} />
                          <input type="hidden" name="field" value="featured" />
                          <SubmitButton size="sm" variant="outline">{w.isFeatured ? "Bỏ nổi bật" : "Đặt nổi bật"}</SubmitButton>
                        </form>
                        <form action={toggleWorkVisibilityAction}>
                          <input type="hidden" name="id" value={w.id} />
                          <input type="hidden" name="field" value="status" />
                          <SubmitButton size="sm" variant="ghost">
                            {w.status === "VISIBLE" ? <><EyeOff /> Ẩn</> : <><Eye /> Hiện</>}
                          </SubmitButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
