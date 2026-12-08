import type { Metadata } from "next";
import { Plus, Trash2, Trophy } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ActionForm, FormFieldError } from "@/components/action-form";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { ConfirmSubmit, SubmitButton } from "@/components/ui/client";
import { GENRE_INFO, genreLabel, SUBMISSION_GENRES } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { deleteChallengeAction, saveChallengeAction } from "@/actions/teacher";

export const metadata: Metadata = { title: "Quản lý Thử thách sáng tác" };

export default async function TeacherChallengesPage() {
  await requireUser(["TEACHER", "ADMIN"]);
  const challenges = await prisma.writingChallenge.findMany({
    orderBy: [{ isFeatured: "desc" }, { endsAt: "desc" }],
    include: { _count: { select: { submissions: true } } },
  });

  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Giáo viên · Khơi nguồn sáng tạo"
        title="Thử thách sáng tác theo tuần"
        description="Tạo các đề bài sáng tác thú vị để khơi cảm hứng viết hàng tuần trên Trang chủ và Trạm khám phá."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Card className="h-fit p-6">
          <h2 className="text-xl font-semibold text-navy">Tạo thử thách mới</h2>
          <ActionForm action={saveChallengeAction} resetOnSuccess className="mt-4 space-y-4">
            <Field label="Tên thử thách" htmlFor="ch-title" required>
              <Input id="ch-title" name="title" placeholder="VD: Thử thách tuần 6: Một góc nhìn từ bài thơ..." required minLength={4} maxLength={160} />
              <FormFieldError name="title" />
            </Field>
            <Field label="Câu hỏi / Đề bài gợi mở" htmlFor="ch-prompt" required>
              <Textarea id="ch-prompt" name="prompt" rows={3} placeholder="Đề bài ngắn gọn, truyền cảm hứng..." required minLength={10} maxLength={600} />
              <FormFieldError name="prompt" />
            </Field>
            <Field label="Hướng dẫn chi tiết" htmlFor="ch-desc" required>
              <Textarea id="ch-desc" name="description" rows={3} placeholder="Độ dài gợi ý, thể loại khuyến khích..." required minLength={10} maxLength={1000} />
              <FormFieldError name="description" />
            </Field>
            <Field label="Thể loại gợi ý (tùy chọn)" htmlFor="ch-genre">
              <Select id="ch-genre" name="genre" defaultValue="">
                <option value="">Tự do mọi thể loại</option>
                {SUBMISSION_GENRES.map((g) => (
                  <option key={g} value={g}>{GENRE_INFO[g].label}</option>
                ))}
              </Select>
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Ngày bắt đầu" htmlFor="ch-start" required>
                <Input id="ch-start" name="startsAt" type="date" defaultValue={today} required />
                <FormFieldError name="startsAt" />
              </Field>
              <Field label="Ngày kết thúc" htmlFor="ch-end" required>
                <Input id="ch-end" name="endsAt" type="date" defaultValue={nextWeek} required />
                <FormFieldError name="endsAt" />
              </Field>
            </div>
            <Checkbox name="isFeatured" defaultChecked label="Đặt làm Thử thách nổi bật tuần này trên Trang chủ" />
            <SubmitButton className="w-full" pendingText="Đang tạo...">
              <Plus /> Tạo thử thách
            </SubmitButton>
          </ActionForm>
        </Card>

        <div className="space-y-3">
          {challenges.map((c) => (
            <Card key={c.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {c.isFeatured && <Badge tone="orange"><Trophy /> Nổi bật</Badge>}
                    {c.genre && <Badge tone="blue">{genreLabel(c.genre)}</Badge>}
                    <span className="text-xs text-muted">{formatDate(c.startsAt)} – {formatDate(c.endsAt)}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-navy">{c.title}</h3>
                  <p className="text-sm italic text-navy-700">“{c.prompt}”</p>
                  <p className="text-xs text-muted">{c._count.submissions} bài tham gia</p>
                </div>
                <form action={deleteChallengeAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <ConfirmSubmit variant="ghost" size="icon" className="size-8 text-rose" message="Xóa thử thách này?">
                    <Trash2 className="size-4" />
                  </ConfirmSubmit>
                </form>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
