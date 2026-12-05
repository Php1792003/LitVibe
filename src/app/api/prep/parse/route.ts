import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { validateAndSave } from "@/lib/storage";
import { extractOutlineText, generateFormFromOutline } from "@/lib/outline-ai";
import { getSetting, rateLimit } from "@/lib/services";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    if (!rateLimit(`prep-parse:${user.id}`, 15, 10 * 60 * 1000)) {
      return NextResponse.json({ error: "Bạn phân tích đề cương quá nhanh, vui lòng đợi vài phút." }, { status: 429 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const pastedText = String(formData.get("rawText") ?? "").trim();

    let rawText = pastedText;
    let sourceFileKey: string | null = null;
    let sourceFileName: string | null = null;

    if (file instanceof File && file.size > 0) {
      const saved = await validateAndSave(file, "outlines", ["DOCUMENT"]);
      sourceFileKey = saved.storageKey;
      sourceFileName = saved.fileName;
      const extracted = await extractOutlineText(file);
      if (extracted) {
        rawText = pastedText ? `${pastedText}\n\n${extracted}` : extracted;
      }
    }

    if (!rawText || rawText.length < 15) {
      return NextResponse.json(
        { error: "Không đọc được nội dung đề cương (tối thiểu 15 ký tự). Hãy tải tệp .DOCX/.PDF/.TXT có chứa chữ hoặc dán nội dung đề cương." },
        { status: 400 },
      );
    }

    const allowAi = (await getSetting("aiEnabled")) === "true";
    const generated = await generateFormFromOutline({
      rawText,
      fileName: sourceFileName ?? undefined,
      allowAi,
    });

    return NextResponse.json({
      ok: true,
      sourceFileKey,
      sourceFileName,
      rawText,
      ...generated,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể phân tích đề cương.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
