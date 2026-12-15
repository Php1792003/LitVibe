"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  Download,
  FileText,
  Loader2,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  AlertCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ViewerProps = {
  /** URL to fetch file from (e.g. /api/files/outlines/...) */
  fileUrl?: string | null;
  /** Local File object (used in /prep/new preview before saving) */
  localFile?: File | null;
  fileName?: string | null;
  rawText: string;
  className?: string;
  heightClass?: string;
};

function detectKind(fileName?: string | null, localFile?: File | null): "DOCX" | "PDF" | "TEXT" {
  const name = (localFile?.name ?? fileName ?? "").toLowerCase();
  const type = (localFile?.type ?? "").toLowerCase();
  if (name.endsWith(".docx") || type.includes("wordprocessingml")) return "DOCX";
  if (name.endsWith(".pdf") || type === "application/pdf") return "PDF";
  return "TEXT";
}

function FormattedOutlinePaper({ rawText, fileName }: { rawText: string; fileName?: string | null }) {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  return (
    <div className="mx-auto max-w-[720px] rounded-lg border border-line bg-white px-7 py-8 shadow-sm sm:px-10 sm:py-10">
      {fileName && (
        <p className="mb-4 border-b border-line pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          {fileName}
        </p>
      )}
      <div className="space-y-2.5 text-[14.5px] leading-7 text-ink">
        {lines.map((raw, i) => {
          const line = raw.trim();
          if (!line) return <div key={i} className="h-2" />;
          if (/^(?:ĐỀ CƯƠNG|PHIẾU HỌC TẬP|SOẠN BÀI|ÔN TẬP)/i.test(line) && i < 4) {
            return (
              <h2 key={i} className="font-display text-xl font-bold text-navy">
                {line}
              </h2>
            );
          }
          if (/^(?:[IVX]+\.|PHẦN\s+[IVX\d]+|Phần\s+[IVX\d]+)/i.test(line)) {
            return (
              <h3 key={i} className="pt-3 font-sans text-[15.5px] font-bold text-navy">
                {line}
              </h3>
            );
          }
          if (/^(?:Câu|Bài)\s*\d+/i.test(line)) {
            return (
              <p key={i} className="pt-1 font-semibold text-navy">
                {line}
              </p>
            );
          }
          if (/^[A-D][.)]\s+/.test(line)) {
            return (
              <p key={i} className="pl-5 text-ink/90">
                {line}
              </p>
            );
          }
          return (
            <p key={i} className="whitespace-pre-wrap">
              {line}
            </p>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Renders the full uploaded Word (.docx), PDF (.pdf), or text study outline right on the web page.
 * Uses docx-preview to render exact Word layout (tables, formatting, margins, images) with zoom & fullscreen.
 */
export function OutlineDocViewer({
  fileUrl,
  localFile,
  fileName,
  rawText,
  className,
  heightClass = "h-[68vh] lg:h-[calc(100vh-11rem)]",
}: ViewerProps) {
  const kind = detectKind(fileName, localFile);
  const [viewMode, setViewMode] = React.useState<"ORIGINAL" | "TEXT">("ORIGINAL");
  const [zoom, setZoom] = React.useState(0.82);
  const [fullscreen, setFullscreen] = React.useState(false);

  // Use a comfortable default zoom on narrow phone screens
  React.useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setZoom(0.55);
    }
  }, []);
  const [loading, setLoading] = React.useState(kind === "DOCX");
  const [error, setError] = React.useState<string | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = React.useState<string | null>(null);

  const inlineHostRef = React.useRef<HTMLDivElement>(null);
  const modalHostRef = React.useRef<HTMLDivElement>(null);
  const cachedRef = React.useRef<{ source: File | string; buf: ArrayBuffer } | null>(null);

  // Create object URL for local PDF files
  React.useEffect(() => {
    if (kind !== "PDF" || !localFile) {
      setPdfBlobUrl(null);
      return;
    }
    const url = URL.createObjectURL(localFile);
    setPdfBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [kind, localFile]);

  // Load DOCX bytes once and render into the active host container (inline or fullscreen)
  React.useEffect(() => {
    if (kind !== "DOCX" || viewMode !== "ORIGINAL") return;
    if (!localFile && !fileUrl) return;

    let cancelled = false;

    async function renderDocx() {
      const host = fullscreen ? modalHostRef.current : inlineHostRef.current;
      if (!host) return;
      setLoading(true);
      setError(null);

      try {
        const source = localFile ?? fileUrl ?? "";
        let buf = cachedRef.current?.source === source ? cachedRef.current.buf : null;
        if (!buf) {
          if (localFile) {
            buf = await localFile.arrayBuffer();
          } else if (fileUrl) {
            const res = await fetch(fileUrl, { credentials: "same-origin" });
            if (!res.ok) throw new Error("Không thể tải tệp Word đề cương.");
            buf = await res.arrayBuffer();
          }
          if (!buf) throw new Error("Không có dữ liệu tệp Word.");
          cachedRef.current = { source, buf };
        }

        if (cancelled) return;
        const docx = await import("docx-preview");
        if (cancelled) return;

        host.innerHTML = "";
        await docx.renderAsync(buf.slice(0), host, undefined, {
          className: "lv-docx",
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: true,
          ignoreFonts: false,
          breakPages: true,
          useBase64URL: true,
          renderHeaders: true,
          renderFooters: true,
        });
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Không thể hiển thị bản gốc file Word.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    renderDocx();
    return () => {
      cancelled = true;
    };
  }, [kind, viewMode, fileUrl, localFile, fullscreen]);

  // Escape closes fullscreen viewer
  React.useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFullscreen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [fullscreen]);

  const displayName = localFile?.name ?? fileName ?? "Đề cương soạn bài";
  const resolvedPdfUrl = pdfBlobUrl ?? fileUrl ?? null;

  const renderToolbar = (inModal: boolean) => (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-3 py-2 sm:px-4 sm:py-2.5">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy">
          <FileText className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-navy" title={displayName}>
            {displayName}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge tone={kind === "DOCX" ? "blue" : kind === "PDF" ? "orange" : "neutral"} className="px-1.5 py-0 text-[10px]">
              {kind === "DOCX" ? "Word (.docx)" : kind === "PDF" ? "PDF" : "Văn bản đề cương"}
            </Badge>
            {kind === "DOCX" && rawText.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === "ORIGINAL" ? "TEXT" : "ORIGINAL"))}
                className="text-[11px] font-medium text-orange-700 hover:underline"
              >
                {viewMode === "ORIGINAL" ? "Xem dạng chữ gọn" : "Xem nguyên bản Word"}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {kind === "DOCX" && viewMode === "ORIGINAL" && (
          <div className="inline-flex items-center rounded-lg border border-line bg-paper p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
              className="rounded p-1.5 text-navy hover:bg-white sm:p-1"
              title="Thu nhỏ"
            >
              <ZoomOut className="size-3.5" />
            </button>
            <span className="min-w-[38px] text-center text-[11px] font-semibold text-navy">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
              className="rounded p-1.5 text-navy hover:bg-white sm:p-1"
              title="Phóng to"
            >
              <ZoomIn className="size-3.5" />
            </button>
          </div>
        )}

        {fileUrl && (
          <a
            href={`${fileUrl}?download=1`}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-[11.5px] font-medium text-navy hover:bg-cream"
            title="Tải tệp đề cương về máy"
          >
            <Download className="size-3.5" />
            <span className="hidden sm:inline">Tải về</span>
          </a>
        )}

        <button
          type="button"
          onClick={() => setFullscreen(!inModal)}
          className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-white text-navy hover:bg-cream"
          title={inModal ? "Thu nhỏ" : "Mở toàn màn hình"}
        >
          {inModal ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
        </button>
      </div>
    </div>
  );

  const renderBody = (hostRef: React.RefObject<HTMLDivElement | null>, inModal: boolean) => {
    const bodyHeight = inModal ? "flex-1" : heightClass;

    if (kind === "PDF" && viewMode === "ORIGINAL" && resolvedPdfUrl) {
      return (
        <div className={cn("relative w-full bg-[#E8E2D6]", bodyHeight)}>
          <iframe
            src={`${resolvedPdfUrl}#toolbar=1&navpanes=0`}
            title={displayName}
            className="size-full border-0"
          />
        </div>
      );
    }

    if (kind === "DOCX" && viewMode === "ORIGINAL" && (fileUrl || localFile)) {
      return (
        <div className={cn("scrollbar-thin relative overflow-auto bg-[#E8E2D6] p-3 sm:p-4", bodyHeight)}>
          {loading && (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-2 text-sm text-navy">
              <Loader2 className="size-6 animate-spin text-orange-600" />
              <span>Đang hiển thị nguyên bản file Word...</span>
            </div>
          )}
          {error && !loading && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-xs text-navy">
                <AlertCircle className="size-4 shrink-0 text-orange-700" />
                <span>{error} Đang hiển thị nội dung văn bản đã trích xuất bên dưới.</span>
              </div>
              <FormattedOutlinePaper rawText={rawText} fileName={displayName} />
            </div>
          )}
          <div
            className={cn("lv-docx-zoom-stage origin-top-left", (loading || error) && "hidden")}
            style={{ zoom: inModal ? Math.max(zoom, 1) : zoom }}
          >
            <div ref={hostRef} />
          </div>
        </div>
      );
    }

    return (
      <div className={cn("scrollbar-thin overflow-auto bg-[#E8E2D6] p-3 sm:p-5", bodyHeight)}>
        <FormattedOutlinePaper rawText={rawText} fileName={displayName} />
      </div>
    );
  };

  return (
    <>
      <div className={cn("card flex flex-col overflow-hidden", className)}>
        {renderToolbar(false)}
        {!fullscreen ? (
          renderBody(inlineHostRef, false)
        ) : (
          <div className={cn("flex items-center justify-center bg-paper text-xs text-muted", heightClass)}>
            Đang mở chế độ toàn màn hình…
          </div>
        )}
      </div>

      {fullscreen && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-0 z-[80] flex flex-col bg-navy-900/75 p-2 backdrop-blur-sm sm:p-5" role="dialog" aria-modal="true" aria-label={displayName}>
              <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl">
                {renderToolbar(true)}
                {renderBody(modalHostRef, true)}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
