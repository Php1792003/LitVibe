import "server-only";
import { randomBytes } from "node:crypto";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import type { PrepQuestionType } from "./constants";

export type PrepQuestion = {
  id: string;
  section: string;
  prompt: string;
  type: PrepQuestionType;
  options?: string[];
  hint?: string;
  required: boolean;
};

export type GeneratedOutlineForm = {
  source: "AI" | "PARSER";
  title: string;
  lessonPeriod: string;
  description: string;
  questions: PrepQuestion[];
};

function makeId(idx: number) {
  return `q_${idx + 1}_${randomBytes(3).toString("hex")}`;
}

/** Extract plain UTF-8 text from .txt/.md, .docx, or .pdf */
export async function extractOutlineText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());

  if (file.type === "text/plain" || name.endsWith(".txt") || name.endsWith(".md")) {
    return buf.toString("utf8").replace(/\r\n/g, "\n").trim();
  }

  if (
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    name.endsWith(".docx")
  ) {
    const res = await mammoth.extractRawText({ buffer: buf });
    return (res.value || "").replace(/\r\n/g, "\n").trim();
  }

  if (file.type === "application/pdf" || name.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: true });
    return String(text || "").replace(/\r\n/g, "\n").trim();
  }

  throw new Error("Định dạng đề cương chưa hỗ trợ trích xuất tự động. Hãy tải tệp .DOCX, .PDF hoặc .TXT.");
}

function inferTypeAndHint(prompt: string): { type: PrepQuestionType; hint: string } {
  const lower = prompt.toLowerCase();
  const isShort =
    /^(tác giả|xuất xứ|thể thơ|thể loại|ngôi kể|phương thức|bố cục|nêu tên|cho biết|xác định|liệt kê|kể tên|tìm\s+\d)/i.test(
      prompt.trim(),
    ) ||
    lower.includes("thể thơ nào") ||
    lower.includes("phương thức biểu đạt") ||
    lower.includes("hoàn cảnh sáng tác") ||
    prompt.length < 55;

  if (lower.includes("phân tích") || lower.includes("cảm nhận") || lower.includes("viết đoạn") || lower.includes("viết bài")) {
    return {
      type: "LONG_TEXT",
      hint: "Trình bày rõ luận điểm, trích dẫn 1–2 chi tiết/từ ngữ đắt giá trong văn bản và nêu suy nghĩ cá nhân.",
    };
  }
  if (lower.includes("so sánh") || lower.includes("nhận xét") || lower.includes("vì sao") || lower.includes("ý nghĩa") || lower.includes("thông điệp")) {
    return {
      type: "LONG_TEXT",
      hint: "Đưa ra ít nhất 2 ý chính ngắn gọn, có lí lẽ và dẫn chứng gắn với nội dung bài học.",
    };
  }
  if (isShort) {
    return {
      type: "SHORT_TEXT",
      hint: "Trả lời ngắn gọn, chính xác các thông tin cốt lõi từ sách giáo khoa và bài đọc.",
    };
  }
  return {
    type: "LONG_TEXT",
    hint: "Đọc kĩ yêu cầu của đề cương và diễn đạt bằng lời văn mạch lạc của riêng em.",
  };
}

