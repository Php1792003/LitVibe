import Link from "next/link";
import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { ProfileForms } from "./profile-forms";

export const metadata: Metadata = { title: "Cài đặt Hồ sơ & Tài khoản" };

export default async function ProfileSettingsPage() {
  const user = await requireUser();
  const profile = await prisma.authorProfile.findUnique({ where: { userId: user.id } });

  return (
    <div>
      <PageHeader
        eyebrow="Hồ sơ tác giả số"
        title="Cài đặt hồ sơ & quyền riêng tư"
        description="Tùy chỉnh Author Portfolio, ảnh đại diện, sở thích văn học và mật khẩu tài khoản."
        actions={
          <Link href={`/authors/${user.username}`} className={buttonClasses({ variant: "outline" })}>
            <ExternalLink /> Xem Hồ sơ tác giả
          </Link>
        }
      />
      <ProfileForms
        profile={{
          displayName: profile?.displayName ?? user.fullName,
          avatarUrl: profile?.avatarUrl ?? null,
          avatarColor: profile?.avatarColor ?? "#172D4C",
          bio: profile?.bio ?? "",
          literaryInterests: profile?.literaryInterests ?? "",
          favoriteAuthors: profile?.favoriteAuthors ?? "",
          motto: profile?.motto ?? "",
          isPublic: profile?.isPublic ?? true,
        }}
      />
    </div>
  );
}
