// Domain constants & labels (single source of truth for enum-like string fields)

export const ROLES = ["ADMIN", "TEACHER", "STUDENT"] as const;
export type RoleKey = (typeof ROLES)[number];
export const ROLE_LABELS: Record<RoleKey, string> = {
  ADMIN: "Quản trị viên",
  TEACHER: "Giáo viên",
  STUDENT: "Học sinh",
};

export const MATERIAL_TYPES = ["LESSON", "VIDEO", "LITERARY_WORK", "REFERENCE", "EXERCISE"] as const;
export type MaterialType = (typeof MATERIAL_TYPES)[number];
export const MATERIAL_TYPE_LABELS: Record<MaterialType, string> = {
  LESSON: "Bài học",
  VIDEO: "Video bài giảng",
  LITERARY_WORK: "Tác phẩm văn học",
  REFERENCE: "Tài liệu tham khảo",
  EXERCISE: "Luyện tập & kiểm tra",
};

export const LITERARY_GENRES = [
  "Truyện lịch sử",
  "Thơ Đường luật",
  "Thơ trào phúng",
  "Thơ tự do",
  "Hài kịch",
  "Truyện ngắn",
  "Văn bản nghị luận",
  "Văn bản thông tin",
  "Tùy bút - Tản văn",
] as const;

export const SUBMISSION_GENRES = [
  "NGHI_LUAN",
  "TU_SU",
  "BIEU_CAM",
  "THO",
  "TRUYEN_NGAN",
  "TAN_VAN",
  "CAM_NHAN",
  "VIDEO_DIEN_CAM",
  "PODCAST",
  "TRANH_MINH_HOA",
] as const;
export type SubmissionGenre = (typeof SUBMISSION_GENRES)[number];
export const GENRE_INFO: Record<SubmissionGenre, { label: string; hint: string; media?: "VIDEO" | "AUDIO" | "IMAGE" }> = {
  NGHI_LUAN: { label: "Văn bản nghị luận", hint: "Trình bày quan điểm, lí lẽ và bằng chứng thuyết phục." },
  TU_SU: { label: "Bài văn tự sự", hint: "Kể lại một câu chuyện, trải nghiệm đáng nhớ." },
  BIEU_CAM: { label: "Bài văn biểu cảm", hint: "Bày tỏ cảm xúc, suy nghĩ trước con người, sự vật." },
  THO: { label: "Thơ", hint: "Sáng tác thơ tự do, lục bát, bốn chữ, năm chữ..." },
  TRUYEN_NGAN: { label: "Truyện ngắn", hint: "Xây dựng nhân vật, tình huống và thông điệp." },
  TAN_VAN: { label: "Tản văn", hint: "Ghi lại những rung động tinh tế của đời sống." },
  CAM_NHAN: { label: "Cảm nhận tác phẩm", hint: "Chia sẻ cảm nhận về một tác phẩm đã đọc." },
  VIDEO_DIEN_CAM: { label: "Video đọc diễn cảm", hint: "Thể hiện giọng đọc diễn cảm một văn bản.", media: "VIDEO" },
  PODCAST: { label: "Podcast văn học", hint: "Trò chuyện, bình luận văn học bằng âm thanh.", media: "AUDIO" },
  TRANH_MINH_HOA: { label: "Tranh minh họa", hint: "Minh họa một tác phẩm, nhân vật hay khoảnh khắc.", media: "IMAGE" },
};
export function genreLabel(g: string) {
  return GENRE_INFO[g as SubmissionGenre]?.label ?? g;
}

export const SUBMISSION_STATUSES = ["DRAFT", "PENDING", "APPROVED", "REVISION", "REJECTED"] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];
export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  DRAFT: "Bản nháp",
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REVISION: "Yêu cầu chỉnh sửa",
  REJECTED: "Từ chối",
};
/** Statuses in which the author may edit the submission */
export const EDITABLE_STATUSES: SubmissionStatus[] = ["DRAFT", "REVISION", "REJECTED"];

export const COMMENT_TYPES = ["IMPRESSION", "DETAIL", "PERSPECTIVE", "QUESTION", "SUGGESTION", "GENERAL"] as const;
export type CommentType = (typeof COMMENT_TYPES)[number];
export const COMMENT_TYPE_INFO: Record<CommentType, { label: string; starter: string; color: string }> = {
  IMPRESSION: { label: "Điều mình ấn tượng nhất", starter: "Điều mình ấn tượng nhất ở tác phẩm là ", color: "#F2A65A" },
  DETAIL: { label: "Chi tiết mình yêu thích", starter: "Mình rất thích chi tiết ", color: "#E07A5F" },
  PERSPECTIVE: { label: "Góc nhìn của mình", starter: "Theo góc nhìn của mình, ", color: "#3D7EA6" },
  QUESTION: { label: "Câu hỏi cho tác giả", starter: "Mình muốn hỏi tác giả: ", color: "#7B5EA7" },
  SUGGESTION: { label: "Gợi ý hoàn thiện", starter: "Có lẽ tác phẩm sẽ hay hơn nữa nếu ", color: "#2A9D8F" },
  GENERAL: { label: "Nhận xét", starter: "", color: "#172D4C" },
};

