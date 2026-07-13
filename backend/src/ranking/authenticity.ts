/**
 * Authenticity scoring (TSD §9.1) — computed at post-write time and stored.
 * The brief: fewer filters, less-polished images, genuine text rank higher.
 * This is the INVERSE of a marketing/curated look. Pure function → testable.
 */
export interface AuthenticityInput {
  text: string;
  imageUrl: string | null;
  hasFilter: boolean;
}

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

export function genuineTextScore(text: string): number {
  const trimmed = text.trim();
  const hashtags = (trimmed.match(/#\w+/g) ?? []).length;
  // Rough emoji detection across common unicode ranges.
  const emojis = (trimmed.match(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) ?? []).length;
  const letters = trimmed.replace(/[^a-zA-Z]/g, '');
  const isAllCaps = letters.length >= 8 && letters === letters.toUpperCase();
  const urls = (trimmed.match(/https?:\/\/\S+/g) ?? []).length;
  const tooShort = trimmed.length < 15;

  let score = 1;
  score -= 0.15 * (Math.min(hashtags, 4) / 4);
  score -= 0.15 * (emojis >= 3 ? 1 : 0);
  score -= 0.15 * (isAllCaps ? 1 : 0);
  score -= 0.1 * (urls > 0 ? 1 : 0);
  score -= 0.1 * (tooShort ? 1 : 0);
  return clamp01(score);
}

export function computeAuthenticity({ text, imageUrl, hasFilter }: AuthenticityInput): number {
  const unfiltered = hasFilter ? 0 : 1; // unfiltered (or no) image reads as authentic
  const textScore = genuineTextScore(text);
  const notCurated = imageUrl ? 0.5 : 1; // text-only reads as less curated
  return clamp01(0.4 * unfiltered + 0.3 * textScore + 0.3 * notCurated);
}
