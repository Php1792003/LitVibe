"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Flag, Heart, MessageCircle, Reply, Send, Share2, Sparkles, Trash2 } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Avatar, Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldError, Select, Textarea } from "@/components/ui/form";
import { ConfirmSubmit, Dialog, SubmitButton } from "@/components/ui/client";
import { COMMENT_TYPE_INFO, REPORT_REASONS, type CommentType, type RoleKey } from "@/lib/constants";
import { cn, timeAgo } from "@/lib/utils";
import {
  createReportAction,
  deleteOwnCommentAction,
  deleteOwnReplyAction,
  postCommentAction,
  postReplyAction,
  shareWorkAction,
  toggleLikeAction,
} from "@/actions/forum";

type ReplyItem = {
  id: string;
  content: string;
  createdAt: string;
  author: { id: string; username: string; displayName: string; avatarUrl: string | null; avatarColor: string; role: string };
};

type CommentItem = {
  id: string;
  type: string;
  content: string;
  createdAt: string;
  author: { id: string; username: string; displayName: string; avatarUrl: string | null; avatarColor: string; role: string };
  replies: ReplyItem[];
};

const FEEDBACK_PROMPTS: CommentType[] = ["IMPRESSION", "DETAIL", "PERSPECTIVE", "QUESTION", "SUGGESTION"];

