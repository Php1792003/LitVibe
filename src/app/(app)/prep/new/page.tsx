import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { OutlineBuilder } from "./outline-builder";

export const metadata: Metadata = { title: "Upload Đề cương & Tạo Form AI" };

export default async function NewOutlinePage() {
  const user = await requireUser();

  // Filter classes strictly according to role:
  // - TEACHER: only classes assigned to this teacher (homeroomTeacherId === user.id)
  // - STUDENT: only the student's own class
  // - ADMIN: all classes in school
  const classWhere =
    user.role === "TEACHER"
      ? { homeroomTeacherId: user.id }
      : user.role === "STUDENT"
        ? user.classId
          ? { id: user.classId }
          : { id: "__none__" }
        : {};

  const [classes, teachers] = await Promise.all([
    prisma.class.findMany({
      where: classWhere,
      orderBy: { name: "asc" },
      include: {
        homeroomTeacher: { select: { fullName: true } },
        _count: { select: { students: true } },
      },
    }),
    prisma.user.findMany({
      where: { role: { key: { in: ["TEACHER", "ADMIN"] } }, status: "ACTIVE" },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true },
    }),
  ]);

  const classOptions = classes.map((c) => ({
    id: c.id,
    name: c.name,
    schoolYear: c.schoolYear,
    homeroomTeacherId: c.homeroomTeacherId,
    teacherName: c.homeroomTeacher?.fullName ?? null,
    studentCount: c._count.students,
  }));

  const defaultTeacherId =
    user.role === "TEACHER"
      ? user.id
      : classOptions[0]?.homeroomTeacherId ?? teachers[0]?.id ?? "";

  return (
    <div className="mx-auto max-w-[1360px]">
      <PageHeader
        eyebrow="Trợ lý Đề cương AI"
        title="Upload đề cương & Giao form soạn bài"
        description={
          user.role === "TEACHER"
            ? "Tải đề cương để AI tự động tạo form trả lời câu hỏi, sau đó tick chọn một hoặc nhiều lớp bạn được phân công giảng dạy để giao bài cùng lúc."
            : "Tải lên tệp đề cương môn Ngữ văn (.DOCX, .PDF, .TXT) hoặc dán nội dung — AI tự động tạo form câu hỏi soạn bài và kết nối trực tiếp với giáo viên dạy tiết đó."
        }
        actions={
          <Link href={user.role === "STUDENT" ? "/prep" : "/teacher/prep"} className={buttonClasses({ variant: "outline" })}>
            <ArrowLeft /> Quay lại
          </Link>
        }
      />
      <OutlineBuilder
        classes={classOptions}
        teachers={teachers}
        defaultTeacherId={defaultTeacherId}
        role={user.role}
      />
    </div>
  );
}
