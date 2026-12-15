"use client";

const SOUND_MUTED_KEY = "litvibe:chat-sound-muted";
const SOUND_TONE_KEY = "litvibe:chat-sound-tone";
export const SOUND_SETTINGS_EVENT = "litvibe:sound-settings";

export type ChatSoundTone = "chime" | "pop" | "bell";

export const CHAT_SOUND_TONES: readonly {
  id: ChatSoundTone;
  label: string;
  description: string;
}[] = [
  { id: "chime", label: "Chuông trong trẻo", description: "Hai nốt sáng rõ (Mặc định)" },
  { id: "pop", label: "Bong bóng nhẹ", description: "Âm bật ngắn gọn, hiện đại" },
  { id: "bell", label: "Chuông lớp học", description: "Hợp âm ba nốt ấm áp" },
] as const;

let sharedCtx: AudioContext | null = null;
let unlockAttached = false;
let lastPlayedAt = 0;
const wavUrlCache = new Map<ChatSoundTone, string>();

export function isChatSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SOUND_MUTED_KEY) === "1";
  } catch {
    return false;
  }
}

export function getChatSoundTone(): ChatSoundTone {
  if (typeof window === "undefined") return "chime";
  try {
    const val = window.localStorage.getItem(SOUND_TONE_KEY);
    if (val === "chime" || val === "pop" || val === "bell") return val;
    return "chime";
  } catch {
    return "chime";
  }
}

export function setChatSoundMuted(muted: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_MUTED_KEY, muted ? "1" : "0");
    window.dispatchEvent(new Event(SOUND_SETTINGS_EVENT));
  } catch {
    /* ignore storage errors */
  }
}

export function setChatSoundTone(tone: ChatSoundTone) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_TONE_KEY, tone);
    window.dispatchEvent(new Event(SOUND_SETTINGS_EVENT));
  } catch {
    /* ignore storage errors */
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (sharedCtx) return sharedCtx;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    sharedCtx = new AudioCtx();
    return sharedCtx;
  } catch {
    return null;
  }
}

/**
 * Unlock browser audio on the very first user gesture anywhere in the app
 * so incoming messages can play audibly even inside async timers or background tabs.
 */
export function initChatSoundUnlock() {
  if (typeof window === "undefined" || unlockAttached) return;
  unlockAttached = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      // Play a 1-sample silent buffer to firmly unlock Safari / Chrome / Edge audio
      try {
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        /* ignore */
      }
    }
    // Pre-build the default WAV blob so HTMLAudioElement fallback has 0ms latency
    getWavUrl(getChatSoundTone());
    window.removeEventListener("pointerdown", unlock, true);
    window.removeEventListener("keydown", unlock, true);
    window.removeEventListener("touchstart", unlock, true);
  };

  window.addEventListener("pointerdown", unlock, true);
  window.addEventListener("keydown", unlock, true);
  window.addEventListener("touchstart", unlock, true);
}

