import "server-only";
import { z } from "zod";

const optional = z.string().optional().transform((value) => value || undefined);

const schema = z.object({
  APP_URL: z.url(),
  AUTH_SECRET: z.string().min(32),
  DATABASE_URL: z.url(),
  DATABASE_CA: optional,
  SMTP_URL: optional,
  MAIL_FROM: optional,
  MAIL_DIR: optional,
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Variables de entorno ausentes o inválidas: ${names}. Mira .env.example.`);
  }
  return (cached = result.data);
}
