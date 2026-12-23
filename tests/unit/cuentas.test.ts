import { describe, expect, it } from "vitest";
import { connectionConfig } from "@/db/connection";
import { cleanName, findNamesError, fullName } from "@/features/auth/person";
import { createUuid } from "@/lib/uuid";
import { renderMail } from "@/lib/mail";

describe("nombres", () => {
  const names = (name: string, paternalSurname = "", maternalSurname = "") => ({
    name,
    paternalSurname,
    maternalSurname,
  });

  it("exige nombres y al menos un apellido, el que sea", () => {
    expect(findNamesError(names("Ana", "Rojas"))).toBeNull();
    expect(findNamesError(names("Ana", "", "Quispe"))).toBeNull();
    expect(findNamesError(names("Ana", " ", " "))).toBe("surname");
    expect(findNamesError(names("  ", "Rojas"))).toBe("firstNames");
    expect(findNamesError(names("a".repeat(81), "Rojas"))).toBe("firstNames");
    expect(findNamesError(names("Ana", "a".repeat(61)))).toBe("surname");
  });

  it("limpia espacios y arma el nombre completo", () => {
    expect(cleanName("  María   José ")).toBe("María José");
    expect(fullName({ name: "Ana", paternalSurname: null, maternalSurname: "Quispe" })).toBe(
      "Ana Quispe",
    );
  });
});

describe("correo", () => {
  it("no deja pasar HTML de quien se registra", () => {
    const { html, text } = renderMail({
      to: "a@ejemplo.test",
      subject: "x",
      greeting: 'Hola, <a href="https://malo.test">Ana</a>:',
      body: "Cuerpo",
      action: { label: "Abrir", url: "https://app.test/?a=1&b=2" },
    });
    expect(html).not.toContain("<a href=\"https://malo.test\"");
    expect(html).toContain("https://app.test/?a=1&amp;b=2");
    expect(text).toContain("https://app.test/?a=1&b=2");
  });
});

describe("conexión a la base", () => {
  const remote = "postgres://u:p@db.ejemplo.test:5432/x";

  it("no acepta una base remota sin cifrado explícito", () => {
    expect(() => connectionConfig(remote)).toThrow(/DATABASE_CA/);
    expect(connectionConfig(`${remote}?sslmode=disable`).ssl).toBeUndefined();
    expect(connectionConfig("postgres://u:p@127.0.0.1:1/x").ssl).toBeUndefined();
  });

  it("con certificado, lo verifica", () => {
    const config = connectionConfig(`${remote}?sslmode=require`, "línea 1\\nlínea 2");
    expect(config.ssl).toEqual({ ca: "línea 1\nlínea 2" });
    expect(config.connectionString).not.toContain("sslmode");
  });
});

it("crea identificadores UUID v4 válidos y distintos", () => {
  const ids = Array.from({ length: 50 }, createUuid);
  for (const id of ids) {
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  }
  expect(new Set(ids).size).toBe(50);
});
