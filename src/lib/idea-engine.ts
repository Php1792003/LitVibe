import "server-only";
import { genreLabel } from "./constants";
import { pickRandom, shuffle } from "./utils";

export type IdeaSparkResult = {
  source: "AI" | "GENERATOR";
  topicTitle: string;
  angle: string;
  questions: string[];
  openings: string[];
  outline: { step: string; guide: string }[];
  keywords: string[];
  pedagogicalNote: string;
};

export const RANDOM_PROMPTS = [
  {
    title: "Nếu chiếc ghế đá sân trường biết kể chuyện",
    genre: "TU_SU",
    topic: "Học đường",
    hook: "Hãy chọn một buổi sáng đầu tuần hoặc một chiều mưa ở lại muộn — điều gì đã diễn ra bên chiếc ghế đá ấy?",
  },
  {
    title: "Bức thư gửi tác giả Nguyễn Khuyến sau khi đọc Thu điếu",
    genre: "CAM_NHAN",
    topic: "Vẻ đẹp cổ điển",
    hook: "Kể cho cụ nghe mùa thu ở nơi em sống hôm nay giống và khác ao thu làng quê năm xưa thế nào.",
  },
  {
    title: "Một thói quen nhỏ nhưng làm ngày của em đẹp hơn",
    genre: "TAN_VAN",
    topic: "Đời sống thường ngày",
    hook: "Bắt đầu bằng một âm thanh hay mùi hương quen thuộc mỗi sáng trước giờ đi học.",
  },
  {
    title: "Học sinh lớp 8 có nên dành một ngày cuối tuần không dùng màn hình?",
    genre: "NGHI_LUAN",
    topic: "Đời sống số",
    hook: "Đưa ra quan điểm rõ ràng, hai lí lẽ thuyết phục và đối thoại nhẹ nhàng với góc nhìn ngược lại.",
  },
  {
    title: "Khoảnh khắc một nhân vật lịch sử đối mặt với lựa chọn khó khăn",
    genre: "TRUYEN_NGAN",
    topic: "Câu chuyện của lịch sử",
    hook: "Tập trung vào 5 phút căng thẳng nhất: nhân vật nhìn thấy gì, nghe thấy gì và suy nghĩ điều gì?",
  },
  {
    title: "Bốn mùa đi qua khung cửa sổ phòng học 8A",
    genre: "THO",
    topic: "Thơ học đường",
    hook: "Thử viết 4 khổ thơ (bốn chữ hoặc lục bát), mỗi khổ gắn với một gam màu và một âm thanh.",
  },
  {
    title: "Tiếng cười dí dỏm từ một hiểu lầm trong giờ ra chơi",
    genre: "TRUYEN_NGAN",
    topic: "Những câu chuyện hài",
    hook: "Vận dụng yếu tố bất ngờ và lời thoại ngắn gọn, tự nhiên như hài kịch.",
  },
  {
    title: "Podcast 3 phút: Cuốn sách đã thay đổi cách mình nhìn thế giới",
    genre: "PODCAST",
    topic: "Văn hóa đọc",
    hook: "Viết kịch bản mở đầu ấm áp như đang trò chuyện cùng người bạn thân bên tách trà nóng.",
  },
] as const;

const KEYWORD_BANK: Record<string, string[]> = {
  NGHI_LUAN: ["luận điểm", "lí lẽ sắc bén", "bằng chứng đời thực", "đối thoại", "trách nhiệm", "góc nhìn đa chiều", "thuyết phục", "thay đổi từ điều nhỏ"],
  TU_SU: ["bước ngoặt", "ánh mắt", "lời thoại chân thực", "khoảnh khắc im lặng", "trưởng thành", "kí ức", "nhịp thời gian", "bất ngờ"],
  BIEU_CAM: ["rung động", "dịu dàng", "hoài niệm", "ấm áp", "lắng đọng", "nỗi nhớ", "ánh nắng nghiêng", "biết ơn"],
  THO: ["nhịp điệu", "thanh bằng trắc", "vần gieo", "ẩn dụ", "sắc thu", "gió khẽ", "khoảng lặng", "hình ảnh gợi cảm"],
  TRUYEN_NGAN: ["tình huống truyện", "chi tiết đắt giá", "nhân vật", "xung đột nhỏ", "cái kết mở", "bối cảnh", "độc thoại nội tâm", "biểu tượng"],
  TAN_VAN: ["nhịp sống chậm", "mùi hương quen", "góc phố nhỏ", "quan sát tinh tế", "dư âm", "chiều muộn", "lặng nghe", "những điều bé nhỏ"],
  CAM_NHAN: ["nhãn tự", "giọng điệu tác giả", "liên hệ bản thân", "tín hiệu nghệ thuật", "chiều sâu nhân văn", "trích dẫn đắt", "đồng cảm", "thông điệp"],
  VIDEO_DIEN_CAM: ["ngắt nghỉ nhịp", "nhấn giọng", "cảm xúc tự nhiên", "ánh mắt giao tiếp", "nhạc nền nhẹ", "mở đầu cuốn hút", "điểm lắng", "truyền cảm"],
  PODCAST: ["lời chào thân mật", "câu hỏi mở", "trích đoạn hay", "góc nhìn Gen Z", "âm thanh nền", "nhịp trò chuyện", "thông điệp chốt", "kêu gọi trao đổi"],
  TRANH_MINH_HOA: ["bố cục trung tâm", "gam màu chủ đạo", "ánh sáng – bóng tối", "chi tiết biểu tượng", "biểu cảm nhân vật", "chú thích ngắn", "chất liệu", "cảm hứng nguyên tác"],
};

