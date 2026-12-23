import "server-only";
import { t } from "@/i18n";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; message: string };

const DATABASE_RULE = "P0001";
const NOT_PERMITTED = "42501";

function findDatabaseError(error: unknown): { code: unknown; message: string } | null {
  for (let current = error; current instanceof Error; current = current.cause) {
    if ("code" in current) return { code: current.code, message: current.message };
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
    const cause = findDatabaseError(error);
    if (cause?.code === DATABASE_RULE && cause.message in t.errors) {
      return failure(cause.message as keyof typeof t.errors);
    }
    console.error(error);
    return failure(cause?.code === NOT_PERMITTED ? "not_allowed" : "unexpected");
  }
}
