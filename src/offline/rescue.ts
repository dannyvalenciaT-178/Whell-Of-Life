import type { WheelDraft } from "@/features/wheel/draft";

const PREFIX = "wheel-of-life:rescue:";

export function writeRescue(key: string, draft: WheelDraft, updatedAt: number): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ ...draft, updatedAt }));
  } catch {
    return;
  }
}

export function readRescue(key: string): { updatedAt: number } | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PREFIX + key) ?? "null");
    const valid =
      typeof value === "object" &&
      value !== null &&
      "updatedAt" in value &&
      typeof value.updatedAt === "number";
    return valid ? (value as { updatedAt: number }) : null;
  } catch {
    return null;
  }
}

export function clearRescue(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    return;
  }
}
