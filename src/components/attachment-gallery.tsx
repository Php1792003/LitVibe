import { Download, FileText, Film, Music } from "lucide-react";
import { formatBytes } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/button";

export type AttachmentView = {
  id: string;
  kind: string;
  fileName: string;
  storageKey: string;
  mimeType: string;
  size: number;
};

export function AttachmentGallery({ attachments }: { attachments: AttachmentView[] }) {
  if (!attachments.length) return null;
  const images = attachments.filter((a) => a.kind === "IMAGE");
  const videos = attachments.filter((a) => a.kind === "VIDEO");
  const audios = attachments.filter((a) => a.kind === "AUDIO");
  const docs = attachments.filter((a) => a.kind === "DOCUMENT");

  return (
    <div className="space-y-4">
      {images.length > 0 && (
        <div className={`grid gap-3 ${images.length === 1 ? "grid-cols-1" : "sm:grid-cols-2"}`}>
          {images.map((img) => (
            <figure key={img.id} className="overflow-hidden rounded-xl border border-line bg-paper">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/files/${img.storageKey}`} alt={img.fileName} className="max-h-[480px] w-full object-contain bg-cream" />
              <figcaption className="flex items-center justify-between px-3.5 py-2 text-xs text-muted">
                <span className="truncate">{img.fileName}</span>
                <span>{formatBytes(img.size)}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {videos.map((v) => (
        <div key={v.id} className="overflow-hidden rounded-xl border border-line bg-navy-900">
          <video controls preload="metadata" className="max-h-[480px] w-full" src={`/api/files/${v.storageKey}`} />
          <div className="flex items-center justify-between bg-navy px-4 py-2 text-xs text-white/80">
            <span className="inline-flex items-center gap-1.5 truncate"><Film className="size-3.5 text-orange" /> {v.fileName}</span>
            <span>{formatBytes(v.size)}</span>
          </div>
        </div>
      ))}

      {audios.map((a) => (
        <div key={a.id} className="rounded-xl border border-line bg-paper p-4">
          <div className="mb-2 flex items-center justify-between text-xs text-muted">
            <span className="inline-flex items-center gap-1.5 font-semibold text-navy">
              <Music className="size-4 text-orange-600" /> {a.fileName}
            </span>
            <span>{formatBytes(a.size)}</span>
          </div>
          <audio controls preload="metadata" className="w-full" src={`/api/files/${a.storageKey}`} />
        </div>
      ))}

      {docs.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {docs.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-paper px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText className="size-5 shrink-0 text-orange-600" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-navy">{d.fileName}</p>
                  <p className="text-xs text-muted">{formatBytes(d.size)}</p>
                </div>
              </div>
              <a href={`/api/files/${d.storageKey}?download=1`} className={buttonClasses({ variant: "outline", size: "sm", className: "shrink-0 whitespace-nowrap" })}>
                <Download /> Tải về
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
