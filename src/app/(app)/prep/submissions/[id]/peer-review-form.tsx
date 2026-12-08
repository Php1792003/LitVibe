"use client";

import { useState } from "react";
import { Send, Star } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { submitPeerReviewAction } from "@/actions/prep";
import { cn } from "@/lib/utils";

export function PeerReviewForm({
  submissionId,
  existing,
}: {
  submissionId: string;
  existing?: { rating: number; strength: string; suggestion: string; comment: string } | null;
}) {
  const [rating, setRating] = useState(existing?.rating ?? 5);

  return (
    <Card className="border-plum/30 bg-paper p-6">
      <p className="eyebrow">Đánh giá đồng đẳng (Peer Review)</p>
      <h2 className="mt-1 text-xl font-semibold text-navy">
        {existing ? "Cập nhật đánh giá của bạn" : "Gửi đánh giá & nhận xét tích cực cho bài soạn"}
      </h2>
      <p className="mt-1 text-xs text-muted">
        Bạn đã được giáo viên phân quyền đánh giá bài soạn này. Hãy ghi nhận điểm bạn làm tốt và góp ý cụ thể để cùng tiến bộ.
      </p>

      <ActionForm action={submitPeerReviewAction} className="mt-4 space-y-4">
        {(s) => (
          <>
            <input type="hidden" name="submissionId" value={submissionId} />
            <input type="hidden" name="rating" value={rating} />

            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-navy">Mức độ hoàn thiện bài soạn ({rating}/5 sao)</p>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className="rounded-md p-1 transition hover:scale-110"
                    aria-label={`${n} sao`}
                  >
                    <Star className={cn("size-6", n <= rating ? "fill-orange text-orange-600" : "text-cream-300")} />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Điểm bạn làm tốt" error={s.errors?.strength}>
                <Input name="strength" defaultValue={existing?.strength ?? ""} maxLength={400} placeholder="VD: Ý trả lời câu 2 rất rõ ràng, có dẫn chứng..." />
              </Field>
              <Field label="Gợi ý bổ sung thêm" error={s.errors?.suggestion}>
                <Input name="suggestion" defaultValue={existing?.suggestion ?? ""} maxLength={400} placeholder="VD: Câu 4 có thể nêu thêm 1 chi tiết nghệ thuật..." />
              </Field>
            </div>

            <Field label="Nhận xét tổng quan dành cho bạn" required error={s.errors?.comment}>
              <Textarea
                name="comment"
                rows={3}
                defaultValue={existing?.comment ?? ""}
                placeholder="Viết lời động viên và nhận xét văn minh cho bài soạn của bạn..."
                required
                minLength={5}
                maxLength={1500}
              />
            </Field>

            <SubmitButton pendingText="Đang gửi đánh giá...">
              <Send /> {existing ? "Cập nhật đánh giá" : "Gửi đánh giá nhận xét"}
            </SubmitButton>
          </>
        )}
      </ActionForm>
    </Card>
  );
}
