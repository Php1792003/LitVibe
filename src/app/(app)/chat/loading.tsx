import { RouteLoadingFallback } from "@/components/ui/navigation-loader";

export default function ChatLoading() {
  return (
    <RouteLoadingFallback
      label="Đang tải phòng thảo luận..."
      sublabel="Đang đồng bộ tin nhắn và thành viên lớp học"
    />
  );
}
