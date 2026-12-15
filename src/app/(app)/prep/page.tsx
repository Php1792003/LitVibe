import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  Calendar,
  FileSpreadsheet,
  Globe2,
  Lock,
  Plus,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser, isStaff } from "@/lib/auth";
import { Avatar, Card, EmptyState, LinkTabs, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { PREP_STATUS_LABELS } from "@/lib/constants";
import { formatDate, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Soạn bài theo đề cương AI" };

export default async function PrepHubPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const { tab = "outlines" } = await searchParams;
  const staff = isStaff(user.role);

  const outlineWhere = {
    status: "OPEN",
    ...(staff ? {} : user.classId ? { classId: user.classId } : { createdById: user.id }),
  };
  const peerWhere = {
    reviewerId: user.id,
    submission: { status: { not: "DRAFT" }, outline: { status: "OPEN" } },
  };
  const sharedWhere =
    user.classId || staff
      ? {
          visibility: "CLASS_SHARED",
          status: { not: "DRAFT" },
          outline: {
            status: "OPEN",
            ...(staff ? {} : { classId: user.classId! }),
          },
        }
      : null;

  const [outlines, outlinesCount, peerGrants, peerCount, classShared, sharedCount] = await Promise.all([
    tab === "outlines"
      ? prisma.studyOutline.findMany({
          where: outlineWhere,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            lessonPeriod: true,
            description: true,
            questions: true,
            dueDate: true,
            class: { select: { name: true } },
            assignedTeacher: { select: { fullName: true, profile: { select: { displayName: true } } } },
            submissions: {
              where: { studentId: user.id },
              select: { id: true, status: true, visibility: true },
            },
          },
        })
      : Promise.resolve([]),
    prisma.studyOutline.count({ where: outlineWhere }),
    tab === "peer"
      ? prisma.prepPeerPermission.findMany({
          where: peerWhere,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            canReview: true,
            grantedBy: { select: { fullName: true, profile: { select: { displayName: true } } } },
            submission: {
              select: {
                id: true,
                outline: { select: { title: true } },
                student: {
                  select: {
                    fullName: true,
                    profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
                  },
                },
                peerReviews: { where: { reviewerId: user.id }, select: { id: true } },
              },
            },
          },
        })
      : Promise.resolve([]),
    prisma.prepPeerPermission.count({ where: peerWhere }),
    tab === "shared" && sharedWhere
      ? prisma.prepSubmission.findMany({
          where: sharedWhere,
          orderBy: { updatedAt: "desc" },
          select: {
            id: true,
            teacherRating: true,
            allowClassReview: true,
            updatedAt: true,
            outline: { select: { title: true, class: { select: { name: true } } } },
            student: {
              select: {
                fullName: true,
                profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
              },
            },
            _count: { select: { peerReviews: true } },
          },
        })
      : Promise.resolve([]),
    sharedWhere ? prisma.prepSubmission.count({ where: sharedWhere }) : Promise.resolve(0),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Soạn bài thông minh · Đề cương AI"
        title="Soạn bài theo đề cương"
        description="Upload đề cương để AI tạo form trả lời câu hỏi, nộp bài thông báo trực tiếp tới giáo viên phụ trách tiết Văn. Mỗi bài soạn mặc định ở chế độ riêng tư và chỉ chia sẻ khi giáo viên cấp quyền."
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
            {staff && (
              <Link href="/teacher/prep" className={buttonClasses({ variant: "outline", className: "w-full sm:w-auto" })}>
                Quản lý & Chấm bài soạn (GV)
              </Link>
            )}
            <Link href="/prep/new" className={buttonClasses({ variant: "primary", className: "w-full sm:w-auto" })}>
              <Plus /> Upload đề cương & Tạo form AI
            </Link>
          </div>
        }
      />

      <LinkTabs
        active={tab}
        tabs={[
          { key: "outlines", label: "Đề cương soạn bài", count: outlinesCount, href: "/prep?tab=outlines" },
          { key: "peer", label: "Được mời đánh giá", count: peerCount, href: "/prep?tab=peer" },
          { key: "shared", label: "Bài soạn lớp chia sẻ", count: sharedCount, href: "/prep?tab=shared" },
        ]}
      />

      {tab === "outlines" && (
        outlines.length === 0 ? (
          <EmptyState
            icon={FileSpreadsheet}
            title="Chưa có đề cương soạn bài nào"
            description="Upload tệp đề cương (.DOCX, .PDF, .TXT) để AI tự động tạo form trả lời câu hỏi ngay lập tức."
            action={
              <Link href="/prep/new" className={buttonClasses()}>
                <Sparkles /> Upload đề cương đầu tiên
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {outlines.map((ol) => {
              const mySub = ol.submissions[0];
              const qCount = (JSON.parse(ol.questions || "[]") as unknown[]).length;
              const teacherName = ol.assignedTeacher.profile?.displayName ?? ol.assignedTeacher.fullName;
              return (
                <Card key={ol.id} className="flex flex-col p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="navy">Lớp {ol.class.name}</Badge>
                      <Badge tone="orange">{qCount} câu hỏi</Badge>
                      {mySub && (
                        <Badge tone={mySub.status === "REVIEWED" ? "green" : mySub.status === "SUBMITTED" ? "blue" : "neutral"}>
                          {PREP_STATUS_LABELS[mySub.status] ?? mySub.status}
                        </Badge>
                      )}
                    </div>
                    {mySub && (
                      <Badge tone={mySub.visibility === "CLASS_SHARED" ? "purple" : "outline"}>
                        {mySub.visibility === "CLASS_SHARED" ? <><Globe2 /> Đã chia sẻ lớp</> : <><Lock /> Riêng tư</>}
                      </Badge>
                    )}
                  </div>

                  <h2 className="mt-3 text-xl font-semibold text-navy">{ol.title}</h2>
                  {ol.lessonPeriod && <p className="mt-1 text-xs font-semibold text-orange-700">{ol.lessonPeriod}</p>}
                  {ol.description && <p className="mt-2 flex-1 text-sm text-muted">{ol.description}</p>}

                  <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-line pt-3.5 text-xs text-muted">
                    <span>GV dạy tiết Văn: <b className="text-navy">{teacherName}</b></span>
                    {ol.dueDate && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3.5" /> Hạn: {formatDate(ol.dueDate)}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                    <Link href={`/prep/${ol.id}`} className={buttonClasses({ variant: "primary", size: "sm", className: "w-full sm:w-auto" })}>
                      {mySub ? "Mở form & Cập nhật bài soạn" : "Bắt đầu soạn bài"} <ArrowRight />
                    </Link>
                    {mySub && (
                      <Link href={`/prep/submissions/${mySub.id}`} className={buttonClasses({ variant: "outline", size: "sm", className: "w-full sm:w-auto" })}>
                        Xem bài & Nhận xét
                      </Link>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )
      )}

      {tab === "peer" && (
        peerGrants.length === 0 ? (
          <EmptyState
            icon={UserCheck}
            title="Chưa có bài soạn nào được phân quyền đánh giá"
            description="Bài soạn của các bạn mặc định ở chế độ riêng tư. Khi giáo viên phân quyền cho bạn vào xem và đánh giá chéo, bài sẽ hiển thị tại đây."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {peerGrants.map((g) => {
              const s = g.submission;
              const authorName = s.student.profile?.displayName ?? s.student.fullName;
              const alreadyReviewed = s.peerReviews.length > 0;
              return (
                <Card key={g.id} className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="purple"><UserCheck /> {g.canReview ? "Được mời xem & đánh giá" : "Được cấp quyền xem"}</Badge>
                    {alreadyReviewed && <Badge tone="green">Đã gửi nhận xét</Badge>}
                  </div>
                  <h3 className="mt-3 text-lg font-semibold text-navy">{s.outline.title}</h3>
                  <div className="mt-2 flex items-center gap-2.5">
                    <Avatar name={authorName} src={s.student.profile?.avatarUrl} color={s.student.profile?.avatarColor} size={28} />
                    <span className="text-xs text-muted">
                      Bài soạn của <b className="text-navy">{authorName}</b> · Cấp quyền bởi {g.grantedBy.profile?.displayName ?? g.grantedBy.fullName}
                    </span>
                  </div>
                  <div className="mt-4">
                    <Link href={`/prep/submissions/${s.id}`} className={buttonClasses({ variant: "primary", size: "sm", className: "w-full sm:w-auto" })}>
                      {g.canReview ? (alreadyReviewed ? "Xem / Sửa đánh giá" : "Vào xem & Đánh giá ngay") : "Mở xem bài soạn"} <ArrowRight />
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      )}

      {tab === "shared" && (
        classShared.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Chưa có bài soạn nào được chia sẻ cho lớp"
            description="Khi giáo viên chọn chia sẻ một bài soạn hay cho cả lớp cùng tham khảo, bài sẽ xuất hiện ở mục này."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {classShared.map((s) => {
              const authorName = s.student.profile?.displayName ?? s.student.fullName;
              return (
                <Card key={s.id} className="p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="green"><Globe2 /> Chia sẻ lớp {s.outline.class.name}</Badge>
                    {s.teacherRating && <Badge tone="orange">{s.teacherRating}</Badge>}
                    {s.allowClassReview && <Badge tone="purple">Cho phép cả lớp góp ý</Badge>}
                  </div>
                  <h3 className="mt-3 text-lg font-semibold text-navy">{s.outline.title}</h3>
                  <div className="mt-2 flex items-center gap-2.5 text-xs text-muted">
                    <Avatar name={authorName} src={s.student.profile?.avatarUrl} color={s.student.profile?.avatarColor} size={28} />
                    <span>
                      Tác giả: <b className="text-navy">{authorName}</b> · {s._count.peerReviews} nhận xét · {timeAgo(s.updatedAt)}
                    </span>
                  </div>
                  <div className="mt-4">
                    <Link href={`/prep/submissions/${s.id}`} className={buttonClasses({ variant: "outline", size: "sm", className: "w-full sm:w-auto" })}>
                      Xem bài soạn tham khảo <ArrowRight />
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
