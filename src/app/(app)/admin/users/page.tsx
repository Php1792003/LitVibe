import type { Metadata } from "next";
import { UserPlus } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ActionForm, FormFieldError } from "@/components/action-form";
import { Avatar, Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { ROLE_LABELS, ROLES, type RoleKey } from "@/lib/constants";
import { createUserAction, resetUserPasswordAction, updateUserAdminAction } from "@/actions/admin";

export const metadata: Metadata = { title: "Quản lý Tài khoản" };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string }> }) {
  const admin = await requireUser(["ADMIN"]);
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const roleFilter = sp.role ?? "";

  const [users, classes] = await Promise.all([
    prisma.user.findMany({
      where: {
        ...(roleFilter ? { role: { key: roleFilter } } : {}),
        ...(q ? { OR: [{ fullName: { contains: q } }, { username: { contains: q } }, { email: { contains: q } }] } : {}),
      },
      orderBy: [{ role: { key: "asc" } }, { fullName: "asc" }],
      select: {
        id: true,
        fullName: true,
        username: true,
        email: true,
        status: true,
        classId: true,
        role: { select: { key: true } },
        class: { select: { name: true } },
        profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
      },
    }),
    prisma.class.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quản trị · Phân quyền RBAC"
        title="Quản lý tài khoản"
        description="Tạo tài khoản mới, phân vai trò (Quản trị viên, Giáo viên, Học sinh), gán lớp học và khóa/mở tài khoản."
      />

      {/* Create New Account */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold text-navy">Tạo tài khoản mới</h2>
        <ActionForm action={createUserAction} resetOnSuccess className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <Field label="Họ và tên" required>
            <Input name="fullName" placeholder="Nguyễn Văn B" required minLength={2} maxLength={80} />
            <FormFieldError name="fullName" />
          </Field>
          <Field label="Tên đăng nhập" required>
            <Input
              name="username"
              placeholder="vanb"
              required
              minLength={3}
              maxLength={24}
              pattern="[a-z0-9_.]{3,24}"
              data-pattern-msg="3–24 ký tự thường không dấu, số, . hoặc _"
            />
            <FormFieldError name="username" />
          </Field>
          <Field label="Email" required>
            <Input name="email" type="email" placeholder="vanb@litvibe.edu.vn" required />
            <FormFieldError name="email" />
          </Field>
          <Field label="Mật khẩu (≥8 ký tự)" required>
            <Input name="password" type="password" placeholder="••••••••" required minLength={8} maxLength={72} />
            <FormFieldError name="password" />
          </Field>
          <Field label="Vai trò">
            <Select name="roleKey" defaultValue="STUDENT">
              {ROLES.map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </Select>
          </Field>
          <Field label="Lớp (nếu là HS)">
            <Select name="classId" defaultValue={classes[0]?.id ?? ""}>
              <option value="">Không gán lớp</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <div className="sm:col-span-2 lg:col-span-6">
            <SubmitButton size="sm" pendingText="Đang tạo..." className="w-full sm:w-auto"><UserPlus /> Tạo tài khoản</SubmitButton>
          </div>
        </ActionForm>
      </Card>

      {/* Filter Bar */}
      <form method="get" className="grid gap-2.5 sm:flex sm:flex-wrap sm:gap-2">
        <Input name="q" defaultValue={q} placeholder="Tìm theo tên, username, email..." className="w-full sm:max-w-xs" />
        <Select name="role" defaultValue={roleFilter} className="w-full sm:w-44">
          <option value="">Tất cả vai trò</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
          ))}
        </Select>
        <SubmitButton variant="outline" className="w-full sm:w-auto">Lọc</SubmitButton>
      </form>

      {/* Mobile & Tablet User Cards (< lg) */}
      <div className="space-y-3 lg:hidden">
        {users.map((u) => {
          const isSelf = u.id === admin.id;
          return (
            <Card key={u.id} className="space-y-3.5 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={u.fullName} src={u.profile?.avatarUrl} color={u.profile?.avatarColor} size={40} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-[15px] font-semibold text-navy">
                      <span className="truncate">{u.fullName}</span>
                      {isSelf && <Badge tone="orange">Bạn</Badge>}
                    </p>
                    <p className="truncate text-xs text-muted">@{u.username} · {u.email}</p>
                  </div>
                </div>
                <Badge tone={u.status === "ACTIVE" ? "green" : "red"} className="shrink-0">
                  {u.status === "ACTIVE" ? "Hoạt động" : "Đã khóa"}
                </Badge>
              </div>

              <ActionForm action={updateUserAdminAction} className="space-y-2.5 rounded-xl border border-line/80 bg-paper p-3">
                <input type="hidden" name="userId" value={u.id} />
                <div className="grid grid-cols-2 gap-2">
                  <Select name="roleKey" defaultValue={u.role.key} disabled={isSelf} className="h-9 text-xs" aria-label="Vai trò">
                    {ROLES.map((r) => (
                      <option key={r} value={r}>{ROLE_LABELS[r as RoleKey]}</option>
                    ))}
                  </Select>
                  <Select name="classId" defaultValue={u.classId ?? ""} className="h-9 text-xs" aria-label="Lớp học">
                    <option value="">Không lớp</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Select>
                </div>
                <div className="flex gap-2">
                  <Select name="status" defaultValue={u.status} disabled={isSelf} className="h-9 flex-1 text-xs" aria-label="Trạng thái">
                    <option value="ACTIVE">Đang hoạt động</option>
                    <option value="LOCKED">Đã khóa</option>
                  </Select>
                  <SubmitButton size="sm" variant="primary" className="shrink-0 whitespace-nowrap px-4">Lưu</SubmitButton>
                </div>
              </ActionForm>

              <ActionForm action={resetUserPasswordAction} resetOnSuccess className="space-y-1">
                <div className="flex gap-2">
                  <input type="hidden" name="userId" value={u.id} />
                  <Input
                    name="newPassword"
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    data-required-msg="Nhập mật khẩu mới (≥ 8 ký tự)."
                    placeholder="Đặt lại mật khẩu mới (≥ 8 ký tự)..."
                    className="h-9 flex-1 text-xs"
                  />
                  <SubmitButton size="sm" variant="outline" className="shrink-0 whitespace-nowrap">Đổi MK</SubmitButton>
                </div>
                <FormFieldError name="newPassword" />
              </ActionForm>
            </Card>
          );
        })}
      </div>

      {/* Desktop Users Table (>= lg) */}
      <Card className="hidden overflow-hidden lg:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-line bg-paper text-[11px] font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="whitespace-nowrap px-5 py-3.5">Người dùng</th>
                <th className="whitespace-nowrap px-4 py-3.5">Phân quyền, Lớp & Trạng thái</th>
                <th className="whitespace-nowrap px-5 py-3.5">Đặt lại mật khẩu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((u) => {
                const isSelf = u.id === admin.id;
                return (
                  <tr key={u.id} className="transition-colors hover:bg-paper/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={u.fullName} src={u.profile?.avatarUrl} color={u.profile?.avatarColor} size={34} />
                        <div className="min-w-0">
                          <p className="font-semibold text-navy">
                            {u.fullName} {isSelf && <Badge tone="orange">Bạn</Badge>}
                          </p>
                          <p className="text-xs text-muted">@{u.username} · {u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <ActionForm action={updateUserAdminAction} className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="userId" value={u.id} />
                        <Select name="roleKey" defaultValue={u.role.key} disabled={isSelf} className="h-8 w-36 text-xs">
                          {ROLES.map((r) => (
                            <option key={r} value={r}>{ROLE_LABELS[r as RoleKey]}</option>
                          ))}
                        </Select>
                        <Select name="classId" defaultValue={u.classId ?? ""} className="h-8 w-28 text-xs">
                          <option value="">Không lớp</option>
                          {classes.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </Select>
                        <Select name="status" defaultValue={u.status} disabled={isSelf} className="h-8 w-32 text-xs">
                          <option value="ACTIVE">Đang hoạt động</option>
                          <option value="LOCKED">Đã khóa</option>
                        </Select>
                        <SubmitButton size="sm" variant="outline" className="whitespace-nowrap">Lưu</SubmitButton>
                      </ActionForm>
                    </td>
                    <td className="px-5 py-3.5">
                      <ActionForm action={resetUserPasswordAction} resetOnSuccess className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          <input type="hidden" name="userId" value={u.id} />
                          <Input
                            name="newPassword"
                            type="password"
                            required
                            minLength={8}
                            maxLength={72}
                            data-required-msg="Nhập mật khẩu mới (≥ 8 ký tự)."
                            placeholder="Mật khẩu mới (≥8)..."
                            className="h-8 w-36 text-xs"
                          />
                          <SubmitButton size="sm" variant="ghost" className="whitespace-nowrap">Đổi MK</SubmitButton>
                        </div>
                        <FormFieldError name="newPassword" />
                      </ActionForm>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
