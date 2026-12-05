"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-rose/10 text-rose">
        <AlertTriangle className="size-7" />
      </div>
      <h1 className="text-2xl font-semibold text-navy">Đã xảy ra sự cố không mong muốn</h1>
      <p className="mt-2 max-w-md text-sm text-muted">Hệ thống vừa gặp lỗi tạm thời khi tải nội dung. Bạn có thể thử tải lại trang.</p>
      <Button className="mt-6" onClick={() => reset()}>
        <RotateCcw /> Thử lại
      </Button>
    </div>
  );
}
