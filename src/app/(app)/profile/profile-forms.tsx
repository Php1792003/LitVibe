"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, KeyRound, Loader2, Save } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Avatar, Card } from "@/components/ui/card";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { changePasswordAction, updateProfileAction } from "@/actions/profile";

const COLORS = ["#172D4C", "#B86D27", "#2A9D8F", "#7B5EA7", "#C8665A", "#3D7EA6"];

export function ProfileForms({
  profile,
}: {
  profile: {
    displayName: string;
    avatarUrl: string | null;
    avatarColor: string;
    bio: string;
    literaryInterests: string;
    favoriteAuthors: string;
    motto: string;
    isPublic: boolean;
  };
}) {
  const router = useRouter();
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [color, setColor] = useState(profile.avatarColor);
  const [uploading, setUploading] = useState(false);

  async function onAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("scope", "avatar");
      fd.set("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Tải ảnh đại diện thất bại.");
        return;
      }
      setAvatarUrl(json.url);
      toast.success("Đã cập nhật ảnh đại diện!");
      router.refresh();
    } catch {
      toast.error("Lỗi khi tải ảnh lên.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_0.9fr]">
      {/* Author Profile Editor */}
      <Card className="p-6">
        <h2 className="text-xl font-semibold text-navy">Thông tin Hồ sơ tác giả</h2>
        <p className="mt-1 text-sm text-muted">Hiển thị trên Author Portfolio và cạnh mỗi tác phẩm bạn công bố.</p>

        <div className="mt-5 flex flex-wrap items-center gap-4 rounded-xl border border-line bg-paper p-4">
          <Avatar name={profile.displayName} src={avatarUrl} color={color} size={68} />
          <div className="space-y-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:bg-cream">
              {uploading ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
              {uploading ? "Đang tải ảnh..." : "Tải ảnh đại diện mới"}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" disabled={uploading} onChange={onAvatarChange} />
            </label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted">Màu nền:</span>
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`size-5 rounded-full ring-2 ${color === c ? "ring-orange ring-offset-2" : "ring-transparent"}`}
                  style={{ backgroundColor: c }}
                  aria-label={`Chọn màu ${c}`}
                />
              ))}
            </div>
          </div>
        </div>

        <ActionForm action={updateProfileAction} className="mt-5 space-y-4">
          {(s) => (
            <>
              <input type="hidden" name="avatarColor" value={color} />
              <Field label="Tên hiển thị / Bút danh" htmlFor="pf-name" required error={s.errors?.displayName}>
                <Input id="pf-name" name="displayName" defaultValue={profile.displayName} required minLength={2} maxLength={80} />
              </Field>
              <Field label="Phương châm viết văn (Motto)" htmlFor="pf-motto" error={s.errors?.motto}>
                <Input id="pf-motto" name="motto" defaultValue={profile.motto} maxLength={180} placeholder="VD: Giữ lại những điều nhỏ bé bằng con chữ." />
              </Field>
              <Field label="Giới thiệu bản thân" htmlFor="pf-bio" error={s.errors?.bio}>
                <Textarea id="pf-bio" name="bio" rows={3} defaultValue={profile.bio} maxLength={500} placeholder="Kể đôi nét về sở thích đọc sách và hành trình viết của bạn..." />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Sở thích văn học (cách nhau bằng dấu phẩy)" htmlFor="pf-int" error={s.errors?.literaryInterests}>
                  <Input id="pf-int" name="literaryInterests" defaultValue={profile.literaryInterests} maxLength={250} placeholder="Thơ tự do, Tản văn, Truyện ngắn" />
                </Field>
                <Field label="Tác giả yêu thích" htmlFor="pf-auth" error={s.errors?.favoriteAuthors}>
                  <Input id="pf-auth" name="favoriteAuthors" defaultValue={profile.favoriteAuthors} maxLength={250} placeholder="Nguyễn Khuyến, Thạch Lam..." />
                </Field>
              </div>
              <div className="rounded-xl border border-line bg-cream/60 p-3.5">
                <Checkbox
                  name="isPublic"
                  defaultChecked={profile.isPublic}
                  label="Công khai Hồ sơ tác giả với các bạn trong cộng đồng LitVibe"
                />
              </div>
              <SubmitButton pendingText="Đang lưu..." className="w-full sm:w-auto">
                <Save /> Lưu thay đổi hồ sơ
              </SubmitButton>
            </>
          )}
        </ActionForm>
      </Card>

      {/* Security / Change Password */}
      <Card className="h-fit p-6">
        <div className="flex items-center gap-2">
          <KeyRound className="size-5 text-orange-600" />
          <h2 className="text-xl font-semibold text-navy">Đổi mật khẩu</h2>
        </div>
        <p className="mt-1 text-sm text-muted">Giữ an toàn cho tài khoản học sinh của bạn bằng mật khẩu đủ mạnh (≥ 8 ký tự).</p>
        <ActionForm
          action={changePasswordAction}
          resetOnSuccess
          validate={(fd) => {
            const errs: Record<string, string> = {};
            const curr = String(fd.get("currentPassword") ?? "");
            const next = String(fd.get("newPassword") ?? "");
            const cfm = String(fd.get("confirmPassword") ?? "");
            if (next && curr && next === curr) errs.newPassword = "Mật khẩu mới phải khác mật khẩu hiện tại.";
            if (next && cfm && next !== cfm) errs.confirmPassword = "Mật khẩu xác nhận không khớp.";
            return errs;
          }}
          className="mt-5 space-y-4"
        >
          {(s) => (
            <>
              <Field label="Mật khẩu hiện tại" htmlFor="pw-curr" required error={s.errors?.currentPassword}>
                <Input id="pw-curr" name="currentPassword" type="password" required />
              </Field>
              <Field label="Mật khẩu mới" htmlFor="pw-new" required error={s.errors?.newPassword} hint="Tối thiểu 8 ký tự">
                <Input id="pw-new" name="newPassword" type="password" required minLength={8} maxLength={72} />
              </Field>
              <Field label="Nhập lại mật khẩu mới" htmlFor="pw-cfm" required error={s.errors?.confirmPassword}>
                <Input id="pw-cfm" name="confirmPassword" type="password" required minLength={8} maxLength={72} />
              </Field>
              <SubmitButton variant="outline" className="w-full" pendingText="Đang cập nhật...">
                Cập nhật mật khẩu
              </SubmitButton>
            </>
          )}
        </ActionForm>
      </Card>
    </div>
  );
}
