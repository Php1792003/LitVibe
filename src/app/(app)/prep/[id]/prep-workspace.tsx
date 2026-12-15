"use client";

import { useState } from "react";
import { FileText, PenLine } from "lucide-react";
import { OutlineDocViewer } from "@/components/outline-doc-viewer";
import type { PrepQuestion } from "@/lib/outline-ai";
import { cn } from "@/lib/utils";
import { PrepAnswerForm } from "./prep-form";

export function PrepSplitWorkspace({
  outlineId,
  fileUrl,
  fileName,
  rawText,
  questions,
  initialAnswers,
  questionNotes,
  assignedTeacherName,
}: {
  outlineId: string;
  fileUrl: string | null;
  fileName: string | null;
  rawText: string;
  questions: PrepQuestion[];
  initialAnswers: Record<string, string>;
  questionNotes: Record<string, string>;
  assignedTeacherName: string;
}) {
  const [mobileTab, setMobileTab] = useState<"DOC" | "FORM">("DOC");

  return (
    <div className="space-y-4">
      {/* Mobile / Tablet switcher (< lg) */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-white p-1.5 shadow-sm lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("DOC")}
          className={cn(
            "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-center text-xs font-semibold leading-tight transition",
            mobileTab === "DOC" ? "bg-navy text-white shadow-sm" : "text-navy-700 hover:bg-cream",
          )}
        >
          <FileText className="size-4 shrink-0" /> Đề cương gốc
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("FORM")}
          className={cn(
            "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-center text-xs font-semibold leading-tight transition",
            mobileTab === "FORM" ? "bg-navy text-white shadow-sm" : "text-navy-700 hover:bg-cream",
          )}
        >
          <PenLine className="size-4 shrink-0" /> Trả lời ({questions.length} câu)
        </button>
      </div>

      {/* Desktop 2-column split view: Left = Full Word/PDF Outline · Right = Question Answer Form */}
      <div className="grid items-start gap-6 lg:grid-cols-[1.05fr_1fr]">
        {/* LEFT: Full Original Outline Document (Sticky on Desktop) */}
        <div className={cn("lg:sticky lg:top-20", mobileTab !== "DOC" && "hidden lg:block")}>
          <OutlineDocViewer
            fileUrl={fileUrl}
            fileName={fileName}
            rawText={rawText}
            heightClass="h-[72vh] lg:h-[calc(100vh-10.5rem)]"
          />
        </div>

        {/* RIGHT: Interactive Answer Form */}
        <div className={cn(mobileTab !== "FORM" && "hidden lg:block")}>
          <PrepAnswerForm
            outlineId={outlineId}
            questions={questions}
            initialAnswers={initialAnswers}
            questionNotes={questionNotes}
            assignedTeacherName={assignedTeacherName}
          />
        </div>
      </div>
    </div>
  );
}
