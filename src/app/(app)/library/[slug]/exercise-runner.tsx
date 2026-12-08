"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardCheck, Send, XCircle } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FieldError, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { submitEssayExerciseAction, submitQuizAction } from "@/actions/library";
import { cn, formatDate } from "@/lib/utils";

type Question = { question: string; options: string[]; answer: number; explain?: string };
type Attempt = { id: string; score: number | null; essayAnswer: string | null; answers: string; createdAt: string };

export function ExerciseRunner({
  exercise,
  attempts,
}: {
  exercise: { id: string; title: string; description: string | null; kind: string; questions: string; essayPrompt: string | null };
  attempts: Attempt[];
}) {
  const [result, setResult] = useState<{ score: number; correct: number; total: number; answers: number[] } | null>(null);
  const questions: Question[] = exercise.kind === "QUIZ" ? JSON.parse(exercise.questions || "[]") : [];
  const bestScore = attempts.reduce<number | null>((acc, a) => (a.score !== null && (acc === null || a.score > acc) ? a.score : acc), null);

  if (exercise.kind === "QUIZ") {
    return (
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
          <div>
            <Badge tone="orange">Trắc nghiệm tự kiểm tra</Badge>
            <h3 className="mt-2 text-xl font-semibold text-navy">{exercise.title}</h3>
            {exercise.description && <p className="mt-1 text-sm text-muted">{exercise.description}</p>}
          </div>
          {bestScore !== null && (
            <div className="rounded-xl bg-teal/10 px-3.5 py-2 text-right">
              <p className="text-[11px] font-semibold uppercase text-teal">Điểm cao nhất</p>
              <p className="font-display text-2xl font-semibold text-navy">{bestScore}/10</p>
            </div>
          )}
        </div>

        <ActionForm
          action={submitQuizAction}
          validate={(fd) => {
            const errs: Record<string, string> = {};
            for (let i = 0; i < questions.length; i++) {
              if (fd.get(`q_${i}`) === null) {
                errs[`q_${i}`] = `Vui lòng chọn đáp án cho Câu ${i + 1}.`;
              }
            }
            return errs;
          }}
          className="mt-5 space-y-6"
          onSuccess={(s) => {
            if (s.data) setResult(s.data as { score: number; correct: number; total: number; answers: number[] });
          }}
        >
          {(state) => (
            <>
              <input type="hidden" name="exerciseId" value={exercise.id} />
              {questions.map((q, idx) => {
                const chosen = result?.answers[idx];
                const showEval = result !== null;
                const qErr = state.errors?.[`q_${idx}`];
                return (
                  <div
                    key={idx}
                    data-field={`q_${idx}`}
                    className={cn(
                      "rounded-xl border bg-paper p-4",
                      qErr ? "border-rose bg-rose/[0.03]" : "border-line",
                    )}
                  >
                    <p className="font-semibold text-navy">
                      Câu {idx + 1}. {q.question} <span className="text-rose">*</span>
                    </p>
                    <div className="mt-3 grid gap-2">
                      {q.options.map((opt, oIdx) => {
                        const isCorrect = showEval && oIdx === q.answer;
                        const isWrongChosen = showEval && chosen === oIdx && oIdx !== q.answer;
                        return (
                          <label
                            key={oIdx}
                            className={cn(
                              "flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm transition hover:border-navy-200",
                              isCorrect && "border-teal bg-teal/10 font-medium text-navy",
                              isWrongChosen && "border-rose bg-rose/10 text-rose",
                            )}
                          >
                            <input type="radio" name={`q_${idx}`} value={oIdx} required className="accent-[var(--color-navy)]" />
                            <span className="flex-1">{opt}</span>
                            {isCorrect && <CheckCircle2 className="size-4 text-teal" />}
                            {isWrongChosen && <XCircle className="size-4 text-rose" />}
                          </label>
                        );
                      })}
                    </div>
                    <FieldError message={qErr} />
                    {showEval && q.explain && (
                      <p className="mt-3 rounded-lg bg-navy-50 px-3 py-2 text-xs leading-relaxed text-navy-700">
                        <b>Giải thích:</b> {q.explain}
                      </p>
                    )}
                  </div>
                );
              })}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <SubmitButton pendingText="Đang chấm bài...">
                  <ClipboardCheck /> Nộp bài & xem điểm
                </SubmitButton>
                {result && (
                  <p className="text-sm font-semibold text-teal">
                    Kết quả vừa làm: {result.score}/10 ({result.correct}/{result.total} câu đúng)
                  </p>
                )}
              </div>
            </>
          )}
        </ActionForm>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <Badge tone="purple">Luyện viết kết nối đọc</Badge>
      <h3 className="mt-2 text-xl font-semibold text-navy">{exercise.title}</h3>
      {exercise.essayPrompt && <p className="mt-2 rounded-xl border-l-4 border-orange bg-orange-50/70 p-4 text-sm leading-relaxed text-navy">{exercise.essayPrompt}</p>}
      <ActionForm action={submitEssayExerciseAction} resetOnSuccess className="mt-4 space-y-3">
        {(s) => (
          <>
            <input type="hidden" name="exerciseId" value={exercise.id} />
            <Textarea
              name="essayAnswer"
              rows={5}
              required
              minLength={30}
              maxLength={8000}
              data-required-msg="Vui lòng viết đoạn văn trả lời trước khi lưu (tối thiểu 30 ký tự)."
              placeholder="Viết đoạn văn cảm nhận hoặc trả lời của em tại đây (tối thiểu 30 ký tự)..."
            />
            <FieldError message={s.errors?.essayAnswer} />
            <SubmitButton pendingText="Đang lưu...">
              <Send /> Lưu bài luyện viết
            </SubmitButton>
          </>
        )}
      </ActionForm>
      {attempts.length > 0 && (
        <div className="mt-6 border-t border-line pt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Các lần viết đã lưu ({attempts.length})</p>
          <div className="mt-2 space-y-2.5">
            {attempts.slice(0, 3).map((a) => (
              <div key={a.id} className="rounded-xl border border-line bg-paper p-3.5 text-sm">
                <p className="text-xs text-muted">{formatDate(a.createdAt, true)}</p>
                <p className="mt-1 whitespace-pre-line text-ink">{a.essayAnswer}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
