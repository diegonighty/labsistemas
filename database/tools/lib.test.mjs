import test from "node:test";
import assert from "node:assert/strict";
import {
  newConfig,
  parseEnv,
  validateConfig,
  sqlHex,
  passwordHash,
  verifyPassword,
  sqlcmdArgs,
  redact,
} from "./lib.mjs";
test("las credenciales generadas son independientes y válidas", () => {
  const c = validateConfig(newConfig());
  const passwords = Object.entries(c)
    .filter(([k]) => k.endsWith("PASSWORD"))
    .map(([, v]) => v);
  assert.equal(new Set(passwords).size, 5);
  for (const p of passwords) {
    assert.ok(p.length >= 16);
    assert.match(p, /[A-Z]/);
    assert.match(p, /[a-z]/);
    assert.match(p, /[0-9]/);
    assert.match(p, /[!]/);
  }
});
test("el archivo generado se puede leer sin perder símbolos de contraseña", () => {
  const c = newConfig();
  c.SGLC_API_PASSWORD = "Prueba!$abc#123456789";
  const file = Object.entries(c)
    .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
    .join("\r\n");
  assert.deepEqual(parseEnv(file), c);
  assert.equal(
    parseEnv("MSSQL_SA_PASSWORD='Cadena$literal#123456'\n").MSSQL_SA_PASSWORD,
    "Cadena$literal#123456",
  );
});
test("se rechazan claves repetidas y variables de ejecución ajenas", () => {
  assert.throws(
    () => parseEnv("MSSQL_PORT=14333\nMSSQL_PORT=14334"),
    /repetida/,
  );
  assert.throws(() => parseEnv("NODE_OPTIONS=--require otra-cosa"), /inválida/);
});
test("el diagnóstico de configuración no revela la contraseña inválida", () => {
  const c = newConfig();
  c.SGLC_API_PASSWORD = "secreto";
  assert.throws(
    () => validateConfig(c),
    (e) =>
      !e.message.includes("secreto") && e.message.includes("SGLC_API_PASSWORD"),
  );
});
test("la imagen y el puerto se limitan al alcance de SQL Server", () => {
  assert.throws(
    () =>
      validateConfig({ ...newConfig(), MSSQL_IMAGE: "otro/servidor:latest" }),
    /oficial/,
  );
  assert.throws(
    () => validateConfig({ ...newConfig(), MSSQL_PORT: "14333;comando" }),
    /puerto/,
  );
});
test("valores SQL se codifican como hexadecimal UTF-16 sin interpolar comillas", () => {
  const value = "á'); DROP TABLE x;--";
  const hex = sqlHex(value);
  assert.match(hex, /^[0-9a-f]+$/);
  assert.equal(Buffer.from(hex, "hex").toString("utf16le"), value);
});
test("sqlcmd recibe nombres de variables y nunca un argumento -P", () => {
  const args = sqlcmdArgs("SGLC_ITPN", "sglc_itpn_api", "sql/install.sql");
  assert.ok(!args.includes("-P"));
  assert.ok(args.includes("SQLCMDPASSWORD"));
  assert.ok(args.includes("-b"));
  assert.ok(args.includes("-T"));
  assert.throws(() => sqlcmdArgs("master"), /alcance/);
  assert.throws(() => sqlcmdArgs("SGLC_ITPN", "otro"), /permitido/);
});
test("los mensajes omiten las cinco contraseñas locales", () => {
  const c = newConfig();
  const text = Object.values(c).join(" ");
  const clean = redact(text, c);
  for (const [k, v] of Object.entries(c))
    if (k.endsWith("PASSWORD")) assert.ok(!clean.includes(v));
});
test("scrypt usa sal aleatoria, verifica correctamente y rechaza otra contraseña", async () => {
  const password = "Prueba de contraseña 2026!";
  const a = await passwordHash(password),
    b = await passwordHash(password);
  assert.notEqual(a, b);
  assert.ok(!a.includes(password));
  assert.ok(await verifyPassword(password, a));
  assert.ok(!(await verifyPassword("incorrecta", a)));
  assert.ok(!(await verifyPassword(password, "$scrypt$999999999$8$1$mal$mal")));
});
