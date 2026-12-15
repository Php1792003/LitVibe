export const CHAT_REACTIONS = [
  { emoji: "👍", label: "Thích" },
  { emoji: "❤️", label: "Yêu thích" },
  { emoji: "👏", label: "Tuyệt vời" },
  { emoji: "😂", label: "Vui vẻ" },
  { emoji: "😮", label: "Bất ngờ" },
  { emoji: "💡", label: "Ý hay" },
] as const;

export type ChatReactionEmoji = (typeof CHAT_REACTIONS)[number]["emoji"];

export const CHAT_REACTION_EMOJI_SET: ReadonlySet<string> = new Set(
  CHAT_REACTIONS.map((r) => r.emoji),
);

export const CHAT_REACTION_LABEL: Record<string, string> = Object.fromEntries(
  CHAT_REACTIONS.map((r) => [r.emoji, r.label]),
);
