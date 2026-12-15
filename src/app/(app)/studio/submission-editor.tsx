"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  Bold,
  Eye,
  FileText,
  Heading2,
  ImageIcon,
  Italic,
  List,
  Loader2,
  Music,
  PenLine,
  Quote,
  Save,
  Send,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Field, FieldError, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { GENRE_INFO, SUBMISSION_GENRES, type SubmissionGenre } from "@/lib/constants";
import { countWords, formatBytes } from "@/lib/utils";
import { renderMarkdown } from "@/lib/markdown";
import { deleteAttachmentAction, saveSubmissionAction } from "@/actions/studio";

type AttachmentItem = { id: string; kind: string; fileName: string; mimeType: string; size: number; url: string };
type ChallengeOption = { id: string; title: string };

export function SubmissionEditor({
  initial,
  challenges,
  limits,
}: {
  initial?: {
    id?: string;
    title: string;
    description: string;
    genre: string;
    topic: string;
    content: string;
    challengeId: string;
    status?: string;
    teacherFeedback?: string | null;
    attachments?: AttachmentItem[];
  };
  challenges: ChallengeOption[];
  limits: { image: string; video: string; audio: string; doc: string };
}) {
  const router = useRouter();
  const [submissionId, setSubmissionId] = useState(initial?.id ?? "");
  const [genre, setGenre] = useState<SubmissionGenre>((initial?.genre as SubmissionGenre) || "TAN_VAN");
  const [content, setContent] = useState(initial?.content ?? "");
  const [preview, setPreview] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentItem[]>(initial?.attachments ?? []);
  const [uploading, setUploading] = useState(false);
  const [deletingAtt, startDelAtt] = useTransition();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const genreMeta = GENRE_INFO[genre] ?? GENRE_INFO.TAN_VAN;
  const words = countWords(content);

  function wrapSelection(before: string, after = "") {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || "nội dung";
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!submissionId) {
      toast.error("Hãy nhấn \"Lưu bản nháp\" trước để tạo tác phẩm, sau đó tải tệp đính kèm lên nhé!");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("scope", "submission");
      fd.set("submissionId", submissionId);
      fd.set("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Tải tệp thất bại.");
        return;
      }
      setAttachments((prev) => [...prev, json.attachment]);
      toast.success(`Đã đính kèm "${json.attachment.fileName}"`);
      router.refresh();
    } catch {
      toast.error("Lỗi kết nối khi tải tệp.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      {initial?.teacherFeedback && (initial.status === "REVISION" || initial.status === "REJECTED") && (
        <div className="rounded-xl border border-plum/30 bg-plum/8 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-plum">
            <AlertTriangle className="size-4" /> Nhận xét từ giáo viên
          </div>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-navy">{initial.teacherFeedback}</p>
        </div>
      )}

      <ActionForm
        action={saveSubmissionAction}
        validate={(fd, submitter) => {
          const errs: Record<string, string> = {};
          const t = String(fd.get("title") ?? "").trim();
          if (t.length < 3) errs.title = "Tiêu đề tác phẩm cần tối thiểu 3 ký tự.";
          const intent = submitter?.getAttribute("value") || "draft";
          if (intent === "submit") {
            const isMedia = ["VIDEO_DIEN_CAM", "PODCAST", "TRANH_MINH_HOA"].includes(genre);
            if (!isMedia && words < 15) {
              errs.content = `Bài viết cần tối thiểu 15 từ trước khi gửi giáo viên phê duyệt (hiện có ${words} từ).`;
            } else if (isMedia && words < 5 && attachments.length === 0) {
              errs.content = "Với thể loại đa phương tiện, hãy tải tệp minh họa/video/âm thanh hoặc viết giới thiệu (≥ 5 từ).";
            }
          }
          return errs;
        }}
        onSuccess={(s) => {
          const newId = String(s.data?.id ?? "");
          const newStatus = String(s.data?.status ?? "");
          if (newId && !submissionId) setSubmissionId(newId);
          if (newStatus === "PENDING" && newId) {
            router.push(`/studio/${newId}`);
          } else if (newId && !initial?.id) {
            router.replace(`/studio/${newId}/edit`);
          }
        }}
        className="grid gap-6 lg:grid-cols-[1.6fr_0.9fr]"
      >
        {(s) => (
          <>
            <input type="hidden" name="id" value={submissionId} />

            {/* Left column: Writing Canvas */}
            <Card className="space-y-5 p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone="orange">{genreMeta.label}</Badge>
                  {initial?.status && <StatusBadge status={initial.status} />}
                </div>
                <span className="text-xs font-medium text-muted">{words} từ</span>
              </div>

              <Field label="Tiêu đề tác phẩm" htmlFor="sub-title" required error={s.errors?.title}>
                <Input
                  id="sub-title"
                  name="title"
                  defaultValue={initial?.title ?? ""}
                  placeholder="Nhập tiêu đề thật ấn tượng cho tác phẩm của bạn..."
                  className="h-12 font-display text-xl font-semibold text-navy"
                  required
                  minLength={3}
                  maxLength={160}
                />
              </Field>

              <Field label="Mô tả ngắn / lời giới thiệu" htmlFor="sub-desc" error={s.errors?.description}>
                <Input
                  id="sub-desc"
                  name="description"
                  defaultValue={initial?.description ?? ""}
                  maxLength={400}
                  placeholder="1–2 câu ngắn giới thiệu cảm hứng hoặc nội dung chính..."
                />
              </Field>

              {/* Markdown Toolbar + Editor / Preview */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-cream/60 p-1">
                    <button type="button" onClick={() => wrapSelection("## ")} className="rounded p-1.5 text-navy hover:bg-white" title="Tiêu đề mục">
                      <Heading2 className="size-4" />
                    </button>
                    <button type="button" onClick={() => wrapSelection("**", "**")} className="rounded p-1.5 text-navy hover:bg-white" title="In đậm">
                      <Bold className="size-4" />
                    </button>
                    <button type="button" onClick={() => wrapSelection("*", "*")} className="rounded p-1.5 text-navy hover:bg-white" title="In nghiêng">
                      <Italic className="size-4" />
                    </button>
                    <button type="button" onClick={() => wrapSelection("\n> ")} className="rounded p-1.5 text-navy hover:bg-white" title="Trích dẫn">
                      <Quote className="size-4" />
                    </button>
                    <button type="button" onClick={() => wrapSelection("\n- ")} className="rounded p-1.5 text-navy hover:bg-white" title="Danh sách">
                      <List className="size-4" />
                    </button>
                  </div>
                  <div className="flex rounded-lg border border-line bg-white p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setPreview(false)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${!preview ? "bg-navy text-white" : "text-muted"}`}
                    >
                      <PenLine className="size-3.5" /> Soạn thảo
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreview(true)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${preview ? "bg-navy text-white" : "text-muted"}`}
                    >
                      <Eye className="size-3.5" /> Xem trước
                    </button>
                  </div>
                </div>

                <textarea name="content" value={content} readOnly className="hidden" />
                {!preview ? (
                  <Textarea
                    ref={textareaRef}
                    rows={16}
                    value={content}
                    aria-invalid={Boolean(s.errors?.content)}
                    data-field="content"
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={
                      genreMeta.media
                        ? `Viết lời giới thiệu, kịch bản hoặc chia sẻ cảm hứng thực hiện ${genreMeta.label.toLowerCase()}...`
                        : "Bắt đầu viết những dòng đầu tiên của tác phẩm tại đây..."
                    }
                    className="min-h-[340px] font-display text-[16.5px] leading-[1.85]"
                  />
                ) : (
                  <div className="min-h-[340px] rounded-lg border border-line bg-paper p-6">
                    {content.trim() ? (
                      <div className="prose-lit" dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }} />
                    ) : (
                      <p className="text-sm italic text-muted">Chưa có nội dung để xem trước.</p>
                    )}
                  </div>
                )}
                <FieldError message={s.errors?.content} />
              </div>
            </Card>

            {/* Right column: Metadata, Media Uploads, Actions */}
            <div className="space-y-5">
              <Card className="p-5 space-y-4">
                <h3 className="text-lg font-semibold text-navy">Thông tin tác phẩm</h3>
                <Field label="Thể loại" htmlFor="sub-genre" hint={genreMeta.hint}>
                  <Select id="sub-genre" name="genre" value={genre} onChange={(e) => setGenre(e.target.value as SubmissionGenre)}>
                    {SUBMISSION_GENRES.map((g) => (
                      <option key={g} value={g}>{GENRE_INFO[g].label}</option>
                    ))}
                  </Select>
                </Field>

                <Field label="Chủ đề" htmlFor="sub-topic">
                  <Input id="sub-topic" name="topic" defaultValue={initial?.topic ?? ""} placeholder="VD: Mùa thu, Tình bạn, Lịch sử..." />
                </Field>

                <Field label="Tham gia thử thách sáng tác (tùy chọn)" htmlFor="sub-challenge">
                  <Select id="sub-challenge" name="challengeId" defaultValue={initial?.challengeId ?? ""}>
                    <option value="">Không gắn thử thách</option>
                    {challenges.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </Select>
                </Field>

                <div className="flex flex-col gap-2.5 border-t border-line pt-4">
                  <SubmitButton name="intent" value="draft" variant="outline" pendingText="Đang lưu bản nháp..." className="w-full">
                    <Save /> Lưu bản nháp
                  </SubmitButton>
                  <SubmitButton name="intent" value="submit" variant="primary" pendingText="Đang gửi giáo viên..." className="w-full">
                    <Send /> Gửi giáo viên phê duyệt
                  </SubmitButton>
                </div>
                <p className="text-[11.5px] leading-relaxed text-muted">
                  Tác phẩm chỉ xuất hiện công khai trên Diễn đàn đọc sau khi giáo viên Ngữ văn phê duyệt.
                </p>
              </Card>

              {/* Media Upload Box */}
              <Card className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-navy">Tệp đính kèm đa phương tiện</h3>
                  <span className="text-xs text-muted">{attachments.length}/6</span>
                </div>
                <p className="text-xs leading-relaxed text-muted">
                  Hỗ trợ: Ảnh (≤{limits.image}MB), Video MP4/WEBM (≤{limits.video}MB), Âm thanh MP3/WAV/M4A (≤{limits.audio}MB), Tài liệu PDF/DOCX/TXT (≤{limits.doc}MB).
                </p>

                {!submissionId ? (
                  <div className="rounded-xl border border-dashed border-cream-300 bg-paper p-4 text-center text-xs text-muted">
                    Nhấn <b className="text-navy">Lưu bản nháp</b> trước để mở khóa tải ảnh minh họa, video đọc diễn cảm, podcast hoặc tài liệu.
                  </div>
                ) : (
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-navy-200 bg-paper px-4 py-5 text-center transition hover:border-orange hover:bg-orange-50/40">
                    {uploading ? <Loader2 className="size-6 animate-spin text-orange-600" /> : <Upload className="size-6 text-navy" />}
                    <span className="text-xs font-semibold text-navy">{uploading ? "Đang tải tệp lên..." : "Chọn tệp từ thiết bị"}</span>
                    <input
                      type="file"
                      className="hidden"
                      disabled={uploading || attachments.length >= 6}
                      accept="image/*,video/mp4,video/webm,video/quicktime,audio/*,.pdf,.doc,.docx,.pptx,.txt"
                      onChange={handleFileUpload}
                    />
                  </label>
                )}

                {attachments.length > 0 && (
                  <ul className="space-y-2">
                    {attachments.map((att) => (
                      <li key={att.id} className="flex items-center gap-2.5 rounded-lg border border-line bg-white p-2.5 text-xs">
                        {att.kind === "IMAGE" ? (
                          <ImageIcon className="size-4 shrink-0 text-orange-600" />
                        ) : att.kind === "VIDEO" ? (
                          <Video className="size-4 shrink-0 text-navy" />
                        ) : att.kind === "AUDIO" ? (
                          <Music className="size-4 shrink-0 text-plum" />
                        ) : (
                          <FileText className="size-4 shrink-0 text-teal" />
                        )}
                        <div className="min-w-0 flex-1">
                          <a href={att.url} target="_blank" rel="noreferrer" className="block truncate font-medium text-navy hover:underline">
                            {att.fileName}
                          </a>
                          <span className="text-[11px] text-muted">{formatBytes(att.size)}</span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 text-muted hover:text-rose"
                          disabled={deletingAtt}
                          onClick={() =>
                            startDelAtt(async () => {
                              const res = await deleteAttachmentAction(att.id);
                              if (res.ok) {
                                setAttachments((prev) => prev.filter((x) => x.id !== att.id));
                                toast.success("Đã xóa tệp đính kèm.");
                              } else {
                                toast.error(res.error ?? "Không thể xóa tệp.");
                              }
                            })
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </>
        )}
      </ActionForm>
    </div>
  );
}
