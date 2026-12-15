import Link from "next/link";
import { ArrowRight, BookOpen, Compass, Feather, HeartHandshake, MessagesSquare, PenTool, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { buttonClasses } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { genreLabel } from "@/lib/constants";

export default async function LandingPage() {
  const [user, stats, featuredWorks] = await Promise.all([
    getCurrentUser(),
    Promise.all([
      prisma.learningMaterial.count({ where: { status: "PUBLISHED" } }),
      prisma.publishedWork.count({ where: { status: "VISIBLE" } }),
      prisma.user.count({ where: { role: { key: "STUDENT" } } }),
    ]),
    prisma.publishedWork.findMany({
      where: { status: "VISIBLE" },
      orderBy: [{ isFeatured: "desc" }, { likeCount: "desc" }],
      take: 3,
      include: { author: { include: { profile: true, class: true } } },
    }),
  ]);

  const [materialCount, workCount, studentCount] = stats;

  const pillars = [
    {
      num: "01",
      title: "Kho học liệu số",
      desc: "Bài học, video bài giảng, tác phẩm văn học lớp 8, tài liệu tải về và bài luyện tập có chấm điểm trực quan.",
      icon: BookOpen,
      href: "/library",
    },
    {
      num: "02",
      title: "Trạm khám phá & ý tưởng",
      desc: "Khơi mở tư duy bằng câu hỏi gợi mở, từ khóa liên tưởng, thử thách sáng tác tuần và sổ tay ý tưởng cá nhân.",
      icon: Compass,
      href: "/discover",
    },
    {
      num: "03",
      title: "Xưởng sáng tác & Hồ sơ tác giả",
      desc: "Soạn thảo đa thể loại từ thơ, truyện ngắn đến podcast, tranh minh họa; nhận góp ý giáo viên và xây dựng Author Portfolio.",
      icon: PenTool,
      href: "/studio",
    },
    {
      num: "04",
      title: "Diễn đàn đọc & Phản hồi tích cực",
      desc: "Không gian trưng bày tác phẩm đã duyệt cùng bộ gợi ý nhận xét văn minh, hỏi đáp trực tiếp với tác giả.",
      icon: MessagesSquare,
      href: "/forum",
    },
  ];

  return (
    <div className="min-h-screen bg-cream">
      {/* Editorial Top Bar */}
      <header className="sticky top-0 z-30 border-b border-line/80 bg-cream/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3.5 sm:px-6">
          <Logo href="/" showTagline compactMobile />
          <nav className="hidden items-center gap-6 text-sm font-medium text-navy-700 md:flex">
            <a href="#phan-he" className="hover:text-navy">4 Phân hệ</a>
            <a href="#tac-pham" className="hover:text-navy">Tác phẩm nổi bật</a>
            <Link href="/guidelines" className="hover:text-navy">Quy tắc cộng đồng</Link>
          </nav>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {user ? (
              <Link href="/dashboard" className={buttonClasses({ variant: "primary", size: "sm", className: "whitespace-nowrap px-3 text-xs sm:px-3.5 sm:text-[13px]" })}>
                <span className="sm:hidden">Vào học</span>
                <span className="hidden sm:inline">Vào không gian học</span>
                <ArrowRight />
              </Link>
            ) : (
              <>
                <Link href="/login" className={buttonClasses({ variant: "ghost", size: "sm", className: "whitespace-nowrap px-2.5 text-xs sm:px-3 sm:text-[13px]" })}>
                  Đăng nhập
                </Link>
                <Link href="/register" className={buttonClasses({ variant: "primary", size: "sm", className: "whitespace-nowrap px-3 text-xs sm:px-3.5 sm:text-[13px]" })}>
                  <span className="sm:hidden">Đăng ký</span>
                  <span className="hidden sm:inline">Tham gia lớp</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Editorial Masthead */}
      <section className="relative overflow-hidden border-b border-line bg-paper">
        <div className="paper-texture absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:gap-10 sm:px-6 sm:py-16 md:py-24 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div className="animate-fade-up">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-orange-100 bg-orange-50 px-3 py-1 text-[11.5px] font-semibold text-orange-700 sm:mb-5 sm:px-3.5 sm:text-xs">
              <Sparkles className="size-3.5 shrink-0" /> Nền tảng văn học số · Chương trình Ngữ văn lớp 8
            </div>
            <h1 className="text-[34px] font-semibold leading-[1.1] text-navy sm:text-5xl lg:text-[58px]">
              Chạm vào <span className="marker italic">văn học</span>,<br />
              đánh thức sáng tạo.
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted sm:mt-5 sm:text-lg">
              LitVibe là không gian tạp chí văn học học đường giúp học sinh lớp 8 học Ngữ văn trực quan, nuôi dưỡng cảm hứng sáng tác, lưu giữ hồ sơ tác giả số và sẻ chia phản hồi tích cực cùng thầy cô, bạn bè.
            </p>
            <div className="mt-7 flex flex-col items-stretch gap-2.5 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <Link href={user ? "/dashboard" : "/login"} className={buttonClasses({ variant: "primary", size: "lg", className: "w-full sm:w-auto" })}>
                {user ? "Tiếp tục học tập" : "Bắt đầu hành trình"} <ArrowRight />
              </Link>
              <Link href={user ? "/discover" : "/register"} className={buttonClasses({ variant: "outline", size: "lg", className: "w-full sm:w-auto" })}>
                {user ? "Khám phá ý tưởng" : "Đăng ký bằng mã lớp"}
              </Link>
            </div>
            <dl className="mt-8 grid max-w-md grid-cols-3 gap-3 border-t border-line pt-5 sm:mt-10 sm:gap-6 sm:pt-6">
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-muted sm:text-xs">Học liệu số</dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-navy sm:text-3xl">{materialCount}+</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-muted sm:text-xs">Tác phẩm</dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-navy sm:text-3xl">{workCount}+</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-muted sm:text-xs">Tác giả lớp 8</dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-navy sm:text-3xl">{studentCount}+</dd>
              </div>
            </dl>
          </div>

          {/* Editorial Magazine Issue Card */}
          <div className="relative animate-fade-up">
            <div className="relative overflow-hidden rounded-2xl border border-navy/10 bg-navy p-5 text-white shadow-[var(--shadow-lift)] sm:p-7">
              <div className="flex items-center justify-between border-b border-white/15 pb-4 text-xs uppercase tracking-[0.2em] text-white/60">
                <span>Ấn phẩm học đường</span>
                <span className="text-orange">Ngữ văn 8</span>
              </div>
              <p className="mt-6 font-display text-2xl italic leading-snug text-white">
                “Mỗi trang viết đều bắt đầu từ một khoảnh khắc biết dừng lại và lắng nghe cuộc sống.”
              </p>
              <div className="mt-7 space-y-3 border-t border-white/15 pt-5 text-sm text-white/80">
                <div className="flex items-center gap-3">
                  <Feather className="size-4 text-orange" />
                  <span>10 thể loại sáng tác: từ thơ, tản văn đến podcast & tranh</span>
                </div>
                <div className="flex items-center gap-3">
                  <ShieldCheck className="size-4 text-orange" />
                  <span>Giáo viên đồng hành duyệt bài & góp ý tận tâm</span>
                </div>
                <div className="flex items-center gap-3">
                  <HeartHandshake className="size-4 text-orange" />
                  <span>Văn hóa phản hồi tích cực, an toàn cho tuổi THCS</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Pillars */}
      <section id="phan-he" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
        <div className="max-w-2xl">
          <p className="eyebrow">Cấu trúc trải nghiệm</p>
          <h2 className="mt-2 text-3xl font-semibold text-navy sm:text-4xl">Bốn phân hệ kết nối trọn vẹn vòng tròn đọc – nghĩ – viết – sẻ chia</h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((p) => (
            <Link key={p.num} href={user ? p.href : "/login"} className="card card-hover group flex flex-col p-6">
              <div className="flex items-center justify-between">
                <span className="font-display text-2xl italic text-orange-600">{p.num}</span>
                <span className="flex size-10 items-center justify-center rounded-xl bg-navy-50 text-navy transition group-hover:bg-navy group-hover:text-white">
                  <p.icon className="size-5" />
                </span>
              </div>
              <h3 className="mt-5 text-xl font-semibold text-navy">{p.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{p.desc}</p>
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-navy group-hover:text-orange-700">
                Khám phá ngay <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Student Works Preview */}
      {featuredWorks.length > 0 && (
        <section id="tac-pham" className="border-t border-line bg-paper py-16 md:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="eyebrow">Diễn đàn đọc LitVibe</p>
                <h2 className="mt-2 text-3xl font-semibold text-navy">Trích đọc từ các cây bút lớp 8</h2>
              </div>
              <Link href={user ? "/forum" : "/login"} className="text-sm font-semibold text-navy hover:text-orange-700">
                Xem toàn bộ diễn đàn →
              </Link>
            </div>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {featuredWorks.map((w) => (
                <article key={w.id} className="card flex flex-col p-6">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-700">{genreLabel(w.genre)}</span>
                  <h3 className="mt-2 text-xl font-semibold leading-snug text-navy">{w.title}</h3>
                  <p className="mt-3 flex-1 font-display text-[15px] italic leading-relaxed text-muted">“{w.excerpt}”</p>
                  <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-xs text-muted">
                    <span className="font-semibold text-navy">
                      {w.author.profile?.displayName ?? w.author.fullName}
                      {w.author.class ? ` · ${w.author.class.name}` : ""}
                    </span>
                    <Link href={user ? `/forum/${w.id}` : "/login"} className="font-semibold text-orange-700 hover:underline">
                      Đọc tiếp
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="border-t border-line bg-navy py-10 text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <Logo light href="/" showTagline />
            <p className="mt-2 text-sm text-white/70">LitVibe – Chạm vào văn học, đánh thức sáng tạo.</p>
          </div>
          <div className="flex flex-wrap gap-5 text-sm text-white/75">
            <Link href="/guidelines" className="hover:text-orange">Quy tắc cộng đồng</Link>
            <Link href="/login" className="hover:text-orange">Đăng nhập</Link>
            <Link href="/register" className="hover:text-orange">Đăng ký</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
