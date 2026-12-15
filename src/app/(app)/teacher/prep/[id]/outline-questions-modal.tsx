"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ListPlus, Plus, Save, Trash2 } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Dialog, SubmitButton } from "@/components/ui/client";
import { Checkbox, FieldError, Input, Select, Textarea } from "@/components/ui/form";
import { PREP_QUESTION_TYPES, PREP_QUESTION_TYPE_LABELS, type PrepQuestionType } from "@/lib/constants";
import type { PrepQuestion } from "@/lib/outline-ai";
import { updateOutlineQuestionsAction } from "@/actions/prep";
import { cn } from "@/lib/utils";

export function OutlineQuestionsModal({
  outlineId,
  initialQuestions,
}: {
  outlineId: string;
  initialQuestions: PrepQuestion[];
}) {
  const [open, setOpen] = useState(false);
  const [questions, setQuestions] = useState<PrepQuestion[]>(initialQuestions);

  function addQuestion(type: PrepQuestionType) {
    const lastSection = questions[questions.length - 1]?.section || "I. Nội dung soạn bài";
    setQuestions((prev) => [
      ...prev,
      {
        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        section: lastSection,
        prompt: "",
        type,
        options: type === "MULTIPLE_CHOICE" ? ["Phương án A", "Phương án B", "Phương án C", "Phương án D"] : undefined,
        hint: "Trả lời rõ ý dựa theo đề cương bài học.",
        required: true,
      },
    ]);
  }

  function updateQ(idx: number, patch: Partial<PrepQuestion>) {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  function moveQ(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full sm:w-auto"
        onClick={() => {
          setQuestions(initialQuestions);
          setOpen(true);
        }}
      >
        <ListPlus /> Câu hỏi ({initialQuestions.length})
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Quản lý câu hỏi đề cương (${questions.length} câu)`}
        description="Thêm câu hỏi mới hoặc chỉnh sửa câu hỏi hiện có của đề cương này."
        className="sm:max-w-2xl"
      >
        <ActionForm
          action={updateOutlineQuestionsAction}
          validate={() => {
            const errs: Record<string, string> = {};
            questions.forEach((q, idx) => {
              if (q.prompt.trim().length < 4) {
                errs[`question_${idx}`] = `Câu ${idx + 1}: Nội dung câu hỏi cần tối thiểu 4 ký tự.`;
              } else if (q.type === "MULTIPLE_CHOICE" && (!q.options || q.options.filter((o) => o.trim()).length < 2)) {
                errs[`question_${idx}`] = `Câu ${idx + 1}: Câu trắc nghiệm cần ít nhất 2 phương án trả lời.`;
              }
            });
            return errs;
          }}
          onSuccess={() => setOpen(false)}
          className="space-y-4"
        >
          {(state) => (
            <>
              <input type="hidden" name="id" value={outlineId} />
              <input type="hidden" name="questionsJson" value={JSON.stringify(questions)} />

              <div className="scrollbar-thin max-h-[54vh] space-y-3 overflow-y-auto pr-1">
                {questions.map((q, idx) => {
                  const qErr = state.errors?.[`question_${idx}`];
                  return (
                  <div
                    key={q.id}
                    data-field={`question_${idx}`}
                    className={cn(
                      "rounded-xl border bg-paper p-3.5 space-y-2.5",
                      qErr ? "border-rose bg-rose/[0.03]" : "border-line",
                    )}
                  >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-orange-700">Câu {idx + 1}</span>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={q.required}
                      onChange={(e) => updateQ(idx, { required: e.target.checked })}
                      label={<span className="text-xs">Bắt buộc</span>}
                    />
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveQ(idx, -1)}
                      className="rounded p-1 text-muted hover:bg-white hover:text-navy disabled:opacity-30"
                      title="Đưa lên"
                    >
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === questions.length - 1}
                      onClick={() => moveQ(idx, 1)}
                      className="rounded p-1 text-muted hover:bg-white hover:text-navy disabled:opacity-30"
                      title="Đưa xuống"
                    >
                      <ArrowDown className="size-3.5" />
                    </button>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setQuestions((p) => p.filter((_, i) => i !== idx))}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-rose hover:bg-rose/10"
                      >
                        <Trash2 className="size-3.5" /> Xóa
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Input
                    value={q.section}
                    onChange={(e) => updateQ(idx, { section: e.target.value })}
                    placeholder="Tên phần"
                    className="h-9 text-xs"
                  />
                  <Select
                    value={q.type}
                    className="h-9 text-xs"
                    onChange={(e) => {
                      const nextType = e.target.value as PrepQuestionType;
                      updateQ(idx, {
                        type: nextType,
                        options: nextType === "MULTIPLE_CHOICE" ? q.options ?? ["Phương án A", "Phương án B", "Phương án C", "Phương án D"] : undefined,
                      });
                    }}
                  >
                    {PREP_QUESTION_TYPES.map((t) => (
                      <option key={t} value={t}>{PREP_QUESTION_TYPE_LABELS[t]}</option>
                    ))}
                  </Select>
                </div>

                <Textarea
                  rows={2}
                  value={q.prompt}
                  onChange={(e) => updateQ(idx, { prompt: e.target.value })}
                  placeholder="Nội dung câu hỏi..."
                  className="min-h-16 text-sm"
                />

                {q.type === "MULTIPLE_CHOICE" && (
                  <Textarea
                    rows={3}
                    value={(q.options ?? []).join("\n")}
                    onChange={(e) =>
                      updateQ(idx, { options: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })
                    }
                    placeholder="Mỗi dòng 1 phương án lựa chọn..."
                    className="min-h-20 text-xs"
                  />
                )}

                <Input
                  value={q.hint ?? ""}
                  onChange={(e) => updateQ(idx, { hint: e.target.value })}
                  placeholder="Gợi ý định hướng (tùy chọn)..."
                  className="h-8 text-xs"
                />
                <FieldError message={qErr} />
              </div>
                  );
                })}
              </div>

              <div className="space-y-2 rounded-xl border border-dashed border-navy-200 bg-paper/70 p-3 sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:space-y-0">
                <span className="block text-xs font-semibold text-navy">Tạo thêm câu hỏi:</span>
                <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => addQuestion("LONG_TEXT")} className="w-full px-2 text-xs sm:w-auto sm:px-3 sm:text-[13px]">
                    <Plus /> Tự luận
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => addQuestion("SHORT_TEXT")} className="w-full px-2 text-xs sm:w-auto sm:px-3 sm:text-[13px]">
                    <Plus /> Trả lời ngắn
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => addQuestion("MULTIPLE_CHOICE")} className="w-full px-2 text-xs sm:w-auto sm:px-3 sm:text-[13px]">
                    <Plus /> Trắc nghiệm
                  </Button>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-line pt-3 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" onClick={() => setOpen(false)} className="w-full sm:w-auto">
                  Hủy bỏ
                </Button>
                <SubmitButton pendingText="Đang lưu câu hỏi..." className="w-full sm:w-auto">
                  <Save /> Lưu danh sách câu hỏi
                </SubmitButton>
              </div>
            </>
          )}
        </ActionForm>
      </Dialog>
    </>
  );
}
