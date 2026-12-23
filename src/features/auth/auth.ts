import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { after } from "next/server";
import { getDatabase } from "@/db/client";
import * as schema from "@/db/schema";
import { t } from "@/i18n";
import { serverEnv } from "@/lib/env";
import { sendMail } from "@/lib/mail";
import { COOKIE_PREFIX } from "./cookie";
import { cleanName, findNamesError, PASSWORD_MAX, PASSWORD_MIN } from "./person";

const DAY = 60 * 60 * 24;
const HOUR = 60 * 60;

type NamesInput = {
  name?: unknown;
  paternalSurname?: unknown;
  maternalSurname?: unknown;
};

const text = (value: unknown) => (typeof value === "string" ? value : "");

function validNames(input: NamesInput) {
  const names = {
    name: cleanName(text(input.name)),
    paternalSurname: cleanName(text(input.paternalSurname)),
    maternalSurname: cleanName(text(input.maternalSurname)),
  };
  if (findNamesError(names)) throw new APIError("BAD_REQUEST", { code: "INVALID_NAMES" });
  return {
    name: names.name,
    paternalSurname: names.paternalSurname || null,
    maternalSurname: names.maternalSurname || null,
  };
}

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
      },
    },
    session: { expiresIn: 30 * DAY, disableSessionRefresh: true },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: HOUR,
      sendResetPassword: ({ user, url }) =>
        sendMail({
          to: user.email,
          ...t.mail.reset,
          greeting: t.mail.greeting(user.name),
          action: { label: t.mail.reset.action, url },
        }),
      onExistingUserSignUp: ({ user }) =>
        sendMail({
          to: user.email,
          ...t.mail.existing,
          greeting: t.mail.greeting(user.name),
          action: { label: t.mail.existing.action, url: `${APP_URL}/ingresar` },
        }),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: DAY,
      sendVerificationEmail: ({ user, url }) =>
        sendMail({
          to: user.email,
          ...t.mail.verify,
          greeting: t.mail.greeting(user.name),
          action: { label: t.mail.verify.action, url },
        }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({ data: { ...user, ...validNames(user) } }),
        },
        update: {
          before: async (changes) => {
            const touchesNames = ["name", "paternalSurname", "maternalSurname"].some(
              (field) => field in changes,
            );
            return { data: touchesNames ? { ...changes, ...validNames(changes) } : changes };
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
        "/request-password-reset": { window: 60, max: 5 },
        "/reset-password": { window: 60, max: 10 },
        "/send-verification-email": { window: 60, max: 5 },
      },
    },
    advanced: {
      cookiePrefix: COOKIE_PREFIX,
      database: { generateId: "uuid" },
      backgroundTasks: { handler: (task) => after(() => task) },
    },
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  return (instance ??= createAuth());
}