export const REPORT_REASONS = [
  "Ngôn từ thiếu tôn trọng",
  "Nội dung không phù hợp lứa tuổi",
  "Spam hoặc quảng cáo",
  "Sao chép, đạo văn",
  "Bắt nạt, công kích cá nhân",
  "Khác",
] as const;

export const ATTACHMENT_KINDS = ["IMAGE", "VIDEO", "AUDIO", "DOCUMENT"] as const;
export type AttachmentKind = (typeof ATTACHMENT_KINDS)[number];

export const IDEA_COLORS = ["cream", "orange", "navy", "sage", "rose"] as const;

export const NOTIFICATION_TYPES = [
  "SUBMISSION_APPROVED",
  "SUBMISSION_REVISION",
  "SUBMISSION_REJECTED",
  "NEW_SUBMISSION",
  "NEW_COMMENT",
  "NEW_REPLY",
  "NEW_QUESTION",
  "ACHIEVEMENT",
  "SYSTEM",
] as const;

export const DEFAULT_SETTINGS = {
  siteName: "LitVibe",
  schoolName: "Trường THCS LitVibe",
  allowRegistration: "true",
  commentPremoderation: "false",
  bannedWords: "ngu,đần,khùng,điên,câm mồm,cút,mày,tao,đồ ngốc,xấu xí,vô dụng",
  aiEnabled: "true",
  maxImageMB: "5",
  maxVideoMB: "50",
  maxAudioMB: "20",
  maxDocumentMB: "10",
  announcement: "",
};
export type SettingKey = keyof typeof DEFAULT_SETTINGS;

export const ACHIEVEMENTS = [
  { key: "FIRST_DRAFT", name: "Trang viết đầu tiên", description: "Bắt đầu tác phẩm đầu tiên trong Xưởng sáng tác.", icon: "PenLine", color: "#F2A65A" },
  { key: "FIRST_SUBMIT", name: "Can đảm gửi bài", description: "Gửi tác phẩm đầu tiên cho giáo viên.", icon: "Send", color: "#3D7EA6" },
  { key: "FIRST_PUBLISH", name: "Tác giả LitVibe", description: "Có tác phẩm đầu tiên được duyệt và công bố.", icon: "BookOpenCheck", color: "#2A9D8F" },
  { key: "FIVE_PUBLISH", name: "Ngòi bút bền bỉ", description: "Có 5 tác phẩm được công bố.", icon: "Feather", color: "#7B5EA7" },
  { key: "TEN_LIKES", name: "Được yêu mến", description: "Nhận tổng cộng 10 lượt yêu thích.", icon: "Heart", color: "#E07A5F" },
  { key: "FIRST_COMMENT", name: "Người đọc tử tế", description: "Để lại phản hồi đầu tiên cho bạn bè.", icon: "MessageCircleHeart", color: "#F2A65A" },
  { key: "IDEA_COLLECTOR", name: "Nhà sưu tầm ý tưởng", description: "Lưu 5 ý tưởng vào sổ tay.", icon: "Lightbulb", color: "#E9C46A" },
  { key: "STUDIOUS", name: "Chăm chỉ học tập", description: "Hoàn thành 5 học liệu.", icon: "GraduationCap", color: "#172D4C" },
  { key: "CHALLENGER", name: "Chiến binh thử thách", description: "Tham gia một thử thách sáng tác.", icon: "Trophy", color: "#F2A65A" },
] as const;

export type AchievementKey = (typeof ACHIEVEMENTS)[number]["key"];

export const PREP_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Đang soạn (Nháp)",
  SUBMITTED: "Đã nộp – Chờ nhận xét",
  REVIEWED: "Giáo viên đã nhận xét",
};

export const OUTLINE_STATUS_LABELS: Record<string, string> = {
  OPEN: "Đang mở",
  RECALLED: "Đã thu hồi",
  CLOSED: "Đã đóng",
};

export const PREP_VISIBILITY_LABELS: Record<string, string> = {
  PRIVATE: "Riêng tư",
  CLASS_SHARED: "Đã chia sẻ cả lớp",
};

export const PREP_QUESTION_TYPES = ["SHORT_TEXT", "LONG_TEXT", "MULTIPLE_CHOICE"] as const;
export type PrepQuestionType = (typeof PREP_QUESTION_TYPES)[number];
export const PREP_QUESTION_TYPE_LABELS: Record<PrepQuestionType, string> = {
  SHORT_TEXT: "Trả lời ngắn",
  LONG_TEXT: "Tự luận / Soạn chi tiết",
  MULTIPLE_CHOICE: "Trắc nghiệm chọn đáp án",
};

export const PREP_RATINGS = [
  "Xuất sắc",
  "Hoàn thành tốt",
  "Hoàn thành",
  "Cần bổ sung thêm",
] as const;


