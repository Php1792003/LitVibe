"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  BookmarkPlus,
  Compass,
  Dice5,
  HelpCircle,
  Lightbulb,
  Loader2,
  PenTool,
  Sparkles,
  Tag,
} from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/form";
import { GENRE_INFO, genreLabel, SUBMISSION_GENRES } from "@/lib/constants";
import type { IdeaSparkResult } from "@/lib/idea-engine";
import { randomPromptAction, saveIdeaAction, sparkIdeaAction } from "@/actions/discover";

type RandomPrompt = { title: string; genre: string; topic: string; hook: string };

export function IdeaWorkbench({
  initialPrompt,
  aiEnabled,
}: {
  initialPrompt: RandomPrompt;
  aiEnabled: boolean;
}) {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [topicError, setTopicError] = useState("");
  const [genre, setGenre] = useState<string>("TAN_VAN");
  const [mood, setMood] = useState("");
  const [spark, setSpark] = useState<IdeaSparkResult | null>(null);
  const [prompt, setPrompt] = useState<RandomPrompt>(initialPrompt);
  const [pendingSpark, startSpark] = useTransition();
  const [pendingSpin, startSpin] = useTransition();
  const [pendingSave, startSave] = useTransition();

  function runSpark(e?: React.FormEvent, override?: { topic: string; genre: string }) {
    e?.preventDefault();
    const t = (override?.topic ?? topic).trim();
    const g = override?.genre ?? genre;
    if (t.length < 2) {
      setTopicError("Nhập chủ đề hoặc từ khóa tối thiểu 2 ký tự (VD: mùa thu, tình bạn, đọc sách...).");
      toast.error("Hãy nhập một chủ đề hoặc từ khóa tối thiểu 2 ký tự.");
      return;
    }
    setTopicError("");
    startSpark(async () => {
      const res = await sparkIdeaAction({ topic: t, genre: g, mood });
      if (!res.ok || !res.result) {
        toast.error(res.error ?? "Không thể gợi ý lúc này.");
        return;
      }
      setSpark(res.result);
    });
  }

  function saveCurrentSpark() {
    if (!spark) return;
    startSave(async () => {
      const fd = new FormData();
      fd.set("title", spark.topicTitle);
      const body = [
        `Góc tiếp cận: ${spark.angle}`,
        "",
        "Câu hỏi khơi gợi:",
        ...spark.questions.map((q) => `- ${q}`),
        "",
        "Gợi ý mở bài:",
        ...spark.openings.map((o) => `- ${o}`),
        "",
        "Hướng triển khai:",
        ...spark.outline.map((s) => `${s.step}: ${s.guide}`),
      ].join("\n");
      fd.set("content", body);
      fd.set("tags", spark.keywords.slice(0, 5).join(", "));
      fd.set("color", "orange");
      fd.set("source", spark.source);
      const res = await saveIdeaAction({ ok: false }, fd);
      if (res.ok) {
        toast.success(res.message ?? "Đã lưu vào Sổ tay ý tưởng!");
        router.refresh();
      } else {
        toast.error(res.message ?? "Không thể lưu ý tưởng.");
      }
    });
  }

  function spinRandom() {
    startSpin(async () => {
      const next = await randomPromptAction(prompt.title);
      setPrompt(next);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.45fr_0.95fr]">
      {/* Guided Idea Spark Frame */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-xl bg-orange-50 text-orange-700">
              <Sparkles className="size-5" />
            </span>
            <div>
              <h2 className="text-xl font-semibold text-navy">Khung gợi mở ý tưởng viết văn</h2>
              <p className="text-xs text-muted">
                {aiEnabled
                  ? "Trợ lý thông minh chỉ khơi gợi tư duy, câu hỏi và dàn ý – không viết thay bài văn."
                  : "Bộ khung khơi mở tư duy sư phạm Ngữ văn 8."}
              </p>
            </div>
          </div>
          <Badge tone="orange">Hỗ trợ tư duy</Badge>
        </div>

        <form onSubmit={runSpark} noValidate className="mt-5 space-y-4">
          <Field label="Chủ đề, tác phẩm hoặc từ khóa gợi cảm hứng" htmlFor="spark-topic" required error={topicError}>
            <Input
              id="spark-topic"
              value={topic}
              aria-invalid={Boolean(topicError)}
              maxLength={160}
              onChange={(e) => {
                setTopic(e.target.value);
                if (topicError) setTopicError("");
              }}
              placeholder="Ví dụ: Buổi chiều mùa thu, Đọc Thu điếu, Tình bạn lớp 8, Văn hóa đọc..."
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Thể loại dự định sáng tác" htmlFor="spark-genre">
              <Select id="spark-genre" value={genre} onChange={(e) => setGenre(e.target.value)}>
                {SUBMISSION_GENRES.map((g) => (
                  <option key={g} value={g}>{GENRE_INFO[g].label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Sắc thái / cảm xúc (tùy chọn)" htmlFor="spark-mood">
              <Input
                id="spark-mood"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                placeholder="VD: trong trẻo, hào hùng, dí dỏm, sâu lắng..."
              />
            </Field>
          </div>
          <div className="space-y-3">
            <Button type="submit" disabled={pendingSpark} className="w-full sm:w-auto">
              {pendingSpark ? <Loader2 className="animate-spin" /> : <Lightbulb />}
              Khơi mở ý tưởng
            </Button>
            <div className="flex flex-wrap items-center gap-1.5">
              {["Mùa thu quanh em", "Nhân vật lịch sử", "Văn hóa đọc lớp 8", "Kỉ niệm lớp học"].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setTopic(preset);
                    runSpark(undefined, { topic: preset, genre });
                  }}
                  className="rounded-full border border-line bg-cream px-3 py-1.5 text-xs font-medium text-navy-700 hover:border-orange hover:bg-orange-50"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>
        </form>

        {spark && (
          <div className="mt-6 space-y-5 border-t border-line pt-6 animate-fade-up">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Badge tone={spark.source === "AI" ? "purple" : "blue"}>
                  {spark.source === "AI" ? "Gợi ý AI LitVibe" : "Khung gợi mở LitVibe"}
                </Badge>
                <h3 className="mt-2 text-2xl font-semibold text-navy">{spark.topicTitle}</h3>
                <p className="mt-1 text-sm italic text-navy-700">{spark.angle}</p>
              </div>
              <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap">
                <Button variant="outline" size="sm" disabled={pendingSave} onClick={saveCurrentSpark} className="w-full sm:w-auto">
                  {pendingSave ? <Loader2 className="animate-spin" /> : <BookmarkPlus />}
                  Lưu vào sổ tay
                </Button>
                <Link
                  href={`/studio/new?genre=${genre}&topic=${encodeURIComponent(topic || spark.topicTitle)}&title=${encodeURIComponent(spark.topicTitle)}`}
                  className={buttonClasses({ variant: "accent", size: "sm", className: "w-full sm:w-auto" })}
                >
                  <PenTool /> Mở Xưởng sáng tác
                </Link>
              </div>
            </div>

            {/* Thinking Questions */}
            <div className="rounded-xl border border-line bg-paper p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-orange-700">
                <HelpCircle className="size-3.5" /> Câu hỏi khơi gợi tư duy
              </p>
              <ul className="mt-2.5 space-y-2 text-sm text-ink">
                {spark.questions.map((q, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-display font-semibold text-orange-600">{i + 1}.</span>
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Opening Suggestions */}
            <div className="grid gap-3 sm:grid-cols-2">
              {spark.openings.map((o, i) => (
                <div key={i} className="rounded-xl border border-line bg-orange-50/50 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-700">Gợi ý mở bài #{i + 1}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-navy">{o}</p>
                </div>
              ))}
            </div>

            {/* Outline Steps */}
            <div>
              <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy">
                <Compass className="size-3.5 text-orange-600" /> Hướng triển khai nội dung
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {spark.outline.map((step, i) => (
                  <div key={i} className="rounded-xl border border-line bg-white p-3.5">
                    <p className="text-sm font-semibold text-navy">{step.step}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{step.guide}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Associative Keywords */}
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy">
                <Tag className="size-3.5 text-orange-600" /> Từ khóa liên tưởng
              </p>
              <div className="flex flex-wrap gap-2">
                {spark.keywords.map((kw) => (
                  <span key={kw} className="rounded-full border border-navy-100 bg-navy-50 px-3 py-1 text-xs font-medium text-navy">
                    #{kw}
                  </span>
                ))}
              </div>
            </div>

            <p className="rounded-lg bg-cream px-3.5 py-2.5 text-xs text-muted">{spark.pedagogicalNote}</p>
          </div>
        )}
      </Card>

      {/* Random Writing Prompt Card */}
      <Card className="flex flex-col justify-between overflow-hidden bg-navy p-6 text-white">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge className="bg-white/15 text-orange">Chủ đề viết ngẫu nhiên</Badge>
            <button
              type="button"
              onClick={spinRandom}
              disabled={pendingSpin}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-white/20 px-3 py-1 text-xs font-medium text-white transition hover:bg-white/15"
            >
              <Dice5 className={`size-4 text-orange ${pendingSpin ? "animate-spin" : ""}`} /> Đổi chủ đề
            </button>
          </div>
          <p className="mt-6 text-xs uppercase tracking-widest text-white/60">
            {genreLabel(prompt.genre)} · {prompt.topic}
          </p>
          <h3 className="mt-2 font-display text-2xl font-semibold leading-snug text-white">{prompt.title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-white/80">{prompt.hook}</p>
        </div>

        <div className="mt-8 space-y-2.5 border-t border-white/15 pt-5">
          <Button
            variant="accent"
            className="w-full"
            onClick={() => {
              setTopic(prompt.title);
              setGenre(prompt.genre);
              runSpark(undefined, { topic: prompt.title, genre: prompt.genre });
            }}
          >
            <Sparkles /> Gợi mở dàn ý cho chủ đề này
          </Button>
          <Link
            href={`/studio/new?genre=${prompt.genre}&topic=${encodeURIComponent(prompt.topic)}&title=${encodeURIComponent(prompt.title)}`}
            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-center text-sm font-medium text-white transition hover:bg-white/20"
          >
            <PenTool className="size-4 shrink-0" /> Viết ngay trong Xưởng sáng tác
          </Link>
        </div>
      </Card>
    </div>
  );
}
