import "server-only";
import { t } from "@/i18n";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; message: string };

const DATABASE_RULE = "P0001";

function ruleBroken(error: unknown): string | null {
  for (let current = error; current instanceof Error; current = current.cause) {
    if ("code" in current && current.code === DATABASE_RULE) return current.message;
  }
  return null;
}

export function failure(key: keyof typeof t.errors): { ok: false; message: string } {
  return { ok: false, message: t.errors[key] };
}

export async function attempt<T>(run: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    const rule = ruleBroken(error);
    if (rule && rule in t.errors) return failure(rule as keyof typeof t.errors);
    console.error(error);
    return failure("unexpected");
  }
}
