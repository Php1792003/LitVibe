"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Plus,
  PlusCircle,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { OutlineDocViewer } from "@/components/outline-doc-viewer";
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

function createBlankQuestion(type: PrepQuestionType = "LONG_TEXT", section = "Nội dung soạn bài"): PrepQuestion {
  return {
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    section,
    prompt: "",
    type,
    options: type === "MULTIPLE_CHOICE" ? ["Phương án A", "Phương án B", "Phương án C", "Phương án D"] : undefined,
    hint:
      type === "MULTIPLE_CHOICE"
        ? "Chọn đáp án chính xác nhất dựa theo đề cương."
        : type === "SHORT_TEXT"
          ? "Trả lời ngắn gọn, đúng trọng tâm."
          : "Trình bày rõ ý và có dẫn chứng từ văn bản.",
    required: true,
  };
}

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
  const [uploadingManual, setUploadingManual] = useState(false);
  const [showDocPreview, setShowDocPreview] = useState(true);

  const [generatedSource, setGeneratedSource] = useState<"AI" | "PARSER" | "MANUAL" | null>(null);
  const [sourceFileKey, setSourceFileKey] = useState("");
  const [sourceFileName, setSourceFileName] = useState("");
  const [title, setTitle] = useState("");
  const [lessonPeriod, setLessonPeriod] = useState("");
  const [description, setDescription] = useState("");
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
      toast.success(`Đã tạo tự động ${json.questions?.length ?? 0} câu hỏi từ đề cương! Bạn có thể chỉnh sửa hoặc thêm câu hỏi mới.`);
    } catch {
      toast.error("Lỗi kết nối khi phân tích đề cương.");
    } finally {
      setParsing(false);
    }
  }

  async function handleStartManual() {
    // If user selected a file and hasn't uploaded it yet, upload it in "upload" mode so students see the full Word/PDF doc
    if (file && !sourceFileKey) {
      setUploadingManual(true);
      try {
        const fd = new FormData();
        fd.set("mode", "upload");
        fd.set("file", file);
        if (rawText.trim()) fd.set("rawText", rawText.trim());
        const res = await fetch("/api/prep/parse", { method: "POST", body: fd });
        const json = await res.json();
        if (!res.ok || !json.ok) {
          toast.error(json.error || "Không thể tải tệp đề cương lên.");
          return;
        }
        setSourceFileKey(json.sourceFileKey ?? "");
        setSourceFileName(json.sourceFileName ?? file.name);
        if (json.rawText) setRawText(json.rawText);
        if (!title) setTitle(file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
      } catch {
        toast.error("Lỗi kết nối khi tải tệp đề cương.");
        return;
      } finally {
        setUploadingManual(false);
      }
    }

    if (!title) {
      setTitle(file ? file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ") : "Đề cương soạn bài Ngữ văn 8");
    }
    setGeneratedSource((prev) => prev ?? "MANUAL");
    setQuestions((prev) => (prev.length > 0 ? prev : [createBlankQuestion("LONG_TEXT", "I. Nội dung soạn bài")]));
    toast.success("Đã mở khung tự tạo câu hỏi! Bạn có thể thêm bao nhiêu câu hỏi tùy thích.");
  }

  function updateQuestion(idx: number, patch: Partial<PrepQuestion>) {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  function addQuestion(type: PrepQuestionType = "LONG_TEXT") {
    const lastSection = questions[questions.length - 1]?.section || "I. Nội dung soạn bài";
    setQuestions((prev) => [...prev, createBlankQuestion(type, lastSection)]);
  }

  function moveQuestion(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  const hasOutlinePreview = Boolean(file || sourceFileKey || rawText.trim().length > 0);

  return (
    <div className="space-y-6">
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
      <Card className="space-y-5 p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="eyebrow">Bước 1 · Tải file đề cương</p>
            <h2 className="mt-1 text-lg font-semibold text-navy sm:text-xl">Upload file Word / PDF đề cương hoặc dán nội dung</h2>
            <p className="mt-0.5 text-xs text-muted sm:text-sm">
              Hỗ trợ file Word (.DOCX), PDF (.PDF), văn bản (.TXT / .MD). Nguyên file đề cương sẽ hiển thị trực tiếp bên trái màn hình làm bài của học sinh.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            onClick={() => {
              setFile(null);
              setSourceFileKey("");
              setSourceFileName("");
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
              <span className="text-xs text-muted">Học sinh sẽ xem được nguyên file Word/PDF này trực tiếp trên web khi làm bài</span>
            </>
          )}
          <input
            type="file"
            className="hidden"
            accept=".docx,.pdf,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              setSourceFileKey("");
              setSourceFileName(f?.name ?? "");
            }}
          />
        </label>

        <Field label="Hoặc dán / chỉnh sửa trực tiếp nội dung đề cương (tùy chọn nếu đã chọn file Word/PDF)" htmlFor="outline-raw">
          <Textarea
            id="outline-raw"
            rows={5}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Dán nội dung đề cương (các phần I, II, Câu 1, Câu 2...) nếu bạn không tải tệp..."
          />
        </Field>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <Button type="button" size="lg" disabled={parsing || uploadingManual} onClick={handleAnalyze} className="w-full sm:w-auto">
            {parsing ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {parsing ? "AI đang đọc đề cương & sinh form..." : "AI phân tích & tạo Form câu hỏi"}
          </Button>
          <Button type="button" variant="outline" size="lg" disabled={parsing || uploadingManual} onClick={handleStartManual} className="w-full sm:w-auto">
            {uploadingManual ? <Loader2 className="animate-spin" /> : <PlusCircle />}
            {uploadingManual ? "Đang tải tệp..." : "Tạo câu hỏi thủ công"}
          </Button>
          {file && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full sm:w-auto"
              onClick={() => {
                setFile(null);
                setSourceFileKey("");
                setSourceFileName("");
              }}
            >
              Bỏ tệp đã chọn
            </Button>
          )}
        </div>
      </Card>

      {/* Step 2: Review, Live Preview Original Word File (Left) + Edit/Add Questions (Right) */}
      {questions.length > 0 && (
        <ActionForm
          action={createOutlineAction}
          validate={() => {
            const errs: Record<string, string> = {};
            if (!isStudent && selectedClassIds.length === 0) {
              errs.classIds = "Vui lòng chọn ít nhất một lớp để giao đề cương.";
            }
            if (title.trim().length < 3) errs.title = "Tiêu đề đề cương tối thiểu 3 ký tự.";
            questions.forEach((q, idx) => {
              if (q.prompt.trim().length < 4) {
                errs[`question_${idx}`] = `Câu ${idx + 1}: Nội dung câu hỏi cần tối thiểu 4 ký tự.`;
              } else if (q.type === "MULTIPLE_CHOICE" && (!q.options || q.options.filter((o) => o.trim()).length < 2)) {
                errs[`question_${idx}`] = `Câu ${idx + 1}: Câu trắc nghiệm cần ít nhất 2 phương án trả lời.`;
              }
            });
            return errs;
          }}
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

              {/* Assignment Info & Class Multi-Select Card */}
              <Card className="p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="eyebrow">Bước 2 · Chọn lớp giảng dạy & Soạn câu hỏi</p>
                    <h2 className="mt-1 text-xl font-semibold text-navy">Thông tin giao bài & Form câu hỏi</h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {hasOutlinePreview && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowDocPreview((v) => !v)}
                      >
                        {showDocPreview ? <EyeOff /> : <Eye />}
                        {showDocPreview ? "Ẩn xem trước file" : "Hiện file đề cương bên trái"}
                      </Button>
                    )}
                    <Badge tone={generatedSource === "AI" ? "purple" : generatedSource === "MANUAL" ? "blue" : "orange"}>
                      <Sparkles />{" "}
                      {generatedSource === "AI"
                        ? "Tạo bởi AI LitVibe"
                        : generatedSource === "MANUAL"
                          ? "Tự tạo câu hỏi"
                          : "Tách tự động từ đề cương"}{" "}
                      ({questions.length} câu)
                    </Badge>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Tiêu đề đề cương soạn bài" htmlFor="ol-title" required error={state.errors?.title}>
                    <Input id="ol-title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={160} />
                  </Field>
                  <Field label="Tiết học / Bài học môn Ngữ văn" htmlFor="ol-period" hint="Ví dụ: Tiết 16 – Bài 2: Vẻ đẹp cổ điển">
                    <Input id="ol-period" name="lessonPeriod" value={lessonPeriod} onChange={(e) => setLessonPeriod(e.target.value)} placeholder="Tiết ... – Bài ..." />
                  </Field>
                </div>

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

              {/* Split View while Editing Questions: Original Word/PDF Outline (Left) + Question Builder (Right) */}
              <div className={cn("grid gap-6 items-start", hasOutlinePreview && showDocPreview && "lg:grid-cols-[1fr_1.05fr]")}>
                {hasOutlinePreview && showDocPreview && (
                  <div className="lg:sticky lg:top-20">
                    <OutlineDocViewer
                      localFile={file}
                      fileUrl={sourceFileKey ? `/api/files/${sourceFileKey}` : null}
                      fileName={sourceFileName || file?.name}
                      rawText={rawText}
                    />
                  </div>
                )}

                <Card className="space-y-4 p-4 sm:p-6">
                  <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-lg font-semibold text-navy">Danh sách câu hỏi trong Form ({questions.length})</h3>
                      <p className="text-xs text-muted">Xem đối chiếu đề cương bên trái và thêm/chỉnh sửa câu hỏi bên phải.</p>
                    </div>
                    <Button type="button" variant="accent" size="sm" onClick={() => addQuestion("LONG_TEXT")} className="w-full sm:w-auto">
                      <Plus /> Tạo câu hỏi mới
                    </Button>
                  </div>

                  <div className="space-y-4">
                    {questions.map((q, idx) => {
                      const qErr = state.errors?.[`question_${idx}`];
                      return (
                      <div
                        key={q.id}
                        data-field={`question_${idx}`}
                        className={cn(
                          "rounded-xl border bg-paper p-4 space-y-3",
                          qErr ? "border-rose bg-rose/[0.03]" : "border-line",
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-orange-700">Câu {idx + 1}</span>
                          <div className="flex items-center gap-2">
                            <Checkbox
                              checked={q.required}
                              onChange={(e) => updateQuestion(idx, { required: e.target.checked })}
                              label={<span className="text-xs">Bắt buộc</span>}
                            />
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveQuestion(idx, -1)}
                              className="rounded p-1 text-muted hover:bg-white hover:text-navy disabled:opacity-30"
                              title="Đưa lên"
                            >
                              <ArrowUp className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === questions.length - 1}
                              onClick={() => moveQuestion(idx, 1)}
                              className="rounded p-1 text-muted hover:bg-white hover:text-navy disabled:opacity-30"
                              title="Đưa xuống"
                            >
                              <ArrowDown className="size-3.5" />
                            </button>
                            {questions.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setQuestions((p) => p.filter((_, i) => i !== idx))}
                                className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs font-medium text-rose hover:bg-rose/10"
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
                          placeholder="Nhập nội dung câu hỏi theo đề cương..."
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
                        <FieldError message={qErr} />
                      </div>
                      );
                    })}
                  </div>

                  {/* Quick-Add Question Bar at bottom of list */}
                  <div className="space-y-2.5 rounded-xl border border-dashed border-navy-200 bg-paper/70 p-3.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:space-y-0">
                    <span className="block text-xs font-semibold text-navy sm:mr-1">Thêm câu hỏi mới:</span>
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

                  <div className="flex justify-end border-t border-line pt-4">
                    <SubmitButton
                      size="lg"
                      disabled={!isStudent && selectedClassIds.length === 0}
                      pendingText="Đang lưu & giao bài..."
                      className="w-full sm:w-auto"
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
              </div>
            </>
          )}
        </ActionForm>
      )}
    </div>
  );
}
