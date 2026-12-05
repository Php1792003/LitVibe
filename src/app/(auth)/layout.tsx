import Link from "next/link";
import { Logo } from "@/components/logo";

const quotes = [
  { text: "Văn chương sẽ là thứ nghệ thuật cao quý và mạnh mẽ, có thể làm cho người gần người hơn.", author: "Nam Cao" },
  { text: "Mỗi trang viết là một lần ta được sống thêm một cuộc đời.", author: "Lời tựa LitVibe" },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const q = quotes[0];
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-navy p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="paper-texture absolute inset-0 opacity-[0.07] [filter:invert(1)]" />
        <div className="absolute -right-24 -top-24 size-[420px] rounded-full border border-white/10" />
        <div className="absolute -right-10 top-40 size-[260px] rounded-full bg-orange/10 blur-2xl" />
        <Logo light href="/" size="lg" showTagline className="relative" />
        <div className="relative max-w-lg">
          <p className="eyebrow !text-orange">Số đặc biệt · Ngữ văn 8</p>
          <h1 className="mt-4 text-5xl font-semibold leading-[1.08]">
            Chạm vào <em className="text-orange">văn học</em>,<br /> đánh thức sáng tạo.
          </h1>
          <figure className="mt-10 border-l-2 border-orange pl-5">
            <blockquote className="font-display text-xl italic leading-relaxed text-white/85">“{q.text}”</blockquote>
            <figcaption className="mt-3 text-sm text-white/60">— {q.author}</figcaption>
          </figure>
        </div>
        <div className="relative flex gap-8 text-sm text-white/60">
          <span>Học liệu số</span>
          <span>Trạm ý tưởng</span>
          <span>Xưởng sáng tác</span>
          <span>Diễn đàn đọc</span>
        </div>
      </aside>
      <main className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <Logo href="/" showTagline className="mb-10 lg:hidden" />
          {children}
          <p className="mt-10 text-center text-xs text-muted">
            Bằng việc sử dụng LitVibe, bạn đồng ý với{" "}
            <Link href="/guidelines" className="font-medium text-navy underline underline-offset-2">
              Quy tắc cộng đồng
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