function buildLocalIdea(topic: string, genre: string, mood: string): IdeaSparkResult {
  const cleanTopic = topic.trim() || "Mùa thu ở ngôi trường của em";
  const gLabel = genreLabel(genre);
  const toneText = mood.trim() || "chân thành, tinh tế";
  const baseKeywords = shuffle(KEYWORD_BANK[genre] ?? KEYWORD_BANK.TAN_VAN).slice(0, 6);
  const topicWords = cleanTopic
    .split(/[\s,–-]+/)
    .filter((w) => w.length >= 3)
    .slice(0, 2);

  const openingsByGenre: Record<string, string[]> = {
    NGHI_LUAN: [
      `Mở bằng câu hỏi gợi suy ngẫm: "Có bao giờ bạn dừng lại và tự hỏi ${cleanTopic.toLowerCase()} thực sự có ý nghĩa gì với tuổi học sinh lớp 8 chúng ta?"`,
      `Mở bằng một tình huống quen thuộc: Kể ngắn gọn trong 2–3 câu một hiện tượng em thấy ở lớp hoặc trên mạng xã hội liên quan tới "${cleanTopic}", rồi nêu thẳng quan điểm của em.`,
    ],
    THO: [
      `Khổ mở đầu bằng hình ảnh trực quan: Chọn 1 màu sắc + 1 âm thanh đặc trưng nhất của "${cleanTopic}" để đặt nhịp điệu ${toneText}.`,
      `Khổ mở đầu bằng một câu gọi nhỏ nhẹ (như lời thủ thỉ với thiên nhiên hoặc một người bạn) để dẫn vào cảm xúc chính.`,
    ],
    TRUYEN_NGAN: [
      `Mở giữa hành động (in medias res): Bắt đầu ngay bằng một lời thoại bất ngờ hoặc một đồ vật gắn với "${cleanTopic}" thay vì giới thiệu dài dòng.`,
      `Mở bằng bầu không khí: Miêu tả thời tiết, ánh sáng hoặc âm thanh trong căn phòng/sân trường trước khi sự việc chính xảy ra.`,
    ],
    CAM_NHAN: [
      `Mở từ ấn tượng đọc đầu tiên: Nhắc lại một câu thơ/chi tiết khiến em phải đọc lại hai lần khi tiếp xúc với "${cleanTopic}".`,
      `Mở bằng sự kết nối đời sống: Bắt đầu từ một trải nghiệm thật của bản thân rồi khéo léo dẫn sang vẻ đẹp của "${cleanTopic}".`,
    ],
  };

  const openings = openingsByGenre[genre] ?? [
    `Mở bằng giác quan: Ghi lại 1 âm thanh, 1 mùi hương hoặc 1 vệt ánh sáng gắn với "${cleanTopic}" để kéo người đọc bước ngay vào khung cảnh.`,
    `Mở bằng một suy nghĩ nhỏ: Bắt đầu từ một điều trước đây em từng bỏ qua về "${cleanTopic}", nay bỗng nhìn thấy bằng ánh mắt khác.`,
  ];

  const questions = [
    `Nếu phải chọn DUY NHẤT một chi tiết cụ thể (một đồ vật, một câu nói, hay một khoảnh khắc) để đại diện cho "${cleanTopic}", em sẽ chọn gì và vì sao?`,
    `Cảm xúc chủ đạo em muốn gửi gắm theo sắc thái "${toneText}" thay đổi như thế nào từ đầu đến cuối bài?`,
    `Có góc nhìn bất ngờ hoặc trải nghiệm cá nhân nào chỉ riêng em mới có về "${cleanTopic}" không?`,
    `Sau khi đọc/xem xong tác phẩm ${gLabel.toLowerCase()} này, em mong người bạn cùng lớp sẽ nhớ mãi điều gì?`,
  ];

  const outline =
    genre === "NGHI_LUAN"
      ? [
          { step: "1. Mở bài – Đặt vấn đề", guide: `Dẫn dắt tự nhiên vào "${cleanTopic}" và nêu rõ quan điểm cá nhân.` },
          { step: "2. Thân bài – Lí lẽ & Bằng chứng", guide: "Triển khai 2–3 luận điểm rõ ràng, mỗi luận điểm kèm 1 dẫn chứng gần gũi với học sinh lớp 8." },
          { step: "3. Đối thoại góc nhìn trái chiều", guide: "Thừa nhận phần hợp lí của ý kiến khác rồi phản biện lịch sự bằng trải nghiệm thực tế." },
          { step: "4. Kết bài – Hành động nhỏ", guide: "Khẳng định lại thông điệp và gợi ý một việc làm cụ thể có thể bắt đầu ngay tuần này." },
        ]
      : [
          { step: "1. Khơi nguồn cảm hứng (Mở đầu)", guide: `Tạo ấn tượng đầu tiên bằng một hình ảnh/âm thanh giàu sức gợi về "${cleanTopic}".` },
          { step: "2. Khai triển điểm nhấn (Trọng tâm)", guide: `Làm rõ 2–3 khoảnh khắc hoặc chi tiết đắt giá nhất, giữ giọng điệu ${toneText}.` },
          { step: "3. Khoảng lắng / Bước ngoặt", guide: "Đặt một chi tiết khiến nhân vật hoặc chính người viết chợt nhận ra điều sâu sắc hơn." },
          { step: "4. Dư âm khép lại (Kết)", guide: "Kết gọn gàng, để lại một hình ảnh đẹp hoặc câu hỏi ngân vang trong lòng bạn đọc." },
        ];

  const angles = [
    `Tiếp cận "${cleanTopic}" từ một chi tiết rất nhỏ thay vì kể dàn trải.`,
    `Kết hợp quan sát hiện tại với một mảnh kí ức hoặc liên tưởng từ tác phẩm Ngữ văn 8 em yêu thích.`,
    `Chọn điểm nhìn gần gũi, chân thành của một học sinh lớp 8 đang lắng nghe thế giới quanh mình.`,
  ];

  return {
    source: "GENERATOR",
    topicTitle: `${gLabel}: ${cleanTopic}`,
    angle: pickRandom(angles),
    questions,
    openings,
    outline,
    keywords: Array.from(new Set([...topicWords, ...baseKeywords])).slice(0, 8),
    pedagogicalNote: "Trợ lý LitVibe chỉ gợi mở câu hỏi tư duy, hướng đi và từ khóa liên tưởng – giọng văn và câu chuyện hoàn chỉnh là của chính bạn!",
  };
}