/** Deterministic Vietnamese outline parser when AI API key is absent or offline */
function parseOutlineLocally(rawText: string, fileName?: string): GeneratedOutlineForm {
  const lines = rawText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  let title = fileName ? fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ") : "Đề cương soạn bài Ngữ văn 8";
  let lessonPeriod = "";

  // Detect title & period from first few header lines
  for (const line of lines.slice(0, 5)) {
    if (/^(đề cương|phiếu học tập|soạn bài|ôn tập|bài\s+\d)/i.test(line) && line.length <= 130) {
      title = line.replace(/^#+\s*/, "");
      break;
    }
  }
  for (const line of lines.slice(0, 8)) {
    const m = line.match(/(tiết\s*\d+[^,\n]{0,60})/i);
    if (m) {
      lessonPeriod = m[1].trim();
      break;
    }
  }

  let currentSection = "Nội dung trọng tâm";
  const questions: PrepQuestion[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Section heading: "I. ...", "II. ...", "Phần 1: ...", "## ..."
    if (/^(?:[IVX]+\.|PHẦN\s+[IVX\d]+|Phần\s+[IVX\d]+|#{1,3}\s+)/i.test(line)) {
      const cleaned = line.replace(/^#+\s*/, "").trim();
      if (cleaned.length <= 120) {
        currentSection = cleaned;
        continue;
      }
    }

    // Multiple-choice option line attached to the previous question (e.g. "A. ...", "B. ...")
    const optMatch = line.match(/^([A-D])[.)]\s+(.+)$/);
    if (optMatch && questions.length > 0) {
      const last = questions[questions.length - 1];
      if (!last.options) last.options = [];
      last.options.push(optMatch[2].trim());
      if (last.options.length >= 2) {
        last.type = "MULTIPLE_CHOICE";
        last.hint = "Chọn phương án chính xác nhất dựa trên kiến thức văn bản.";
      }
      continue;
    }

    // Inline MCQ options on one line: "A. ...  B. ...  C. ...  D. ..."
    if (questions.length > 0 && /\bA[.)]\s+/.test(line) && /\bB[.)]\s+/.test(line)) {
      const parts = line
        .split(/\s+(?=[A-D][.)]\s+)/)
        .map((p) => p.replace(/^[A-D][.)]\s+/, "").trim())
        .filter(Boolean);
      if (parts.length >= 2) {
        const last = questions[questions.length - 1];
        last.options = parts;
        last.type = "MULTIPLE_CHOICE";
        last.hint = "Chọn phương án chính xác nhất dựa trên kiến thức văn bản.";
        continue;
      }
    }

    // Explicit question: "Câu 1: ...", "Bài 2. ...", "1. ...", "2) ...", "- ...?"
    const qMatch = line.match(/^(?:Câu|Bài|Yêu cầu|Nhiệm vụ)\s*\d*\s*[:.)-]\s*(.+)$/i) || line.match(/^\d+[.)]\s+(.+)$/);
    const bulletQuestion = line.match(/^[-•+]\s+(.+\?)$/) || line.match(/^[-•+]\s+(.{16,})$/);

    const promptText = qMatch?.[1]?.trim() || bulletQuestion?.[1]?.trim();
    if (promptText && promptText.length >= 8) {
      // Skip metadata header lines
      if (/^(trường|lớp|họ và tên|môn|năm học|giáo viên|tiết)/i.test(promptText)) continue;

      let finalPrompt = promptText;
      // Convert bare topic bullet into an explicit student prep question
      if (
        !finalPrompt.endsWith("?") &&
        !/^(hãy|trình bày|phân tích|nêu|xác định|tìm|chỉ ra|so sánh|cảm nhận|viết|giải thích|nhận xét|tóm tắt|kể|lập)/i.test(
          finalPrompt,
        )
      ) {
        finalPrompt = `Trình bày nội dung trọng tâm về: ${finalPrompt}`;
      }
      const { type, hint } = inferTypeAndHint(finalPrompt);
      questions.push({
        id: makeId(questions.length),
        section: currentSection,
        prompt: finalPrompt,
        type,
        hint,
        required: true,
      });
    }
  }

  // Fallback if outline is unstructured prose: split into meaningful study-prep prompts
  if (questions.length === 0) {
    const snippets = rawText
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter((p) => p.length > 20)
      .slice(0, 5);

    if (snippets.length > 0) {
      snippets.forEach((s, idx) => {
        const shortHeading = s.slice(0, 110) + (s.length > 110 ? "…" : "");
        questions.push({
          id: makeId(idx),
          section: "Nội dung chuẩn bị bài",
          prompt: `Đọc phần ${idx + 1} của đề cương ("${shortHeading}") và tóm tắt những ý chính em cần ghi nhớ:`,
          type: "LONG_TEXT",
          hint: "Gạch đầu dòng 2–3 ý quan trọng nhất kèm dẫn chứng từ bài học.",
          required: true,
        });
      });
    } else {
      questions.push(
        {
          id: makeId(0),
          section: "I. Tìm hiểu chung",
          prompt: "Nêu những thông tin chính về tác giả, hoàn cảnh sáng tác và thể loại của văn bản trong đề cương.",
          type: "SHORT_TEXT",
          hint: "Tóm tắt ngắn gọn 3–4 ý cốt lõi.",
          required: true,
        },
        {
          id: makeId(1),
          section: "II. Đọc hiểu trọng tâm",
          prompt: "Phân tích những nội dung và chi tiết nghệ thuật nổi bật nhất của bài học theo đề cương.",
          type: "LONG_TEXT",
          hint: "Nêu rõ luận điểm và dẫn chứng tiêu biểu.",
          required: true,
        },
        {
          id: makeId(2),
          section: "III. Liên hệ & Câu hỏi trao đổi",
          prompt: "Em có cảm nhận hoặc thắc mắc nào muốn trao đổi thêm với thầy/cô và các bạn trên lớp?",
          type: "LONG_TEXT",
          hint: "Ghi lại 1 góc nhìn cá nhân hoặc 1 câu hỏi mở.",
          required: false,
        },
      );
    }
  }

  return {
    source: "PARSER",
    title: title.slice(0, 140),
    lessonPeriod: lessonPeriod.slice(0, 100),
    description: `Form soạn bài tự động tách ${questions.length} câu hỏi từ đề cương để học sinh chuẩn bị trước tiết Ngữ văn.`,
    questions: questions.slice(0, 20),
  };
}

