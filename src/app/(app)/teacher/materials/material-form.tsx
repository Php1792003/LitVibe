"use client";

import { useState } from "react";
import { toast } from "sonner";
import { FileText, Loader2, Plus, Save, Trash2, Upload } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldError, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { LITERARY_GENRES, MATERIAL_TYPES, MATERIAL_TYPE_LABELS } from "@/lib/constants";
import { formatBytes, toEmbedUrl } from "@/lib/utils";
import { createExerciseAction, saveMaterialAction } from "@/actions/teacher";

type Category = { id: string; name: string };
type MaterialInit = {
  id?: string;
  title: string;
  summary: string;
  content: string;
  type: string;
  categoryId: string;
  genre: string;
  workAuthor: string;
  videoUrl: string;
  durationMinutes: string;
  status: string;
  fileKey: string;
  fileName: string;
  fileSize: number;
};

export function MaterialForm({ categories, initial }: { categories: Category[]; initial?: MaterialInit }) {
  const [fileKey, setFileKey] = useState(initial?.fileKey ?? "");
  const [fileName, setFileName] = useState(initial?.fileName ?? "");
  const [fileSize, setFileSize] = useState(initial?.fileSize ?? 0);
  const [uploading, setUploading] = useState(false);

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("scope", "material");
      fd.set("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Tải tài liệu thất bại.");
        return;
      }
      setFileKey(json.file.storageKey);
      setFileName(json.file.fileName);
      setFileSize(json.file.size);
      toast.success(`Đã tải lên "${json.file.fileName}"`);
    } catch {
      toast.error("Lỗi khi tải tệp.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <ActionForm
      action={saveMaterialAction}
      redirectTo="/teacher/materials"
      validate={(fd) => {
        const errs: Record<string, string> = {};
        const type = String(fd.get("type") ?? "");
        const videoUrl = String(fd.get("videoUrl") ?? "").trim();
        if (type === "VIDEO" && !videoUrl) {
          errs.videoUrl = "Học liệu loại Video bài giảng cần nhập đường dẫn YouTube hoặc Vimeo.";
        } else if (videoUrl && !toEmbedUrl(videoUrl)) {
          errs.videoUrl = "Chỉ hỗ trợ đường dẫn YouTube (youtube.com / youtu.be) hoặc Vimeo.";
        }
        return errs;
      }}
      className="grid gap-6 lg:grid-cols-[1.5fr_0.9fr]"
    >
      {(s) => (
        <>
          {initial?.id && <input type="hidden" name="id" value={initial.id} />}
          <input type="hidden" name="fileKey" value={fileKey} />
          <input type="hidden" name="fileName" value={fileName} />
          <input type="hidden" name="fileSize" value={fileSize} />

          <Card className="p-6 space-y-4">
            <Field label="Tiêu đề học liệu" htmlFor="m-title" required error={s.errors?.title}>
              <Input id="m-title" name="title" defaultValue={initial?.title ?? ""} required minLength={3} maxLength={180} />
            </Field>
            <Field label="Mô tả tóm tắt" htmlFor="m-summary" required error={s.errors?.summary}>
              <Textarea id="m-summary" name="summary" rows={2} defaultValue={initial?.summary ?? ""} required minLength={10} maxLength={500} />
            </Field>
            <Field label="Nội dung học liệu (hỗ trợ # tiêu đề, **đậm**, *nghiêng*, > trích dẫn, - danh sách)" htmlFor="m-content" required error={s.errors?.content}>
              <Textarea id="m-content" name="content" rows={14} defaultValue={initial?.content ?? ""} required minLength={20} maxLength={60000} />
            </Field>
          </Card>

          <Card className="h-fit p-6 space-y-4">
            <h3 className="text-lg font-semibold text-navy">Phân loại & Đính kèm</h3>
            <Field label="Loại học liệu" htmlFor="m-type" required>
              <Select id="m-type" name="type" defaultValue={initial?.type ?? "LESSON"} required>
                {MATERIAL_TYPES.map((t) => (
                  <option key={t} value={t}>{MATERIAL_TYPE_LABELS[t]}</option>
                ))}
              </Select>
            </Field>
            <Field label="Bài học / Chủ đề" htmlFor="m-cat" required error={s.errors?.categoryId}>
              <Select id="m-cat" name="categoryId" defaultValue={initial?.categoryId ?? categories[0]?.id ?? ""} required>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Thể loại văn học" htmlFor="m-genre">
              <Select id="m-genre" name="genre" defaultValue={initial?.genre ?? ""}>
                <option value="">Chọn thể loại (tùy chọn)</option>
                {LITERARY_GENRES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </Select>
            </Field>
            <Field label="Tác giả tác phẩm" htmlFor="m-author" error={s.errors?.workAuthor}>
              <Input id="m-author" name="workAuthor" defaultValue={initial?.workAuthor ?? ""} maxLength={100} placeholder="VD: Nguyễn Khuyến, Trần Quốc Tuấn..." />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Thời lượng (phút)" htmlFor="m-dur" error={s.errors?.durationMinutes}>
                <Input id="m-dur" name="durationMinutes" type="number" min={1} max={240} defaultValue={initial?.durationMinutes ?? "20"} />
              </Field>
              <Field label="Trạng thái" htmlFor="m-status">
                <Select id="m-status" name="status" defaultValue={initial?.status ?? "PUBLISHED"}>
                  <option value="PUBLISHED">Công khai</option>
                  <option value="DRAFT">Bản nháp</option>
                </Select>
              </Field>
            </div>
            <Field label="Đường dẫn Video bài giảng (YouTube / Vimeo)" htmlFor="m-video" error={s.errors?.videoUrl}>
              <Input id="m-video" name="videoUrl" type="url" defaultValue={initial?.videoUrl ?? ""} maxLength={300} placeholder="https://www.youtube.com/watch?v=..." />
            </Field>

            <div className="rounded-xl border border-line bg-paper p-3.5 space-y-2">
              <p className="text-xs font-semibold text-navy">Tài liệu tải về (PDF, DOCX, PPTX, TXT)</p>
              {fileName ? (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs">
                  <span className="flex min-w-0 items-center gap-1.5 font-medium text-navy">
                    <FileText className="size-4 shrink-0 text-orange-600" />
                    <span className="truncate">{fileName}</span>
                    {fileSize > 0 && <span className="text-muted">({formatBytes(fileSize)})</span>}
                  </span>
                  <button type="button" onClick={() => { setFileKey(""); setFileName(""); setFileSize(0); }} className="text-rose hover:underline">
                    Gỡ
                  </button>
                </div>
              ) : null}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream">
                {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                {uploading ? "Đang tải..." : "Tải tệp tài liệu"}
                <input type="file" className="hidden" disabled={uploading} accept=".pdf,.doc,.docx,.pptx,.txt,image/*,audio/*,video/*" onChange={onUpload} />
              </label>
            </div>

            <SubmitButton className="w-full" pendingText="Đang lưu học liệu...">
              <Save /> {initial?.id ? "Lưu thay đổi" : "Tạo học liệu"}
            </SubmitButton>
          </Card>
        </>
      )}
    </ActionForm>
  );
}

type DraftQ = { question: string; options: [string, string, string, string]; answer: number; explain: string };

export function AddExerciseForm({ materialId }: { materialId: string }) {
  const [kind, setKind] = useState<"QUIZ" | "ESSAY">("QUIZ");
  const [questions, setQuestions] = useState<DraftQ[]>([
    { question: "", options: ["", "", "", ""], answer: 0, explain: "" },
  ]);

  const updateQ = (idx: number, patch: Partial<DraftQ>) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  return (
    <Card className="p-6">
      <h3 className="text-lg font-semibold text-navy">Thêm bài luyện tập / kiểm tra cho học liệu</h3>
      <ActionForm
        action={createExerciseAction}
        resetOnSuccess
        validate={(fd) => {
          const errs: Record<string, string> = {};
          const k = String(fd.get("kind") ?? "QUIZ");
          if (k === "ESSAY") {
            const p = String(fd.get("essayPrompt") ?? "").trim();
            if (p.length < 10) errs.essayPrompt = "Đề bài tự luận cần tối thiểu 10 ký tự.";
          } else {
            const active = questions.filter((q) => q.question.trim().length > 0);
            if (active.length === 0) {
              errs.questionsJson = "Vui lòng nhập nội dung cho ít nhất 1 câu hỏi trắc nghiệm.";
            } else {
              for (let i = 0; i < questions.length; i++) {
                const q = questions[i];
                if (q.question.trim().length < 4) {
                  errs.questionsJson = `Câu hỏi ${i + 1}: cần nhập tối thiểu 4 ký tự.`;
                  break;
                }
                const nonEmpty = q.options.filter((o) => o.trim().length > 0);
                if (nonEmpty.length < 2) {
                  errs.questionsJson = `Câu hỏi ${i + 1}: cần nhập ít nhất 2 phương án trả lời.`;
                  break;
                }
                if (!q.options[q.answer]?.trim()) {
                  errs.questionsJson = `Câu hỏi ${i + 1}: đáp án đúng đang trỏ vào phương án trống.`;
                  break;
                }
              }
            }
          }
          return errs;
        }}
        onSuccess={() => setQuestions([{ question: "", options: ["", "", "", ""], answer: 0, explain: "" }])}
        className="mt-4 space-y-4"
      >
        {(s) => (
          <>
            <input type="hidden" name="materialId" value={materialId} />
            <input type="hidden" name="questionsJson" value={JSON.stringify(questions.filter((q) => q.question.trim()))} />

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Tên bài tập" htmlFor="ex-title" required error={s.errors?.title}>
                <Input id="ex-title" name="title" placeholder="VD: Kiểm tra đọc hiểu 3 phút" required minLength={3} maxLength={160} />
              </Field>
              <Field label="Hình thức" htmlFor="ex-kind">
                <Select id="ex-kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value as "QUIZ" | "ESSAY")}>
                  <option value="QUIZ">Trắc nghiệm chấm điểm tự động</option>
                  <option value="ESSAY">Luyện viết tự luận ngắn</option>
                </Select>
              </Field>
            </div>
            <Field label="Mô tả ngắn" htmlFor="ex-desc">
              <Input id="ex-desc" name="description" maxLength={300} placeholder="Hướng dẫn nhanh cho học sinh..." />
            </Field>

            {kind === "ESSAY" ? (
              <Field label="Đề bài luyện viết" htmlFor="ex-prompt" required error={s.errors?.essayPrompt}>
                <Textarea id="ex-prompt" name="essayPrompt" rows={3} required minLength={10} maxLength={1500} placeholder="Nhập yêu cầu viết đoạn văn/cảm nhận..." />
              </Field>
            ) : (
              <div className="space-y-4" data-field="questionsJson">
                <FieldError message={s.errors?.questionsJson} />
                {questions.map((q, idx) => (
                  <div key={idx} className="rounded-xl border border-line bg-paper p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase text-orange-700">Câu hỏi {idx + 1}</p>
                      {questions.length > 1 && (
                        <button type="button" onClick={() => setQuestions((p) => p.filter((_, i) => i !== idx))} className="text-xs text-rose hover:underline">
                          <Trash2 className="inline size-3.5" /> Xóa câu
                        </button>
                      )}
                    </div>
                    <Input
                      value={q.question}
                      onChange={(e) => updateQ(idx, { question: e.target.value })}
                      placeholder="Nhập nội dung câu hỏi..."
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`ans_${idx}`}
                            checked={q.answer === oIdx}
                            onChange={() => updateQ(idx, { answer: oIdx })}
                            title="Chọn đáp án đúng"
                          />
                          <Input
                            value={opt}
                            onChange={(e) => {
                              const next = [...q.options] as [string, string, string, string];
                              next[oIdx] = e.target.value;
                              updateQ(idx, { options: next });
                            }}
                            placeholder={`Đáp án ${String.fromCharCode(65 + oIdx)}`}
                          />
                        </div>
                      ))}
                    </div>
                    <Input
                      value={q.explain}
                      onChange={(e) => updateQ(idx, { explain: e.target.value })}
                      placeholder="Giải thích ngắn khi học sinh xem đáp án (tùy chọn)..."
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setQuestions((p) => [...p, { question: "", options: ["", "", "", ""], answer: 0, explain: "" }])}
                >
                  <Plus /> Thêm câu hỏi
                </Button>
              </div>
            )}

            <SubmitButton pendingText="Đang lưu bài tập...">Lưu bài tập</SubmitButton>
          </>
        )}
      </ActionForm>
    </Card>
  );
}
