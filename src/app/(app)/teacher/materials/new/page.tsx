import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { MaterialForm } from "../material-form";

export const metadata: Metadata = { title: "Thêm học liệu mới" };

export default async function NewMaterialPage() {
  await requireUser(["TEACHER", "ADMIN"]);
  const categories = await prisma.learningCategory.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true } });

  return (
    <div>
      <PageHeader
        eyebrow="Quản lý học liệu"
        title="Tạo học liệu mới"
        description="Thêm bài học, video bài giảng, tác phẩm văn học hoặc tài liệu tham khảo cho chương trình Ngữ văn 8."
        actions={
          <Link href="/teacher/materials" className={buttonClasses({ variant: "outline" })}>
            <ArrowLeft /> Danh sách học liệu
          </Link>
        }
      />
      <MaterialForm categories={categories} />
    </div>
  );
}
