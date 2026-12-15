import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, HeartHandshake, MessageSquareHeart, ShieldAlert, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { buttonClasses } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Quy tắc cộng đồng" };

export default async function GuidelinesPage() {
  const user = await getCurrentUser();
  const rules = [
    {
      icon: MessageSquareHeart,
      title: "1. Phản hồi tích cực và tôn trọng",
      body: "Khi bình luận về tác phẩm của bạn bè, hãy bắt đầu từ điều em ấn tượng hoặc yêu thích. Nếu có góp ý chỉnh sửa, hãy diễn đạt nhẹ nhàng, cụ thể và hướng đến giúp bạn viết hay hơn.",
    },
    {
      icon: Sparkles,
      title: "2. Tôn trọng sự nguyên bản và trung thực",
      body: "Mỗi tác phẩm gửi lên Xưởng sáng tác cần do chính em sáng tạo. Trạm khám phá và trợ lý gợi ý chỉ khơi mở ý tưởng – tuyệt đối không sao chép nguyên văn bài của người khác.",
    },
    {
      icon: ShieldAlert,
      title: "3. Không gian học đường an toàn",
      body: "Không sử dụng ngôn từ công kích, chế giễu, phân biệt hay chia sẻ thông tin cá nhân nhạy cảm (số điện thoại, địa chỉ nhà). Mọi nội dung không phù hợp có thể được báo cáo để giáo viên xử lý kịp thời.",
    },
    {
      icon: HeartHandshake,
      title: "4. Bảo vệ quyền riêng tư của học sinh",
      body: "Tác phẩm chưa được giáo viên phê duyệt chỉ hiển thị với chính tác giả và giáo viên phụ trách. Học sinh có thể bật/tắt chế độ công khai hồ sơ tác giả bất cứ lúc nào.",
    },
  ];

  return (
    <div className="min-h-screen bg-cream px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between gap-3">
          <Logo href={user ? "/dashboard" : "/"} compactMobile />
          <Link href={user ? "/dashboard" : "/"} className={buttonClasses({ variant: "outline", size: "sm", className: "shrink-0 whitespace-nowrap" })}>
            <ArrowLeft /> Quay lại
          </Link>
        </div>
        <div className="card p-7 sm:p-10">
          <p className="eyebrow">Văn hóa ứng xử LitVibe</p>
          <h1 className="mt-2 text-3xl font-semibold text-navy sm:text-4xl">Quy tắc cộng đồng & Phản hồi tích cực</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            LitVibe được xây dựng như một tạp chí văn học an toàn, nơi mỗi học sinh lớp 8 đều cảm thấy tự tin khi chia sẻ giọng viết riêng của mình.
          </p>
          <div className="mt-8 space-y-6">
            {rules.map((r) => (
              <div key={r.title} className="flex gap-4 rounded-xl border border-line bg-paper p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-700">
                  <r.icon className="size-5" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-navy">{r.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{r.body}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-8 rounded-xl bg-navy p-6 text-white">
            <p className="font-display text-lg italic text-orange">Gợi ý 5 cách viết nhận xét tử tế trên Diễn đàn đọc:</p>
            <ul className="mt-3 grid gap-2 text-sm text-white/85 sm:grid-cols-2">
              <li>• Điều mình ấn tượng nhất ở tác phẩm…</li>
              <li>• Chi tiết mình yêu thích là…</li>
              <li>• Góc nhìn của mình về tác phẩm…</li>
              <li>• Câu hỏi muốn trao đổi với tác giả…</li>
              <li>• Gợi ý nhỏ giúp tác phẩm hoàn thiện hơn…</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
