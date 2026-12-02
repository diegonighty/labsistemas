import { readFile, writeFile, access, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  parseEnv,
  validateConfig,
  newConfig,
  passwordHash,
  sqlHex,
  sqlcmdArgs,
  redact,
} from "./lib.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const envPath = path.join(root, ".env");
const compose = [
  "compose",
  "--env-file",
  envPath,
  "-f",
  path.join(root, "compose.yaml"),
];
let config;
let bootstrapHash;
async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}
async function initEnv() {
  if (await exists(envPath)) {
    console.log("database/.env ya existe: no se sobrescribió.");
    return;
  }
  const values = newConfig();
  await writeFile(
    envPath,
    "# Credenciales locales generadas. No publicar ni compartir.\n" +
      Object.entries(values)
        .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
        .join("\n") +
      "\n",
    { flag: "wx", mode: 0o600 },
  );
  console.log(
    "Credenciales locales generadas en database/.env; no se muestran en consola.",
  );
}
function run(
  binary,
  args,
  { input, env, capture = false, allowFailure = false } = {},
) {
  return new Promise((resolve, reject) => {
    let stdout = "",
      stderr = "";
    const child = spawn(binary, args, {
      cwd: root,
      env: { ...process.env, ...env },
      windowsHide: true,
      shell: false,
      stdio: ["pipe", "pipe", "pipe"],
    });
    child.on("error", () =>
      reject(
        new Error(
          `No se pudo ejecutar ${binary}. Instala Docker Desktop y habilita contenedores Linux.`,
        ),
      ),
    );
    child.stdout.on("data", (d) => {
      stdout += d.toString();
      if (!capture)
        process.stdout.write(config ? redact(d.toString(), config) : d);
    });
    child.stderr.on("data", (d) => {
      stderr += d.toString();
      if (!capture)
        process.stderr.write(config ? redact(d.toString(), config) : d);
    });
    child.on("close", (code) => {
      if (code !== 0 && !allowFailure)
        reject(
          new Error(
            config
              ? redact(
                  stderr || stdout || `El comando terminó con código ${code}.`,
                  config,
                )
              : `El comando terminó con código ${code}.`,
          ),
        );
      else resolve({ code, stdout, stderr });
    });
    child.stdin.on("error", () => {});
    child.stdin.end(input || "");
  });
}
async function docker(args, options = {}) {
  return run("docker", [...compose, ...args], {
    ...options,
    env: { ...config, ...options.env },
  });
}
async function ensureDocker() {
  await run("docker", ["compose", "version"], { capture: true });
  const r = await run("docker", ["info", "--format", "{{.OSType}}"], {
    capture: true,
  });
  if (r.stdout.trim() !== "linux")
    throw new Error(
      "Activa Docker Desktop con el motor de contenedores Linux.",
    );
}
async function sql(
  database,
  {
    file,
    input,
    login = "sa",
    password = config.MSSQL_SA_PASSWORD,
    capture = false,
    allowFailure = false,
    demo = false,
    runToken = "",
  } = {},
) {
  bootstrapHash ??= await passwordHash(config.SGLC_ADMIN_PASSWORD);
  const env = {
    SQLCMDPASSWORD: password,
    DatabaseName: database,
    ApiPasswordHex: sqlHex(config.SGLC_API_PASSWORD),
    ReportPasswordHex: sqlHex(config.SGLC_REPORT_PASSWORD),
    SupportPasswordHex: sqlHex(config.SGLC_SUPPORT_PASSWORD),
    AdminEmailHex: sqlHex(config.SGLC_ADMIN_EMAIL.toLowerCase()),
    BootstrapHashHex: sqlHex(bootstrapHash),
    DemoHashHex: demo ? sqlHex(await passwordHash("PruebaSGLC2026!")) : "00",
    RunToken: runToken,
  };
  return docker(sqlcmdArgs(database, login, file), {
    input,
    env,
    capture,
    allowFailure,
  });
}
async function install(database) {
  // CREATE DATABASE necesita conexión a master; sqlcmd -d debe apuntar a una base ya existente.
  bootstrapHash ??= await passwordHash(config.SGLC_ADMIN_PASSWORD);
  const env = {
    SQLCMDPASSWORD: config.MSSQL_SA_PASSWORD,
    DatabaseName: database,
    ApiPasswordHex: sqlHex(config.SGLC_API_PASSWORD),
    ReportPasswordHex: sqlHex(config.SGLC_REPORT_PASSWORD),
    SupportPasswordHex: sqlHex(config.SGLC_SUPPORT_PASSWORD),
    AdminEmailHex: sqlHex(config.SGLC_ADMIN_EMAIL.toLowerCase()),
    BootstrapHashHex: sqlHex(bootstrapHash),
    DemoHashHex: "00",
    RunToken: "",
  };
  const args = sqlcmdArgs(database, "sa", "sql/install.sql");
  args[args.indexOf("-d") + 1] = "master";
  await docker(args, { env });
  for (const [login, key] of [
    ["sglc_itpn_api", "SGLC_API_PASSWORD"],
    ["sglc_itpn_reportes", "SGLC_REPORT_PASSWORD"],
    ["sglc_itpn_soporte", "SGLC_SUPPORT_PASSWORD"],
  ]) {
    await sql(database, {
      login,
      password: config[key],
      input: "SET NOCOUNT ON; SELECT USER_NAME() AS usuario_tecnico;\nGO\n",
    });
  }
}
async function concurrency(database) {
  const runToken = randomUUID().replaceAll("-", "");
  const fixture = await sql(database, {
    file: "tests/03_concurrency_fixture.sql",
    runToken,
    capture: true,
  });
  const match = /SGLC_FIXTURE\|([a-f0-9-]{36})\|([a-f0-9-]{36})/i.exec(
    fixture.stdout,
  );
  if (!match) throw new Error("No se obtuvo la preparación de concurrencia.");
  const [, actor, equipment] = match;
  let release;
  const ready = new Promise((r) => {
    release = r;
  });
  // El bloqueo de preparación hace que las dos conexiones esperen antes de competir.
  const env = {
    SQLCMDPASSWORD: config.MSSQL_SA_PASSWORD,
    DatabaseName: database,
    ApiPasswordHex: "00",
    ReportPasswordHex: "00",
    SupportPasswordHex: "00",
    AdminEmailHex: "00",
    BootstrapHashHex: "00",
    DemoHashHex: "00",
    RunToken: runToken,
  };
  const holder = spawn("docker", [...compose, ...sqlcmdArgs(database)], {
    cwd: root,
    env: { ...process.env, ...config, ...env },
    windowsHide: true,
    shell: false,
    stdio: ["pipe", "pipe", "pipe"],
  });
  holder.stdin.on("error", () => {});
  let holderError = "",
    holderOutput = "";
  holder.stdout.on("data", (d) => {
    holderOutput += d.toString();
    if (holderOutput.includes("SGLC_LOCK_READY")) release();
  });
  holder.stderr.on("data", (d) => {
    holderError += d.toString();
    if (holderError.includes("SGLC_LOCK_READY")) release();
  });
  const holderDone = new Promise((resolve, reject) => {
    holder.on("error", reject);
    holder.on("close", (code) =>
      code === 0
        ? resolve()
        : reject(
            new Error(
              holderError || "Falló la conexión que retiene el bloqueo.",
            ),
          ),
    );
  });
  holder.stdin.end(
    "SET NOCOUNT ON; BEGIN TRANSACTION; EXEC api.usp_BloquearOperacion; RAISERROR('SGLC_LOCK_READY',10,1) WITH NOWAIT; WAITFOR DELAY '00:00:03'; COMMIT;\nGO\n",
  );
  let timer;
  try {
    await Promise.race([
      ready,
      holderDone.then(() => {
        throw new Error("La preparación terminó sin anunciar el bloqueo.");
      }),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Tiempo de espera al preparar concurrencia.")),
          15000,
        );
      }),
    ]);
    const command = `DECLARE @id uniqueidentifier; EXEC api.usp_IniciarMantenimiento @ActorId='${actor}',@IdEquipo='${equipment}',@Tipo=N'Preventivo',@Diagnostico=N'Prueba concurrente',@Acciones=N'Revisión simultánea',@IdMantenimiento=@id OUTPUT;\nGO\n`;
    const results = await Promise.all([
      sql(database, { input: command, capture: true, allowFailure: true }),
      sql(database, { input: command, capture: true, allowFailure: true }),
    ]);
    await holderDone;
    if (
      results.filter((r) => r.code === 0).length !== 1 ||
      !results.some((r) => r.code !== 0 && /51006/.test(r.stderr + r.stdout))
    )
      throw new Error(
        "La prueba concurrente no produjo exactamente una intervención y un rechazo 51006.",
      );
    await sql(database, {
      input: `IF (SELECT COUNT(*) FROM dbo.Mantenimiento WHERE id_equipo='${equipment}' AND fecha_fin IS NULL)<>1 THROW 51999,N'Concurrencia: conteo incorrecto.',1; IF NOT EXISTS(SELECT 1 FROM dbo.Equipo WHERE id_equipo='${equipment}' AND estado=N'En mantenimiento') THROW 51999,N'Concurrencia: estado incorrecto.',1; PRINT N'PASS: dos conexiones, una sola intervención activa.';\nGO\n`,
    });
  } finally {
    clearTimeout(timer);
    if (holder.exitCode === null) holder.kill();
    await holderDone.catch(() => {});
  }
}
async function main() {
  const action = process.argv[2] || "help";
  if (action === "help") {
    console.log(
      "Comandos: env, up, setup, install, seed, test, rubric, status, logs, down, backup",
    );
    return;
  }
  if (action === "env") {
    await initEnv();
    return;
  }
  if (action === "setup") await initEnv();
  if (!(await exists(envPath)))
    throw new Error("Ejecuta primero npm run db:env.");
  config = validateConfig(parseEnv(await readFile(envPath, "utf8")));
  await ensureDocker();
  if (action === "status") {
    await docker(["ps"]);
    return;
  }
  if (action === "logs") {
    await docker(["logs", "--tail", "80", "sqlserver"]);
    return;
  }
  if (action === "down") {
    await docker(["down"]);
    console.log("Contenedor detenido. Los volúmenes y los datos se conservan.");
    return;
  }
  if (["up", "setup", "test"].includes(action))
    await docker(["up", "-d", "--wait", "--wait-timeout", "240"]);
  if (action === "up") return;
  if (["setup", "install"].includes(action)) {
    await install("SGLC_ITPN");
    return;
  }
  if (action === "seed") {
    await sql("SGLC_ITPN", { file: "sql/07_demo.sql", demo: true });
    return;
  }
  if (action === "rubric") {
    await sql("SGLC_ITPN", { file: "sql/08_queries.sql" });
    await sql("SGLC_ITPN", { file: "tests/04_rubric.sql" });
    return;
  }
  if (action === "test") {
    const database = "SGLC_ITPN_Pruebas";
    await install(database);
    for (const file of ["tests/01_functional.sql", "tests/02_permissions.sql"])
      await sql(database, { file, runToken: randomUUID().replaceAll("-", "") });
    await concurrency(database);
    await sql(database, { file: "tests/04_rubric.sql" });
    console.log(
      "Pruebas completadas en SGLC_ITPN_Pruebas; la base de la aplicación no se ha vaciado.",
    );
    return;
  }
  if (action === "backup") {
    const stamp = new Date().toISOString().replace(/[-:.]/g, "");
    const name = `SGLC_ITPN_${stamp}_${randomUUID().slice(0, 8)}.bak`;
    await sql("SGLC_ITPN", {
      input: `BACKUP DATABASE [SGLC_ITPN] TO DISK=N'/var/opt/mssql/data/${name}' WITH CHECKSUM,STATS=10; RESTORE VERIFYONLY FROM DISK=N'/var/opt/mssql/data/${name}' WITH CHECKSUM;\nGO\n`,
    });
    const backupDir = path.join(root, "backups");
    await mkdir(backupDir, { recursive: true });
    await docker([
      "cp",
      `sqlserver:/var/opt/mssql/data/${name}`,
      path.join(backupDir, name),
    ]);
    console.log(`Backup verificado y copiado a database/backups/${name}`);
    return;
  }
  throw new Error(
    "Comando desconocido; ejecuta node database/tools/db.mjs help.",
  );
}
main().catch((error) => {
  console.error(
    `SGLC DB: ${config ? redact(error.message, config) : error.message}`,
  );
  process.exitCode = 1;
});
