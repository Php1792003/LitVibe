import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen, FileCog, MessagesSquare, PenTool, ScrollText, Settings, Shapes, ShieldCheck, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, CardHeader, PageHeader, StatCard } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { SUBMISSION_STATUS_LABELS, type SubmissionStatus } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Tổng quan Quản trị" };

export default async function AdminOverviewPage() {
  await requireUser(["ADMIN"]);

  const [
    totalUsers,
    studentCount,
    teacherCount,
    classCount,
    materialCount,
    publishedCount,
    commentCount,
    openReports,
    subByStatus,
    recentLogs,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: { key: "STUDENT" } } }),
    prisma.user.count({ where: { role: { key: "TEACHER" } } }),
    prisma.class.count(),
    prisma.learningMaterial.count(),
    prisma.publishedWork.count({ where: { status: "VISIBLE" } }),
    prisma.comment.count(),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.writingSubmission.groupBy({ by: ["status"], _count: true }),
    prisma.moderationLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        action: true,
        targetType: true,
        note: true,
        createdAt: true,
        actor: { select: { fullName: true, profile: { select: { displayName: true } } } },
      },
    }),
  ]);

  return (
    <div className="space-y-8 animate-fade-up">
      <PageHeader
        eyebrow="Quản trị hệ thống LitVibe"
        title="Tổng quan & Thống kê toàn trường"
        description="Giám sát người dùng, lớp học, kho học liệu, tình hình sáng tác và an toàn cộng đồng trên toàn nền tảng."
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
            <Link href="/admin/users" className={buttonClasses({ variant: "outline", className: "w-full sm:w-auto" })}><Users /> Tài khoản</Link>
            <Link href="/admin/settings" className={buttonClasses({ className: "w-full sm:w-auto" })}><Settings /> Cấu hình</Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Tổng tài khoản" value={totalUsers} icon={Users} tone="navy" hint={`${studentCount} học sinh · ${teacherCount} giáo viên`} />
        <StatCard label="Lớp & Học liệu" value={materialCount} icon={BookOpen} tone="teal" hint={`${classCount} lớp khối 8 đang hoạt động`} />
        <StatCard label="Tác phẩm công bố" value={publishedCount} icon={PenTool} tone="orange" hint="Đang trưng bày trên Diễn đàn" />
        <StatCard label="Phản hồi & Báo cáo" value={commentCount} icon={MessagesSquare} tone="plum" hint={`${openReports} báo cáo đang mở`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="text-lg font-semibold text-navy">Phân bố trạng thái bài sáng tác</h2>
            <div className="mt-4 space-y-2.5">
              {subByStatus.map((g) => (
                <div key={g.status} className="flex items-center justify-between rounded-lg bg-paper px-3.5 py-2 text-sm">
                  <span className="font-medium text-navy">{SUBMISSION_STATUS_LABELS[g.status as SubmissionStatus] ?? g.status}</span>
                  <Badge tone="blue">{g._count} bài</Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-lg font-semibold text-navy">Khu vực quản trị</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                { href: "/admin/users", label: "Tài khoản & RBAC", icon: Users },
                { href: "/admin/classes", label: "Lớp học & Mã lớp", icon: Shapes },
                { href: "/admin/categories", label: "Danh mục học liệu", icon: FileCog },
                { href: "/admin/logs", label: "Nhật ký kiểm duyệt", icon: ScrollText },
                { href: "/admin/settings", label: "Cấu hình hệ thống", icon: Settings },
                { href: "/teacher", label: "Quản lý nội dung GV", icon: ShieldCheck },
              ].map((i) => (
                <Link key={i.href} href={i.href} className="flex items-center gap-2 rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm font-medium text-navy hover:border-orange">
                  <i.icon className="size-4 text-orange-600" /> {i.label}
                </Link>
              ))}
            </div>
          </Card>
        </div>

        <Card>
          <CardHeader
            title="Nhật ký kiểm duyệt & quản trị gần đây"
            action={<Link href="/admin/logs" className="text-xs font-semibold text-navy hover:text-orange-700">Xem toàn bộ →</Link>}
          />
          <ul className="divide-y divide-line">
            {recentLogs.map((log) => (
              <li key={log.id} className="flex items-start justify-between gap-3 px-5 py-3 text-xs">
                <div>
                  <span className="font-semibold text-navy">{log.actor.profile?.displayName ?? log.actor.fullName}</span>{" "}
                  <Badge tone="neutral">{log.action}</Badge>{" "}
                  <span className="text-muted">({log.targetType})</span>
                  {log.note && <p className="mt-1 text-muted">{log.note}</p>}
                </div>
                <span className="shrink-0 text-muted">{timeAgo(log.createdAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
