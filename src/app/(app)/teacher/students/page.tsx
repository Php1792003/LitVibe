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
    prisma.class.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.learningMaterial.count({ where: { status: "PUBLISHED" } }),
    prisma.user.findMany({
      where: { role: { key: "STUDENT" }, ...(classId !== "ALL" ? { classId } : {}) },
      orderBy: [{ class: { name: "asc" } }, { fullName: "asc" }],
      select: {
        id: true,
        username: true,
        fullName: true,
        lastLoginAt: true,
        profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
        class: { select: { name: true } },
        submissions: { select: { status: true } },
        _count: {
          select: {
            progress: { where: { status: "COMPLETED" } },
            comments: true,
            ideas: true,
          },
        },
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

      {/* Mobile Student Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {students.map((st) => {
          const done = st._count.progress;
          const pct = totalMaterials > 0 ? Math.round((done / totalMaterials) * 100) : 0;
          const approved = st.submissions.filter((s) => s.status === "APPROVED").length;
          const pending = st.submissions.filter((s) => s.status === "PENDING").length;
          return (
            <Card key={st.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/authors/${st.username}`} className="flex min-w-0 items-center gap-3 hover:opacity-80">
                  <Avatar
                    name={st.profile?.displayName ?? st.fullName}
                    src={st.profile?.avatarUrl}
                    color={st.profile?.avatarColor}
                    size={40}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-navy">{st.fullName}</p>
                    <p className="truncate text-xs text-muted">@{st.username}</p>
                  </div>
                </Link>
                <Badge tone="navy" className="shrink-0">{st.class?.name ?? "Chưa phân lớp"}</Badge>
              </div>

              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-muted">Tiến độ học liệu</span>
                  <span className="font-semibold text-navy">{done}/{totalMaterials} bài ({pct}%)</span>
                </div>
                <ProgressBar value={pct} className="mt-1.5" tone={pct >= 70 ? "teal" : "orange"} />
              </div>

              <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl border border-line/80 bg-paper p-2.5 text-center">
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Sáng tác</p>
                  <p className="mt-0.5 text-xs font-semibold text-navy">{st.submissions.length} bài</p>
                  <p className="text-[11px] text-muted">{approved} duyệt{pending > 0 ? ` · ${pending} chờ` : ""}</p>
                </div>
                <div className="border-x border-line/80 px-1">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Tương tác</p>
                  <p className="mt-0.5 text-xs font-semibold text-navy">{st._count.comments} BL</p>
                  <p className="text-[11px] text-muted">{st._count.ideas} ý tưởng</p>
                </div>
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Gần nhất</p>
                  <p className="mt-0.5 text-[11.5px] font-medium text-navy">
                    {st.lastLoginAt ? timeAgo(st.lastLoginAt) : "Chưa ĐN"}
                  </p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Desktop Data Table (>= md) */}
      <Card className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-line bg-paper text-[11px] font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="whitespace-nowrap px-5 py-3.5">Học sinh</th>
                <th className="whitespace-nowrap px-4 py-3.5">Lớp</th>
                <th className="whitespace-nowrap px-4 py-3.5">Tiến độ học liệu</th>
                <th className="whitespace-nowrap px-4 py-3.5">Sáng tác</th>
                <th className="whitespace-nowrap px-4 py-3.5">Tương tác</th>
                <th className="whitespace-nowrap px-5 py-3.5">Đăng nhập gần nhất</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {students.map((st) => {
                const done = st._count.progress;
                const pct = totalMaterials > 0 ? Math.round((done / totalMaterials) * 100) : 0;
                const approved = st.submissions.filter((s) => s.status === "APPROVED").length;
                const pending = st.submissions.filter((s) => s.status === "PENDING").length;
                return (
                  <tr key={st.id} className="transition-colors hover:bg-paper/60">
                    <td className="px-5 py-3.5">
                      <Link href={`/authors/${st.username}`} className="flex items-center gap-3 hover:opacity-80">
                        <Avatar
                          name={st.profile?.displayName ?? st.fullName}
                          src={st.profile?.avatarUrl}
                          color={st.profile?.avatarColor}
                          size={34}
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-navy">{st.fullName}</p>
                          <p className="text-xs text-muted">@{st.username}</p>
                        </div>
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <Badge tone="neutral">{st.class?.name ?? "Chưa phân lớp"}</Badge>
                    </td>
                    <td className="min-w-[180px] px-4 py-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-navy">{done}/{totalMaterials} bài</span>
                        <span className="text-muted">{pct}%</span>
                      </div>
                      <ProgressBar value={pct} className="mt-1.5" tone={pct >= 70 ? "teal" : "orange"} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                      <p className="font-semibold text-navy">{st.submissions.length} tác phẩm</p>
                      <p className="text-muted">
                        {approved} duyệt{pending > 0 ? ` · ${pending} chờ duyệt` : ""}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted">
                      {st._count.comments} bình luận · {st._count.ideas} ý tưởng
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted">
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
