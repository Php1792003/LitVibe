import type { Metadata } from "next";
import { Save } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/services";
import { ActionForm, FormFieldError } from "@/components/action-form";
import { Card, PageHeader } from "@/components/ui/card";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { updateSettingsAction } from "@/actions/admin";

export const metadata: Metadata = { title: "Cấu hình hệ thống" };

export default async function AdminSettingsPage() {
  await requireUser(["ADMIN"]);
  const s = await getSettings();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow="Quản trị · Cấu hình nền tảng"
        title="Cấu hình hệ thống LitVibe"
        description="Điều chỉnh quy định đăng ký, bộ lọc văn hóa ứng xử, giới hạn tải tệp và thông báo toàn trường."
      />

      <ActionForm action={updateSettingsAction} className="space-y-6">
        <Card className="p-6 space-y-4">
          <h2 className="text-xl font-semibold text-navy">Thông tin chung & Thông báo</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tên nền tảng" required>
              <Input name="siteName" defaultValue={s.siteName} required minLength={2} maxLength={60} />
              <FormFieldError name="siteName" />
            </Field>
            <Field label="Tên trường THCS" required>
              <Input name="schoolName" defaultValue={s.schoolName} required minLength={2} maxLength={120} />
              <FormFieldError name="schoolName" />
            </Field>
          </div>
          <Field label="Thanh thông báo toàn hệ thống (để trống nếu muốn ẩn)">
            <Input name="announcement" defaultValue={s.announcement} maxLength={300} placeholder="VD: Hạn nộp bài Thử thách sáng tác tuần này là Chủ nhật 20:00!" />
            <FormFieldError name="announcement" />
          </Field>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-xl font-semibold text-navy">An toàn cộng đồng & Trợ lý gợi ý</h2>
          <div className="space-y-3">
            <Checkbox name="allowRegistration" defaultChecked={s.allowRegistration === "true"} label="Cho phép học sinh tự đăng ký tài khoản bằng mã lớp" />
            <Checkbox name="commentPremoderation" defaultChecked={s.commentPremoderation === "true"} label="Bật tiền kiểm duyệt: mọi bình luận mới phải chờ giáo viên duyệt trước khi hiển thị" />
            <Checkbox name="aiEnabled" defaultChecked={s.aiEnabled === "true"} label="Bật Trợ lý AI gợi mở ý tưởng ở Trạm khám phá (chỉ gợi ý tư duy, không viết thay)" />
          </div>
          <Field label="Danh sách từ ngữ nhạy cảm cần tự động gắn cờ (cách nhau bằng dấu phẩy)">
            <Textarea name="bannedWords" rows={3} maxLength={2000} defaultValue={s.bannedWords} />
            <FormFieldError name="bannedWords" />
          </Field>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-xl font-semibold text-navy">Giới hạn dung lượng tải tệp (MB)</h2>
          <div className="grid gap-4 sm:grid-cols-4">
            <Field label="Hình ảnh (1–50 MB)" required>
              <Input name="maxImageMB" type="number" min={1} max={50} defaultValue={s.maxImageMB} required />
              <FormFieldError name="maxImageMB" />
            </Field>
            <Field label="Video (5–200 MB)" required>
              <Input name="maxVideoMB" type="number" min={5} max={200} defaultValue={s.maxVideoMB} required />
              <FormFieldError name="maxVideoMB" />
            </Field>
            <Field label="Âm thanh (2–100 MB)" required>
              <Input name="maxAudioMB" type="number" min={2} max={100} defaultValue={s.maxAudioMB} required />
              <FormFieldError name="maxAudioMB" />
            </Field>
            <Field label="Tài liệu (1–50 MB)" required>
              <Input name="maxDocumentMB" type="number" min={1} max={50} defaultValue={s.maxDocumentMB} required />
              <FormFieldError name="maxDocumentMB" />
            </Field>
          </div>
        </Card>

        <SubmitButton size="lg" pendingText="Đang lưu cấu hình..." className="w-full sm:w-auto">
          <Save /> Lưu toàn bộ cấu hình
        </SubmitButton>
      </ActionForm>
    </div>
  );
}
