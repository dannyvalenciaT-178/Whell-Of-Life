import type { ConnectionOptions } from "node:tls";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export type ConnectionConfig = {
  connectionString: string;
  ssl?: ConnectionOptions;
};

export function isLocalUrl(url: string): boolean {
  return LOCAL_HOSTS.has(new URL(url).hostname);
}

export function connectionConfig(url: string, certificate?: string): ConnectionConfig {
  const parsed = new URL(url);
  if (certificate) {
    parsed.searchParams.delete("sslmode");
    return {
      connectionString: parsed.toString(),
      ssl: { ca: certificate.replaceAll("\\n", "\n") },
    };
  }
  if (!LOCAL_HOSTS.has(parsed.hostname) && !parsed.searchParams.has("sslmode")) {
    throw new Error(
      "La base de datos es remota: define DATABASE_CA con su certificado o añade sslmode a la URL.",
    );
  }
  return { connectionString: url };
}
