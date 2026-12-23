import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import nodemailer from "nodemailer";
import { t } from "@/i18n";
import { serverEnv } from "./env";

export type Mail = {
  to: string;
  subject: string;
  greeting: string;
  body: string;
  action: { label: string; url: string };
  note?: string;
};

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (char) => entities[char]);
}

export function renderMail({ greeting, body, action, note }: Mail): { text: string; html: string } {
  const text = [greeting, body, `${action.label}: ${action.url}`, note, t.brand]
    .filter(Boolean)
    .join("\n\n");
  const paragraph = (value: string) => `<p style="margin:0 0 16px">${escapeHtml(value)}</p>`;
  const html = `<!doctype html><html lang="es"><body style="margin:0;padding:24px;background:#f7f7f6;color:#1b1b1d;font:16px/1.5 system-ui,sans-serif"><div style="max-width:480px;margin:auto;padding:24px;background:#fff;border:1px solid #dededb;border-radius:16px"><p style="margin:0 0 24px;font-weight:600">${t.brand}</p>${paragraph(greeting)}${paragraph(body)}<p style="margin:0 0 16px"><a href="${escapeHtml(action.url)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#1b1b1d;color:#fff;text-decoration:none">${escapeHtml(action.label)}</a></p>${note ? paragraph(note) : ""}</div></body></html>`;
  return { text, html };
}

export async function sendMail(mail: Mail): Promise<void> {
  const { SMTP_URL, MAIL_FROM, MAIL_DIR } = serverEnv();
  const content = renderMail(mail);

  if (SMTP_URL && MAIL_FROM) {
    await nodemailer
      .createTransport(SMTP_URL)
      .sendMail({ from: MAIL_FROM, to: mail.to, subject: mail.subject, ...content });
    return;
  }
  if (MAIL_DIR) {
    await mkdir(MAIL_DIR, { recursive: true });
    const file = join(MAIL_DIR, `${Date.now()}-${randomUUID()}.json`);
    await writeFile(file, JSON.stringify({ to: mail.to, subject: mail.subject, ...content }));
    return;
  }
  if (process.env.NODE_ENV !== "production") {
    console.log(`\nCorreo para ${mail.to} · ${mail.subject}\n${mail.action.url}\n`);
    return;
  }
  throw new Error("No hay envío de correo: define SMTP_URL y MAIL_FROM.");
}
