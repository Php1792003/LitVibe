"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PenLine, Pin, Plus, Trash2 } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { ConfirmSubmit, Dialog, SubmitButton } from "@/components/ui/client";
import { deleteIdeaAction, saveIdeaAction, togglePinIdeaAction, turnIdeaIntoDraftAction } from "@/actions/discover";
import { cn, formatDate, parseTags } from "@/lib/utils";

type IdeaItem = {
  id: string;
  title: string;
  content: string;
  tags: string | null;
  source: string;
  color: string;
  pinned: boolean;
  updatedAt: string;
};

const cardColors: Record<string, string> = {
  cream: "bg-paper border-line",
  orange: "bg-orange-50/70 border-orange-100",
  navy: "bg-navy-50/70 border-navy-100",
  sage: "bg-sage/10 border-sage/25",
  rose: "bg-rose/8 border-rose/20",
};

const sourceLabels: Record<string, string> = {
  MANUAL: "Tự ghi chép",
  GENERATOR: "Khung gợi mở",
  AI: "Trợ lý AI",
  CHALLENGE: "Thử thách",
};

export function NotebookClient({ ideas }: { ideas: IdeaItem[] }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<IdeaItem | null>(null);
  const [filter, setFilter] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const visible = filter.trim()
    ? ideas.filter((i) => `${i.title} ${i.content} ${i.tags ?? ""}`.toLowerCase().includes(filter.toLowerCase()))
    : ideas;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <Input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Lọc nhanh trong sổ tay ý tưởng..."
          className="w-full sm:max-w-sm"
        />
        <Button
          className="w-full sm:w-auto"
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus /> Thêm ý tưởng mới
        </Button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="Chưa có ghi chép ý tưởng nào"
          description="Lưu lại những câu thơ chợt nảy ra, chi tiết đời sống thú vị hoặc dàn ý chuẩn bị cho bài viết sắp tới."
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus /> Ghi ý tưởng đầu tiên
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((idea) => (
            <Card key={idea.id} className={cn("flex flex-col p-5", cardColors[idea.color] ?? cardColors.cream)}>
              <div className="flex items-start justify-between gap-2">
                <Badge tone="outline">{sourceLabels[idea.source] ?? idea.source}</Badge>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => start(async () => { await togglePinIdeaAction(idea.id); router.refresh(); })}
                    className={cn("rounded-md p-1.5 hover:bg-white/70", idea.pinned ? "text-orange-700" : "text-muted")}
                    title={idea.pinned ? "Bỏ ghim" : "Ghim lên đầu"}
                  >
                    <Pin className={cn("size-4", idea.pinned && "fill-current")} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(idea);
                      setOpen(true);
                    }}
                    className="rounded-md px-2 py-1 text-xs font-medium text-navy hover:bg-white/70"
                  >
                    Sửa
                  </button>
                </div>
              </div>
              <h3 className="mt-2.5 text-lg font-semibold text-navy">{idea.title}</h3>
              <p className="mt-2 flex-1 whitespace-pre-line text-sm leading-relaxed text-ink/90">{idea.content}</p>
              {parseTags(idea.tags).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {parseTags(idea.tags).map((t) => (
                    <span key={t} className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-navy-700">
                      #{t}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-3">
                <span className="text-[11px] text-muted">{formatDate(idea.updatedAt)}</span>
                <div className="flex items-center gap-1.5">
                  <form action={turnIdeaIntoDraftAction}>
                    <input type="hidden" name="id" value={idea.id} />
                    <SubmitButton variant="subtle" size="sm">
                      <PenLine /> Viết thành bài
                    </SubmitButton>
                  </form>
                  <form action={deleteIdeaAction}>
                    <input type="hidden" name="id" value={idea.id} />
                    <ConfirmSubmit variant="ghost" size="icon" className="size-8 text-muted hover:text-rose" message="Xóa ghi chép ý tưởng này?">
                      <Trash2 className="size-4" />
                    </ConfirmSubmit>
                  </form>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Chỉnh sửa ý tưởng" : "Ghi chú ý tưởng mới"}
        description="Sổ tay ý tưởng chỉ hiển thị riêng cho bạn."
      >
        <ActionForm
          action={saveIdeaAction}
          onSuccess={() => setOpen(false)}
          className="space-y-4"
        >
          {(s) => (
            <>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <Field label="Tiêu đề ý tưởng" htmlFor="idea-title" required error={s.errors?.title}>
                <Input id="idea-title" name="title" defaultValue={editing?.title ?? ""} placeholder="Ví dụ: Góc sân trường sau cơn mưa..." required minLength={2} maxLength={160} />
              </Field>
              <Field label="Nội dung, từ khóa, chi tiết muốn giữ lại" htmlFor="idea-content" required error={s.errors?.content}>
                <Textarea id="idea-content" name="content" rows={6} defaultValue={editing?.content ?? ""} placeholder="Viết tự do mọi ý nghĩ chợt lóe lên..." required minLength={5} maxLength={6000} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Thẻ (phân cách bằng dấu phẩy)" htmlFor="idea-tags" error={s.errors?.tags}>
                  <Input id="idea-tags" name="tags" defaultValue={editing?.tags ?? ""} maxLength={200} placeholder="tản văn, mùa thu, lớp 8" />
                </Field>
                <Field label="Màu giấy ghi chú" htmlFor="idea-color">
                  <Select id="idea-color" name="color" defaultValue={editing?.color ?? "cream"}>
                    <option value="cream">Giấy kem</option>
                    <option value="orange">Nắng cam</option>
                    <option value="navy">Xanh lam</option>
                    <option value="sage">Xanh lá dịu</option>
                    <option value="rose">Hồng đất</option>
                  </Select>
                </Field>
              </div>
              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" onClick={() => setOpen(false)} className="w-full sm:w-auto">
                  Hủy
                </Button>
                <SubmitButton pendingText="Đang lưu..." className="w-full sm:w-auto">Lưu ý tưởng</SubmitButton>
              </div>
            </>
          )}
        </ActionForm>
      </Dialog>
    </div>
  );
}
