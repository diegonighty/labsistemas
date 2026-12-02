import { readFile, writeFile } from "node:fs/promises";
import { parseEnv as nodeParseEnv } from "node:util";
import { fileURLToPath } from "node:url";
import { z } from "zod";
const root = fileURLToPath(new URL("../", import.meta.url));
export { root };
export interface Config {
  host: string;
  port: number;
  dbAuth: "windows" | "sql";
  dbServer: string;
  dbPort?: number;
  dbName: string;
  dbUser: string;
  dbPassword: string;
  dbEncrypt: boolean;
  dbTrustCertificate: boolean;
  odbcDriver: string;
  sessionHours: number;
}
const boolean = z.enum(["true", "false"]).transform((x) => x === "true");
const configSchema = z.object({
  APP_HOST: z.enum(["127.0.0.1", "localhost"]).default("127.0.0.1"),
  APP_PORT: z.coerce.number().int().min(1024).max(65535).default(3000),
  DB_AUTH: z.enum(["windows", "sql"]).default("windows"),
  DB_SERVER: z.string().min(1).max(200).default("localhost"),
  DB_PORT: z
    .string()
    .default("")
    .refine(
      (x) =>
        x === "" || (/^\d+$/.test(x) && Number(x) > 0 && Number(x) <= 65535),
    ),
  DB_NAME: z.enum(["SGLC_ITPN", "SGLC_ITPN_Pruebas"]).default("SGLC_ITPN"),
  DB_USER: z.string().default("sglc_itpn_api"),
  DB_PASSWORD: z.string().default(""),
  DB_ENCRYPT: boolean.default(true),
  DB_TRUST_CERTIFICATE: boolean.default(true),
  DB_ODBC_DRIVER: z.string().min(1).default("ODBC Driver 18 for SQL Server"),
  SESSION_HOURS: z.coerce.number().int().min(1).max(168).default(8),
});
export async function loadConfig(): Promise<Config> {
  const envFile = new URL("../server/.env", import.meta.url);
  let content: string;
  try {
    content = await readFile(envFile, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    content = await readFile(
      new URL("../server/.env.example", import.meta.url),
      "utf8",
    );
    await writeFile(envFile, content, { flag: "wx", mode: 0o600 });
    console.log("Se creó server/.env. Configura allí tu instancia local.");
  }
  return parseConfig({
    ...nodeParseEnv(content),
    ...Object.fromEntries(
      Object.entries(process.env).filter(([, v]) => v !== undefined),
    ),
  });
}
export function parseConfig(env: Record<string, string | undefined>): Config {
  const result = configSchema.safeParse(env);
  if (!result.success)
    throw new Error(
      `Revisa server/.env: ${result.error.issues.map((i) => i.path.join(".")).join(", ")}.`,
    );
  const c = result.data;
  if (c.DB_AUTH === "sql" && (!c.DB_USER || !c.DB_PASSWORD))
    throw new Error("Completa DB_USER y DB_PASSWORD en server/.env.");
  if (c.DB_SERVER.includes("\\") && c.DB_PORT)
    throw new Error(
      "Usa instancia nombrada sin DB_PORT, o servidor y puerto fijo sin instancia.",
    );
  return {
    host: c.APP_HOST,
    port: c.APP_PORT,
    dbAuth: c.DB_AUTH,
    dbServer: c.DB_SERVER,
    dbPort: c.DB_PORT ? Number(c.DB_PORT) : undefined,
    dbName: c.DB_NAME,
    dbUser: c.DB_USER,
    dbPassword: c.DB_PASSWORD,
    dbEncrypt: c.DB_ENCRYPT,
    dbTrustCertificate: c.DB_TRUST_CERTIFICATE,
    odbcDriver: c.DB_ODBC_DRIVER,
    sessionHours: c.SESSION_HOURS,
  };
}
