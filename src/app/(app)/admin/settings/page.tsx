import type { Metadata } from "next";
import { Save } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/services";
import { ActionForm } from "@/components/action-form";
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
            <Field label="Tên nền tảng">
              <Input name="siteName" defaultValue={s.siteName} />
            </Field>
            <Field label="Tên trường THCS">
              <Input name="schoolName" defaultValue={s.schoolName} />
            </Field>
          </div>
          <Field label="Thanh thông báo toàn hệ thống (để trống nếu muốn ẩn)">
            <Input name="announcement" defaultValue={s.announcement} placeholder="VD: Hạn nộp bài Thử thách sáng tác tuần này là Chủ nhật 20:00!" />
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
            <Textarea name="bannedWords" rows={3} defaultValue={s.bannedWords} />
          </Field>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-xl font-semibold text-navy">Giới hạn dung lượng tải tệp (MB)</h2>
          <div className="grid gap-4 sm:grid-cols-4">
            <Field label="Hình ảnh (MB)">
              <Input name="maxImageMB" type="number" min={1} max={50} defaultValue={s.maxImageMB} />
            </Field>
            <Field label="Video (MB)">
              <Input name="maxVideoMB" type="number" min={5} max={200} defaultValue={s.maxVideoMB} />
            </Field>
            <Field label="Âm thanh (MB)">
              <Input name="maxAudioMB" type="number" min={2} max={100} defaultValue={s.maxAudioMB} />
            </Field>
            <Field label="Tài liệu (MB)">
              <Input name="maxDocumentMB" type="number" min={1} max={50} defaultValue={s.maxDocumentMB} />
            </Field>
          </div>
        </Card>

        <SubmitButton size="lg" pendingText="Đang lưu cấu hình...">
          <Save /> Lưu toàn bộ cấu hình
        </SubmitButton>
      </ActionForm>
    </div>
  );
}