/**
 * Generates pedagogical writing sparks.
 * Uses server-side Gemini API ONLY when GEMINI_API_KEY is configured and aiEnabled is true;
 * strictly instructed NEVER to write full essays for students. Falls back smoothly to local engine.
 */
export async function generateIdeaSpark(input: {
  topic: string;
  genre: string;
  mood: string;
  allowAi: boolean;
}): Promise<IdeaSparkResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";

  if (input.allowAi && apiKey) {
    try {
      const gLabel = genreLabel(input.genre);
      const prompt = `Bạn là trợ lý sư phạm Ngữ văn lớp 8 trên nền tảng LitVibe.
QUY TẮC TUYỆT ĐỐI: KHÔNG viết thay toàn bộ bài văn hay đoạn văn mẫu hoàn chỉnh. CHỈ gợi mở ý tưởng, câu hỏi tư duy, gợi ý cách mở bài (dạng hướng dẫn 1-2 câu), khung dàn ý 4 bước ngắn gọn và từ khóa liên tưởng để học sinh tự sáng tác.

Chủ đề học sinh nhập: "${input.topic}"
Thể loại: "${gLabel}"
Sắc thái/cảm hứng mong muốn: "${input.mood || "tự nhiên, sâu lắng"}"

Trả về DUY NHẤT JSON hợp lệ theo cấu trúc:
{
  "topicTitle": "Tiêu đề gợi ý ngắn gọn",
  "angle": "1 câu gợi ý góc tiếp cận độc đáo",
  "questions": ["4 câu hỏi khơi gợi tư duy cho học sinh lớp 8"],
  "openings": ["2 gợi ý cách mở bài (dạng hướng dẫn, không viết thành bài mẫu dài)"],
  "outline": [{"step": "Tên bước", "guide": "Hướng dẫn ngắn 1 câu"}],
  "keywords": ["6-8 từ khóa/hình ảnh liên tưởng tiếng Việt giàu sức gợi"]
}`;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.8 },
          }),
          signal: AbortSignal.timeout(12000),
        },
      );
      if (res.ok) {
        const json = await res.json();
        const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(rawText);
          if (parsed?.topicTitle && Array.isArray(parsed?.questions) && Array.isArray(parsed?.outline)) {
            return {
              source: "AI",
              topicTitle: String(parsed.topicTitle),
              angle: String(parsed.angle ?? ""),
              questions: parsed.questions.slice(0, 5).map(String),
              openings: (parsed.openings ?? []).slice(0, 3).map(String),
              outline: parsed.outline.slice(0, 5).map((o: { step?: string; guide?: string }) => ({
                step: String(o.step ?? ""),
                guide: String(o.guide ?? ""),
              })),
              keywords: (parsed.keywords ?? []).slice(0, 10).map(String),
              pedagogicalNote: "Gợi ý tư duy từ Trợ lý AI LitVibe (chỉ hỗ trợ khơi mở ý tưởng, không viết thay bài văn).",
            };
          }
        }
      }
    } catch {
      // Fallback cleanly to deterministic pedagogical engine
    }
  }

  return buildLocalIdea(input.topic, input.genre, input.mood);
}
