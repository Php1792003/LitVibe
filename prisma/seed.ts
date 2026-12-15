import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildSearchText, countWords, excerpt } from "../src/lib/utils";
import { ACHIEVEMENTS, DEFAULT_SETTINGS } from "../src/lib/constants";

const prisma = new PrismaClient();
const STORAGE_ROOT = path.resolve(process.env.STORAGE_DIR || "./storage");

async function writeSampleMaterialFile(relKey: string, text: string) {
  const abs = path.join(STORAGE_ROOT, relKey);
  await mkdir(path.dirname(abs), { recursive: true });
  const buf = Buffer.from(text, "utf8");
  await writeFile(abs, buf);
  return buf.length;
}

async function main() {
  console.log("🌱 Đang khởi tạo dữ liệu mẫu LitVibe (Ngữ văn lớp 8)...");

  // 1. Roles
  const roleData = [
    { key: "ADMIN", name: "Quản trị viên", description: "Quản lý toàn bộ hệ thống, tài khoản và cấu hình LitVibe." },
    { key: "TEACHER", name: "Giáo viên", description: "Quản lý học liệu, duyệt tác phẩm và đồng hành cùng học sinh." },
    { key: "STUDENT", name: "Học sinh", description: "Học tập, khám phá ý tưởng, sáng tác và chia sẻ tác phẩm." },
  ];
  const roles: Record<string, string> = {};
  for (const r of roleData) {
    const rec = await prisma.role.upsert({ where: { key: r.key }, update: r, create: r });
    roles[r.key] = rec.id;
  }

  // 2. System Settings
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.systemSetting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }

  // 3. Achievements
  const achMap: Record<string, string> = {};
  for (const a of ACHIEVEMENTS) {
    const rec = await prisma.achievement.upsert({ where: { key: a.key }, update: a, create: { ...a } });
    achMap[a.key] = rec.id;
  }

  // 4. Users
  const passwordHash = await bcrypt.hash("LitVibe@2026", 10);

  async function upsertUser(u: {
    email: string;
    username: string;
    fullName: string;
    role: "ADMIN" | "TEACHER" | "STUDENT";
    bio: string;
    interests: string;
    authors: string;
    motto: string;
    color: string;
    classId?: string;
  }) {
    const existing = await prisma.user.findUnique({ where: { username: u.username } });
    if (existing) return existing;
    return prisma.user.create({
      data: {
        email: u.email,
        username: u.username,
        fullName: u.fullName,
        passwordHash,
        roleId: roles[u.role],
        classId: u.classId ?? null,
        profile: {
          create: {
            displayName: u.fullName,
            bio: u.bio,
            literaryInterests: u.interests,
            favoriteAuthors: u.authors,
            motto: u.motto,
            avatarColor: u.color,
          },
        },
      },
    });
  }

  const admin = await upsertUser({
    email: "psaigon179@gmail.com",
    username: "admin",
    fullName: "Phạm Hoàng Phúc",
    role: "ADMIN",
    bio: "Quản trị hệ thống LitVibe, đảm bảo môi trường học tập văn học an toàn và truyền cảm hứng.",
    interests: "Công nghệ giáo dục, Đọc sách, Thư viện số",
    authors: "Nam Cao, Nguyễn Nhật Ánh",
    motto: "Mỗi học sinh đều có một câu chuyện đáng được lắng nghe.",
    color: "#172D4C",
  });

  const cohuong = await upsertUser({
    email: "lethiviethanh203@gmail.com",
    username: "VietHanh",
    fullName: "Lê Thị Việt Hạnh",
    role: "TEACHER",
    bio: "Giáo viên Ngữ văn THCS · 12 năm đồng hành cùng những trang viết tuổi học trò.",
    interests: "Thơ Đường luật, Truyện ngắn hiện đại, Phương pháp viết sáng tạo",
    authors: "Nguyễn Khuyến, Thạch Lam, Nguyễn Ngọc Tư",
    motto: "Dạy văn là đánh thức trái tim biết rung động.",
    color: "#2A9D8F",
  });

  const thayminh = await upsertUser({
    email: "thayminh@litvibe.edu.vn",
    username: "thayminh",
    fullName: "Thầy Lê Quang Minh",
    role: "TEACHER",
    bio: "Giáo viên Ngữ văn lớp 8 · Phụ trách Câu lạc bộ Bút Xanh và Podcast văn học.",
    interests: "Truyện lịch sử, Hài kịch, Nghị luận xã hội, Podcast",
    authors: "Trần Quốc Tuấn, Vũ Trọng Phụng, Molière",
    motto: "Ngôn từ rõ ràng làm nên tư duy sắc bén.",
    color: "#3D7EA6",
  });

  // 5. Classes
  const class8A1 = await prisma.class.upsert({
    where: { name: "8A1" },
    update: { homeroomTeacherId: cohuong.id },
    create: { name: "8A1", grade: 8, schoolYear: "2025-2026", joinCode: "VAN8A1", homeroomTeacherId: cohuong.id },
  });
  const class8A2 = await prisma.class.upsert({
    where: { name: "8A2" },
    update: { homeroomTeacherId: thayminh.id },
    create: { name: "8A2", grade: 8, schoolYear: "2025-2026", joinCode: "VAN8A2", homeroomTeacherId: thayminh.id },
  });

  const minhanh = await upsertUser({
    email: "minhanh@litvibe.edu.vn",
    username: "minhanh",
    fullName: "Phạm Minh Anh",
    role: "STUDENT",
    classId: class8A1.id,
    bio: "Học sinh lớp 8A1 thích ghi chép những buổi chiều mưa và viết tản văn về góc phố nhỏ gần trường.",
    interests: "Tản văn, Thơ tự do, Truyện ngắn, Vẽ minh họa",
    authors: "Thạch Lam, Nguyễn Nhật Ánh, Xuân Quỳnh",
    motto: "Giữ lại những điều nhỏ bé bằng con chữ.",
    color: "#B86D27",
  });

  const giabao = await upsertUser({
    email: "giabao@litvibe.edu.vn",
    username: "giabao",
    fullName: "Trần Gia Bảo",
    role: "STUDENT",
    classId: class8A1.id,
    bio: "Mê lịch sử Việt Nam, thích viết nghị luận và thu âm podcast kể chuyện danh nhân.",
    interests: "Truyện lịch sử, Nghị luận, Podcast văn học",
    authors: "Trần Quốc Tuấn, Ngô Tất Tố, Tố Hữu",
    motto: "Đọc sử để hiểu hôm nay và viết tiếp ngày mai.",
    color: "#172D4C",
  });

  const khanhlinh = await upsertUser({
    email: "khanhlinh@litvibe.edu.vn",
    username: "khanhlinh",
    fullName: "Lê Khánh Linh",
    role: "STUDENT",
    classId: class8A1.id,
    bio: "Yêu thơ bốn chữ, thơ lục bát và thường đọc diễn cảm cho câu lạc bộ văn học của lớp.",
    interests: "Thơ, Đọc diễn cảm, Cảm nhận tác phẩm",
    authors: "Nguyễn Khuyến, Hồ Xuân Hương, Huy Cận",
    motto: "Một câu thơ đẹp có thể sưởi ấm cả một ngày dài.",
    color: "#7B5EA7",
  });

  const ducanh = await upsertUser({
    email: "ducanh@litvibe.edu.vn",
    username: "ducanh",
    fullName: "Nguyễn Đức Anh",
    role: "STUDENT",
    classId: class8A2.id,
    bio: "Thích hài kịch, truyện cười dân gian và những câu chuyện học đường hài hước.",
    interests: "Hài kịch, Truyện ngắn, Tự sự",
    authors: "Lưu Quang Vũ, Molière, Nguyễn Công Hoan",
    motto: "Tiếng cười văn minh là chiếc gương soi dịu dàng nhất.",
    color: "#C8665A",
  });

  // 6. Learning Categories (Ngữ văn 8)
  const categorySpecs = [
    { slug: "bai-1-cau-chuyen-cua-lich-su", name: "Bài 1: Câu chuyện của lịch sử", kind: "UNIT", description: "Truyện lịch sử, bối cảnh thời đại và nhân vật anh hùng dân tộc.", order: 1 },
    { slug: "bai-2-ve-dep-co-dien", name: "Bài 2: Vẻ đẹp cổ điển", kind: "UNIT", description: "Thơ thất ngôn bát cú và tứ tuyệt Đường luật – vẻ đẹp thiên nhiên và tâm hồn.", order: 2 },
    { slug: "bai-3-loi-song-nui", name: "Bài 3: Lời sông núi", kind: "UNIT", description: "Văn bản nghị luận trung đại và hiện đại về lòng yêu nước, trách nhiệm công dân.", order: 3 },
    { slug: "bai-4-tieng-cuoi-trao-phung", name: "Bài 4: Tiếng cười trào phúng trong thơ", kind: "UNIT", description: "Nghệ thuật châm biếm, đối lập, phóng đại và giọng điệu trào phúng.", order: 4 },
    { slug: "bai-5-nhung-cau-chuyen-hai", name: "Bài 5: Những câu chuyện hài", kind: "UNIT", description: "Hài kịch và truyện cười – xung đột kịch, tình huống trào phúng.", order: 5 },
    { slug: "ky-nang-viet-sang-tao", name: "Chủ đề: Kỹ năng viết & sáng tạo", kind: "TOPIC", description: "Phương pháp lập dàn ý, xây dựng nhân vật, viết mở bài cuốn hút và cảm thụ thơ văn.", order: 6 },
  ];
  const cats: Record<string, string> = {};
  for (const c of categorySpecs) {
    const rec = await prisma.learningCategory.upsert({ where: { slug: c.slug }, update: c, create: c });
    cats[c.slug] = rec.id;
  }

  // Generate sample downloadable reference files
  const refKey1 = "materials/2026/12/so-tay-tho-duong-luat-lop-8.txt";
  const refSize1 = await writeSampleMaterialFile(
    refKey1,
    `LITVIBE – TÀI LIỆU THAM KHẢO NGỮ VĂN LỚP 8
CHUYÊN ĐỀ: ĐỌC HIỂU THƠ ĐƯỜNG LUẬT (THẤT NGÔN BÁT CÚ & TỨ TUYỆT)
==================================================================

1. BỐ CỤC BÀI THƠ THẤT NGÔN BÁT CÚ ĐƯỜNG LUẬT
- Hai câu Đề (câu 1-2): Giới thiệu đối tượng, khung cảnh hoặc cảm hứng chung.
- Hai câu Thực (câu 3-4): Miêu tả cụ thể, làm rõ đối tượng (thường có phép đối).
- Hai câu Luận (câu 5-6): Mở rộng, bàn luận, nâng cao cảm xúc (thường có phép đối).
- Hai câu Kết (câu 7-8): Khép lại bài thơ, đọng lại dư âm và tâm sự nhà thơ.

2. CÁCH NHẬN DIỆN NHANH KHI PHÂN TÍCH
- Gieo vần: Thường gieo vần bằng ở cuối các câu 1, 2, 4, 6, 8.
- Phép đối: Kiểm tra đối thanh (bằng - trắc), đối từ loại, đối ý ở cặp câu 3-4 và 5-6.
- Nhãn tự ("con mắt thơ"): Tìm những từ ngữ đắt giá như "lạnh lẽo", "tẻo teo", "khẽ đưa vèo" trong "Thu điếu".

3. GỢI Ý VIẾT ĐOẠN VĂN CẢM NHẬN (10-12 CÂU)
- Mở đoạn: Giới thiệu tác giả, tác phẩm và nét đẹp nổi bật.
- Thân đoạn: Phân tích 2-3 tín hiệu nghệ thuật tiêu biểu (hình ảnh, từ láy, phép đối, vần điệu).
- Kết đoạn: Khẳng định vẻ đẹp tâm hồn tác giả và cảm xúc lắng đọng trong lòng người đọc.
`,
  );

  const refKey2 = "materials/2026/12/dan-y-nghi-luan-xa-hoi-lop-8.txt";
  const refSize2 = await writeSampleMaterialFile(
    refKey2,
    `LITVIBE – SỔ TAY KỸ NĂNG VIẾT LỚP 8
HƯỚNG DẪN VIẾT BÀI VĂN NGHỊ LUẬN VỀ MỘT VẤN ĐỀ ĐỜI SỐNG
=========================================================

I. MỞ BÀI
- Dẫn dắt bằng một câu chuyện nhỏ, một câu hỏi gợi suy ngẫm hoặc một nhận định ngắn.
- Nêu rõ vấn đề nghị luận và thái độ/quan điểm của người viết.

II. THÂN BÀI
1. Giải thích: Vấn đề đó là gì? Biểu hiện cụ thể trong đời sống học đường và xã hội.
2. Phân tích & Bàn luận (Ít nhất 2-3 lí lẽ rõ ràng):
   - Lí lẽ 1 + Bằng chứng đời thực / văn học.
   - Lí lẽ 2 + Bằng chứng cụ thể, gần gũi với tuổi học sinh lớp 8.
3. Đối thoại với ý kiến trái chiều:
   - Nêu góc nhìn khác một cách khách quan, sau đó phản biện lịch sự, thuyết phục.
4. Bài học nhận thức và hành động:
   - Học sinh lớp 8 có thể bắt đầu từ hành động nhỏ nào ngay hôm nay?

III. KẾT BÀI
- Khẳng định lại ý nghĩa vấn đề và gửi gắm thông điệp tích cực.
`,
  );

  // 7. Learning Materials (all 5 types)
  const materialSpecs = [
    {
      slug: "la-co-theu-sau-chu-vang-bai-hoc",
      title: "Lá cờ thêu sáu chữ vàng – Chân dung người anh hùng thiếu niên",
      summary: "Tìm hiểu cốt truyện đa tuyến, bối cảnh lịch sử thời Trần và nghệ thuật khắc họa tâm lí nhân vật Hoài Văn Hầu Trần Quốc Toản.",
      type: "LESSON",
      genre: "Truyện lịch sử",
      workAuthor: "Nguyễn Huy Tưởng",
      categorySlug: "bai-1-cau-chuyen-cua-lich-su",
      durationMinutes: 25,
      content: `# 1. Bối cảnh lịch sử và cốt truyện

Trích đoạn *Lá cờ thêu sáu chữ vàng* đưa người đọc trở về thế kỉ XIII, khi giặc Nguyên – Mông lăm le xâm lược Đại Việt. Giữa không khí khẩn trương của hội nghị Bình Than, hình ảnh người thiếu niên mười sáu tuổi Trần Quốc Toản hiện lên đầy khí phách.

## 2. Nghệ thuật xây dựng nhân vật Trần Quốc Toản
- **Hành động giàu kịch tính:** Bóp nát quả cam lúc nào không biết – chi tiết vừa chân thực vừa biểu tượng cho lòng căm thù giặc sục sôi.
- **Độc thoại nội tâm:** Dằn vặt vì tuổi còn nhỏ chưa được dự bàn việc nước, từ đó nung nấu quyết tâm tự lập đội quân riêng.
- **Biểu tượng lá cờ:** Sáu chữ vàng *"Phá cường địch, báo hoàng ân"* kết tinh lí tưởng sống của tuổi trẻ thời Trần.

> "Ta tuy nhỏ tuổi nhưng há không biết lo cho xã tắc hay sao?"

## 3. Ghi nhớ khi đọc truyện lịch sử
1. Xác định **bối cảnh thời đại** (thời gian, không gian, sự kiện lịch sử).
2. Phân biệt **sự thật lịch sử** và **hư cấu nghệ thuật** của nhà văn.
3. Chú ý **ngôn ngữ nhân vật** mang màu sắc cổ kính, hào hùng.`,
    },
    {
      slug: "thu-dieu-tac-pham-nguyen-khuyen",
      title: "Thu điếu (Câu cá mùa thu) – Nguyên văn và chú giải nghệ thuật",
      summary: "Văn bản nguyên tác của Nguyễn Khuyến cùng phần phân tích hình ảnh, gieo vần \"eo\" độc đáo và tâm trạng u hoài yêu nước.",
      type: "LITERARY_WORK",
      genre: "Thơ Đường luật",
      workAuthor: "Nguyễn Khuyến",
      categorySlug: "bai-2-ve-dep-co-dien",
      durationMinutes: 20,
      content: `## Nguyên văn bài thơ

> Ao thu lạnh lẽo nước trong veo,
> Một chiếc thuyền câu bé tẻo teo.
> Sóng biếc theo làn hơi gợn tí,
> Lá vàng trước gió khẽ đưa vèo.
> Tầng mây lơ lửng trời xanh ngắt,
> Ngõ trúc quanh co khách vắng teo.
> Tựa gối, ôm cần lâu chẳng được,
> Cá đâu đớp động dưới chân bèo.

---

## Điểm sáng nghệ thuật
- **Không gian thu đặc trưng Bắc Bộ:** Gam màu xanh hài hòa (*nước trong veo, sóng biếc, trời xanh ngắt, ngõ trúc*) điểm xuyết sắc *lá vàng*.
- **Nghệ thuật lấy động tả tĩnh:** Tiếng *"cá đâu đớp động dưới chân bèo"* không phá vỡ sự yên ắng mà càng tô đậm cái tĩnh lặng mênh mang của làng quê.
- **Tử vận "eo":** Các vần *veo – teo – vèo – teo – bèo* gợi cảm giác không gian thu hẹp dần, khéo léo diễn tả nỗi cô đơn, uẩn khúc của nhà nho cáo quan về ở ẩn.

## Câu hỏi tự suy ngẫm
- Vì sao Nguyễn Khuyến chọn điểm nhìn từ chiếc thuyền câu để quan sát cảnh thu?
- Nếu vẽ một bức tranh minh họa cho *Thu điếu*, em sẽ chọn chi tiết nào làm trung tâm?`,
    },
    {
      slug: "video-bai-giang-thu-dieu-nguyen-khuyen",
      title: "Video bài giảng: Phân tích chi tiết Thu điếu – Nguyễn Khuyến",
      summary: "Bài giảng trực quan giúp nắm vững thi luật thơ thất ngôn bát cú, hệ thống hình ảnh mùa thu và tâm sự sâu kín của Tam Nguyên Yên Đổ.",
      type: "VIDEO",
      genre: "Thơ Đường luật",
      workAuthor: "Nguyễn Khuyến",
      categorySlug: "bai-2-ve-dep-co-dien",
      videoUrl: "https://www.youtube.com/watch?v=6iQJ54DK87Y",
      durationMinutes: 18,
      content: `## Nội dung chính của bài giảng
- Giới thiệu cuộc đời và phong cách thơ Nôm Nguyễn Khuyến.
- Hướng dẫn đọc diễn cảm với nhịp chậm rãi, lắng sâu (nhịp 4/3 và 2/2/3).
- Phân tích bốn cặp câu: Đề – Thực – Luận – Kết.
- Tổng kết kỹ năng làm bài đọc hiểu thơ Đường luật trong đề kiểm tra giữa kì.

### Ghi chú khi xem video
Hãy chuẩn bị **Sổ tay ý tưởng** để ghi lại 3 từ ngữ em thấy ấn tượng nhất trong bài thơ và thử viết một đoạn cảm nhận ngắn sau khi xem xong nhé!`,
    },
    {
      slug: "hich-tuong-si-tran-quoc-tuan",
      title: "Hịch tướng sĩ – Áng thiên cổ hùng văn",
      summary: "Khám phá sức thuyết phục mãnh liệt trong nghệ thuật lập luận, sự kết hợp giữa lí lẽ sắc bén và tình cảm yêu nước nồng nàn của Trần Quốc Tuấn.",
      type: "LITERARY_WORK",
      genre: "Văn bản nghị luận",
      workAuthor: "Trần Quốc Tuấn",
      categorySlug: "bai-3-loi-song-nui",
      durationMinutes: 30,
      content: `## Trích đoạn tiêu biểu

> "Ta thường tới bữa quên ăn, nửa đêm vỗ gối; ruột đau như cắt, nước mắt đầm đìa; chỉ căm tức chưa xả thịt lột da, nuốt gan uống máu quân thù. Dẫu cho trăm thân này phơi ngoài nội cỏ, nghìn xác này gói trong da ngựa, ta cũng vui lòng."

## Mạch lập luận 4 phần chặt chẽ
1. **Nêu gương trung thần nghĩa sĩ** trong lịch sử để khích lệ lòng trung nghĩa.
2. **Vạch trần tội ác kẻ thù** và bày tỏ nỗi lòng đau đáu, căm phẫn của vị chủ tướng.
3. **Phân tích phải trái, thiệt hơn:** Phê phán lối sống hưởng lạc, bàng quan; chỉ rõ nguy cơ mất nước gắn liền với số phận từng gia đình.
4. **Kêu gọi hành động:** Khuyên tướng sĩ chuyên tâm tập luyện võ nghệ, học tập *Binh thư yếu lược*.

## Bài học cho người viết nghị luận hôm nay
Một bài nghị luận lay động không chỉ có **lí lẽ chặt chẽ**, **bằng chứng xác thực** mà còn cần **giọng văn chân thành, giàu nhiệt huyết**.`,
    },
    {
      slug: "video-bai-giang-hich-tuong-si",
      title: "Video bài giảng: Nghệ thuật lập luận trong Hịch tướng sĩ",
      summary: "Phân tích cấu trúc thể hịch, biện pháp tu từ điệp ngữ – liệt kê – câu hỏi tu từ làm nên khí thế hào hùng.",
      type: "VIDEO",
      genre: "Văn bản nghị luận",
      workAuthor: "Trần Quốc Tuấn",
      categorySlug: "bai-3-loi-song-nui",
      videoUrl: "https://www.youtube.com/watch?v=G0XbfRRATTA",
      durationMinutes: 22,
      content: `## Mục tiêu sau bài giảng
- Nhận biết đặc điểm của thể **hịch** trong văn học trung đại.
- Phân tích tác dụng của câu văn biền ngẫu, giọng điệu khi thì tha thiết, lúc lại nghiêm khắc.
- Vận dụng cách đặt câu hỏi tu từ vào bài văn nghị luận xã hội của bản thân.`,
    },
    {
      slug: "le-xuong-danh-si-tu-xuong-bai-hoc",
      title: "Lễ xướng danh khoa Đinh Dậu – Tiếng cười chua xót của Tú Xương",
      summary: "Tìm hiểu nghệ thuật trào phúng sắc sảo qua biện pháp đảo ngữ, đối lập và giọng điệu mỉa mai sâu cay của Trần Tế Xương.",
      type: "LESSON",
      genre: "Thơ trào phúng",
      workAuthor: "Trần Tế Xương",
      categorySlug: "bai-4-tieng-cuoi-trao-phung",
      durationMinutes: 20,
      content: `## Nguyên văn bài thơ

> Nhà nước ba năm mở một khoa,
> Trường Nam thi lẫn với trường Hà.
> Lôi thôi sĩ tử vai đeo lọ,
> Ậm ọe quan trường miệng thét loa.
> Lọng cắm rợp trời quan sứ đến,
> Váy lê quét đất mụ đầm ra.
> Nhân tài đất Bắc nào ai đó,
> Ngoảnh cổ mà trông cảnh nước nhà!

## Nghệ thuật trào phúng nổi bật
- **Đảo ngữ giàu sức gợi:** Đưa hai từ láy tượng hình, tượng thanh *"Lôi thôi"* và *"Ậm ọe"* lên đầu câu để tô đậm vẻ nhếch nhác, kệch cỡm của trường thi buổi giao thời.
- **Phép đối châm biếm:** *"Lọng cắm rợp trời quan sứ đến"* >< *"Váy lê quét đất mụ đầm ra"* – phơi bày cảnh đảo lộn giá trị truyền thống.
- **Tiếng cười đằng sau nước mắt:** Hai câu kết chuyển sang lời nhắn nhủ day dứt với thế hệ sĩ phu.`,
    },
    {
      slug: "truong-giau-sang-hai-kich-moliere",
      title: "Trưởng giả học làm sang – Tình huống hài kịch kinh điển",
      summary: "Khám phá tiếng cười châm biếm thói học đòi kệch cỡm của ông Giuốc-đanh qua màn thử lễ phục đầy bất ngờ.",
      type: "LITERARY_WORK",
      genre: "Hài kịch",
      workAuthor: "Molière",
      categorySlug: "bai-5-nhung-cau-chuyen-hai",
      durationMinutes: 25,
      content: `## Đặc trưng của hài kịch qua trích đoạn *Ông Giuốc-đanh mặc lễ phục*

Molière tạo nên tiếng cười sảng khoái bằng **mâu thuẫn giữa cái bên trong rỗng tuếch và cái bên ngoài hào nhoáng**. Ông Giuốc-đanh giàu có nhưng thiếu hiểu biết, khao khát trở thành quý tộc nên dễ dàng bị bác phó may và đám thợ phụ dắt mũi.

## Các thủ pháp gây cười
- **Tăng tiến mức độ vô lí:** Từ đôi bít tất chật, đôi giày đau chân, bộ tóc giả đến chiếc áo may hoa ngược – mỗi lần ông định thắc mắc lại bị bác phó may khéo léo tâng bốc.
- **Lớp kịch tặng tiền thưởng:** Càng được gọi bằng tước hiệu cao hơn (*Ông lớn -> Cụ lớn -> Đức ông*), ông Giuốc-đanh càng vội vã móc túi thưởng tiền.
- **Thông điệp nhân văn:** Giá trị đích thực của con người nằm ở tri thức và nhân cách, không phải ở lớp áo bên ngoài.`,
    },
    {
      slug: "tai-lieu-so-tay-tho-duong-luat",
      title: "Tài liệu tham khảo: Sổ tay đọc hiểu Thơ Đường luật lớp 8",
      summary: "Bản tóm tắt ngắn gọn về bố cục Đề – Thực – Luận – Kết, phép đối, vần điệu và khung viết đoạn cảm nhận thơ.",
      type: "REFERENCE",
      genre: "Thơ Đường luật",
      workAuthor: "Tổ Ngữ văn LitVibe",
      categorySlug: "bai-2-ve-dep-co-dien",
      fileKey: refKey1,
      fileName: "So-tay-Tho-Duong-luat-lop-8.txt",
      fileSize: refSize1,
      durationMinutes: 10,
      content: `## Giới thiệu tài liệu

Tài liệu cô đọng những kiến thức cốt lõi nhất giúp học sinh lớp 8 tự tin tiếp cận mọi bài thơ Đường luật trong và ngoài sách giáo khoa.

- Bảng kiểm nhận diện bố cục và niêm luật.
- Mẹo phát hiện **nhãn tự** và phép đối nhanh trong 2 phút.
- Khung 3 bước viết đoạn văn cảm nhận 10–12 câu mạch lạc.

Nhấn nút **Tải tài liệu** ở phía trên để lưu bản in về máy ôn tập bất cứ lúc nào.`,
    },
    {
      slug: "tai-lieu-dan-y-nghi-luan-xa-hoi",
      title: "Tài liệu tham khảo: Khung dàn ý Nghị luận đời sống lớp 8",
      summary: "Hướng dẫn chi tiết cách triển khai luận điểm, chọn bằng chứng thuyết phục và đối thoại văn minh với ý kiến trái chiều.",
      type: "REFERENCE",
      genre: "Văn bản nghị luận",
      workAuthor: "Tổ Ngữ văn LitVibe",
      categorySlug: "ky-nang-viet-sang-tao",
      fileKey: refKey2,
      fileName: "Khung-dan-y-Nghi-luan-xa-hoi-8.txt",
      fileSize: refSize2,
      durationMinutes: 12,
      content: `## Cách sử dụng tài liệu hiệu quả

Thay vì học thuộc lòng văn mẫu, hãy dùng khung dàn ý này như một **bản đồ tư duy**:
1. Xác định rõ quan điểm cá nhân trước khi viết.
2. Ghi ra 2 lí lẽ thuyết phục nhất và 1 câu chuyện thật mà em chứng kiến hoặc đọc được.
3. Đặt câu hỏi: *"Nếu ai đó nghĩ ngược lại, họ sẽ nói gì?"* để phần phản biện trở nên sâu sắc hơn.`,
    },
    {
      slug: "luyen-tap-tong-hop-tho-duong-luat-va-hich",
      title: "Bài luyện tập & kiểm tra nhanh: Vẻ đẹp cổ điển và Lời sông núi",
      summary: "Bộ câu hỏi trắc nghiệm hiểu sâu kèm bài viết ngắn giúp tự đánh giá mức độ nắm vững kiến thức trọng tâm học kì I.",
      type: "EXERCISE",
      genre: "Thơ Đường luật",
      workAuthor: "Cô Trần Thu Hương",
      categorySlug: "bai-2-ve-dep-co-dien",
      durationMinutes: 15,
      content: `## Hướng dẫn làm bài

Hoàn thành bài trắc nghiệm 5 câu và câu hỏi tự luận ngắn ở phía dưới để kiểm tra kiến thức về **Thu điếu**, **Lễ xướng danh khoa Đinh Dậu** và **Hịch tướng sĩ**. Hệ thống sẽ chấm điểm trắc nghiệm và giải thích chi tiết ngay sau khi nộp bài.`,
    },
  ];

  const materials: Record<string, { id: string; slug: string }> = {};
  for (const m of materialSpecs) {
    const categoryId = cats[m.categorySlug];
    const searchText = buildSearchText(m.title, m.summary, m.workAuthor, m.genre, m.content);
    const rec = await prisma.learningMaterial.upsert({
      where: { slug: m.slug },
      update: { searchText, videoUrl: m.videoUrl ?? null, fileKey: m.fileKey ?? null, fileName: m.fileName ?? null, fileSize: m.fileSize ?? null },
      create: {
        slug: m.slug,
        title: m.title,
        summary: m.summary,
        content: m.content,
        type: m.type,
        genre: m.genre,
        workAuthor: m.workAuthor,
        categoryId,
        videoUrl: m.videoUrl ?? null,
        fileKey: m.fileKey ?? null,
        fileName: m.fileName ?? null,
        fileSize: m.fileSize ?? null,
        durationMinutes: m.durationMinutes,
        status: "PUBLISHED",
        searchText,
        viewCount: 24 + Math.floor(Math.random() * 80),
        createdById: cohuong.id,
      },
    });
    materials[m.slug] = { id: rec.id, slug: rec.slug };
  }

  // 8. Exercises attached to materials
  const existingEx = await prisma.exercise.count();
  if (existingEx === 0) {
    await prisma.exercise.createMany({
      data: [
        {
          materialId: materials["luyen-tap-tong-hop-tho-duong-luat-va-hich"].id,
          title: "Trắc nghiệm nhanh: Thơ Đường luật & Văn nghị luận trung đại",
          description: "5 câu hỏi giúp ôn lại đặc trưng thể loại, hình ảnh và nghệ thuật lập luận.",
          kind: "QUIZ",
          createdById: cohuong.id,
          questions: JSON.stringify([
            {
              question: "Vần \"eo\" trong bài thơ Thu điếu của Nguyễn Khuyến được gieo ở cuối những câu nào?",
              options: ["Câu 1, 2, 4, 6, 8", "Câu 1, 3, 5, 7", "Câu 2, 4, 6, 8", "Câu 1, 2, 3, 4"],
              answer: 0,
              explain: "Bài thơ thất ngôn bát cú gieo vần độc vận \"eo\" ở cuối các câu 1 (veo), 2 (teo), 4 (vèo), 6 (teo), 8 (bèo).",
            },
            {
              question: "Câu thơ \"Cá đâu đớp động dưới chân bèo\" sử dụng thủ pháp nghệ thuật đặc sắc nào?",
              options: ["Ẩn dụ chuyển đổi cảm giác", "Lấy động tả tĩnh", "Phóng đại trào phúng", "Nhân hóa"],
              answer: 1,
              explain: "Một tiếng cá đớp mồi rất khẽ giữa mặt ao lặng tờ càng làm nổi bật không gian yên tĩnh mênh mang của làng quê.",
            },
            {
              question: "Trong Hịch tướng sĩ, Trần Quốc Tuấn viết bài hịch vào hoàn cảnh nào?",
              options: ["Sau chiến thắng Bạch Đằng năm 1288", "Trước cuộc kháng chiến chống quân Mông – Nguyên lần thứ hai (1285)", "Khi tổ chức hội nghị Diên Hồng", "Khi biên soạn Đại Việt sử ký"],
              answer: 1,
              explain: "Hịch tướng sĩ được viết khoảng trước cuộc kháng chiến lần thứ hai (1285) nhằm khích lệ tinh thần chiến đấu của các tì tướng.",
            },
            {
              question: "Biện pháp tu từ nổi bật trong hai câu \"Lôi thôi sĩ tử vai đeo lọ / Ậm ọe quan trường miệng thét loa\" là gì?",
              options: ["Hoán dụ và so sánh", "Đảo ngữ kết hợp phép đối", "Điệp vòng", "Nói giảm nói tránh"],
              answer: 1,
              explain: "Tú Xương đảo hai từ láy \"lôi thôi\", \"ậm ọe\" lên đầu câu kết hợp phép đối chỉnh tạo sắc thái châm biếm, mỉa mai.",
            },
            {
              question: "Yếu tố nào KHÔNG phải là đặc trưng bắt buộc của văn bản nghị luận?",
              options: ["Luận điểm rõ ràng", "Lí lẽ chặt chẽ", "Bằng chứng thuyết phục", "Cốt truyện gay cấn có yếu tố kì ảo"],
              answer: 3,
              explain: "Cốt truyện kì ảo là đặc trưng của truyện truyền kì/cổ tích, không phải yếu tố của văn nghị luận.",
            },
          ]),
        },
        {
          materialId: materials["thu-dieu-tac-pham-nguyen-khuyen"].id,
          title: "Viết kết nối với đọc: Cảm nhận sắc thu trong Thu điếu",
          description: "Luyện viết đoạn văn 8–10 câu thể hiện cảm nhận cá nhân.",
          kind: "ESSAY",
          essayPrompt: "Hãy viết một đoạn văn (khoảng 8–10 câu) nêu cảm nhận của em về vẻ đẹp của bức tranh mùa thu làng quê Bắc Bộ trong bài thơ Thu điếu của Nguyễn Khuyến.",
          createdById: cohuong.id,
        },
        {
          materialId: materials["la-co-theu-sau-chu-vang-bai-hoc"].id,
          title: "Kiểm tra đọc hiểu: Truyện lịch sử",
          description: "3 câu hỏi nhanh về nhân vật và bối cảnh truyện lịch sử.",
          kind: "QUIZ",
          createdById: thayminh.id,
          questions: JSON.stringify([
            {
              question: "Chi tiết Trần Quốc Toản bóp nát quả cam thể hiện sâu sắc điều gì?",
              options: ["Sự mệt mỏi sau chặng đường dài", "Nỗi uất ức, căm thù giặc và lòng yêu nước nồng nàn", "Sự tức giận với nhà vua", "Mong muốn được ban thưởng"],
              answer: 1,
              explain: "Chi tiết bóp nát quả cam khắc họa cao độ nỗi căm phẫn quân giặc và khát khao được xả thân vì nước của người thiếu niên.",
            },
            {
              question: "Sáu chữ vàng trên lá cờ của Trần Quốc Toản có ý nghĩa gì?",
              options: ["Phá giặc mạnh, báo ơn vua", "Đoàn kết là sức mạnh", "Sông núi nước Nam", "Vững tay chèo vượt sóng"],
              answer: 0,
              explain: "\"Phá cường địch, báo hoàng ân\" nghĩa là phá tan giặc mạnh, đền đáp ơn vua.",
            },
            {
              question: "Đặc điểm nổi bật của truyện lịch sử là gì?",
              options: ["Chỉ chép lại niên biểu khô khan", "Tái hiện sự kiện, nhân vật lịch sử kết hợp trí tưởng tượng nghệ thuật", "Hoàn toàn không có nhân vật có thật", "Luôn viết bằng thể thơ lục bát"],
              answer: 1,
              explain: "Truyện lịch sử dựa trên sự kiện, nhân vật có thật trong lịch sử nhưng được nhà văn hư cấu chi tiết, tâm lí để tác phẩm sinh động.",
            },
          ]),
        },
      ],
    });
  }

  // 9. Progress & Bookmarks for Minh Anh & Gia Bảo
  await prisma.studentProgress.upsert({
    where: { userId_materialId: { userId: minhanh.id, materialId: materials["thu-dieu-tac-pham-nguyen-khuyen"].id } },
    update: {},
    create: { userId: minhanh.id, materialId: materials["thu-dieu-tac-pham-nguyen-khuyen"].id, status: "COMPLETED", percent: 100, completedAt: new Date(Date.now() - 86400_000 * 3) },
  });
  await prisma.studentProgress.upsert({
    where: { userId_materialId: { userId: minhanh.id, materialId: materials["la-co-theu-sau-chu-vang-bai-hoc"].id } },
    update: {},
    create: { userId: minhanh.id, materialId: materials["la-co-theu-sau-chu-vang-bai-hoc"].id, status: "COMPLETED", percent: 100, completedAt: new Date(Date.now() - 86400_000 * 5) },
  });
  await prisma.studentProgress.upsert({
    where: { userId_materialId: { userId: minhanh.id, materialId: materials["video-bai-giang-thu-dieu-nguyen-khuyen"].id } },
    update: {},
    create: { userId: minhanh.id, materialId: materials["video-bai-giang-thu-dieu-nguyen-khuyen"].id, status: "IN_PROGRESS", percent: 60 },
  });
  await prisma.materialBookmark.upsert({
    where: { userId_materialId_kind: { userId: minhanh.id, materialId: materials["thu-dieu-tac-pham-nguyen-khuyen"].id, kind: "FAVORITE" } },
    update: {},
    create: { userId: minhanh.id, materialId: materials["thu-dieu-tac-pham-nguyen-khuyen"].id, kind: "FAVORITE" },
  });
  await prisma.materialBookmark.upsert({
    where: { userId_materialId_kind: { userId: minhanh.id, materialId: materials["tai-lieu-so-tay-tho-duong-luat"].id, kind: "SAVED" } },
    update: {},
    create: { userId: minhanh.id, materialId: materials["tai-lieu-so-tay-tho-duong-luat"].id, kind: "SAVED" },
  });

  // 10. Writing Challenges
  let featuredChallenge = await prisma.writingChallenge.findFirst({ where: { isFeatured: true } });
  if (!featuredChallenge) {
    const now = new Date();
    featuredChallenge = await prisma.writingChallenge.create({
      data: {
        title: "Thử thách tuần này: Một mùa thu ở nơi em sống",
        prompt: "Lấy cảm hứng từ \"Thu điếu\" của Nguyễn Khuyến, hãy viết một bài thơ, tản văn hoặc thu âm đọc diễn cảm ghi lại khoảnh khắc chuyển mùa tinh tế nhất quanh em.",
        description: "Không cần cảnh sắc hùng vĩ — hãy quan sát một tán cây trước cổng trường, mùi gió sớm hay tiếng lá khẽ rơi trên sân. Bài viết từ 250 chữ trở lên hoặc 1 bài thơ tối thiểu 3 khổ.",
        genre: "TAN_VAN",
        startsAt: new Date(now.getTime() - 86400_000 * 2),
        endsAt: new Date(now.getTime() + 86400_000 * 5),
        isFeatured: true,
        createdById: cohuong.id,
      },
    });
    await prisma.writingChallenge.create({
      data: {
        title: "Đối thoại cùng nhân vật lịch sử",
        prompt: "Nếu có 10 phút trò chuyện cùng Trần Quốc Toản hoặc Trần Quốc Tuấn, em sẽ hỏi điều gì và kể gì về thế hệ học sinh hôm nay?",
        description: "Thể hiện dưới dạng bức thư, truyện ngắn tưởng tượng hoặc podcast văn học dài 2–3 phút.",
        genre: "TRUYEN_NGAN",
        startsAt: new Date(now.getTime() - 86400_000 * 14),
        endsAt: new Date(now.getTime() + 86400_000 * 12),
        isFeatured: false,
        createdById: thayminh.id,
      },
    });
  }

  // 11. Ideas in Minh Anh's notebook
  if ((await prisma.idea.count({ where: { userId: minhanh.id } })) === 0) {
    await prisma.idea.createMany({
      data: [
        {
          userId: minhanh.id,
          title: "Âm thanh của thư viện giờ ra chơi",
          content: "Mở đầu bằng tiếng lật trang giấy sột soạt như tiếng lá khô. So sánh mỗi cuốn sách trên kệ như một ô cửa sổ nhỏ nhìn ra một mùa khác nhau.\n\nTừ khóa: mùi giấy cũ, vệt nắng nghiêng, lặng yên, mộng mơ.",
          tags: "tản văn, trường học, quan sát",
          source: "MANUAL",
          color: "cream",
          pinned: true,
        },
        {
          userId: minhanh.id,
          title: "Nếu quả cam của Trần Quốc Toản biết kể chuyện",
          content: "Kể lại buổi hội nghị Bình Than từ góc nhìn một sự vật nhỏ bé. Nhấn mạnh nhịp tim đập dồn dập và bàn tay nắm chặt của người thiếu niên 16 tuổi.",
          tags: "truyện ngắn, lịch sử, góc nhìn mới",
          source: "GENERATOR",
          color: "orange",
          pinned: false,
        },
        {
          userId: minhanh.id,
          title: "Góc nhìn về đọc sách giấy trong thời đại mạng xã hội",
          content: "Luận điểm 1: Sách giấy giúp tâm trí đi chậm lại giữa dòng thông tin ngắn.\nLuận điểm 2: Đọc sách số và sách giấy bổ trợ cho nhau chứ không loại trừ nhau.",
          tags: "nghị luận, văn hóa đọc",
          source: "AI",
          color: "sage",
          pinned: false,
        },
      ],
    });
  }

  // 12. Writing Submissions & Published Works (across ALL 5 statuses!)
  const existingSubCount = await prisma.writingSubmission.count();
  if (existingSubCount === 0) {
    // Approved #1 – Tản văn (Featured)
    const content1 = `Có những buổi chiều tháng Mười, nắng không còn gay gắt như mùa hạ mà mỏng như một tấm lụa vàng vắt ngang hàng xà cừ trước cổng trường. Giờ tan học, sân trường rộn rã tiếng xe đạp lách cách, nhưng chỉ cần rẽ vào con ngõ nhỏ cạnh hiệu sách cũ, cả thế giới bỗng chậm lại một nhịp.

Tôi thích nhất là ngồi ở bậc thềm đá trước nhà bà ngoại vào những chiều như thế. Gió thu mang theo mùi ổi chín từ khu vườn bên cạnh và cả mùi khói rơm thoang thoảng từ cánh đồng xa. Trên mặt ao nhỏ sau nhà, vài chiếc lá bàng đỏ chao nghiêng rồi đáp nhẹ xuống mặt nước, làm vỡ ra những vòng tròn lăn tăn.

> Đọc *Thu điếu* của cụ Nguyễn Khuyến trên lớp, tôi từng nghĩ mùa thu chỉ đẹp trong những câu thơ cổ điển xa xôi. Hóa ra, chỉ cần mình chịu dừng lại năm phút và lắng nghe, mùa thu vẫn đang khe khẽ thở ngay bên hiên nhà.

Bà ngoại bưng ra hai chén trà hoa cúc ấm nóng. Hai bà cháu chẳng nói gì nhiều, chỉ nhìn đàn chim sẻ sà xuống nhặt thóc trên sân gạch. Tôi bỗng thấy lòng mình dịu lại sau những lo âu của kì kiểm tra giữa kì. Mùa thu không ồn ào, nhưng luôn đủ dịu dàng để ôm lấy những tâm hồn đang lớn.`;

    const sub1 = await prisma.writingSubmission.create({
      data: {
        authorId: minhanh.id,
        title: "Chiều tháng Mười bên hiên nhà ngoại",
        description: "Tản văn nhỏ ghi lại buổi chiều chuyển mùa yên ả và cảm hứng từ bài thơ Thu điếu.",
        genre: "TAN_VAN",
        topic: "Mùa thu và gia đình",
        content: content1,
        wordCount: countWords(content1),
        status: "APPROVED",
        teacherFeedback: "Giọng văn tinh tế, giàu hình ảnh và cảm xúc chân thật. Cô rất thích cách em kết nối tự nhiên với bài thơ Thu điếu!",
        reviewerId: cohuong.id,
        submittedAt: new Date(Date.now() - 86400_000 * 4),
        reviewedAt: new Date(Date.now() - 86400_000 * 3),
        challengeId: featuredChallenge.id,
      },
    });
    const pub1 = await prisma.publishedWork.create({
      data: {
        submissionId: sub1.id,
        authorId: minhanh.id,
        title: sub1.title,
        excerpt: excerpt(content1, 180),
        genre: sub1.genre,
        searchText: buildSearchText(sub1.title, sub1.description, sub1.topic, content1, minhanh.fullName),
        isFeatured: true,
        status: "VISIBLE",
        viewCount: 142,
        likeCount: 3,
        commentCount: 2,
        shareCount: 5,
        publishedAt: new Date(Date.now() - 86400_000 * 3),
      },
    });

    // Approved #2 – Thơ
    const content2 = `Sáng nay gió khẽ qua thềm
Cây bàng góc lớp dịu mềm sắc nâu
Mặt ao gợn sóng từ đâu
Chiếc thuyền giấy nhỏ theo nhau xuôi dòng.

Trang vở mở nắng ươm hồng
Chữ nghiêng nét mực gieo lòng ước mơ
Bỗng nghe tiếng trống bất ngờ
Gọi bao trang viết bước vô mùa thu.

Trời xanh mây trắng nhẹ ru
Ngõ quen rợp lá, lời thư gửi về
Dẫu mai đi khắp miền quê
Vẫn thương một thuở say mê mái trường.`;

    const sub2 = await prisma.writingSubmission.create({
      data: {
        authorId: khanhlinh.id,
        title: "Gửi mùa thu ngang cửa lớp",
        description: "Bài thơ lục bát viết trong một tiết tự học buổi sáng.",
        genre: "THO",
        topic: "Mái trường mùa thu",
        content: content2,
        wordCount: countWords(content2),
        status: "APPROVED",
        teacherFeedback: "Nhịp điệu lục bát mượt mà, gieo vần chắc chắn và hình ảnh \"chiếc thuyền giấy nhỏ\" rất trong trẻo.",
        reviewerId: cohuong.id,
        submittedAt: new Date(Date.now() - 86400_000 * 6),
        reviewedAt: new Date(Date.now() - 86400_000 * 5),
        challengeId: featuredChallenge.id,
      },
    });
    const pub2 = await prisma.publishedWork.create({
      data: {
        submissionId: sub2.id,
        authorId: khanhlinh.id,
        title: sub2.title,
        excerpt: excerpt(content2, 160),
        genre: sub2.genre,
        searchText: buildSearchText(sub2.title, sub2.description, sub2.topic, content2, khanhlinh.fullName),
        isFeatured: true,
        status: "VISIBLE",
        viewCount: 98,
        likeCount: 2,
        commentCount: 1,
        shareCount: 3,
        publishedAt: new Date(Date.now() - 86400_000 * 5),
      },
    });

    // Approved #3 – Văn bản nghị luận
    const content3 = `Mỗi ngày lướt qua hàng chục video ngắn chỉ dài ba mươi giây, đôi lúc chúng ta quên mất cảm giác hồi hộp khi kiên nhẫn đọc hết một chương sách dày. Phải chăng đọc chậm đang trở thành một điều lỗi thời đối với học sinh thời đại số?

Tôi tin là không. Ngược lại, **đọc chậm chính là chiếc neo giữ cho tâm trí không bị cuốn trôi**.

## 1. Đọc chậm giúp ta thật sự đối thoại với văn bản
Khi đọc lướt, ta chỉ nhặt lấy vài thông tin bề nổi rồi quên ngay sau năm phút. Khi đọc chậm một bài thơ của Nguyễn Khuyến hay một đoạn hịch của Trần Quốc Tuấn, ta có thời gian dừng lại trước một từ láy đắt giá, tưởng tượng khung cảnh và tự hỏi: *"Nếu là mình trong hoàn cảnh ấy, mình sẽ làm gì?"*

## 2. Đọc chậm nuôi dưỡng năng lực thấu cảm
Văn chương không dạy chúng ta bằng những công thức khô khan mà bằng số phận con người. Dành mười lăm phút mỗi tối đọc vài trang truyện ngắn giúp ta đặt mình vào vị trí của người khác, biết lắng nghe bạn bè hơn thay vì vội vàng phán xét.

## 3. Cân bằng giữa công nghệ và trang sách
Có người cho rằng công nghệ làm học sinh lười đọc. Thực tế, chính các nền tảng như thư viện số lại giúp ta tiếp cận kho tri thức dễ dàng hơn bao giờ hết. Vấn đề không nằm ở màn hình hay trang giấy, mà ở cách ta chọn **đọc sâu** thay vì chỉ lướt qua.

Hãy thử tắt thông báo điện thoại trong hai mươi phút tối nay và mở một trang sách. Em tin bạn sẽ bất ngờ với sự bình yên mà từng con chữ mang lại.`;

    const sub3 = await prisma.writingSubmission.create({
      data: {
        authorId: giabao.id,
        title: "Giá trị của việc đọc chậm trong thời đại video ngắn",
        description: "Bài nghị luận xã hội về văn hóa đọc của học sinh THCS hôm nay.",
        genre: "NGHI_LUAN",
        topic: "Văn hóa đọc",
        content: content3,
        wordCount: countWords(content3),
        status: "APPROVED",
        teacherFeedback: "Lập luận sắc sảo, có phần đối thoại với quan điểm trái chiều rất thuyết phục. Một bài nghị luận mẫu mực!",
        reviewerId: thayminh.id,
        submittedAt: new Date(Date.now() - 86400_000 * 8),
        reviewedAt: new Date(Date.now() - 86400_000 * 7),
      },
    });
    const pub3 = await prisma.publishedWork.create({
      data: {
        submissionId: sub3.id,
        authorId: giabao.id,
        title: sub3.title,
        excerpt: excerpt(content3, 180),
        genre: sub3.genre,
        searchText: buildSearchText(sub3.title, sub3.description, sub3.topic, content3, giabao.fullName),
        isFeatured: false,
        status: "VISIBLE",
        viewCount: 115,
        likeCount: 2,
        commentCount: 1,
        shareCount: 4,
        publishedAt: new Date(Date.now() - 86400_000 * 7),
      },
    });

    // Approved #4 – Truyện ngắn hài hước
    const content4 = `Cả lớp 8A2 đều biết Minh "Bách Khoa" có một sở thích kì lạ: sưu tầm những từ ngữ hoa mĩ để nói chuyện hàng ngày. Hôm nay, cậu quyết định "nâng tầm phong cách" y hệt ông Giuốc-đanh trong tiết Văn vừa học.

Giờ ra chơi, Minh tiến lại gần bàn tôi, chỉnh lại cổ áo đồng phục ngay ngắn rồi trịnh trọng:
– Thưa hiền hữu, liệu tôi có thể mạn phép thỉnh cầu một vật phẩm hình trụ chứa chất lỏng phục vụ sự nghiệp ghi chép tri thức không?

Tôi chớp mắt ba cái. Cả tổ hai ngừng ăn bánh tráng, quay sang nhìn chăm chú.
– Ý cậu là… mượn cây bút bi xanh à? – Tôi ngập ngừng.
– Chính xác! – Minh gật gù đắc ý.

Đúng lúc đó, bác bảo vệ đi ngang cửa lớp nhắc: *"Mấy đứa trực nhật tắt quạt giúp bác nhé!"* Minh lập tức đứng bật dậy, giơ tay trịnh trọng hứa sẽ *"chấm dứt chuyển động tuần hoàn của thiết bị tạo luồng khí mát"*, rồi mải cúi chào nên vấp luôn chân ghế, trượt một đường ngoạn mục khiến cả lớp cười nghiêng ngả.

Từ hôm đó, Minh vẫn mê đọc sách, nhưng cậu rút ra một chân lí mới: ngôn từ đẹp nhất không phải là ngôn từ cầu kì nhất, mà là ngôn từ khiến người nghe hiểu và mỉm cười.`;

    const sub4 = await prisma.writingSubmission.create({
      data: {
        authorId: ducanh.id,
        title: "Ông Giuốc-đanh ở bàn thứ ba",
        description: "Truyện ngắn học đường vui nhộn lấy cảm hứng từ bài hài kịch Trưởng giả học làm sang.",
        genre: "TRUYEN_NGAN",
        topic: "Học đường & hài kịch",
        content: content4,
        wordCount: countWords(content4),
        status: "APPROVED",
        teacherFeedback: "Rất duyên dáng và sáng tạo! Em đã vận dụng tinh thần hài kịch Molière vào bối cảnh lớp học cực kì tự nhiên.",
        reviewerId: thayminh.id,
        submittedAt: new Date(Date.now() - 86400_000 * 2),
        reviewedAt: new Date(Date.now() - 86400_000 * 1),
      },
    });
    await prisma.publishedWork.create({
      data: {
        submissionId: sub4.id,
        authorId: ducanh.id,
        title: sub4.title,
        excerpt: excerpt(content4, 180),
        genre: sub4.genre,
        searchText: buildSearchText(sub4.title, sub4.description, sub4.topic, content4, ducanh.fullName),
        isFeatured: false,
        status: "VISIBLE",
        viewCount: 64,
        likeCount: 1,
        commentCount: 0,
        shareCount: 1,
        publishedAt: new Date(Date.now() - 86400_000 * 1),
      },
    });

    // PENDING submission (waiting for teacher review)
    const pendingContent = `Nếu có một cỗ máy thời gian đưa tôi trở về bến Bình Than mùa đông năm 1282, tôi sẽ không đứng ở hàng đầu mà chỉ lặng lẽ ngồi trên mũi thuyền nhỏ, hỏi Trần Quốc Toản một câu: "Có lúc nào anh thấy sợ không?"

Chắc hẳn người thiếu niên mười sáu tuổi ấy sẽ nhìn ra dòng sông phủ sương mà trả lời rằng: sợ chứ, ai trước quân thù hùng mạnh chẳng có phút chốc run lòng. Nhưng nỗi sợ mất quê hương còn lớn hơn mọi nỗi sợ cá nhân.

Tôi muốn kể cho anh nghe về lớp học 8A1 hôm nay — nơi chúng tôi không còn phải cầm giáo mác ra trận, nhưng vẫn học từ anh lòng dũng cảm dám nhận trách nhiệm, dám bảo vệ điều đúng đắn và không bao giờ lấy lí do "còn nhỏ tuổi" để đứng ngoài những việc tử tế.`;
    await prisma.writingSubmission.create({
      data: {
        authorId: giabao.id,
        title: "Thư gửi Hoài Văn Hầu từ thế kỉ XXI",
        description: "Bức thư tưởng tượng gửi nhân vật lịch sử Trần Quốc Toản.",
        genre: "CAM_NHAN",
        topic: "Đối thoại cùng lịch sử",
        content: pendingContent,
        wordCount: countWords(pendingContent),
        status: "PENDING",
        submittedAt: new Date(Date.now() - 3600_000 * 5),
      },
    });

    // REVISION submission (for Minh Anh to see feedback & edit)
    const revContent = `Mỗi lần đi ngang qua chiếc bảng tin của lớp, tôi lại nhớ đến hôm cả tổ thức khuya làm báo tường chào mừng ngày Nhà giáo Việt Nam. Mực bút dạ lem đầy tay, mấy tờ giấy màu cắt lệch phải dán lại hai ba lần, vậy mà ai cũng cười không ngớt.

Cuối cùng tờ báo tường của tổ ba được treo ở góc trang trọng nhất. Đó là kỉ niệm tôi sẽ nhớ mãi suốt năm lớp 8.`;
    await prisma.writingSubmission.create({
      data: {
        authorId: minhanh.id,
        title: "Đêm làm báo tường của tổ ba",
        description: "Bài văn tự sự kể lại một kỉ niệm gắn bó cùng bạn bè.",
        genre: "TU_SU",
        topic: "Tình bạn",
        content: revContent,
        wordCount: countWords(revContent),
        status: "REVISION",
        teacherFeedback: "Ý tưởng rất ấm áp! Em hãy mở rộng thêm một tình huống kịch tính nhỏ (ví dụ: sắp đến hạn nộp mà bài chính bị ướt mực) và thêm lời thoại của các bạn để câu chuyện sinh động hơn nhé.",
        reviewerId: cohuong.id,
        submittedAt: new Date(Date.now() - 86400_000 * 2),
        reviewedAt: new Date(Date.now() - 86400_000 * 1),
      },
    });

    // DRAFT submission (for Minh Anh)
    const draftContent = `Ánh đèn vàng ở hiệu sách góc đường Nguyễn Du luôn bật sớm hơn những cửa hàng khác chừng mười lăm phút...`;
    await prisma.writingSubmission.create({
      data: {
        authorId: minhanh.id,
        title: "Hiệu sách nhỏ cuối con dốc (bản nháp)",
        description: "Đang phác thảo tản văn về góc đọc sách yêu thích.",
        genre: "TAN_VAN",
        topic: "Kí ức phố nhỏ",
        content: draftContent,
        wordCount: countWords(draftContent),
        status: "DRAFT",
      },
    });

    // Likes & Positive Comments on Published Works
    await prisma.like.createMany({
      data: [
        { userId: giabao.id, workId: pub1.id },
        { userId: khanhlinh.id, workId: pub1.id },
        { userId: cohuong.id, workId: pub1.id },
        { userId: minhanh.id, workId: pub2.id },
        { userId: giabao.id, workId: pub2.id },
        { userId: minhanh.id, workId: pub3.id },
        { userId: cohuong.id, workId: pub3.id },
      ],
    });

    const c1 = await prisma.comment.create({
      data: {
        workId: pub1.id,
        authorId: khanhlinh.id,
        type: "DETAIL",
        content: "Mình rất thích chi tiết chiếc lá bàng đỏ chao nghiêng đáp xuống mặt ao làm vỡ ra những vòng tròn lăn tăn. Đọc mà tưởng tượng được ngay khung cảnh yên bình ấy!",
        status: "VISIBLE",
      },
    });
    await prisma.commentReply.create({
      data: {
        commentId: c1.id,
        authorId: minhanh.id,
        content: "Cảm ơn Khánh Linh nhiều nha! Hôm đó mình ngồi ở sân nhà ngoại thấy đúng cảnh ấy nên ghi vội vào sổ tay luôn.",
        status: "VISIBLE",
      },
    });

    await prisma.comment.create({
      data: {
        workId: pub1.id,
        authorId: giabao.id,
        type: "QUESTION",
        content: "Mình muốn hỏi tác giả: Minh Anh thường ghi chép quan sát ngay lúc đi ngoài đường hay tối về mới nhớ lại để viết thành tản văn?",
        status: "VISIBLE",
      },
    });

    await prisma.comment.create({
      data: {
        workId: pub2.id,
        authorId: minhanh.id,
        type: "IMPRESSION",
        content: "Điều mình ấn tượng nhất ở bài thơ là nhịp lục bát rất nhẹ nhàng, đặc biệt câu \"Trang vở mở nắng ươm hồng\" nghe ấm áp lắm!",
        status: "VISIBLE",
      },
    });

    await prisma.comment.create({
      data: {
        workId: pub3.id,
        authorId: cohuong.id,
        type: "PERSPECTIVE",
        content: "Theo góc nhìn của cô, điểm sáng nhất trong bài là cách Gia Bảo không cực đoan bài xích công nghệ mà đề xuất cân bằng để đọc sâu hơn.",
        status: "VISIBLE",
      },
    });

    // Achievements for seeded students
    await prisma.userAchievement.createMany({
      data: [
        { userId: minhanh.id, achievementId: achMap["FIRST_DRAFT"] },
        { userId: minhanh.id, achievementId: achMap["FIRST_SUBMIT"] },
        { userId: minhanh.id, achievementId: achMap["FIRST_PUBLISH"] },
        { userId: minhanh.id, achievementId: achMap["FIRST_COMMENT"] },
        { userId: minhanh.id, achievementId: achMap["CHALLENGER"] },
        { userId: giabao.id, achievementId: achMap["FIRST_PUBLISH"] },
        { userId: giabao.id, achievementId: achMap["FIRST_COMMENT"] },
        { userId: khanhlinh.id, achievementId: achMap["FIRST_PUBLISH"] },
        { userId: khanhlinh.id, achievementId: achMap["CHALLENGER"] },
        { userId: ducanh.id, achievementId: achMap["FIRST_PUBLISH"] },
      ],
    });

    // Notifications
    await prisma.notification.createMany({
      data: [
        {
          userId: minhanh.id,
          type: "SUBMISSION_APPROVED",
          title: "Tác phẩm đã được duyệt!",
          message: "Cô Trần Thu Hương đã duyệt và công bố tác phẩm \"Chiều tháng Mười bên hiên nhà ngoại\" trên Diễn đàn đọc.",
          link: `/forum/${pub1.id}`,
          isRead: true,
        },
        {
          userId: minhanh.id,
          type: "SUBMISSION_REVISION",
          title: "Giáo viên góp ý chỉnh sửa",
          message: "Bài \"Đêm làm báo tường của tổ ba\" có nhận xét mới từ cô Hương. Hãy xem và hoàn thiện nhé!",
          link: "/studio",
          isRead: false,
        },
        {
          userId: minhanh.id,
          type: "NEW_QUESTION",
          title: "Bạn đọc đặt câu hỏi cho bạn",
          message: "Trần Gia Bảo đã đặt một câu hỏi dưới tác phẩm \"Chiều tháng Mười bên hiên nhà ngoại\".",
          link: `/forum/${pub1.id}`,
          isRead: false,
        },
        {
          userId: cohuong.id,
          type: "NEW_SUBMISSION",
          title: "Có bài sáng tác mới chờ duyệt",
          message: "Trần Gia Bảo vừa gửi tác phẩm \"Thư gửi Hoài Văn Hầu từ thế kỉ XXI\".",
          link: "/teacher/submissions",
          isRead: false,
        },
      ],
    });

    // Activities
    await prisma.activity.createMany({
      data: [
        { userId: minhanh.id, type: "PUBLISH", message: "đã công bố tản văn \"Chiều tháng Mười bên hiên nhà ngoại\"", link: `/forum/${pub1.id}` },
        { userId: khanhlinh.id, type: "COMMENT", message: "đã gửi phản hồi tích cực cho tác phẩm của Phạm Minh Anh", link: `/forum/${pub1.id}` },
        { userId: ducanh.id, type: "PUBLISH", message: "đã công bố truyện ngắn \"Ông Giuốc-đanh ở bàn thứ ba\"", link: `/forum` },
        { userId: giabao.id, type: "SUBMIT", message: "đã gửi bài sáng tác mới cho giáo viên duyệt", link: `/studio` },
      ],
    });

    // Moderation Log sample
    await prisma.moderationLog.createMany({
      data: [
        { actorId: cohuong.id, action: "APPROVE_SUBMISSION", targetType: "SUBMISSION", targetId: sub1.id, note: "Đánh dấu tác phẩm nổi bật tuần này." },
        { actorId: thayminh.id, action: "APPROVE_SUBMISSION", targetType: "SUBMISSION", targetId: sub3.id, note: "Lập luận sắc sảo, phù hợp làm tư liệu tham khảo." },
        { actorId: admin.id, action: "INIT_SYSTEM", targetType: "SYSTEM", targetId: "litvibe", note: "Khởi tạo năm học 2025-2026 trên nền tảng LitVibe." },
      ],
    });
  }

  // 13. Extra Grade 8 learning categories & materials (HK2 expansion – original summaries)
  const extraCategories = [
    { slug: "bai-6-chan-dung-cuoc-song", name: "Bài 6: Chân dung cuộc sống", kind: "UNIT", description: "Truyện hiện đại khắc họa vẻ đẹp con người lao động và lòng nhân ái.", order: 7 },
    { slug: "bai-7-tin-yeu-va-uoc-vong", name: "Bài 7: Tin yêu và ước vọng", kind: "UNIT", description: "Thơ tự do và truyện ngắn ca ngợi tình đồng đội, lí tưởng tuổi trẻ.", order: 8 },
  ];
  for (const c of extraCategories) {
    const rec = await prisma.learningCategory.upsert({ where: { slug: c.slug }, update: c, create: c });
    cats[c.slug] = rec.id;
  }

  const refKey3 = "materials/2026/12/phieu-huong-dan-phan-tich-nhan-vat-truyen.txt";
  const refSize3 = await writeSampleMaterialFile(
    refKey3,
    `LITVIBE – PHIẾU HƯỚNG DẪN ĐỌC HIỂU TRUYỆN NGẮN LỚP 8
CHUYÊN ĐỀ: PHÂN TÍCH CHÂN DUNG NHÂN VẬT
=====================================================

1. QUAN SÁT 4 PHƯƠNG DIỆN CỦA NHÂN VẬT
- Hoàn cảnh sống và công việc hàng ngày của nhân vật.
- Ngoại hình, cử chỉ, thói quen nhỏ nhưng giàu ý nghĩa.
- Lời đối thoại và diễn biến nội tâm trước tình huống thử thách.
- Cách các nhân vật khác nhìn nhận, cảm nhận về nhân vật chính.

2. KHUNG TRÌNH BÀY ĐOẠN PHÂN TÍCH NHÂN VẬT
- Câu chủ đề: Gọi tên nhân vật và 2 phẩm chất tiêu biểu nhất.
- Phân tích chi tiết: Chọn 2 dẫn chứng tiêu biểu trong truyện, giải thích ý nghĩa nghệ thuật của từng chi tiết.
- Liên hệ bản thân: Nhân vật gợi cho em suy nghĩ gì về cách sống của học sinh hôm nay?
`,
  );

  const extraMaterials = [
    {
      slug: "video-quang-trung-dai-pha-quan-thanh",
      title: "Video bài giảng: Hình tượng người anh hùng áo vải trong truyện lịch sử",
      summary: "Phân tích nghệ thuật trần thuật tiểu thuyết chương hồi và vẻ đẹp trí tuệ, quyết đoán trong chiến công mùa xuân 1789.",
      type: "VIDEO",
      genre: "Truyện lịch sử",
      workAuthor: "Ngô gia văn phái",
      categorySlug: "bai-1-cau-chuyen-cua-lich-su",
      videoUrl: "https://www.youtube.com/watch?v=00WX3GIZ2zs",
      durationMinutes: 20,
      content: `## Trọng tâm cần nắm sau khi xem bài giảng
- Nhận diện đặc điểm của tiểu thuyết chương hồi: lối kể theo trình tự thời gian, nhịp độ khẩn trương, giàu kịch tính.
- Phân tích các phẩm chất nổi bật của vị chỉ huy: tầm nhìn chiến lược, hành động thần tốc, thấu hiểu lòng quân và biết dùng người.
- Rút ra cách lập bảng so sánh hai tuyến nhân vật đối lập khi làm bài đọc hiểu.`,
    },
    {
      slug: "video-lang-le-sa-pa-chan-dung-cuoc-song",
      title: "Video bài giảng: Vẻ đẹp lao động thầm lặng giữa núi rừng Sa Pa",
      summary: "Khám phá cốt truyện giàu chất thơ và chân dung những con người cống hiến âm thầm cho cộng đồng.",
      type: "VIDEO",
      genre: "Truyện ngắn",
      workAuthor: "Nguyễn Thành Long",
      categorySlug: "bai-6-chan-dung-cuoc-song",
      videoUrl: "https://www.youtube.com/watch?v=iKCmcmAuy_E",
      durationMinutes: 24,
      content: `## Gợi ý ghi chép khi theo dõi bài giảng
- Quan sát cách tác giả xây dựng điểm nhìn trần thuật qua ánh mắt của người họa sĩ giàu trải nghiệm.
- Tìm hiểu sự kết hợp giữa tự sự, miêu tả thiên nhiên vùng cao và suy tư trữ tình.
- Liên hệ với những con người bình dị, tận tụy xung quanh cuộc sống của chính em.`,
    },
    {
      slug: "video-nhung-ngoi-sao-xa-xoi-tuoi-tre",
      title: "Video bài giảng: Tâm hồn trong sáng và lòng dũng cảm tuổi trẻ Trường Sơn",
      summary: "Tìm hiểu nghệ thuật miêu tả tâm lí nhân vật qua ngôi kể thứ nhất và vẻ đẹp tình đồng đội.",
      type: "VIDEO",
      genre: "Truyện ngắn",
      workAuthor: "Lê Minh Khuê",
      categorySlug: "bai-7-tin-yeu-va-uoc-vong",
      videoUrl: "https://www.youtube.com/watch?v=vDZVMZ5vKKM",
      durationMinutes: 22,
      content: `## Kiến thức trọng tâm
- Vai trò của ngôi kể thứ nhất trong việc tạo giọng điệu trẻ trung, chân thực và giàu cảm xúc.
- Sự hòa quyện giữa nét hồn nhiên, yêu đời với bản lĩnh kiên cường trước gian nguy.
- Cách chọn chi tiết tâm lí đắt giá để làm dẫn chứng cho bài văn cảm nhận.`,
    },
    {
      slug: "tai-lieu-phan-tich-nhan-vat-truyen-ngan",
      title: "Tài liệu tham khảo: Phiếu hướng dẫn phân tích nhân vật truyện ngắn lớp 8",
      summary: "Sơ đồ 4 phương diện quan sát nhân vật và khung viết đoạn văn cảm nhận mạch lạc, có thể tải về in ôn tập.",
      type: "REFERENCE",
      genre: "Truyện ngắn",
      workAuthor: "Tổ Ngữ văn LitVibe",
      categorySlug: "bai-6-chan-dung-cuoc-song",
      fileKey: refKey3,
      fileName: "Phieu-huong-dan-phan-tich-nhan-vat-8.txt",
      fileSize: refSize3,
      durationMinutes: 10,
      content: `## Hướng dẫn sử dụng phiếu học tập
Tài liệu hỗ trợ học sinh lớp 8 tự lập dàn ý khi phân tích bất kỳ nhân vật truyện ngắn hiện đại hoặc truyện lịch sử nào. Nhấn **Tải tài liệu** ở phía trên để lưu về máy.`,
    },
  ];

  for (const m of extraMaterials) {
    const categoryId = cats[m.categorySlug];
    const searchText = buildSearchText(m.title, m.summary, m.workAuthor, m.genre, m.content);
    await prisma.learningMaterial.upsert({
      where: { slug: m.slug },
      update: { searchText, videoUrl: m.videoUrl ?? null, fileKey: m.fileKey ?? null, fileName: m.fileName ?? null, fileSize: m.fileSize ?? null },
      create: {
        slug: m.slug,
        title: m.title,
        summary: m.summary,
        content: m.content,
        type: m.type,
        genre: m.genre,
        workAuthor: m.workAuthor,
        categoryId,
        videoUrl: m.videoUrl ?? null,
        fileKey: m.fileKey ?? null,
        fileName: m.fileName ?? null,
        fileSize: m.fileSize ?? null,
        durationMinutes: m.durationMinutes,
        status: "PUBLISHED",
        searchText,
        viewCount: 30,
        createdById: cohuong.id,
      },
    });
  }

  // 14. Sample Study Outlines & Guided Prep Submissions (AI Form + Privacy + Peer Review + Class Sharing)
  if ((await prisma.studyOutline.count()) === 0) {
    const outlineFileKey = "outlines/2026/12/de-cuong-soan-bai-thu-dieu-8a1.txt";
    const outlineRaw = `ĐỀ CƯƠNG SOẠN BÀI NGỮ VĂN 8
Tiết 16 – Bài 2: Vẻ đẹp cổ điển (Đọc hiểu thơ Đường luật)

I. Tìm hiểu chung
Câu 1: Nêu thông tin cơ bản về tác giả, xuất xứ và thể thơ của bài học.
Câu 2: Bài thơ thất ngôn bát cú Đường luật có bố cục truyền thống gồm mấy phần?
A. 2 phần (Mở – Kết)
B. 3 phần (Mở – Thân – Kết)
C. 4 phần (Đề – Thực – Luận – Kết)
D. 5 phần

II. Khám phá nội dung & nghệ thuật
Câu 3: Chỉ ra 2 hình ảnh hoặc từ láy giàu sức gợi tả bức tranh thiên nhiên mùa thu làng quê trong văn bản.
Câu 4: Em cảm nhận được tâm trạng gì của nhà thơ qua không gian tĩnh lặng ở hai câu kết?

III. Kết nối sáng tạo
Câu 5: Nếu được đặt một câu hỏi trao đổi cùng thầy/cô và cả lớp trong tiết học tới, em sẽ hỏi điều gì?`;
    await writeSampleMaterialFile(outlineFileKey, outlineRaw);

    const qList1 = [
      { id: "q1", section: "I. Tìm hiểu chung", prompt: "Nêu thông tin cơ bản về tác giả, xuất xứ và thể thơ của bài học.", type: "SHORT_TEXT", hint: "Ghi ngắn gọn tên tác giả, giai đoạn sáng tác và thể thơ.", required: true },
      { id: "q2", section: "I. Tìm hiểu chung", prompt: "Bài thơ thất ngôn bát cú Đường luật có bố cục truyền thống gồm mấy phần?", type: "MULTIPLE_CHOICE", options: ["2 phần (Mở – Kết)", "3 phần (Mở – Thân – Kết)", "4 phần (Đề – Thực – Luận – Kết)", "5 phần"], hint: "Chọn đáp án chính xác nhất.", required: true },
      { id: "q3", section: "II. Khám phá nội dung & nghệ thuật", prompt: "Chỉ ra 2 hình ảnh hoặc từ láy giàu sức gợi tả bức tranh thiên nhiên mùa thu làng quê trong văn bản.", type: "LONG_TEXT", hint: "Nêu từ ngữ/hình ảnh và giải thích ngắn gọn tác dụng gợi tả.", required: true },
      { id: "q4", section: "II. Khám phá nội dung & nghệ thuật", prompt: "Em cảm nhận được tâm trạng gì của nhà thơ qua không gian tĩnh lặng ở hai câu kết?", type: "LONG_TEXT", hint: "Liên hệ giữa cảnh vật yên ắng và nỗi niềm ưu thời mẫn thế của tác giả.", required: true },
      { id: "q5", section: "III. Kết nối sáng tạo", prompt: "Nếu được đặt một câu hỏi trao đổi cùng thầy/cô và cả lớp trong tiết học tới, em sẽ hỏi điều gì?", type: "LONG_TEXT", hint: "Ghi 1 thắc mắc thú vị của riêng em.", required: false },
    ];

    const outline1 = await prisma.studyOutline.create({
      data: {
        title: "Đề cương soạn bài: Vẻ đẹp cổ điển – Thơ Đường luật",
        lessonPeriod: "Tiết 16 – Bài 2: Vẻ đẹp cổ điển",
        description: "Chuẩn bị trước các câu hỏi đọc hiểu trọng tâm để thảo luận trên lớp cùng cô Trần Thu Hương.",
        sourceFileKey: outlineFileKey,
        sourceFileName: "De-cuong-soan-bai-Tho-Duong-luat-8A1.txt",
        rawText: outlineRaw,
        questions: JSON.stringify(qList1),
        classId: class8A1.id,
        assignedTeacherId: cohuong.id,
        createdById: cohuong.id,
        dueDate: new Date(Date.now() + 86400_000 * 3),
        status: "OPEN",
      },
    });

    // Submission #1: Minh Anh — REVIEWED & CLASS_SHARED for 8A1 (so all 8A1 students can view, 8A2 cannot!)
    const prepSub1 = await prisma.prepSubmission.create({
      data: {
        outlineId: outline1.id,
        studentId: minhanh.id,
        status: "REVIEWED",
        visibility: "CLASS_SHARED",
        allowClassReview: true,
        teacherRating: "Xuất sắc",
        teacherFeedback: "Minh Anh chuẩn bị bài rất kĩ, nắm chắc đặc điểm thi luật và phân tích từ láy giàu cảm xúc. Cô chia sẻ bài soạn này để cả lớp 8A1 cùng tham khảo trước tiết học nhé!",
        questionNotes: JSON.stringify({ q3: "Phân tích từ láy rất tinh tế!" }),
        reviewedById: cohuong.id,
        submittedAt: new Date(Date.now() - 86400_000 * 2),
        reviewedAt: new Date(Date.now() - 86400_000 * 1),
        answers: JSON.stringify({
          q1: "Tác giả Nguyễn Khuyến (1835–1909), sáng tác sau khi cáo quan về ở ẩn tại quê nhà; thể thơ thất ngôn bát cú Đường luật bằng chữ Nôm.",
          q2: "4 phần (Đề – Thực – Luận – Kết)",
          q3: "Em ấn tượng với hai từ láy \"lạnh lẽo\" và \"tẻo teo\" vì vừa gợi khí thu se lạnh vừa mở ra cảm giác thanh vắng, nhỏ bé của chiếc thuyền câu giữa ao thu trong veo.",
          q4: "Qua không gian tĩnh lặng chỉ nghe khẽ một tiếng động nhỏ dưới chân bèo, em cảm nhận được tâm thế trầm tư, nỗi cô đơn sâu lắng và tấm lòng yêu quê hương kín đáo của nhà thơ.",
          q5: "Em muốn hỏi thêm: vì sao tác giả lại chọn gieo toàn bộ một vần hẹp xuyên suốt cả bài thơ?",
        }),
      },
    });

    // Submission #2: Gia Bảo — SUBMITTED & PRIVATE, with Minh Anh explicitly granted peer-review permission by Cô Hương!
    const prepSub2 = await prisma.prepSubmission.create({
      data: {
        outlineId: outline1.id,
        studentId: giabao.id,
        status: "SUBMITTED",
        visibility: "PRIVATE",
        allowClassReview: false,
        submittedAt: new Date(Date.now() - 3600_000 * 4),
        answers: JSON.stringify({
          q1: "Nguyễn Khuyến, bài thơ viết bằng chữ Nôm theo thể thất ngôn bát cú Đường luật thuộc chùm thơ thu nổi tiếng.",
          q2: "4 phần (Đề – Thực – Luận – Kết)",
          q3: "Hai chi tiết nổi bật là làn sóng biếc hơi gợn nhẹ và chiếc lá vàng khẽ bay trước gió – tạo nên chuyển động rất êm dịu cho bức tranh thu.",
          q4: "Tư thế ngồi tựa gối ôm cần cho thấy tác giả đi câu không hẳn để bắt cá mà để thả lòng suy ngẫm về thời thế và quê hương.",
          q5: "Nếu so sánh sắc thu Bắc Bộ trong bài này với mùa thu ngày nay thì điểm nào vẫn còn nguyên vẹn?",
        }),
      },
    });

    // Teacher Cô Hương grants Minh Anh individual peer-review permission on Gia Bảo's PRIVATE submission!
    await prisma.prepPeerPermission.create({
      data: {
        submissionId: prepSub2.id,
        reviewerId: minhanh.id,
        grantedById: cohuong.id,
        canReview: true,
      },
    });

    await prisma.notification.createMany({
      data: [
        {
          userId: cohuong.id,
          type: "NEW_SUBMISSION",
          title: "Học sinh đã nộp bài soạn theo đề cương",
          message: `Trần Gia Bảo (Lớp 8A1) vừa nộp bài soạn "${outline1.title}" · Tiết 16.`,
          link: `/teacher/prep/${outline1.id}/${prepSub2.id}`,
          isRead: false,
        },
        {
          userId: minhanh.id,
          type: "SYSTEM",
          title: "Bạn được phân quyền đánh giá bài soạn",
          message: `Cô Trần Thu Hương đã cấp quyền cho bạn xem và nhận xét bài soạn "${outline1.title}" của Trần Gia Bảo.`,
          link: `/prep/submissions/${prepSub2.id}`,
          isRead: false,
        },
      ],
    });
    void prepSub1;
  }

  // 13. Starter Class Group Chat messages (idempotent)
  const existingChatCount = await prisma.classChatMessage.count({ where: { classId: class8A1.id } });
  if (existingChatCount === 0) {
    const welcomeMsg = await prisma.classChatMessage.create({
      data: {
        classId: class8A1.id,
        senderId: cohuong.id,
        content:
          "Chào cả lớp 8A1! Đây là phòng thảo luận chung của lớp mình trên LitVibe. Các em có thể trao đổi bài học, hỏi đáp khi soạn đề cương và chia sẻ cảm hứng sáng tác cùng cô và các bạn nhé!",
        isPinned: true,
        createdAt: new Date(Date.now() - 3600_000 * 6),
      },
    });
    const studentReply = await prisma.classChatMessage.create({
      data: {
        classId: class8A1.id,
        senderId: minhanh.id,
        replyToId: welcomeMsg.id,
        content: "Dạ em chào cô và các bạn ạ! Em vừa hoàn thành xong phần đề cương bài Thu điếu rồi, có bạn nào muốn cùng trao đổi câu hỏi phân tích nghệ thuật tả cảnh ngụ tình không?",
        createdAt: new Date(Date.now() - 3600_000 * 4),
      },
    });
    await prisma.classChatMessage.create({
      data: {
        classId: class8A1.id,
        senderId: giabao.id,
        replyToId: studentReply.id,
        content: "Mình đang làm tới câu 4 đây Minh Anh ơi, lát mình đọc lại phần ghi chú trong Kho học liệu rồi thảo luận thêm nhé!",
        createdAt: new Date(Date.now() - 3600_000 * 2),
      },
    });
  }

  // Starter reactions on the pinned welcome message (idempotent)
  const existingChatReactionCount = await prisma.classChatReaction.count();
  if (existingChatReactionCount === 0) {
    const pinnedWelcome = await prisma.classChatMessage.findFirst({
      where: { classId: class8A1.id, isPinned: true, isDeleted: false },
      orderBy: { createdAt: "asc" },
    });
    if (pinnedWelcome) {
      await prisma.classChatReaction.createMany({
        data: [
          { messageId: pinnedWelcome.id, userId: minhanh.id, emoji: "❤️" },
          { messageId: pinnedWelcome.id, userId: giabao.id, emoji: "❤️" },
          { messageId: pinnedWelcome.id, userId: minhanh.id, emoji: "👍" },
        ],
      });
    }
  }

  console.log("✅ Khởi tạo dữ liệu mẫu LitVibe hoàn tất!");
  console.log("   Tài khoản mặc định (mật khẩu: LitVibe@2026): admin | cohuong | thayminh | minhanh | giabao | khanhlinh | ducanh");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
