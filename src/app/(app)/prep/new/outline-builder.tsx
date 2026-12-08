"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  Check,
  FileText,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, FieldError, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { PREP_QUESTION_TYPES, PREP_QUESTION_TYPE_LABELS, type PrepQuestionType, type RoleKey } from "@/lib/constants";
import type { PrepQuestion } from "@/lib/outline-ai";
import { createOutlineAction } from "@/actions/prep";
import { cn } from "@/lib/utils";

type ClassOption = {
  id: string;
  name: string;
  schoolYear: string;
  homeroomTeacherId: string | null;
  teacherName: string | null;
  studentCount: number;
};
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
  defaultTeacherId,
  role,
}: {
  classes: ClassOption[];
  teachers: TeacherOption[];
  defaultTeacherId: string;
  role: RoleKey;
}) {
  const router = useRouter();
  const isStudent = role === "STUDENT";
  const isTeacher = role === "TEACHER";

  const [file, setFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState("");
  const [parsing, setParsing] = useState(false);

  const [generatedSource, setGeneratedSource] = useState<"AI" | "PARSER" | null>(null);
  const [sourceFileKey, setSourceFileKey] = useState("");
  const [sourceFileName, setSourceFileName] = useState("");
  const [title, setTitle] = useState("");
  const [lessonPeriod, setLessonPeriod] = useState("");
  const [description, setDescription] = useState("");
  // Default select all assigned classes for teacher (or first class for admin / own class for student)
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(() =>
    isTeacher ? classes.map((c) => c.id) : classes[0] ? [classes[0].id] : [],
  );
  const [assignedTeacherId, setAssignedTeacherId] = useState(defaultTeacherId);
  const [questions, setQuestions] = useState<PrepQuestion[]>([]);

  function toggleClass(id: string) {
    setSelectedClassIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAllClasses() {
    if (selectedClassIds.length === classes.length) setSelectedClassIds([]);
    else setSelectedClassIds(classes.map((c) => c.id));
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
      toast.success(`Đã tạo tự động ${json.questions?.length ?? 0} câu hỏi từ đề cương! Bạn có thể xem và chỉnh sửa trước khi giao bài.`);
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
      {/* Warning if teacher has no assigned classes yet */}
      {isTeacher && classes.length === 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-orange/40 bg-orange-50 p-4 text-sm text-navy">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-orange-700" />
          <div>
            <p className="font-semibold">Bạn chưa được phân công giảng dạy lớp nào</p>
            <p className="mt-0.5 text-xs text-muted">
              Danh sách lớp giao bài hiển thị theo phân công giảng dạy. Vui lòng liên hệ Quản trị viên vào mục <b>Quản lý lớp học</b> để phân công lớp cho bạn.
            </p>
          </div>
        </div>
      )}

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
            const count = Number(s.data?.count ?? 1);
            const firstId = String(s.data?.id ?? "");
            if (isStudent && firstId) router.push(`/prep/${firstId}`);
            else if (count > 1) router.push("/teacher/prep");
            else if (firstId) router.push(`/teacher/prep/${firstId}`);
            else router.push("/teacher/prep");
          }}
          className="space-y-6 animate-fade-up"
        >
          {(state) => (
            <>
              <input type="hidden" name="rawText" value={rawText} />
              <input type="hidden" name="sourceFileKey" value={sourceFileKey} />
              <input type="hidden" name="sourceFileName" value={sourceFileName} />
              <input type="hidden" name="questionsJson" value={JSON.stringify(questions)} />
              {selectedClassIds.map((cid) => (
                <input key={cid} type="hidden" name="classIds" value={cid} />
              ))}

              <Card className="p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="eyebrow">Bước 2 · Chọn lớp giảng dạy & Thông tin tiết học</p>
                    <h2 className="mt-1 text-xl font-semibold text-navy">Thông tin giao bài & Form câu hỏi AI tạo ra</h2>
                  </div>
                  <Badge tone={generatedSource === "AI" ? "purple" : "orange"}>
                    <Sparkles /> {generatedSource === "AI" ? "Tạo bởi AI LitVibe" : "Tách tự động từ đề cương"} ({questions.length} câu)
                  </Badge>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Tiêu đề đề cương soạn bài" htmlFor="ol-title" error={state.errors?.title}>
                    <Input id="ol-title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
                  </Field>
                  <Field label="Tiết học / Bài học môn Ngữ văn" htmlFor="ol-period" hint="Ví dụ: Tiết 16 – Bài 2: Vẻ đẹp cổ điển">
                    <Input id="ol-period" name="lessonPeriod" value={lessonPeriod} onChange={(e) => setLessonPeriod(e.target.value)} placeholder="Tiết ... – Bài ..." />
                  </Field>
                </div>

                {/* Multi-class selector for Teacher (assigned classes only) and Admin (all classes) */}
                {isStudent ? (
                  <div className="grid gap-4 md:grid-cols-3">
                    <Field label="Lớp của bạn">
                      <Input value={classes[0] ? `Lớp ${classes[0].name}` : "Chưa phân lớp"} disabled />
                    </Field>
                    <Field label="Giáo viên dạy môn Văn tiết này" htmlFor="ol-teacher" hint="Nhận thông báo khi bạn nộp bài.">
                      <Select id="ol-teacher" name="assignedTeacherId" value={assignedTeacherId} onChange={(e) => setAssignedTeacherId(e.target.value)}>
                        {teachers.map((t) => (
                          <option key={t.id} value={t.id}>{t.fullName}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Hạn nộp (tùy chọn)" htmlFor="ol-due">
                      <Input id="ol-due" name="dueDate" type="date" />
                    </Field>
                  </div>
                ) : (
                  <>
                    <div className="rounded-xl border border-line bg-paper p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[13px] font-semibold text-navy">
                            {isTeacher
                              ? "Tick chọn các lớp bạn được phân công giảng dạy"
                              : "Tick chọn một hoặc nhiều lớp để giao đề cương"}
                          </p>
                          <p className="text-xs text-muted">
                            {isTeacher
                              ? "Chỉ hiển thị các lớp có tên bạn trong phân công giảng dạy. Có thể chọn nhiều lớp cùng lúc."
                              : "Quản trị viên có thể chọn nhiều lớp cùng lúc để giao chung một form đề cương."}
                          </p>
                        </div>
                        {classes.length > 1 && (
                          <Button type="button" variant="outline" size="sm" onClick={toggleAllClasses}>
                            {selectedClassIds.length === classes.length ? "Bỏ chọn tất cả" : `Chọn tất cả (${classes.length} lớp)`}
                          </Button>
                        )}
                      </div>

                      {classes.length === 0 ? (
                        <p className="rounded-lg bg-white p-3 text-xs text-rose">
                          Chưa có lớp nào được phân công giảng dạy cho tài khoản của bạn. Hãy liên hệ Quản trị viên để gán lớp trong mục Quản lý lớp học.
                        </p>
                      ) : (
                        <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                          {classes.map((c) => {
                            const checked = selectedClassIds.includes(c.id);
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => toggleClass(c.id)}
                                aria-pressed={checked}
                                className={cn(
                                  "flex items-start gap-3 rounded-xl border p-3.5 text-left transition",
                                  checked
                                    ? "border-navy bg-navy-50/70 ring-1 ring-navy"
                                    : "border-line bg-white hover:border-navy-200",
                                )}
                              >
                                <span
                                  className={cn(
                                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition",
                                    checked ? "border-navy bg-navy text-white" : "border-cream-300 bg-white",
                                  )}
                                >
                                  {checked && <Check className="size-3.5 stroke-[3]" />}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-semibold text-navy">Lớp {c.name}</span>
                                  <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                                    <Users className="size-3" /> {c.studentCount} học sinh
                                  </span>
                                  {!isTeacher && c.teacherName && (
                                    <span className="mt-0.5 block truncate text-[11px] text-orange-700">
                                      GV: {c.teacherName}
                                    </span>
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-navy">
                          Đã chọn: <b className="text-orange-700">{selectedClassIds.length}</b> / {classes.length} lớp
                        </span>
                        <FieldError message={state.errors?.classIds} />
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      {isTeacher ? (
                        <>
                          <input type="hidden" name="assignedTeacherId" value={assignedTeacherId} />
                          <Field label="Giáo viên nhận thông báo nộp bài">
                            <Input value={teachers.find((t) => t.id === assignedTeacherId)?.fullName ?? "Chính bạn"} disabled />
                          </Field>
                        </>
                      ) : (
                        <Field
                          label="Giáo viên dạy môn Văn nhận thông báo"
                          htmlFor="ol-teacher"
                          hint="Nhận thông báo khi học sinh các lớp đã chọn nộp bài."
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
                      )}
                      <Field label="Hạn nộp (tùy chọn)" htmlFor="ol-due">
                        <Input id="ol-due" name="dueDate" type="date" />
                      </Field>
                    </div>
                  </>
                )}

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
                  <SubmitButton
                    size="lg"
                    disabled={!isStudent && selectedClassIds.length === 0}
                    pendingText="Đang lưu & giao bài..."
                  >
                    <Save />{" "}
                    {isStudent
                      ? "Lưu đề cương & Bắt đầu soạn bài ngay"
                      : selectedClassIds.length > 1
                        ? `Lưu & Giao form cho ${selectedClassIds.length} lớp`
                        : "Lưu & Giao form soạn bài cho lớp"}
                  </SubmitButton>
                </div>
              </Card>
            </>
          )}
        </ActionForm>
      )}
    </div>
  );
}
