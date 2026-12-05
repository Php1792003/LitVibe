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
  const [classes, teachers] = await Promise.all([
    prisma.class.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, homeroomTeacherId: true } }),
    prisma.user.findMany({
      where: { role: { key: { in: ["TEACHER", "ADMIN"] } }, status: "ACTIVE" },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true },
    }),
  ]);

  const defaultClass = classes.find((c) => c.id === user.classId) ?? classes[0];
  const defaultTeacherId =
    user.role === "TEACHER"
      ? user.id
      : defaultClass?.homeroomTeacherId ?? teachers[0]?.id ?? "";

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        eyebrow="Trợ lý Đề cương AI"
        title="Upload đề cương & Sinh form trả lời"
        description="Tải lên tệp đề cương môn Ngữ văn (.DOCX, .PDF, .TXT) hoặc dán nội dung — AI tự động tạo form câu hỏi soạn bài và kết nối trực tiếp với giáo viên dạy tiết đó."
        actions={
          <Link href={user.role === "STUDENT" ? "/prep" : "/teacher/prep"} className={buttonClasses({ variant: "outline" })}>
            <ArrowLeft /> Quay lại
          </Link>
        }
      />
      <OutlineBuilder
        classes={classes}
        teachers={teachers}
        defaultClassId={defaultClass?.id ?? ""}
        defaultTeacherId={defaultTeacherId}
        isStudent={user.role === "STUDENT"}
      />
    </div>
  );
}
