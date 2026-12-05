"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  FileText,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { PREP_QUESTION_TYPES, PREP_QUESTION_TYPE_LABELS, type PrepQuestionType } from "@/lib/constants";
import type { PrepQuestion } from "@/lib/outline-ai";
import { createOutlineAction } from "@/actions/prep";

type ClassOption = { id: string; name: string; homeroomTeacherId: string | null };
type TeacherOption = { id: string; fullName: string };

const SAMPLE_OUTLINE = `ĐỀ CƯƠNG SOẠN BÀI NGỮ VĂN 8
Tiết 16 – Bài 2: Vẻ đẹp cổ điển (Thơ Đường luật)

I. Tìm hiểu chung
Câu 1: Nêu ngắn gọn thông tin tác giả, hoàn cảnh sáng tác và thể thơ của tác phẩm trọng tâm trong bài học.
Câu 2: Bài thơ thất ngôn bát cú Đường luật thường gồm mấy phần?
A. 2 phần (Mở – Kết)
B. 3 phần (Mở – Thân – Kết)
C. 4 phần (Đề – Thực – Luận – Kết)
D. 5 phần

II. Đọc hiểu trọng tâm
Câu 3: Phân tích 2 hình ảnh hoặc từ ngữ đắt giá nhất thể hiện vẻ đẹp thiên nhiên trong bài thơ.
Câu 4: Em cảm nhận được tâm trạng, tình cảm gì của nhà thơ qua những câu cuối bài?

III. Kết nối sáng tạo
Câu 5: Viết một đoạn văn ngắn (5–7 câu) chia sẻ ấn tượng của em sau khi đọc văn bản.`;

