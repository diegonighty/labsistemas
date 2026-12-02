import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { root, loadConfig } from "../config.js";
import { SqlDatabase } from "../db.js";
import { databaseError } from "../errors.js";
import {
  newConfig,
  parseEnv,
  validateConfig,
  passwordHash,
  sqlHex,
  redact,
} from "../../database/tools/lib.mjs";
async function main() {
  const action = process.argv[2] || "check";
  const config = await loadConfig();
  if (action === "check") {
    const database = new SqlDatabase(config);
    try {
      await database.health();
      console.log(
        `Conexión correcta a ${config.dbName}; esquema SGLC disponible.`,
      );
    } finally {
      await database.close();
    }
    return;
  }
  if (!["setup", "seed", "test"].includes(action))
    throw new Error("Comando local no válido.");
  if (process.platform !== "win32")
    throw new Error(
      "La instalación nativa usa Windows PowerShell. En Linux utiliza los comandos Docker db:setup/db:test.",
    );
  const envFile = path.join(root, "database", ".env");
  let values: Record<string, string>;
  try {
    values = validateConfig(parseEnv(await readFile(envFile, "utf8")));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    values = newConfig();
    await writeFile(
      envFile,
      "# Credenciales locales de instalación; no publicar.\n" +
        Object.entries(values)
          .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
          .join("\n") +
        "\n",
      { flag: "wx", mode: 0o600 },
    );
    console.log(
      "Credenciales iniciales generadas en database/.env. No se muestran en consola.",
    );
  }
  const database = action === "test" ? "SGLC_ITPN_Pruebas" : config.dbName;
  const env = {
    ...process.env,
    SGLC_LOCAL_SERVER:
      config.dbServer + (config.dbPort ? `,${config.dbPort}` : ""),
    SGLC_LOCAL_DATABASE: database,
    SGLC_LOCAL_ACTION: action,
    SGLC_LOCAL_ENCRYPT: String(config.dbEncrypt),
    SGLC_LOCAL_TRUST: String(config.dbTrustCertificate),
    DatabaseName: database,
    ApiPasswordHex: sqlHex(values.SGLC_API_PASSWORD),
    ReportPasswordHex: sqlHex(values.SGLC_REPORT_PASSWORD),
    SupportPasswordHex: sqlHex(values.SGLC_SUPPORT_PASSWORD),
    AdminEmailHex: sqlHex(values.SGLC_ADMIN_EMAIL),
    BootstrapHashHex: sqlHex(await passwordHash(values.SGLC_ADMIN_PASSWORD)),
    DemoHashHex:
      action === "seed" ? sqlHex(await passwordHash("PruebaSGLC2026!")) : "00",
    RunToken: randomUUID().replaceAll("-", ""),
  };
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        path.join(root, "database/tools/native-sql.ps1"),
      ],
      {
        cwd: root,
        env,
        windowsHide: true,
        shell: false,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    child.stdout.on("data", (data) =>
      process.stdout.write(redact(data.toString(), values)),
    );
    child.stderr.on("data", (data) =>
      process.stderr.write(redact(data.toString(), values)),
    );
    child.once("error", () =>
      reject(new Error("No se pudo ejecutar Windows PowerShell.")),
    );
    child.once("exit", (code) =>
      code === 0
        ? resolve()
        : reject(
            new Error(
              "La operación SQL local falló. Revisa la instancia, los permisos de Windows y el diagnóstico anterior.",
            ),
          ),
    );
  });
}
main().catch((error) => {
  console.error(
    `SGLC local: ${databaseError(error).status === 500 ? (error as Error).message : databaseError(error).message}`,
  );
  process.exitCode = 1;
});
