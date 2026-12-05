# LitVibe – Chạm vào văn học, đánh thức sáng tạo

Nền tảng văn học số dành cho học sinh lớp 8: học tập Ngữ văn trực quan, khám phá ý tưởng, sáng tác đa thể loại, xây dựng hồ sơ tác giả số và chia sẻ phản hồi tích cực.

## Kiến trúc & Công nghệ

- **Framework:** Next.js 15 (App Router, Server Actions, Route Handlers), React 19, TypeScript
- **UI & Styling:** Tailwind CSS v4, hệ thống component theo phong cách Modern Editorial (`Fraunces` + `Be Vietnam Pro`)
- **Database & ORM:** Prisma ORM – chạy ngay với SQLite (`file:./dev.db`) ở môi trường phát triển và chuyển đổi sang PostgreSQL cho production (`npm run db:use-postgres` + `docker-compose.yml`)
- **Xác thực & Phân quyền (RBAC):** JWT ký HS256 lưu trong HTTP-only cookie (`jose`), mật khẩu băm `bcryptjs`, 3 vai trò `ADMIN` · `TEACHER` · `STUDENT`
- **Lưu trữ tệp an toàn:** Tệp tải lên được kiểm tra định dạng, magic bytes, giới hạn dung lượng và lưu ngoài thư mục `public/`, chỉ phục vụ qua `/api/files/[...key]` có kiểm tra quyền truy cập.

## 4 Phân hệ chính

1. **Kho học liệu số (`/library`)**: Bài học, Video bài giảng, Tác phẩm văn học, Tài liệu tham khảo tải về, Bài luyện tập trắc nghiệm & tự luận, yêu thích, lưu học liệu và theo dõi tiến độ.
2. **Trạm khám phá & Gợi ý ý tưởng (`/discover`)**: Tìm kiếm liên thông tác phẩm/tác giả/chủ đề, khung gợi mở ý tưởng viết văn (câu hỏi tư duy, gợi ý mở bài, hướng triển khai, từ khóa liên tưởng — chỉ gợi ý tư duy, không viết thay), chủ đề ngẫu nhiên, thử thách tuần và Sổ tay ý tưởng cá nhân (`/discover/notebook`).
3. **Xưởng sáng tác & Hồ sơ tác giả số (`/studio`, `/authors/[username]`)**: Trình soạn thảo đa thể loại (10 thể loại từ nghị luận, thơ, truyện ngắn đến video đọc diễn cảm, podcast, tranh minh họa), đính kèm tệp, 5 trạng thái duyệt bài, Author Portfolio và hệ thống huy hiệu.
4. **Diễn đàn đọc & Phản hồi tích cực (`/forum`)**: Không gian trưng bày 100% nội bộ (chỉ hiển thị tác phẩm đã được giáo viên duyệt), tương tác yêu thích, chia sẻ, 5 gợi ý phản hồi tích cực, hỏi đáp lồng nhau với tác giả, tự động lọc từ ngữ nhạy cảm và báo cáo nội dung.

## Cài đặt & Khởi chạy

```bash
npm install
npm run setup     # Tạo bảng database & nạp dữ liệu mẫu Ngữ văn 8
npm run dev       # Chạy tại http://localhost:3000
```

### Tài khoản dùng thử (mật khẩu chung: `LitVibe@2026`)

| Tên đăng nhập | Vai trò | Ghi chú |
|---|---|---|
| `admin` | Quản trị viên | Toàn quyền tài khoản, lớp học, danh mục, cấu hình, nhật ký |
| `cohuong` | Giáo viên | Lớp 8A1 · duyệt bài, quản lý học liệu, kiểm duyệt bình luận |
| `thayminh` | Giáo viên | Lớp 8A2 · thử thách sáng tác, theo dõi tiến độ |
| `minhanh` | Học sinh (8A1) | Có tác phẩm đã duyệt, bài yêu cầu chỉnh sửa, bản nháp & sổ tay |
| `giabao` | Học sinh (8A1) | Có tác phẩm đã duyệt và bài đang chờ duyệt |

Mã tham gia lớp mẫu cho học sinh tự đăng ký: `VAN8A1`, `VAN8A2`.

### Chuyển sang PostgreSQL (Production)

```bash
docker compose up -d
npm run db:use-postgres
# Cập nhật DATABASE_URL trong .env thành postgresql://litvibe:litvibe@localhost:5432/litvibe?schema=public
npm run setup
```