/**
 * Generates an interactive question form from an uploaded study outline.
 * Uses server-side Gemini API if GEMINI_API_KEY is configured and AI is enabled;
 * automatically falls back to our structured Vietnamese outline parser otherwise.
 */
export async function generateFormFromOutline(input: {
  rawText: string;
  fileName?: string;
  allowAi: boolean;
}): Promise<GeneratedOutlineForm> {
  const cleanText = input.rawText.trim().slice(0, 18000);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";

  if (input.allowAi && apiKey && cleanText.length >= 20) {
    try {
      const prompt = `Bạn là trợ lý sư phạm Ngữ văn THCS trên nền tảng LitVibe.
Nhiệm vụ: Đọc nội dung ĐỀ CƯƠNG bên dưới và chuyển hóa thành một FORM TRẢ LỜI CÂU HỎI SOẠN BÀI có cấu trúc rõ ràng cho học sinh lớp 8 tự làm bài (tuyệt đối KHÔNG giải bài thay học sinh, phần "hint" chỉ là gợi ý cách làm ngắn gọn 1 câu).

Quy tắc:
- Giữ sát các câu hỏi/mục kiến thức có trong đề cương, nhóm theo mục "section".
- Nếu trong đề cương có câu trắc nghiệm kèm các phương án A/B/C/D thì đặt type = "MULTIPLE_CHOICE" và điền mảng "options" (chỉ nội dung phương án, bỏ chữ A./B.).
- Nếu là câu hỏi xác định thông tin ngắn (tác giả, thể loại, phương thức biểu đạt...) đặt type = "SHORT_TEXT".
- Nếu là câu phân tích, cảm nhận, viết đoạn, so sánh... đặt type = "LONG_TEXT".
- Tạo từ 3 đến 15 câu hỏi hợp lý.

Trả về DUY NHẤT JSON hợp lệ theo cấu trúc:
{
  "title": "Tiêu đề đề cương ngắn gọn",
  "lessonPeriod": "Tên tiết/bài học nếu có trong đề cương (hoặc chuỗi rỗng)",
  "description": "Mô tả ngắn 1 câu về mục tiêu soạn bài",
  "questions": [
    {
      "section": "Tên phần (VD: I. Đọc hiểu văn bản)",
      "prompt": "Câu hỏi rõ ràng cho học sinh trả lời",
      "type": "SHORT_TEXT | LONG_TEXT | MULTIPLE_CHOICE",
      "options": ["chỉ có khi là MULTIPLE_CHOICE"],
      "hint": "Gợi ý định hướng tư duy ngắn gọn (không viết đáp án)",
      "required": true
    }
  ]
}

NỘI DUNG ĐỀ CƯƠNG:
"""
${cleanText}
"""`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
          }),
          signal: AbortSignal.timeout(18000),
        },
      );

      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text);
          if (Array.isArray(parsed?.questions) && parsed.questions.length > 0) {
            const questions: PrepQuestion[] = parsed.questions.slice(0, 20).map(
              (
                q: {
                  section?: string;
                  prompt?: string;
                  type?: string;
                  options?: unknown[];
                  hint?: string;
                  required?: boolean;
                },
                idx: number,
              ) => {
                const rawType = String(q.type || "LONG_TEXT");
                const type: PrepQuestionType =
                  rawType === "SHORT_TEXT" || rawType === "MULTIPLE_CHOICE" ? rawType : "LONG_TEXT";
                const opts =
                  type === "MULTIPLE_CHOICE" && Array.isArray(q.options)
                    ? q.options.map(String).filter(Boolean).slice(0, 6)
                    : undefined;
                return {
                  id: makeId(idx),
                  section: String(q.section || "Nội dung soạn bài").slice(0, 100),
                  prompt: String(q.prompt || "").trim().slice(0, 600),
                  type: type === "MULTIPLE_CHOICE" && (!opts || opts.length < 2) ? "SHORT_TEXT" : type,
                  options: opts && opts.length >= 2 ? opts : undefined,
                  hint: q.hint ? String(q.hint).slice(0, 260) : undefined,
                  required: q.required !== false,
                };
              },
            );
            const valid = questions.filter((q) => q.prompt.length >= 4);
            if (valid.length > 0) {
              return {
                source: "AI",
                title: String(parsed.title || "Đề cương soạn bài Ngữ văn 8").slice(0, 140),
                lessonPeriod: String(parsed.lessonPeriod || "").slice(0, 100),
                description: String(parsed.description || "Form soạn bài sinh tự động bởi AI LitVibe.").slice(0, 300),
                questions: valid,
              };
            }
          }
        }
      }
    } catch {
      // Fall back cleanly to local parser
    }
  }

  return parseOutlineLocally(cleanText, input.fileName);
}