/** Synthesize crisp mono Float32 PCM samples for each notification tone */
function synthesizeToneSamples(tone: ChatSoundTone, sampleRate = 44100): Float32Array {
  const durationSec = tone === "bell" ? 0.62 : tone === "pop" ? 0.36 : 0.48;
  const length = Math.floor(sampleRate * durationSec);
  const samples = new Float32Array(length);

  const addBellNote = (
    startSec: number,
    noteDurSec: number,
    freq: number,
    amp: number,
    decayRate: number,
  ) => {
    const startIdx = Math.floor(startSec * sampleRate);
    const endIdx = Math.min(length, Math.floor((startSec + noteDurSec) * sampleRate));
    for (let i = startIdx; i < endIdx; i++) {
      const t = (i - startIdx) / sampleRate;
      const attack = Math.min(1, t / 0.008);
      const env = attack * Math.exp(-decayRate * t);
      const wave =
        Math.sin(2 * Math.PI * freq * t) +
        0.24 * Math.sin(2 * Math.PI * freq * 2 * t) +
        0.08 * Math.sin(2 * Math.PI * freq * 3 * t);
      samples[i] += amp * env * wave;
    }
  };

  if (tone === "chime") {
    // Crisp, unmistakable Messenger/Zalo-inspired 2-note chime: G5 -> C6
    addBellNote(0.0, 0.22, 783.99, 0.34, 14);
    addBellNote(0.11, 0.36, 1046.5, 0.38, 10);
  } else if (tone === "pop") {
    // Smooth upward bubble pop + subtle high sparkle
    const popEnd = Math.floor(0.095 * sampleRate);
    let phase = 0;
    for (let i = 0; i < popEnd; i++) {
      const t = i / sampleRate;
      const progress = t / 0.095;
      const freq = 480 + 540 * progress * progress;
      phase += (2 * Math.PI * freq) / sampleRate;
      const env = Math.sin(Math.PI * progress);
      samples[i] += 0.42 * env * Math.sin(phase);
    }
    addBellNote(0.1, 0.25, 1174.66, 0.3, 15);
  } else {
    // Warm 3-note classroom editorial arpeggio: E5 -> G#5 -> B5
    addBellNote(0.0, 0.26, 659.25, 0.28, 11);
    addBellNote(0.085, 0.28, 830.61, 0.3, 10);
    addBellNote(0.17, 0.42, 987.77, 0.34, 8.5);
  }

  // Soft limiter + smooth fade-out tail to eliminate any digital clicks
  const fadeSamples = Math.floor(0.015 * sampleRate);
  for (let i = 0; i < length; i++) {
    let v = samples[i];
    if (i >= length - fadeSamples) {
      v *= (length - i) / fadeSamples;
    }
    samples[i] = Math.max(-0.92, Math.min(0.92, v));
  }
  return samples;
}

/** Encode Float32 PCM samples into a standard 16-bit PCM WAV Blob URL */
function getWavUrl(tone: ChatSoundTone): string | null {
  if (typeof window === "undefined") return null;
  const cached = wavUrlCache.get(tone);
  if (cached) return cached;

  try {
    const sampleRate = 44100;
    const samples = synthesizeToneSamples(tone, sampleRate);
    const dataBytes = samples.length * 2;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);

    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };

    writeStr(0, "RIFF");
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true); // AudioFormat = PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); // ByteRate
    view.setUint16(32, 2, true); // BlockAlign
    view.setUint16(34, 16, true); // BitsPerSample
    writeStr(36, "data");
    view.setUint32(40, dataBytes, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }

    const blob = new Blob([buffer], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    wavUrlCache.set(tone, url);
    return url;
  } catch {
    return null;
  }
}

function playViaHtmlAudio(tone: ChatSoundTone) {
  const url = getWavUrl(tone);
  if (!url) return;
  try {
    const audio = new Audio(url);
    audio.volume = 0.85;
    void audio.play().catch(() => {});
  } catch {
    /* ignore autoplay blocks */
  }
}

/**
 * Play the incoming message notification sound.
 * Uses unlocked Web Audio API PCM buffer for 0ms crisp playback with HTMLAudio WAV fallback.
 */
export function playChatNotificationChime(options?: {
  tone?: ChatSoundTone;
  forcePreview?: boolean;
}) {
  if (typeof window === "undefined") return;
  const forcePreview = Boolean(options?.forcePreview);
  if (!forcePreview && isChatSoundMuted()) return;

  // Deduplicate rapid double-triggers (e.g. header poll + chat stream poll firing close together)
  const now = Date.now();
  if (!forcePreview && now - lastPlayedAt < 450) return;
  lastPlayedAt = now;

  const tone = options?.tone ?? getChatSoundTone();
  const ctx = getAudioContext();

  const playOnCtx = (audioCtx: AudioContext) => {
    const samples = synthesizeToneSamples(tone, audioCtx.sampleRate);
    const buffer = audioCtx.createBuffer(1, samples.length, audioCtx.sampleRate);
    buffer.copyToChannel(new Float32Array(samples), 0);
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(audioCtx.destination);
    src.start(0);
  };

  if (ctx) {
    if (ctx.state === "running") {
      try {
        playOnCtx(ctx);
        return;
      } catch {
        /* fall through to HTMLAudio */
      }
    } else {
      ctx
        .resume()
        .then(() => {
          if (ctx.state === "running") {
            playOnCtx(ctx);
          } else {
            playViaHtmlAudio(tone);
          }
        })
        .catch(() => {
          playViaHtmlAudio(tone);
        });
      return;
    }
  }

  playViaHtmlAudio(tone);
}
