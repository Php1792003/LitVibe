"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto my-12 max-w-lg p-8 text-center">
      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-rose/10 text-rose">
        <AlertTriangle className="size-6" />
      </div>
      <h2 className="text-xl font-semibold text-navy">Không thể tải trang này</h2>
      <p className="mt-2 text-sm text-muted">Có lỗi tạm thời xảy ra trong quá trình xử lý. Hãy thử lại hoặc quay về trang chủ.</p>
      <div className="mt-6 flex justify-center gap-2">
        <Button onClick={() => reset()}>
          <RotateCcw /> Tải lại
        </Button>
        <Link href="/dashboard" className={buttonClasses({ variant: "outline" })}>
          Về Trang chủ
        </Link>
      </div>
    </div>
  );
}
