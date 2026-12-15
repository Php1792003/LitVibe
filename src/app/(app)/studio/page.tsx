import Link from "next/link";
import type { Metadata } from "next";
import { AlertCircle, ArrowRight, ExternalLink, FileText, Paperclip, PenTool, Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, EmptyState, LinkTabs, PageHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { EDITABLE_STATUSES, genreLabel, SUBMISSION_STATUSES, SUBMISSION_STATUS_LABELS, type SubmissionStatus } from "@/lib/constants";
import { cn, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Xưởng sáng tác" };

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requireUser();
  const { status = "ALL" } = await searchParams;
  const activeStatus = SUBMISSION_STATUSES.includes(status as SubmissionStatus) ? status : "ALL";

  const allMine = await prisma.writingSubmission.findMany({
    where: { authorId: user.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      description: true,
      genre: true,
      status: true,
      wordCount: true,
      teacherFeedback: true,
      updatedAt: true,
      challenge: { select: { title: true } },
      publishedWork: { select: { id: true, likeCount: true, commentCount: true, viewCount: true } },
      _count: { select: { attachments: true } },
    },
  });

  const counts = Object.fromEntries(SUBMISSION_STATUSES.map((s) => [s, allMine.filter((x) => x.status === s).length]));
  const items = activeStatus === "ALL" ? allMine : allMine.filter((x) => x.status === activeStatus);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="03 · Xưởng sáng tác & Nộp bài"
        title="Bàn viết của bạn"
        description="Sáng tác đa thể loại (nghị luận, tự sự, biểu cảm, thơ, truyện ngắn, tản văn, video, podcast, tranh minh họa), lưu bản nháp và theo dõi quá trình duyệt bài."
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
            <Link href={`/authors/${user.username}`} className={buttonClasses({ variant: "outline", className: "w-full sm:w-auto" })}>
              Hồ sơ tác giả
            </Link>
            <Link href="/studio/new" className={buttonClasses({ variant: "primary", className: "w-full sm:w-auto" })}>
              <Plus /> Sáng tác mới
            </Link>
          </div>
        }
      />

      <LinkTabs
        active={activeStatus}
        tabs={[
          { key: "ALL", label: "Tất cả", count: allMine.length, href: "/studio" },
          ...SUBMISSION_STATUSES.map((s) => ({
            key: s,
            label: SUBMISSION_STATUS_LABELS[s],
            count: counts[s],
            href: `/studio?status=${s}`,
          })),
        ]}
      />

      {items.length === 0 ? (
        <EmptyState
          icon={PenTool}
          title={activeStatus === "ALL" ? "Bạn chưa có tác phẩm nào" : `Không có bài ở trạng thái "${SUBMISSION_STATUS_LABELS[activeStatus as SubmissionStatus]}"`}
          description="Hãy mở trang viết mới để bắt đầu bản nháp đầu tiên hoặc lấy cảm hứng từ Trạm khám phá!"
          action={
            <Link href="/studio/new" className={buttonClasses()}>
              <Plus /> Bắt đầu sáng tác
            </Link>
          }
        />
      ) : (
        <div className="space-y-3.5">
          {items.map((sub) => {
            const canEdit = EDITABLE_STATUSES.includes(sub.status as SubmissionStatus);
            return (
              <Card key={sub.id} className="p-5 transition hover:border-navy-200">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={sub.status} />
                      <Badge tone="blue">{genreLabel(sub.genre)}</Badge>
                      {sub.challenge && <Badge tone="orange">Thử thách: {sub.challenge.title}</Badge>}
                    </div>
                    <h2 className="mt-2 text-xl font-semibold text-navy">
                      <Link href={`/studio/${sub.id}`} className="hover:text-orange-700">
                        {sub.title}
                      </Link>
                    </h2>
                    {sub.description && <p className="mt-1 text-sm text-muted">{sub.description}</p>}

                    {sub.teacherFeedback && (
                      <div className="mt-3 flex items-start gap-2 rounded-lg border border-plum/20 bg-plum/6 px-3.5 py-2.5 text-xs text-navy">
                        <AlertCircle className="mt-0.5 size-4 shrink-0 text-plum" />
                        <span>
                          <b>Nhận xét giáo viên:</b> {sub.teacherFeedback}
                        </span>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted">
                      <span className="inline-flex items-center gap-1"><FileText className="size-3.5" /> {sub.wordCount} từ</span>
                      {sub._count.attachments > 0 && (
                        <span className="inline-flex items-center gap-1"><Paperclip className="size-3.5" /> {sub._count.attachments} tệp</span>
                      )}
                      <span>Cập nhật {timeAgo(sub.updatedAt)}</span>
                    </div>
                  </div>

                  <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0 sm:flex-wrap sm:items-center">
                    {canEdit && (
                      <Link href={`/studio/${sub.id}/edit`} className={buttonClasses({ variant: "primary", size: "sm", className: "col-span-2 w-full sm:col-span-1 sm:w-auto" })}>
                        <PenTool /> {sub.status === "REVISION" ? "Chỉnh sửa theo góp ý" : "Chỉnh sửa"}
                      </Link>
                    )}
                    {sub.publishedWork && (
                      <Link href={`/forum/${sub.publishedWork.id}`} className={buttonClasses({ variant: "accent", size: "sm", className: "w-full sm:w-auto" })}>
                        <ExternalLink /> Diễn đàn
                      </Link>
                    )}
                    <Link href={`/studio/${sub.id}`} className={buttonClasses({ variant: "outline", size: "sm", className: cn("w-full sm:w-auto", !sub.publishedWork && "col-span-2 sm:col-span-1") })}>
                      Chi tiết <ArrowRight />
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
