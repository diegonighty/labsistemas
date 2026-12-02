import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { root, loadConfig } from "../config.js";
import { SqlDatabase } from "../db.js";
import { createApp } from "../app.js";
import { databaseError } from "../errors.js";
import { parseEnv } from "../../database/tools/lib.mjs";
async function main() {
  // Este flujo siempre usa la base aislada, aunque server/.env apunte a la aplicación.
  const config = { ...(await loadConfig()), dbName: "SGLC_ITPN_Pruebas" };
  const credentials = parseEnv(
    await readFile(path.join(root, "database/.env"), "utf8"),
  );
  const db = new SqlDatabase(config);
  const server = createServer();
  try {
    await db.health();
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    config.port = (server.address() as { port: number }).port;
    server.on("request", createApp({ config, database: db }));
    const base = `http://127.0.0.1:${config.port}`;
    const tag = randomUUID().replaceAll("-", "").slice(0, 10);
    async function request(
      route: string,
      {
        method = "GET",
        body,
        cookie,
      }: { method?: string; body?: unknown; cookie?: string } = {},
    ) {
      return fetch(`${base}/api/v1${route}`, {
        method,
        headers: {
          origin: base,
          ...(cookie ? { cookie } : {}),
          ...(body ? { "content-type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    }
    async function login(email: string, password: string) {
      const res = await request("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      assert.equal(
        res.status,
        200,
        "No se pudo iniciar sesión con las credenciales iniciales de la base de pruebas.",
      );
      return res.headers.get("set-cookie")!.split(";")[0];
    }
    const admin = await login(
      credentials.SGLC_ADMIN_EMAIL,
      credentials.SGLC_ADMIN_PASSWORD,
    );
    const snapshot = async () => {
      const res = await request("/workspace", { cookie: admin });
      assert.equal(res.status, 200);
      return (await res.json()) as Record<string, Record<string, unknown>[]>;
    };
    const command = async (
      route: string,
      body: unknown,
      cookie = admin,
      method = "POST",
    ) => {
      const res = await request(route, { method, body, cookie });
      assert.equal(res.status, 204, `${route}: ${await res.text()}`);
    };
    const labName = `HTTP-LAB-${tag}`,
      catName = `HTTP-CAT-${tag}`,
      code = `HTTP-${tag}`.toUpperCase(),
      email = `http-${tag}@sglc.example`,
      password = `Prueba!${randomUUID()}`;
    await command("/labs", {
      name: labName,
      building: "Pruebas HTTP",
      capacity: 1,
      state: "Operativo",
    });
    await command("/categories", {
      name: catName,
      description: "Fixture HTTP",
    });
    let data = await snapshot();
    const labId = data.labs.find((x) => x.name === labName)!.id;
    const categoryId = data.categories.find((x) => x.name === catName)!.id;
    await command("/equipment", {
      code,
      serial: `HTTP-S-${tag}`,
      brand: "Dell",
      model: "Prueba",
      labId,
      categoryId,
      state: "Disponible",
    });
    await command("/auth/register", {
      name: "Alumno HTTP",
      email,
      identifier: `H-${tag}`,
      department: "Pruebas",
      role: "Alumno",
      password,
    });
    data = await snapshot();
    const user = data.users.find((x) => x.email === email)!;
    assert.equal(user.active, false);
    const { id: userId, version: _version, ...account } = user;
    await command(
      `/users/${userId}`,
      { ...account, active: true },
      admin,
      "PATCH",
    );
    const student = await login(email, password);
    const equipmentId = data.equipment.find((x) => x.code === code)!.id;
    assert.equal(
      (await request("/labs", { method: "POST", cookie: student, body: {} }))
        .status,
      403,
    );
    await command(
      "/incidents",
      { equipmentId, description: "Falla HTTP reproducible", priority: "Alta" },
      student,
    );
    data = await snapshot();
    assert.equal(
      data.equipment.find((x) => x.id === equipmentId)!.state,
      "Fuera de servicio",
    );
    const incidentId = data.incidents.find(
      (x) => x.equipmentId === equipmentId,
    )!.id;
    await command("/maintenance", {
      equipmentId,
      incidentId,
      type: "Correctivo",
      diagnosis: "Revisión HTTP",
      actions: "Prueba inicial",
    });
    data = await snapshot();
    const maintenanceId = data.maintenance.find(
      (x) => x.equipmentId === equipmentId,
    )!.id;
    await command(`/maintenance/${maintenanceId}/finish`, {
      actions: "Reparación validada",
      result: "Disponible",
    });
    data = await snapshot();
    assert.equal(
      data.equipment.find((x) => x.id === equipmentId)!.state,
      "Disponible",
    );
    assert.equal(
      data.incidents.find((x) => x.id === incidentId)!.state,
      "Resuelta",
    );
    const own = await request("/workspace", { cookie: student });
    const restricted = (await own.json()) as typeof data;
    assert.equal(restricted.users.length, 1);
    assert.equal(restricted.users[0].id, userId);
    assert.equal(restricted.audit.length, 0);
    assert.equal(restricted.maintenance.length, 0);
    await command("/auth/logout", undefined, student);
    assert.equal((await request("/auth/me", { cookie: student })).status, 401);
    console.log(
      "PASS: HTTP + SQL real: login, registro pendiente, activación, permisos, inventario, incidencia, mantenimiento, filtros y logout en SGLC_ITPN_Pruebas.",
    );
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.close();
  }
}
main().catch((error) => {
  console.error(
    `La integración HTTP/SQL falló: ${error instanceof assert.AssertionError ? error.message : databaseError(error).message}`,
  );
  process.exitCode = 1;
});
