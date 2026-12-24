import { describe, expect, it } from "vitest";
import { connectionConfig } from "@/db/connection";
import { newPasswordLink, passwordLinkIdentifier } from "@/features/auth/password-token";
import { cleanName, cleanNationalId, findPersonError, fullName } from "@/features/auth/person";
import { createUuid } from "@/lib/uuid";

describe("nombres", () => {
  const names = (name: string, paternalSurname = "", maternalSurname = "") => ({
    name,
    paternalSurname,
    maternalSurname,
    nationalId: "1234567",
  });

  it("exige nombres y al menos un apellido, el que sea", () => {
    expect(findPersonError(names("Ana", "Rojas"))).toBeNull();
    expect(findPersonError(names("Ana", "", "Quispe"))).toBeNull();
    expect(findPersonError(names("Ana"))).toBe("surname");
    expect(findPersonError(names("", "Rojas"))).toBe("names");
    expect(findPersonError(names("a".repeat(81), "Rojas"))).toBe("names");
    expect(findPersonError(names("Ana", "a".repeat(61)))).toBe("surname");
  });

  it("acepta el carnet con complemento o de extranjero, y nada más", () => {
    const problem = (value: string) =>
      findPersonError({ ...names("Ana", "Rojas"), nationalId: cleanNationalId(value) });
    for (const value of ["1234567", " 1.234.567 ", "1234567-1b", "e-1234567"]) {
      expect(problem(value)).toBeNull();
    }
    for (const value of ["", "123", "1234567 LP", "1234567-123", "abc"]) {
      expect(problem(value)).toBe("national_id");
    }
  });

  it("limpia espacios y arma el nombre completo", () => {
    expect(cleanName("  María   José ")).toBe("María José");
    expect(fullName({ name: "Ana", paternalSurname: null, maternalSurname: "Quispe" })).toBe(
      "Ana Quispe",
    );
  });
});

describe("enlace de contraseña", () => {
  it("guarda solo la huella del token, y cada enlace es distinto", () => {
    const { url, identifier, expiresAt } = newPasswordLink("https://app.test");
    const token = new URL(url).searchParams.get("token")!;
    expect(token).toHaveLength(43);
    expect(identifier).toBe(passwordLinkIdentifier(token));
    expect(identifier).not.toContain(token);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(newPasswordLink("https://app.test").url).not.toBe(url);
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
