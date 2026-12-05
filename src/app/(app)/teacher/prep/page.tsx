import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Calendar, FileSpreadsheet, Plus, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, EmptyState, LinkTabs, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Quản lý Đề cương & Bài soạn" };

export default async function TeacherPrepListPage({ searchParams }: { searchParams: Promise<{ scope?: string }> }) {
  const user = await requireUser(["TEACHER", "ADMIN"]);
  const { scope = "mine" } = await searchParams;

  const where = scope === "mine" && user.role === "TEACHER" ? { assignedTeacherId: user.id } : {};

  const [outlines, mineCount, allCount] = await Promise.all([
    prisma.studyOutline.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        class: { include: { _count: { select: { students: true } } } },
        assignedTeacher: { include: { profile: true } },
        submissions: { select: { status: true, visibility: true } },
      },
    }),
    prisma.studyOutline.count({ where: { assignedTeacherId: user.id } }),
    prisma.studyOutline.count(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Giáo viên · Soạn bài theo đề cương AI"
        title="Đề cương & Bài soạn của học sinh"
        description="Upload đề cương để AI tạo form, nhận thông báo khi học sinh nộp bài, nhận xét từng bài soạn và chủ động phân quyền đánh giá chéo hoặc chia sẻ cho cả lớp."
        actions={
          <Link href="/prep/new" className={buttonClasses({ variant: "primary" })}>
            <Plus /> Upload đề cương mới
          </Link>
        }
      />

      <LinkTabs
        active={scope}
        tabs={[
          { key: "mine", label: "Tiết tôi phụ trách", count: mineCount, href: "/teacher/prep?scope=mine" },
          { key: "all", label: "Tất cả đề cương", count: allCount, href: "/teacher/prep?scope=all" },
        ]}
      />

      {outlines.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="Chưa có đề cương nào"
          description="Nhấn Upload đề cương mới để AI sinh form trả lời câu hỏi cho lớp của bạn."
          action={
            <Link href="/prep/new" className={buttonClasses()}>
              <Plus /> Upload đề cương đầu tiên
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {outlines.map((ol) => {
            const submitted = ol.submissions.filter((s) => s.status === "SUBMITTED").length;
            const reviewed = ol.submissions.filter((s) => s.status === "REVIEWED").length;
            const shared = ol.submissions.filter((s) => s.visibility === "CLASS_SHARED").length;
            const totalStudents = ol.class._count.students;
            const teacherName = ol.assignedTeacher.profile?.displayName ?? ol.assignedTeacher.fullName;

            return (
              <Card key={ol.id} className="flex flex-col p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="navy">Lớp {ol.class.name}</Badge>
                    {submitted > 0 && <Badge tone="orange">{submitted} chờ nhận xét</Badge>}
                    {reviewed > 0 && <Badge tone="green">{reviewed} đã nhận xét</Badge>}
                  </div>
                  {shared > 0 && <Badge tone="purple">{shared} bài chia sẻ lớp</Badge>}
                </div>

                <h2 className="mt-3 text-xl font-semibold text-navy">{ol.title}</h2>
                {ol.lessonPeriod && <p className="mt-1 text-xs font-semibold text-orange-700">{ol.lessonPeriod}</p>}
                {ol.description && <p className="mt-2 flex-1 text-sm text-muted">{ol.description}</p>}

                <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-line pt-3.5 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" /> Đã nộp: <b className="text-navy">{submitted + reviewed}/{totalStudents}</b> HS
                  </span>
                  <span>Phụ trách: <b className="text-navy">{teacherName}</b></span>
                  {ol.dueDate && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5" /> Hạn: {formatDate(ol.dueDate)}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <Link href={`/teacher/prep/${ol.id}`} className={buttonClasses({ variant: "primary", size: "sm" })}>
                    Xem bài soạn của học sinh <ArrowRight />
                  </Link>
                  <Link href={`/prep/${ol.id}`} className={buttonClasses({ variant: "ghost", size: "sm" })}>
                    Xem Form
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
