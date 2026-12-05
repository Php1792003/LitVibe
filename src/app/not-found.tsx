import Link from "next/link";
import { BookX, Home } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[75vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-5 flex size-16 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
        <BookX className="size-8" />
      </div>
      <p className="eyebrow">404 · Không tìm thấy trang</p>
      <h1 className="mt-2 text-3xl font-semibold text-navy sm:text-4xl">Trang viết này dường như chưa được mở</h1>
      <p className="mt-2 max-w-md text-sm text-muted">Đường dẫn bạn truy cập không tồn tại hoặc nội dung đã được ẩn/xóa.</p>
      <Link href="/dashboard" className={buttonClasses({ className: "mt-6" })}>
        <Home /> Về trang chủ LitVibe
      </Link>
    </div>
  );
}
