// Shared constants. Safe to import from client and server code (no secrets here).

export const FREE_SIGNUP_CREDITS = 5;
export const WORDS_PER_CREDIT = 500;
export const MAX_INPUT_WORDS = 5000;

// Per-user rate limits, enforced inside the reserve_rewrite database function.
export const RATE_LIMIT_PER_MINUTE = 5;
export const RATE_LIMIT_PER_HOUR = 60;

export const TONES = [
  "Friendly",
  "Professional",
  "Persuasive",
  "Conversational",
  "Formal",
  "Confident",
  "Witty",
] as const;

export const AUDIENCES = [
  "General readers",
  "Customers",
  "Business professionals",
  "Executives",
  "Technical readers",
  "Investors",
  "Students",
] as const;

export const FORMATS = [
  "Email",
  "Blog post",
  "Landing page",
  "Report",
  "Product description",
  "Social media post",
  "Cover letter",
] as const;

export const LENGTHS = ["Keep same", "Shorter", "Longer"] as const;

export type Tone = (typeof TONES)[number];
export type Audience = (typeof AUDIENCES)[number];
export type Format = (typeof FORMATS)[number];
export type Length = (typeof LENGTHS)[number];

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/** 1 credit per 500 words, rounded up. An empty draft still costs nothing. */
export function creditsForWords(words: number): number {
  if (words <= 0) return 0;
  return Math.ceil(words / WORDS_PER_CREDIT);
}
