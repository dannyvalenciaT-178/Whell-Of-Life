import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { eq, sql } from "drizzle-orm";
import { getDatabase, withUser } from "@/db/client";
import * as schema from "@/db/schema";
import { t } from "@/i18n";
import { serverEnv } from "@/lib/env";
import { COOKIE_PREFIX } from "./cookie";
import { findPasswordLinkOwner, recordPrivacyConsent } from "./password-link";
import { findPersonError, PASSWORD_MAX, PASSWORD_MIN, readPerson } from "./person";
import { PRIVACY_VERSION } from "./privacy";

const DAY = 60 * 60 * 24;

const PERSON_FIELDS = ["name", "paternalSurname", "maternalSurname", "nationalId"] as const;

async function validPerson(input: Record<string, unknown>, userId?: string) {
  const person = readPerson((field) => {
    const value = input[field];
    return typeof value === "string" ? value : "";
  });
  const error = findPersonError(person);
  if (error) {
    throw new APIError("BAD_REQUEST", {
      code: error === "national_id" ? "INVALID_NATIONAL_ID" : "INVALID_NAMES",
    });
  }
  const [owner] = await getDatabase()
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.nationalId, person.nationalId));
  if (owner && owner.id !== userId) {
    throw new APIError("BAD_REQUEST", { code: "NATIONAL_ID_TAKEN" });
  }
  return {
    ...person,
    paternalSurname: person.paternalSurname || null,
    maternalSurname: person.maternalSurname || null,
  };
}

function acceptedPrivacy(input: Record<string, unknown>) {
  if (input.privacyVersion !== PRIVACY_VERSION) {
    throw new APIError("BAD_REQUEST", { code: "PRIVACY_REQUIRED" });
  }
  return { privacyVersion: PRIVACY_VERSION, privacyAcceptedAt: new Date() };
}

async function rejectLastAdmin(userId: string) {
  const { rows } = await withUser(userId, (tx) =>
    tx.execute<{ last: boolean }>(sql`select app.is_last_admin() as last`),
  );
  if (rows[0].last) throw new APIError("BAD_REQUEST", { code: "LAST_ADMIN" });
}

const requireConsent = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/reset-password" || ctx.body?.privacyVersion === PRIVACY_VERSION) return;
  const owner = await findPasswordLinkOwner(ctx.body?.token);
  if (owner && !owner.privacyVersion) {
    throw new APIError("BAD_REQUEST", { code: "PRIVACY_REQUIRED" });
  }
});

function createAuth() {
  const { APP_URL, AUTH_SECRET } = serverEnv();
  return betterAuth({
    appName: t.brand,
    baseURL: APP_URL,
    secret: AUTH_SECRET,
    trustedOrigins:
      process.env.NODE_ENV === "production" ? [] : ["http://localhost:*", "http://192.168.*.*:*"],
    database: drizzleAdapter(getDatabase(), { provider: "pg", schema, transaction: true }),
    telemetry: { enabled: false },
    user: {
      additionalFields: {
        paternalSurname: { type: "string", required: false },
        maternalSurname: { type: "string", required: false },
        nationalId: { type: "string", required: false },
        privacyVersion: { type: "string", required: false, returned: false },
        privacyAcceptedAt: { type: "date", required: false, input: false, returned: false },
      },
      deleteUser: { enabled: true, beforeDelete: (user) => rejectLastAdmin(user.id) },
    },
    session: { expiresIn: 30 * DAY, disableSessionRefresh: true, freshAge: 1 },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: ({ user }) => recordPrivacyConsent(user.id),
    },
    verification: { storeIdentifier: "hashed" },
    hooks: { before: requireConsent },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: { ...user, ...(await validPerson(user)), ...acceptedPrivacy(user) },
          }),
        },
        update: {
          before: async (changes, ctx) => {
            if ("privacyVersion" in changes) throw new APIError("BAD_REQUEST");
            if (!PERSON_FIELDS.some((field) => field in changes)) return { data: changes };
            const person = await validPerson(changes, ctx?.context.session?.user.id);
            return { data: { ...changes, ...person } };
          },
        },
      },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 60, max: 20 },
        "/reset-password": { window: 60, max: 10 },
        "/delete-user": { window: 60, max: 5 },
      },
    },
    advanced: {
      cookiePrefix: COOKIE_PREFIX,
      database: { generateId: "uuid" },
    },
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  return (instance ??= createAuth());
}