export function WorkActionBar({
  workId,
  workTitle,
  initialLiked,
  initialLikes,
  initialShares,
  commentCount,
}: {
  workId: string;
  workTitle: string;
  initialLiked: boolean;
  initialLikes: number;
  initialShares: number;
  commentCount: number;
}) {
  const [liked, setLiked] = useState(initialLiked);
  const [likes, setLikes] = useState(initialLikes);
  const [shares, setShares] = useState(initialShares);
  const [reportOpen, setReportOpen] = useState(false);
  const [pending, start] = useTransition();

  function handleLike() {
    start(async () => {
      const next = !liked;
      setLiked(next);
      setLikes((c) => Math.max(0, c + (next ? 1 : -1)));
      const res = await toggleLikeAction(workId);
      if (res.ok) {
        setLiked(res.liked);
        setLikes(res.likeCount);
      }
    });
  }

  async function handleShare() {
    const url = `${window.location.origin}/forum/${workId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: workTitle, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Đã sao chép liên kết tác phẩm để chia sẻ cùng bạn bè!");
      }
      const res = await shareWorkAction(workId);
      if (res.ok && res.shareCount !== undefined) setShares(res.shareCount);
    } catch {
      /* user cancelled share dialog */
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2 border-t border-line bg-paper px-4 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-10 sm:py-4">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={handleLike}
            className={cn("w-full sm:w-auto", liked && "border-rose/40 bg-rose/8 text-rose hover:bg-rose/15")}
          >
            <Heart className={cn(liked && "fill-current")} /> {liked ? "Đã thích" : "Yêu thích"} ({likes})
          </Button>
          <a href="#phan-hoi" className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-[13px] font-medium text-navy hover:bg-cream sm:w-auto">
            <MessageCircle className="size-4 shrink-0" /> Phản hồi ({commentCount})
          </a>
          <Button variant="outline" size="sm" onClick={handleShare} className="w-full sm:w-auto">
            <Share2 /> Chia sẻ ({shares})
          </Button>
          <Button variant="ghost" size="sm" className="w-full text-muted hover:text-rose sm:hidden" onClick={() => setReportOpen(true)}>
            <Flag /> Báo cáo
          </Button>
        </div>
        <Button variant="ghost" size="sm" className="hidden text-muted hover:text-rose sm:inline-flex" onClick={() => setReportOpen(true)}>
          <Flag /> Báo cáo
        </Button>
      </div>

      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} targetType="WORK" targetId={workId} />
    </>
  );
}

function ReportDialog({ open, onClose, targetType, targetId }: { open: boolean; onClose: () => void; targetType: "WORK" | "COMMENT" | "REPLY"; targetId: string }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Báo cáo nội dung chưa phù hợp"
      description="Giáo viên phụ trách sẽ xem xét báo cáo này để giữ môi trường LitVibe an toàn và văn minh."
    >
      <ActionForm
        action={createReportAction}
        resetOnSuccess
        onSuccess={onClose}
        validate={(fd) => {
          const reason = String(fd.get("reason") ?? "");
          const details = String(fd.get("details") ?? "").trim();
          if (reason === "Khác" && details.length < 8) {
            return { details: "Vui lòng mô tả cụ thể (tối thiểu 8 ký tự) khi chọn lí do Khác." };
          }
          return null;
        }}
        className="space-y-4"
      >
        {(s) => (
          <>
            <input type="hidden" name="targetType" value={targetType} />
            <input type="hidden" name="targetId" value={targetId} />
            <Field label="Lí do báo cáo" htmlFor="rep-reason" required error={s.errors?.reason}>
              <Select id="rep-reason" name="reason" required>
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </Select>
            </Field>
            <Field label="Chi tiết thêm (bắt buộc nếu chọn Khác)" htmlFor="rep-details" error={s.errors?.details}>
              <Textarea id="rep-details" name="details" rows={3} maxLength={500} placeholder="Mô tả ngắn gọn vấn đề bạn nhận thấy..." />
            </Field>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={onClose} className="w-full sm:w-auto">Hủy</Button>
              <SubmitButton variant="danger" pendingText="Đang gửi..." className="w-full sm:w-auto">Gửi báo cáo</SubmitButton>
            </div>
          </>
        )}
      </ActionForm>
    </Dialog>
  );
}

export function PositiveFeedbackSection({
  workId,
  workAuthorId,
  currentUserId,
  currentUserRole,
  comments,
}: {
  workId: string;
  workAuthorId: string;
  currentUserId: string;
  currentUserRole: RoleKey;
  comments: CommentItem[];
}) {
  const [selectedType, setSelectedType] = useState<CommentType>("IMPRESSION");
  const [draft, setDraft] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{ type: "COMMENT" | "REPLY"; id: string } | null>(null);
  const isStaff = currentUserRole !== "STUDENT";

  function choosePrompt(type: CommentType) {
    setSelectedType(type);
    const starter = COMMENT_TYPE_INFO[type].starter;
    const isEmptyOrStarter =
      !draft.trim() || Object.values(COMMENT_TYPE_INFO).some((info) => info.starter && draft.trim() === info.starter.trim());
    if (isEmptyOrStarter && starter) setDraft(starter);
  }

  return (
    <section id="phan-hoi" className="space-y-6">
      {/* Positive Feedback Composer */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">Phản hồi tích cực & Trao đổi</p>
            <h2 className="mt-1 text-2xl font-semibold text-navy">Chia sẻ cảm nhận với tác giả</h2>
          </div>
          <Link href="/guidelines" className="text-xs font-medium text-muted underline-offset-4 hover:text-navy hover:underline">
            Quy tắc ứng xử văn minh
          </Link>
        </div>

        {/* 5 Guided Positive Feedback Pills */}
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted">
            <Sparkles className="size-3.5 text-orange-600" /> Chọn gợi ý mở lời để bắt đầu phản hồi:
          </p>
          <div className="flex flex-wrap gap-2">
            {FEEDBACK_PROMPTS.map((t) => {
              const info = COMMENT_TYPE_INFO[t];
              const active = selectedType === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => choosePrompt(t)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                    active ? "border-navy bg-navy text-white shadow-sm" : "border-line bg-paper text-navy-700 hover:border-orange hover:bg-orange-50",
                  )}
                >
                  {info.label}
                </button>
              );
            })}
          </div>
        </div>

        <ActionForm
          action={postCommentAction}
          validate={(fd) => {
            const text = String(fd.get("content") ?? "").trim();
            const starter = COMMENT_TYPE_INFO[selectedType].starter.trim();
            if (starter && text === starter) {
              return { content: "Hãy viết tiếp cảm nhận cụ thể của bạn sau câu gợi ý nhé!" };
            }
            return null;
          }}
          onSuccess={() => setDraft("")}
          className="mt-4 space-y-3"
        >
          {(s) => (
            <>
              <input type="hidden" name="workId" value={workId} />
              <input type="hidden" name="type" value={selectedType} />
              <Textarea
                name="content"
                rows={3}
                required
                minLength={4}
                maxLength={2000}
                data-required-msg="Vui lòng nhập nội dung phản hồi trước khi gửi."
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={COMMENT_TYPE_INFO[selectedType].starter || "Viết cảm nhận hoặc câu hỏi cho tác giả..."}
              />
              <FieldError message={s.errors?.content} />
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xs text-muted">
                  Loại phản hồi: <b className="text-navy">{COMMENT_TYPE_INFO[selectedType].label}</b>
                </span>
                <SubmitButton pendingText="Đang gửi..." className="w-full sm:w-auto">
                  <Send /> Gửi phản hồi
                </SubmitButton>
              </div>
            </>
          )}
        </ActionForm>
      </Card>

      {/* Comments Thread */}
      <div className="space-y-4">
        <p className="text-sm font-semibold text-navy">{comments.length} phản hồi từ cộng đồng đọc</p>
        {comments.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted">
            Chưa có phản hồi nào. Hãy là người đầu tiên gửi lời động viên hoặc đặt câu hỏi cho tác giả!
          </Card>
        ) : (
          comments.map((c) => {
            const info = COMMENT_TYPE_INFO[(c.type as CommentType) in COMMENT_TYPE_INFO ? (c.type as CommentType) : "GENERAL"];
            const canDelete = c.author.id === currentUserId || isStaff;
            return (
              <Card key={c.id} className="p-5">
                <div className="flex items-start gap-3.5">
                  <Link href={`/authors/${c.author.username}`}>
                    <Avatar name={c.author.displayName} src={c.author.avatarUrl} color={c.author.avatarColor} size={38} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/authors/${c.author.username}`} className="text-sm font-semibold text-navy hover:underline">
                        {c.author.displayName}
                      </Link>
                      {c.author.id === workAuthorId && <Badge tone="navy">Tác giả</Badge>}
                      {c.author.role === "TEACHER" && <Badge tone="green">Giáo viên</Badge>}
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
                        style={{ backgroundColor: info.color }}
                      >
                        {info.label}
                      </span>
                      <span className="text-xs text-muted">· {timeAgo(c.createdAt)}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-[14.5px] leading-relaxed text-ink">{c.content}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => setReplyingTo(replyingTo === c.id ? null : c.id)}
                        className="inline-flex items-center gap-1 font-semibold text-navy hover:text-orange-700"
                      >
                        <Reply className="size-3.5" /> Trả lời
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportTarget({ type: "COMMENT", id: c.id })}
                        className="inline-flex items-center gap-1 text-muted hover:text-rose"
                      >
                        <Flag className="size-3" /> Báo cáo
                      </button>
                      {canDelete && (
                        <form action={deleteOwnCommentAction}>
                          <input type="hidden" name="id" value={c.id} />
                          <ConfirmSubmit variant="link" size="sm" className="h-auto text-xs text-muted hover:text-rose" message="Xóa bình luận này?">
                            <Trash2 className="size-3" /> Xóa
                          </ConfirmSubmit>
                        </form>
                      )}
                    </div>

                    {/* Reply composer */}
                    {replyingTo === c.id && (
                      <ActionForm
                        action={postReplyAction}
                        resetOnSuccess
                        onSuccess={() => setReplyingTo(null)}
                        className="mt-3 space-y-2 rounded-xl border border-line bg-paper p-3"
                      >
                        {(rs) => (
                          <>
                            <input type="hidden" name="commentId" value={c.id} />
                            <Textarea
                              name="content"
                              rows={2}
                              required
                              minLength={2}
                              maxLength={1500}
                              data-required-msg="Vui lòng nhập nội dung trả lời."
                              placeholder={`Trả lời ${c.author.displayName}...`}
                            />
                            <FieldError message={rs.errors?.content} />
                            <div className="flex justify-end gap-2">
                              <Button type="button" variant="ghost" size="sm" onClick={() => setReplyingTo(null)}>Hủy</Button>
                              <SubmitButton size="sm" pendingText="Đang gửi...">Gửi trả lời</SubmitButton>
                            </div>
                          </>
                        )}
                      </ActionForm>
                    )}

                    {/* Nested replies */}
                    {c.replies.length > 0 && (
                      <div className="mt-4 space-y-3 border-l-2 border-line pl-4">
                        {c.replies.map((r) => (
                          <div key={r.id} className="flex items-start gap-2.5">
                            <Link href={`/authors/${r.author.username}`}>
                              <Avatar name={r.author.displayName} src={r.author.avatarUrl} color={r.author.avatarColor} size={28} />
                            </Link>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                <Link href={`/authors/${r.author.username}`} className="font-semibold text-navy hover:underline">
                                  {r.author.displayName}
                                </Link>
                                {r.author.id === workAuthorId && <Badge tone="navy">Tác giả</Badge>}
                                {r.author.role === "TEACHER" && <Badge tone="green">Giáo viên</Badge>}
                                <span className="text-muted">· {timeAgo(r.createdAt)}</span>
                              </div>
                              <p className="mt-1 whitespace-pre-line text-sm text-ink">{r.content}</p>
                              <div className="mt-1.5 flex items-center gap-3 text-[11px] text-muted">
                                <button type="button" onClick={() => setReportTarget({ type: "REPLY", id: r.id })} className="hover:text-rose">
                                  Báo cáo
                                </button>
                                {(r.author.id === currentUserId || isStaff) && (
                                  <form action={deleteOwnReplyAction}>
                                    <input type="hidden" name="id" value={r.id} />
                                    <ConfirmSubmit variant="link" size="sm" className="h-auto text-[11px] text-muted hover:text-rose" message="Xóa câu trả lời này?">
                                      Xóa
                                    </ConfirmSubmit>
                                  </form>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {reportTarget && (
        <ReportDialog
          open
          onClose={() => setReportTarget(null)}
          targetType={reportTarget.type}
          targetId={reportTarget.id}
        />
      )}
    </section>
  );
}
