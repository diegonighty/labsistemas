import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
const scrypt = promisify(scryptCallback);
export const keys = [
  "MSSQL_IMAGE",
  "MSSQL_PORT",
  "MSSQL_SA_PASSWORD",
  "SGLC_API_PASSWORD",
  "SGLC_REPORT_PASSWORD",
  "SGLC_SUPPORT_PASSWORD",
  "SGLC_ADMIN_EMAIL",
  "SGLC_ADMIN_PASSWORD",
];
export function parseEnv(text) {
  const result = {};
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const match = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (!match || !keys.includes(match[1]) || Object.hasOwn(result, match[1]))
      throw new Error(
        `Configuración inválida o repetida en la línea ${index + 1}.`,
      );
    let value = match[2].trim();
    if (value.startsWith('"')) {
      try {
        value = JSON.parse(value);
      } catch {
        throw new Error(`Comillas inválidas en la línea ${index + 1}.`);
      }
    } else if (value.startsWith("'") && value.endsWith("'"))
      value = value.slice(1, -1);
    if (typeof value !== "string")
      throw new Error(`Valor inválido en la línea ${index + 1}.`);
    result[match[1]] = value;
  }
  return result;
}
export function validateConfig(config) {
  for (const key of keys)
    if (!config[key]) throw new Error(`Completa ${key} en database/.env.`);
  for (const key of keys.filter((k) => k.endsWith("PASSWORD"))) {
    if (
      config[key].length < 16 ||
      config[key].length > 128 ||
      /[\x00-\x1f\x7f]/.test(config[key])
    )
      throw new Error(
        `${key} debe tener entre 16 y 128 caracteres sin controles.`,
      );
  }
  if (
    !/^mcr\.microsoft\.com\/mssql\/server(?::[A-Za-z0-9._-]+|@sha256:[a-f0-9]{64})$/.test(
      config.MSSQL_IMAGE,
    )
  )
    throw new Error("MSSQL_IMAGE debe ser una imagen oficial de Microsoft.");
  if (
    !/^\d+$/.test(config.MSSQL_PORT) ||
    Number(config.MSSQL_PORT) < 1024 ||
    Number(config.MSSQL_PORT) > 65535
  )
    throw new Error("MSSQL_PORT debe ser un puerto entre 1024 y 65535.");
  if (
    config.SGLC_ADMIN_EMAIL.length > 100 ||
    !/^\S+@\S+\.\S+$/.test(config.SGLC_ADMIN_EMAIL)
  )
    throw new Error("SGLC_ADMIN_EMAIL no es válido.");
  return config;
}
export function newConfig() {
  const password = () => `Slc!9a${randomBytes(30).toString("base64url")}`;
  return {
    MSSQL_IMAGE: "mcr.microsoft.com/mssql/server:2022-latest",
    MSSQL_PORT: "14333",
    MSSQL_SA_PASSWORD: password(),
    SGLC_API_PASSWORD: password(),
    SGLC_REPORT_PASSWORD: password(),
    SGLC_SUPPORT_PASSWORD: password(),
    SGLC_ADMIN_EMAIL: "responsable@sglc.example",
    SGLC_ADMIN_PASSWORD: password(),
  };
}
export function sqlHex(value) {
  return Buffer.from(value, "utf16le").toString("hex");
}
export async function passwordHash(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 256 * 1024 * 1024,
  });
  return `$scrypt$131072$8$1$${salt.toString("base64url")}$${key.toString("base64url")}`;
}
export async function verifyPassword(password, hash) {
  const p = hash.split("$");
  if (
    p.length !== 7 ||
    p[1] !== "scrypt" ||
    p[2] !== "131072" ||
    p[3] !== "8" ||
    p[4] !== "1"
  )
    return false;
  const salt = Buffer.from(p[5], "base64url"),
    expected = Buffer.from(p[6], "base64url");
  if (salt.length !== 16 || expected.length !== 64) return false;
  const actual = await scrypt(password, salt, 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 256 * 1024 * 1024,
  });
  return timingSafeEqual(actual, expected);
}
export function sqlcmdArgs(database, login = "sa", file) {
  if (!["SGLC_ITPN", "SGLC_ITPN_Pruebas"].includes(database))
    throw new Error("Base de datos fuera del alcance de SGLC.");
  if (
    ![
      "sa",
      "sglc_itpn_api",
      "sglc_itpn_reportes",
      "sglc_itpn_soporte",
    ].includes(login)
  )
    throw new Error("Login técnico no permitido.");
  const envNames = [
    "SQLCMDPASSWORD",
    "DatabaseName",
    "ApiPasswordHex",
    "ReportPasswordHex",
    "SupportPasswordHex",
    "AdminEmailHex",
    "BootstrapHashHex",
    "DemoHashHex",
    "RunToken",
  ];
  return [
    "exec",
    "-T",
    "--workdir",
    "/sglc",
    ...envNames.flatMap((k) => ["-e", k]),
    "sqlserver",
    "/opt/mssql-tools18/bin/sqlcmd",
    "-S",
    "localhost",
    "-U",
    login,
    "-d",
    database,
    "-C",
    "-b",
    "-V",
    "16",
    "-r",
    "1",
    "-f",
    "65001",
    ...(file ? ["-i", file] : []),
  ];
}
export function redact(text, config) {
  let result = text;
  for (const key of keys.filter((k) => k.endsWith("PASSWORD")))
    if (config[key]) result = result.split(config[key]).join("[oculto]");
  return result;
}