export function OutlineBuilder({
  classes,
  teachers,
  defaultClassId,
  defaultTeacherId,
  isStudent,
}: {
  classes: ClassOption[];
  teachers: TeacherOption[];
  defaultClassId: string;
  defaultTeacherId: string;
  isStudent: boolean;
}) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState("");
  const [parsing, setParsing] = useState(false);

  const [generatedSource, setGeneratedSource] = useState<"AI" | "PARSER" | null>(null);
  const [sourceFileKey, setSourceFileKey] = useState("");
  const [sourceFileName, setSourceFileName] = useState("");
  const [title, setTitle] = useState("");
  const [lessonPeriod, setLessonPeriod] = useState("");
  const [description, setDescription] = useState("");
  const [classId, setClassId] = useState(defaultClassId);
  const [assignedTeacherId, setAssignedTeacherId] = useState(defaultTeacherId);
  const [questions, setQuestions] = useState<PrepQuestion[]>([]);

  function onClassChange(nextClassId: string) {
    setClassId(nextClassId);
    const found = classes.find((c) => c.id === nextClassId);
    if (found?.homeroomTeacherId) setAssignedTeacherId(found.homeroomTeacherId);
  }

  async function handleAnalyze() {
    if (!file && rawText.trim().length < 15) {
      toast.error("Hãy chọn tệp đề cương (.DOCX, .PDF, .TXT) hoặc dán nội dung đề cương trước.");
      return;
    }
    setParsing(true);
    try {
      const fd = new FormData();
      if (file) fd.set("file", file);
      if (rawText.trim()) fd.set("rawText", rawText.trim());

      const res = await fetch("/api/prep/parse", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Không thể phân tích đề cương.");
        return;
      }

      setGeneratedSource(json.source);
      setSourceFileKey(json.sourceFileKey ?? "");
      setSourceFileName(json.sourceFileName ?? "");
      setRawText(json.rawText ?? rawText);
      setTitle(json.title ?? "Đề cương soạn bài Ngữ văn 8");
      setLessonPeriod(json.lessonPeriod ?? "");
      setDescription(json.description ?? "");
      setQuestions(json.questions ?? []);
      toast.success(`Đã tạo tự động ${json.questions?.length ?? 0} câu hỏi từ đề cương! Bạn có thể xem và chỉnh sửa trước khi lưu.`);
    } catch {
      toast.error("Lỗi kết nối khi phân tích đề cương.");
    } finally {
      setParsing(false);
    }
  }

  function updateQuestion(idx: number, patch: Partial<PrepQuestion>) {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  function addQuestion() {
    setQuestions((prev) => [
      ...prev,
      {
        id: `q_${Date.now()}_${prev.length + 1}`,
        section: prev[prev.length - 1]?.section || "Nội dung soạn bài",
        prompt: "",
        type: "LONG_TEXT",
        hint: "Trả lời ngắn gọn, rõ ý bằng lời văn của em.",
        required: true,
      },
    ]);
  }

  return (
    <div className="space-y-6">
      {/* Step 1: Upload Outline or Paste Text */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">Bước 1 · Tải đề cương</p>
            <h2 className="mt-1 text-xl font-semibold text-navy">Upload tệp đề cương hoặc dán nội dung</h2>
            <p className="mt-0.5 text-sm text-muted">
              Hỗ trợ tệp Word (.DOCX), PDF (.PDF), văn bản (.TXT / .MD). AI sẽ tự động nhận diện từng phần, tách câu hỏi trắc nghiệm / tự luận và tạo form soạn bài.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setFile(null);
              setRawText(SAMPLE_OUTLINE);
            }}
          >
            Dùng đề cương mẫu
          </Button>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-navy-200 bg-paper px-6 py-7 text-center transition hover:border-orange hover:bg-orange-50/40">
          <Upload className="size-7 text-navy" />
          {file ? (
            <div className="flex items-center gap-2 text-sm font-semibold text-navy">
              <FileText className="size-4 text-orange-600" />
              <span>{file.name}</span>
              <span className="text-xs font-normal text-muted">({Math.max(1, Math.round(file.size / 1024))} KB)</span>
            </div>
          ) : (
            <>
              <span className="text-sm font-semibold text-navy">Chọn tệp đề cương từ máy tính (.DOCX, .PDF, .TXT)</span>
              <span className="text-xs text-muted">hoặc dán nội dung đề cương vào ô bên dưới</span>
            </>
          )}
          <input
            type="file"
            className="hidden"
            accept=".docx,.pdf,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>

        <Field label="Hoặc dán / chỉnh sửa trực tiếp nội dung đề cương" htmlFor="outline-raw">
          <Textarea
            id="outline-raw"
            rows={6}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Dán nội dung đề cương (các phần I, II, Câu 1, Câu 2...) nếu bạn không tải tệp..."
          />
        </Field>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" size="lg" disabled={parsing} onClick={handleAnalyze}>
            {parsing ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {parsing ? "AI đang đọc đề cương & sinh form..." : "AI phân tích & tạo Form câu hỏi"}
          </Button>
          {file && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setFile(null)}>
              Bỏ tệp đã chọn
            </Button>
          )}
        </div>
      </Card>

      {/* Step 2: Review & Edit Generated Form */}
      {questions.length > 0 && (
        <ActionForm
          action={createOutlineAction}
          onSuccess={(s) => {
            const newId = String(s.data?.id ?? "");
            if (newId) router.push(isStudent ? `/prep/${newId}` : `/teacher/prep/${newId}`);
          }}
          className="space-y-6 animate-fade-up"
        >
          <input type="hidden" name="rawText" value={rawText} />
          <input type="hidden" name="sourceFileKey" value={sourceFileKey} />
          <input type="hidden" name="sourceFileName" value={sourceFileName} />
          <input type="hidden" name="questionsJson" value={JSON.stringify(questions)} />

          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="eyebrow">Bước 2 · Kiểm tra & Phân công giáo viên</p>
                <h2 className="mt-1 text-xl font-semibold text-navy">Thông tin tiết học & Form câu hỏi AI tạo ra</h2>
              </div>
              <Badge tone={generatedSource === "AI" ? "purple" : "orange"}>
                <Sparkles /> {generatedSource === "AI" ? "Tạo bởi AI LitVibe" : "Tách tự động từ đề cương"} ({questions.length} câu)
              </Badge>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Tiêu đề đề cương soạn bài" htmlFor="ol-title">
                <Input id="ol-title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </Field>
              <Field label="Tiết học / Bài học môn Ngữ văn" htmlFor="ol-period" hint="Ví dụ: Tiết 16 – Bài 2: Vẻ đẹp cổ điển">
                <Input id="ol-period" name="lessonPeriod" value={lessonPeriod} onChange={(e) => setLessonPeriod(e.target.value)} placeholder="Tiết ... – Bài ..." />
              </Field>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Lớp áp dụng" htmlFor="ol-class">
                {isStudent ? (
                  <>
                    <input type="hidden" name="classId" value={classId} />
                    <Input value={classes.find((c) => c.id === classId)?.name ?? "Lớp của bạn"} disabled />
                  </>
                ) : (
                  <Select id="ol-class" name="classId" value={classId} onChange={(e) => onClassChange(e.target.value)}>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>Lớp {c.name}</option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field
                label="Giáo viên dạy môn Văn tiết này"
                htmlFor="ol-teacher"
                hint="Sẽ nhận thông báo ngay khi học sinh nộp bài soạn."
              >
                <Select
                  id="ol-teacher"
                  name="assignedTeacherId"
                  value={assignedTeacherId}
                  onChange={(e) => setAssignedTeacherId(e.target.value)}
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>{t.fullName}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Hạn nộp (tùy chọn)" htmlFor="ol-due">
                <Input id="ol-due" name="dueDate" type="date" />
              </Field>
            </div>

            <Field label="Hướng dẫn ngắn cho học sinh" htmlFor="ol-desc">
              <Input id="ol-desc" name="description" value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
          </Card>

          {/* Editable Questions List */}
          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold text-navy">Danh sách câu hỏi trong Form ({questions.length})</h3>
              <Button type="button" variant="outline" size="sm" onClick={addQuestion}>
                <Plus /> Thêm câu hỏi
              </Button>
            </div>

            <div className="space-y-4">
              {questions.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-line bg-paper p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-orange-700">Câu {idx + 1}</span>
                    <div className="flex items-center gap-3">
                      <Checkbox
                        checked={q.required}
                        onChange={(e) => updateQuestion(idx, { required: e.target.checked })}
                        label={<span className="text-xs">Bắt buộc</span>}
                      />
                      {questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setQuestions((p) => p.filter((_, i) => i !== idx))}
                          className="inline-flex items-center gap-1 text-xs font-medium text-rose hover:underline"
                        >
                          <Trash2 className="size-3.5" /> Xóa
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      value={q.section}
                      onChange={(e) => updateQuestion(idx, { section: e.target.value })}
                      placeholder="Tên phần (VD: I. Tìm hiểu chung)"
                    />
                    <Select
                      value={q.type}
                      onChange={(e) => {
                        const nextType = e.target.value as PrepQuestionType;
                        updateQuestion(idx, {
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
                    onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                    placeholder="Nội dung câu hỏi theo đề cương..."
                  />

                  {q.type === "MULTIPLE_CHOICE" && (
                    <div className="space-y-2 rounded-lg border border-line bg-white p-3">
                      <p className="text-xs font-semibold text-navy">Các phương án lựa chọn (mỗi dòng 1 phương án):</p>
                      <Textarea
                        rows={4}
                        value={(q.options ?? []).join("\n")}
                        onChange={(e) =>
                          updateQuestion(idx, {
                            options: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                          })
                        }
                      />
                    </div>
                  )}

                  <Input
                    value={q.hint ?? ""}
                    onChange={(e) => updateQuestion(idx, { hint: e.target.value })}
                    placeholder="Gợi ý định hướng cho học sinh (tùy chọn)..."
                    className="text-xs"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end border-t border-line pt-4">
              <SubmitButton size="lg" pendingText="Đang lưu form đề cương...">
                <Save /> {isStudent ? "Lưu đề cương & Bắt đầu soạn bài ngay" : "Lưu & Giao form soạn bài cho lớp"}
              </SubmitButton>
            </div>
          </Card>
        </ActionForm>
      )}
    </div>
  );
}
