import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookOpen, ClipboardCheck, FileSpreadsheet, Flag, GraduationCap, PenTool, Trophy, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Avatar, Card, CardHeader, PageHeader, StatCard } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { genreLabel } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Bảng điều khiển Giáo viên" };

export default async function TeacherDashboardPage() {
  const user = await requireUser(["TEACHER", "ADMIN"]);

  const [pendingSubs, approvedCount, studentCount, materialCount, openReports, pendingComments, latestPending, classes] = await Promise.all([
    prisma.writingSubmission.count({ where: { status: "PENDING" } }),
    prisma.publishedWork.count({ where: { status: "VISIBLE" } }),
    prisma.user.count({ where: { role: { key: "STUDENT" }, status: "ACTIVE" } }),
    prisma.learningMaterial.count({ where: { status: "PUBLISHED" } }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.comment.count({ where: { status: "PENDING" } }),
    prisma.writingSubmission.findMany({
      where: { status: "PENDING" },
      orderBy: { submittedAt: "asc" },
      take: 6,
      include: { author: { include: { profile: true, class: true } } },
    }),
    prisma.class.findMany({
      where: user.role === "TEACHER" ? { homeroomTeacherId: user.id } : {},
      orderBy: { name: "asc" },
      include: {
        _count: { select: { students: true } },
        students: { select: { id: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-8 animate-fade-up">
      <PageHeader
        eyebrow="Không gian Giáo viên Ngữ văn"
        title="Bảng điều khiển giảng dạy"
        description="Theo dõi tiến độ học liệu, phê duyệt sáng tác của học sinh và giữ gìn không gian phản hồi tích cực."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/teacher/materials/new" className={buttonClasses({ variant: "outline" })}>
              <BookOpen /> Thêm học liệu
            </Link>
            <Link href="/teacher/submissions" className={buttonClasses({ variant: "primary" })}>
              <ClipboardCheck /> Hàng đợi duyệt bài ({pendingSubs})
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Bài chờ duyệt" value={pendingSubs} icon={ClipboardCheck} tone="orange" hint="Cần giáo viên phản hồi" />
        <StatCard label="Kiểm duyệt & báo cáo" value={openReports + pendingComments} icon={Flag} tone="plum" hint={`${pendingComments} bình luận · ${openReports} báo cáo`} />
        <StatCard label="Tác phẩm đã công bố" value={approvedCount} icon={PenTool} tone="teal" hint="Đang hiển thị trên Diễn đàn" />
        <StatCard label="Học sinh & học liệu" value={studentCount} icon={Users} tone="navy" hint={`${materialCount} học liệu đang mở`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        {/* Pending Submissions Queue */}
        <Card>
          <CardHeader
            title="Tác phẩm mới gửi chờ duyệt"
            description="Sắp xếp theo thứ tự gửi sớm nhất"
            action={
              <Link href="/teacher/submissions" className="text-xs font-semibold text-navy hover:text-orange-700">
                Xem tất cả →
              </Link>
            }
          />
          {latestPending.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted">Tuyệt vời! Hiện không có bài viết nào đang chờ duyệt.</div>
          ) : (
            <div className="divide-y divide-line">
              {latestPending.map((sub) => (
                <div key={sub.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar
                      name={sub.author.profile?.displayName ?? sub.author.fullName}
                      src={sub.author.profile?.avatarUrl}
                      color={sub.author.profile?.avatarColor}
                      size={36}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy">{sub.title}</p>
                      <p className="text-xs text-muted">
                        {sub.author.profile?.displayName ?? sub.author.fullName}
                        {sub.author.class ? ` · ${sub.author.class.name}` : ""} · {genreLabel(sub.genre)} ·{" "}
                        {sub.submittedAt ? timeAgo(sub.submittedAt) : ""}
                      </p>
                    </div>
                  </div>
                  <Link href={`/teacher/submissions/${sub.id}`} className={buttonClasses({ variant: "outline", size: "sm" })}>
                    Duyệt bài <ArrowRight />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Quick Management & Classes */}
        <div className="space-y-5">
          <Card className="p-5">
            <h3 className="text-lg font-semibold text-navy">Công cụ nhanh</h3>
            <div className="mt-3 grid gap-2">
              {[
                { href: "/teacher/submissions", label: "Duyệt & nhận xét sáng tác", icon: ClipboardCheck },
                { href: "/teacher/prep", label: "Đề cương AI & Nhận xét bài soạn", icon: FileSpreadsheet },
                { href: "/teacher/moderation", label: "Kiểm duyệt bình luận & báo cáo", icon: Flag },
                { href: "/teacher/materials", label: "Quản lý học liệu & bài tập", icon: BookOpen },
                { href: "/teacher/challenges", label: "Thử thách sáng tác theo tuần", icon: Trophy },
                { href: "/teacher/students", label: "Thống kê tiến độ học sinh", icon: GraduationCap },
              ].map((item) => (
                <Link key={item.href} href={item.href} className="flex items-center justify-between rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm font-medium text-navy hover:border-orange hover:bg-orange-50/40">
                  <span className="inline-flex items-center gap-2.5"><item.icon className="size-4 text-orange-600" /> {item.label}</span>
                  <ArrowRight className="size-4 text-muted" />
                </Link>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-lg font-semibold text-navy">Lớp học đang hoạt động</h3>
            <div className="mt-3 space-y-2">
              {classes.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-navy">Lớp {c.name}</p>
                    <p className="text-xs text-muted">Mã tham gia: <code className="font-semibold text-orange-700">{c.joinCode}</code></p>
                  </div>
                  <Badge tone="blue">{c._count.students} học sinh</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
