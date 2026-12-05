import Link from "next/link";
import type { Metadata } from "next";
import { getSetting } from "@/lib/services";
import { RegisterForm } from "./register-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Đăng ký" };

export default async function RegisterPage() {
  const open = (await getSetting("allowRegistration")) === "true";
  return (
    <div className="animate-fade-up">
      <p className="eyebrow">Gia nhập cộng đồng</p>
      <h1 className="mt-2 text-4xl font-semibold text-navy">Tạo tài khoản học sinh</h1>
      <p className="mt-2 text-sm text-muted">Dùng mã lớp do giáo viên Ngữ văn cung cấp để tham gia lớp học trên LitVibe.</p>
      {open ? (
        <RegisterForm />
      ) : (
        <div className="mt-8 rounded-xl border border-line bg-white p-5 text-sm text-muted">
          Hệ thống đang tạm khóa đăng ký tự do. Vui lòng liên hệ giáo viên hoặc quản trị viên để được cấp tài khoản.
        </div>
      )}
      <p className="mt-6 text-center text-sm text-muted">
        Đã có tài khoản?{" "}
        <Link href="/login" className="font-semibold text-navy underline-offset-4 hover:underline">
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}
