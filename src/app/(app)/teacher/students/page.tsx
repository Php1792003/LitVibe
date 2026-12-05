import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Avatar, Card, LinkTabs, PageHeader, ProgressBar } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Theo dõi học sinh & tiến độ" };

export default async function TeacherStudentsPage({ searchParams }: { searchParams: Promise<{ classId?: string }> }) {
  await requireUser(["TEACHER", "ADMIN"]);
  const { classId = "ALL" } = await searchParams;

  const [classes, totalMaterials, students] = await Promise.all([
    prisma.class.findMany({ orderBy: { name: "asc" } }),
    prisma.learningMaterial.count({ where: { status: "PUBLISHED" } }),
    prisma.user.findMany({
      where: { role: { key: "STUDENT" }, ...(classId !== "ALL" ? { classId } : {}) },
      orderBy: [{ class: { name: "asc" } }, { fullName: "asc" }],
      include: {
        profile: true,
        class: true,
        progress: { where: { status: "COMPLETED" }, select: { id: true } },
        submissions: { select: { status: true } },
        _count: { select: { comments: true, ideas: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Giáo viên · Thống kê lớp học"
        title="Học sinh & Tiến độ học tập"
        description="Theo dõi tỷ lệ hoàn thành học liệu, số tác phẩm sáng tác, số bài đã duyệt và mức độ tham gia cộng đồng của từng học sinh."
      />

      <LinkTabs
        active={classId}
        tabs={[
          { key: "ALL", label: "Tất cả các lớp", href: "/teacher/students" },
          ...classes.map((c) => ({ key: c.id, label: `Lớp ${c.name}`, href: `/teacher/students?classId=${c.id}` })),
        ]}
      />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs uppercase text-muted">
              <tr>
                <th className="px-5 py-3">Học sinh</th>
                <th className="px-4 py-3">Lớp</th>
                <th className="px-4 py-3">Tiến độ học liệu</th>
                <th className="px-4 py-3">Sáng tác</th>
                <th className="px-4 py-3">Tương tác</th>
                <th className="px-4 py-3">Đăng nhập gần nhất</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {students.map((st) => {
                const done = st.progress.length;
                const pct = totalMaterials > 0 ? Math.round((done / totalMaterials) * 100) : 0;
                const approved = st.submissions.filter((s) => s.status === "APPROVED").length;
                const pending = st.submissions.filter((s) => s.status === "PENDING").length;
                return (
                  <tr key={st.id}>
                    <td className="px-5 py-3.5">
                      <Link href={`/authors/${st.username}`} className="flex items-center gap-3 hover:opacity-80">
                        <Avatar
                          name={st.profile?.displayName ?? st.fullName}
                          src={st.profile?.avatarUrl}
                          color={st.profile?.avatarColor}
                          size={34}
                        />
                        <div>
                          <p className="font-semibold text-navy">{st.fullName}</p>
                          <p className="text-xs text-muted">@{st.username}</p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone="neutral">{st.class?.name ?? "Chưa phân lớp"}</Badge>
                    </td>
                    <td className="min-w-[180px] px-4 py-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-navy">{done}/{totalMaterials} bài</span>
                        <span className="text-muted">{pct}%</span>
                      </div>
                      <ProgressBar value={pct} className="mt-1.5" tone={pct >= 70 ? "teal" : "orange"} />
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-semibold text-navy">{st.submissions.length} tác phẩm</p>
                      <p className="text-muted">
                        {approved} duyệt{pending > 0 ? ` · ${pending} chờ duyệt` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted">
                      {st._count.comments} bình luận · {st._count.ideas} ý tưởng
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted">
                      {st.lastLoginAt ? timeAgo(st.lastLoginAt) : "Chưa đăng nhập"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
