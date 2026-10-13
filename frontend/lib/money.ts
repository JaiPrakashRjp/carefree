/** Formatting for AI usage: tiny dollar amounts need more decimals than normal prices. */

export const usd = (v: number) =>
  `$${v === 0 ? "0" : v < 0.01 ? v.toFixed(4) : v < 1 ? v.toFixed(3) : v.toFixed(2)}`;

export const inr = (v: number) => `₹${v === 0 ? "0" : v < 1 ? v.toFixed(2) : v.toFixed(1)}`;

export const tokens = (n: number) => n.toLocaleString("en-US");

export const secs = (ms: number) => (ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`);

export const PURPOSE_LABEL: Record<string, string> = {
  reply: "Understanding + reply",
  voice: "Voice note",
  greeting: "Good morning",
  summary: "Daily summary",
  profile: "Care profile",
  translate: "Translation",
};
