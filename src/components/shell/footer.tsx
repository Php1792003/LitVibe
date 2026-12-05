import Link from "next/link";
import { Logo } from "@/components/logo";

export function Footer() {
  return (
    <footer className="mt-12 border-t border-line bg-paper">
      <div className="mx-auto grid max-w-[1400px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <Logo showTagline />
          <p className="mt-3 max-w-sm font-display text-lg italic leading-snug text-navy">Chạm vào văn học, đánh thức sáng tạo.</p>
          <p className="mt-2 max-w-sm text-[13px] text-muted">Không gian văn học số dành cho học sinh lớp 8 – nơi học, khám phá, sáng tác và sẻ chia.</p>
        </div>
        <div>
          <p className="eyebrow mb-3">Phân hệ</p>
          <ul className="space-y-1.5 text-sm text-muted">
            <li><Link className="hover:text-navy" href="/library">01 · Kho học liệu số</Link></li>
            <li><Link className="hover:text-navy" href="/discover">02 · Trạm khám phá</Link></li>
            <li><Link className="hover:text-navy" href="/studio">03 · Xưởng sáng tác</Link></li>
            <li><Link className="hover:text-navy" href="/forum">04 · Diễn đàn đọc</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-3">Cộng đồng</p>
          <ul className="space-y-1.5 text-sm text-muted">
            <li><Link className="hover:text-navy" href="/guidelines">Quy tắc cộng đồng</Link></li>
            <li><Link className="hover:text-navy" href="/profile">Quyền riêng tư & tài khoản</Link></li>
            <li><Link className="hover:text-navy" href="/notifications">Thông báo</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-4 text-center text-xs text-muted">© {new Date().getFullYear()} LitVibe · Nền tảng văn học số cho học sinh THCS</div>
    </footer>
  );
}
