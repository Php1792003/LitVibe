import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ClipboardCheck, Paperclip } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Avatar, Card, EmptyState, LinkTabs, PageHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { genreLabel, SUBMISSION_STATUS_LABELS, type SubmissionStatus } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Duyệt bài sáng tác" };

const REVIEW_TABS: SubmissionStatus[] = ["PENDING", "REVISION", "APPROVED", "REJECTED"];

export default async function TeacherSubmissionsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireUser(["TEACHER", "ADMIN"]);
  const { status = "PENDING" } = await searchParams;
  const active = REVIEW_TABS.includes(status as SubmissionStatus) ? status : "PENDING";

  const [groupedCounts, items] = await Promise.all([
    prisma.writingSubmission.groupBy({
      by: ["status"],
      where: { status: { in: REVIEW_TABS } },
      _count: true,
    }),
    prisma.writingSubmission.findMany({
      where: { status: active },
      orderBy: [{ submittedAt: "desc" }, { updatedAt: "desc" }],
      take: 60,
      select: {
        id: true,
        title: true,
        genre: true,
        status: true,
        wordCount: true,
        submittedAt: true,
        updatedAt: true,
        author: {
          select: {
            fullName: true,
            profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
            class: { select: { name: true } },
          },
        },
        _count: { select: { attachments: true } },
      },
    }),
  ]);

  const counts = Object.fromEntries(REVIEW_TABS.map((s) => [s, 0])) as Record<SubmissionStatus, number>;
  for (const g of groupedCounts) {
    if (g.status in counts) counts[g.status as SubmissionStatus] = g._count;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Giáo viên · Phê duyệt sáng tác"
        title="Hàng đợi duyệt tác phẩm"
        description="Đọc bài học sinh gửi, để lại lời nhận xét xây dựng và quyết định công bố lên Diễn đàn đọc."
      />

      <LinkTabs
        active={active}
        tabs={REVIEW_TABS.map((s) => ({
          key: s,
          label: SUBMISSION_STATUS_LABELS[s],
          count: counts[s],
          href: `/teacher/submissions?status=${s}`,
        }))}
      />

      {items.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title={`Không có tác phẩm ở mục "${SUBMISSION_STATUS_LABELS[active as SubmissionStatus]}"`}
          description="Khi học sinh gửi bài mới từ Xưởng sáng tác, bài sẽ xuất hiện ngay tại đây."
        />
      ) : (
        <div className="space-y-3">
          {items.map((sub) => (
            <Card key={sub.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3.5">
                <Avatar
                  name={sub.author.profile?.displayName ?? sub.author.fullName}
                  src={sub.author.profile?.avatarUrl}
                  color={sub.author.profile?.avatarColor}
                  size={40}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={sub.status} />
                    <Badge tone="blue">{genreLabel(sub.genre)}</Badge>
                    {sub.author.class && <Badge tone="neutral">Lớp {sub.author.class.name}</Badge>}
                  </div>
                  <h2 className="mt-1.5 text-lg font-semibold text-navy">{sub.title}</h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Tác giả: <b className="text-navy">{sub.author.profile?.displayName ?? sub.author.fullName}</b> · {sub.wordCount} từ
                    {sub._count.attachments > 0 && (
                      <>
                        {" "}· <Paperclip className="inline size-3" /> {sub._count.attachments} tệp
                      </>
                    )}{" "}
                    · Gửi {sub.submittedAt ? timeAgo(sub.submittedAt) : timeAgo(sub.updatedAt)}
                  </p>
                </div>
              </div>
              <Link href={`/teacher/submissions/${sub.id}`} className={buttonClasses({ variant: active === "PENDING" ? "primary" : "outline", size: "sm", className: "w-full sm:w-auto sm:shrink-0" })}>
                {active === "PENDING" ? "Đọc & Duyệt bài" : "Xem chi tiết"} <ArrowRight />
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
