import { t } from "@/i18n";

type AuthResult = { ok: true } | { ok: false; code: string; message: string };

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: t.errors.credentials,
  INVALID_EMAIL: t.errors.email,
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: t.errors.email_taken,
  INVALID_NAMES: t.errors.surname,
  INVALID_NATIONAL_ID: t.errors.national_id,
  NATIONAL_ID_TAKEN: t.errors.national_id_taken,
  PASSWORD_TOO_SHORT: t.errors.password,
  PASSWORD_TOO_LONG: t.errors.password,
  INVALID_TOKEN: t.errors.link,
  INVALID_PASSWORD: t.errors.wrong_password,
  LAST_ADMIN: t.errors.last_admin,
  PRIVACY_REQUIRED: t.errors.privacy,
};

const TOO_MANY_REQUESTS = 429;

export async function authRequest(
  path: string,
  body: Record<string, unknown> = {},
): Promise<AuthResult> {
  let response: Response;
  try {
    response = await fetch(`/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, code: "OFFLINE", message: t.errors.offline };
  }
  if (response.ok) return { ok: true };
  if (response.status === TOO_MANY_REQUESTS) {
    return { ok: false, code: "TOO_MANY", message: t.errors.too_many };
  }
  const payload: { code?: string } | null = await response.json().catch(() => null);
  const code = payload?.code ?? "UNKNOWN";
  return { ok: false, code, message: MESSAGES[code] ?? t.errors.unexpected };
}
