"use client";

import { useRouter } from "next/navigation";
import { HelpCircle, MessageSquareQuote, Save, Send } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Card } from "@/components/ui/card";
import { FieldError, Input, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import type { PrepQuestion } from "@/lib/outline-ai";
import { savePrepSubmissionAction } from "@/actions/prep";
import { cn } from "@/lib/utils";

export function PrepAnswerForm({
  outlineId,
  questions,
  initialAnswers,
  questionNotes,
  assignedTeacherName,
}: {
  outlineId: string;
  questions: PrepQuestion[];
  initialAnswers: Record<string, string>;
  questionNotes: Record<string, string>;
  assignedTeacherName: string;
}) {
  const router = useRouter();

  // Group questions by section while preserving order
  const sections: { name: string; items: { q: PrepQuestion; num: number }[] }[] = [];
  questions.forEach((q, idx) => {
    const secName = q.section || "Nội dung soạn bài";
    const last = sections[sections.length - 1];
    if (last && last.name === secName) last.items.push({ q, num: idx + 1 });
    else sections.push({ name: secName, items: [{ q, num: idx + 1 }] });
  });

  return (
    <ActionForm
      action={savePrepSubmissionAction}
      skipHtmlValidation
      validate={(fd, submitter) => {
        const intent = submitter?.getAttribute("value") || "draft";
        if (intent !== "submit") return null;
        const errs: Record<string, string> = {};
        questions.forEach((q, idx) => {
          const val = String(fd.get(`ans_${q.id}`) ?? "").trim();
          if (q.required && !val) {
            errs[q.id] = `Vui lòng trả lời Câu ${idx + 1} trước khi nộp bài.`;
            errs[`ans_${q.id}`] = `Vui lòng trả lời Câu ${idx + 1} trước khi nộp bài.`;
          }
        });
        return errs;
      }}
      onSuccess={(s) => {
        if (s.data?.status === "SUBMITTED" && s.data?.submissionId) {
          router.push(`/prep/submissions/${s.data.submissionId}`);
        }
      }}
      className="space-y-6"
    >
      {(state) => (
        <>
          <input type="hidden" name="outlineId" value={outlineId} />
          {sections.map((sec) => (
            <Card key={sec.name} className="p-6 space-y-5">
              <h2 className="border-b border-line pb-3 text-xl font-semibold text-navy">{sec.name}</h2>
              {sec.items.map(({ q, num }) => {
                const err = state.errors?.[q.id] || state.errors?.[`ans_${q.id}`];
                return (
                <div
                  key={q.id}
                  data-field={q.id}
                  className={cn(
                    "space-y-2.5 rounded-xl border bg-paper p-4",
                    err ? "border-rose bg-rose/[0.03]" : "border-line",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <label htmlFor={`ans_${q.id}`} className="text-[15px] font-semibold leading-snug text-navy">
                      <span className="mr-1.5 text-orange-700">Câu {num}.</span>
                      {q.prompt}
                      {q.required && <span className="ml-1 text-rose">*</span>}
                    </label>
                  </div>

                  {q.hint && (
                    <p className="flex items-start gap-1.5 text-xs text-muted">
                      <HelpCircle className="mt-0.5 size-3.5 shrink-0 text-orange-600" />
                      <span>Gợi ý: {q.hint}</span>
                    </p>
                  )}

                  {q.type === "MULTIPLE_CHOICE" && q.options && q.options.length > 0 ? (
                    <div className="grid gap-2 pt-1">
                      {q.options.map((opt, oIdx) => (
                        <label
                          key={oIdx}
                          className="flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm hover:border-navy-200"
                        >
                          <input
                            type="radio"
                            name={`ans_${q.id}`}
                            value={opt}
                            defaultChecked={initialAnswers[q.id] === opt}
                            className="accent-[var(--color-navy)]"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  ) : q.type === "SHORT_TEXT" ? (
                    <Input
                      id={`ans_${q.id}`}
                      name={`ans_${q.id}`}
                      defaultValue={initialAnswers[q.id] ?? ""}
                      placeholder="Nhập câu trả lời ngắn gọn của em..."
                    />
                  ) : (
                    <Textarea
                      id={`ans_${q.id}`}
                      name={`ans_${q.id}`}
                      rows={4}
                      defaultValue={initialAnswers[q.id] ?? ""}
                      placeholder="Trình bày phần soạn bài của em tại đây..."
                    />
                  )}

                  <FieldError message={err} />

                  {questionNotes[q.id] && (
                    <div className="mt-2 flex items-start gap-2 rounded-lg border border-teal/30 bg-teal/8 px-3.5 py-2.5 text-xs text-navy">
                      <MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-teal" />
                      <span>
                        <b>Nhận xét giáo viên cho câu {num}:</b> {questionNotes[q.id]}
                      </span>
                    </div>
                  )}
                </div>
                );
              })}
            </Card>
          ))}

          <Card className="flex flex-col items-start justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="text-xs leading-relaxed text-muted">
              Khi nhấn <b className="text-navy">Nộp bài soạn</b>, hệ thống sẽ gửi thông báo trực tiếp tới{" "}
              <b className="text-navy">{assignedTeacherName}</b>. Bài soạn vẫn giữ chế độ riêng tư của riêng bạn.
            </div>
            <div className="flex w-full shrink-0 flex-col-reverse gap-2 sm:w-auto sm:flex-row">
              <SubmitButton name="intent" value="draft" variant="outline" pendingText="Đang lưu nháp..." className="w-full sm:w-auto">
                <Save /> Lưu nháp
              </SubmitButton>
              <SubmitButton name="intent" value="submit" variant="primary" pendingText="Đang nộp bài..." className="w-full sm:w-auto">
                <Send /> Nộp bài & Báo giáo viên
              </SubmitButton>
            </div>
          </Card>
        </>
      )}
    </ActionForm>
  );
}
