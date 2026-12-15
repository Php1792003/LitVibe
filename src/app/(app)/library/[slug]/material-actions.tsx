"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Bookmark, CheckCircle2, Circle, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toggleBookmarkAction, toggleProgressAction } from "@/actions/library";
import { cn } from "@/lib/utils";

export function MaterialActions({
  materialId,
  initialFavorite,
  initialSaved,
  initialCompleted,
}: {
  materialId: string;
  initialFavorite: boolean;
  initialSaved: boolean;
  initialCompleted: boolean;
}) {
  const [favorite, setFavorite] = useState(initialFavorite);
  const [saved, setSaved] = useState(initialSaved);
  const [completed, setCompleted] = useState(initialCompleted);
  const [pending, start] = useTransition();

  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
      <Button
        variant={completed ? "primary" : "outline"}
        size="sm"
        disabled={pending}
        className="col-span-2 w-full sm:col-span-1 sm:w-auto"
        onClick={() =>
          start(async () => {
            const next = !completed;
            setCompleted(next);
            const res = await toggleProgressAction(materialId, next);
            if (res.ok) toast.success(next ? "Đã đánh dấu hoàn thành học liệu!" : "Đã chuyển về đang học.");
          })
        }
      >
        {completed ? <CheckCircle2 className="text-orange" /> : <Circle />}
        {completed ? "Đã hoàn thành" : "Đánh dấu hoàn thành"}
      </Button>

      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        className={cn("w-full sm:w-auto", favorite && "border-rose/40 bg-rose/5 text-rose hover:bg-rose/10")}
        onClick={() =>
          start(async () => {
            const res = await toggleBookmarkAction(materialId, "FAVORITE");
            if (res.ok) {
              setFavorite(res.active);
              toast.success(res.active ? "Đã thêm vào học liệu yêu thích" : "Đã bỏ yêu thích");
            }
          })
        }
      >
        <Heart className={cn(favorite && "fill-current")} />
        {favorite ? "Đã yêu thích" : "Yêu thích"}
      </Button>

      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        className={cn("w-full sm:w-auto", saved && "border-orange bg-orange-50 text-orange-700 hover:bg-orange-100")}
        onClick={() =>
          start(async () => {
            const res = await toggleBookmarkAction(materialId, "SAVED");
            if (res.ok) {
              setSaved(res.active);
              toast.success(res.active ? "Đã lưu vào kệ học liệu cá nhân" : "Đã bỏ lưu học liệu");
            }
          })
        }
      >
        <Bookmark className={cn(saved && "fill-current")} />
        {saved ? "Đã lưu" : "Lưu học liệu"}
      </Button>
    </div>
  );
}
