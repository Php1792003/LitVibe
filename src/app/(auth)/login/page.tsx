import Link from "next/link";
import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="animate-fade-up">
      <p className="eyebrow">Chào mừng trở lại</p>
      <h1 className="mt-2 text-4xl font-semibold text-navy">Đăng nhập</h1>
      <p className="mt-2 text-sm text-muted">Tiếp tục hành trình đọc và viết của bạn trên LitVibe.</p>
      <LoginForm next={next} />
      <p className="mt-6 text-center text-sm text-muted">
        Chưa có tài khoản?{" "}
        <Link href="/register" className="font-semibold text-navy underline-offset-4 hover:underline">
          Đăng ký bằng mã lớp
        </Link>
      </p>
    </div>
  );
}
