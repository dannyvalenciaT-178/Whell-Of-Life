import type { WheelDraft } from "@/features/wheel/draft";

const KEY = "wheel-of-life:rescue";

export function writeRescue(draft: WheelDraft, updatedAt: number): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...draft, updatedAt }));
  } catch {
    return;
  }
}

export function readRescue(): { updatedAt: number } | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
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

export function clearRescue(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    return;
  }
}
