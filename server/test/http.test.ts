import test from "node:test";
import assert from "node:assert/strict";
import { createServer, request as httpRequest, type Server } from "node:http";
import { createApp } from "../app.js";
import { parseConfig } from "../config.js";
import {
  SqlDatabase,
  workspace,
  type Database,
  type DbResult,
  type Params,
  type Row,
} from "../db.js";
const ids = {
  admin: "a0000000-0000-4000-8000-000000000001",
  student: "a0000000-0000-4000-8000-000000000002",
  coord: "a0000000-0000-4000-8000-000000000003",
  equipment: "b0000000-0000-4000-8000-000000000001",
  lab: "c0000000-0000-4000-8000-000000000001",
  category: "d0000000-0000-4000-8000-000000000001",
  incident: "e0000000-0000-4000-8000-000000000001",
  maintenance: "f0000000-0000-4000-8000-000000000001",
};
const passwords = {
  hash: async (p: string) => `hash:${p}`,
  verify: async (p: string, h: string) => h === `hash:${p}`,
};
class FakeDatabase implements Database {
  calls: { name: string; params: Params }[] = [];
  users: Row[] = [
    ["admin", ids.admin, "Responsable"],
    ["student", ids.student, "Alumno"],
    ["coord", ids.coord, "Coordinación"],
  ].map(([name, id, role]) => ({
    id,
    name,
    email: `${name}@sglc.example`,
    identifier: name,
    department: "Sistemas",
    role,
    active: true,
    passwordHash: "hash:Laboratorio2026!",
  }));
  sessions = new Map<string, Row>();
  fail?: unknown;
  async health() {
    if (this.fail) throw this.fail;
  }
  async close() {}
  async execute(name: string, params: Params = {}): Promise<DbResult> {
    this.calls.push({ name, params });
    if (this.fail) throw this.fail;
    const rows = (items: Row[] = []) => ({ recordsets: [items] });
    if (name.endsWith("ObtenerCredencial"))
      return rows(
        this.users.filter(
          (u) => u.email === params.Login || u.identifier === params.Login,
        ),
      );
    const key =
      params.TokenHash instanceof Buffer
        ? params.TokenHash.toString("hex")
        : "";
    if (name.endsWith("CrearSesion")) {
      this.sessions.set(
        key,
        this.users.find((u) => u.id === params.ActorId)!,
      );
      return rows();
    }
    if (name.endsWith("ResolverSesion")) {
      const user = this.sessions.get(key);
      return rows(user?.active ? [user] : []);
    }
    if (name.endsWith("RevocarSesion")) {
      this.sessions.delete(key);
      return rows();
    }
    if (name.endsWith("CambiarHash")) {
      const user = this.users.find((u) => u.id === params.ActorId)!;
      user.passwordHash = params.HashNuevo;
      for (const [token, owner] of this.sessions)
        if (owner.id === user.id) this.sessions.delete(token);
      return rows();
    }
    if (name.endsWith("ObtenerWorkspace")) {
      const actor = this.users.find((u) => u.id === params.ActorId)!;
      const users = actor.role === "Alumno" ? [actor] : this.users;
      return {
        recordsets: [
          users,
          [],
          [],
          [
            {
              id: ids.equipment,
              code: "TEST-1",
              createdAt: new Date("2026-12-01T10:00:00Z"),
              passwordHash: "never-public",
            },
          ],
          [],
          actor.role === "Alumno"
            ? []
            : [
                {
                  id: ids.maintenance,
                  incidentId: null,
                  finishedAt: null,
                  result: null,
                },
              ],
          actor.role === "Alumno"
            ? []
            : [
                {
                  id: 2n,
                  actorId: null,
                  createdAt: new Date("2026-12-01T10:00:00Z"),
                },
              ],
        ],
      };
    }
    return rows();
  }
}
async function fixture(t: test.TestContext) {
  const db = new FakeDatabase();
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as { port: number }).port;
  const config = { ...parseConfig({}), port };
  server.on(
    "request",
    createApp({ database: db, config, passwords, logger: () => {} }),
  );
  t.after(() => stop(server));
  const base = `http://127.0.0.1:${port}`;
  const request = (
    route: string,
    {
      method = "GET",
      body,
      cookie,
      headers = {},
    }: {
      method?: string;
      body?: unknown;
      cookie?: string;
      headers?: Record<string, string>;
    } = {},
  ) =>
    fetch(`${base}/api/v1${route}`, {
      method,
      headers: {
        origin: base,
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const login = async (name = "admin") => {
    const response = await request("/auth/login", {
      method: "POST",
      body: { email: name, password: "Laboratorio2026!" },
    });
    assert.equal(response.status, 200);
    return response.headers.get("set-cookie")!.split(";")[0];
  };
  return { db, request, login, base };
}
async function stop(server: Server) {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
}
test("el workspace exige sesión; no acepta tokens malformados", async (t) => {
  const f = await fixture(t);
  assert.equal((await f.request("/workspace")).status, 401);
  assert.equal(
    (await f.request("/workspace", { cookie: "sglc_session=mal" })).status,
    401,
  );
  assert.equal(f.db.calls.length, 0);
});
test("login crea cookie HttpOnly y guarda solo SHA-256; logout revoca", async (t) => {
  const f = await fixture(t);
  const response = await f.request("/auth/login", {
    method: "POST",
    body: { email: "admin", password: "Laboratorio2026!" },
  });
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie")!;
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Path=\/api\/v1/);
  const user = (await response.json()) as Row;
  assert.equal(user.id, ids.admin);
  assert.ok(!("passwordHash" in user));
  const saved = f.db.calls.find((x) => x.name.endsWith("CrearSesion"))!.params;
  assert.ok(Buffer.isBuffer(saved.TokenHash));
  assert.equal((saved.TokenHash as Buffer).length, 32);
  assert.ok(!cookie.includes((saved.TokenHash as Buffer).toString("hex")));
  const token = cookie.split(";")[0];
  assert.equal((await f.request("/auth/me", { cookie: token })).status, 200);
  assert.equal(
    (await f.request("/auth/logout", { method: "POST", cookie: token })).status,
    204,
  );
  assert.equal((await f.request("/auth/me", { cookie: token })).status, 401);
});
test("credenciales incorrectas, cuenta inexistente e inactiva tienen respuesta neutra", async (t) => {
  const f = await fixture(t);
  f.db.users[0].active = false;
  const messages = [];
  for (const email of ["admin", "student", "inexistente"]) {
    const res = await f.request("/auth/login", {
      method: "POST",
      body: { email, password: "incorrecta" },
    });
    assert.equal(res.status, 401);
    messages.push(await res.text());
  }
  assert.equal(new Set(messages).size, 1);
});
test("roles de consulta no pueden administrar ni iniciar mantenimiento", async (t) => {
  const f = await fixture(t);
  for (const name of ["student", "coord"]) {
    const cookie = await f.login(name);
    assert.equal(
      (await f.request("/labs", { method: "POST", cookie, body: {} })).status,
      403,
    );
    assert.equal(
      (await f.request("/maintenance", { method: "POST", cookie, body: {} }))
        .status,
      403,
    );
  }
  const coord = await f.login("coord");
  assert.equal(
    (await f.request("/incidents", { method: "POST", cookie: coord, body: {} }))
      .status,
    403,
  );
  assert.ok(
    !f.db.calls.some(
      (x) =>
        x.name.endsWith("GuardarLaboratorio") ||
        x.name.endsWith("IniciarMantenimiento"),
    ),
  );
});
test("el actor proviene de la sesión y un actor inyectado se rechaza", async (t) => {
  const f = await fixture(t);
  const cookie = await f.login("student");
  const body = {
    equipmentId: ids.equipment,
    description: "No enciende",
    priority: "Alta",
  };
  assert.equal(
    (
      await f.request("/incidents", {
        method: "POST",
        cookie,
        body: { ...body, ActorId: ids.admin },
      })
    ).status,
    422,
  );
  assert.equal(
    (await f.request("/incidents", { method: "POST", cookie, body })).status,
    204,
  );
  const call = f.db.calls.find((x) => x.name.endsWith("ReportarIncidencia"))!;
  assert.equal(call.params.ActorId, ids.student);
});
test("registro público limita roles y calcula el hash antes de SQL", async (t) => {
  const f = await fixture(t);
  const body = {
    name: "Nombre",
    email: "nuevo@sglc.example",
    identifier: "NUEVO",
    department: "Sistemas",
    role: "Alumno",
    password: "Contraseña2026!",
  };
  assert.equal(
    (
      await f.request("/auth/register", {
        method: "POST",
        body: { ...body, role: "Responsable" },
      })
    ).status,
    422,
  );
  assert.equal(
    (await f.request("/auth/register", { method: "POST", body })).status,
    204,
  );
  const call = f.db.calls.find((x) => x.name.endsWith("RegistrarCuenta"))!;
  assert.equal(call.params.IdRol, 4);
  assert.equal(call.params.PasswordHash, "hash:Contraseña2026!");
  assert.ok(!("Activo" in call.params));
  assert.ok(!("password" in call.params));
});
test("rechaza origen ajeno, origen ausente, Host ajeno y contenido no JSON", async (t) => {
  const f = await fixture(t);
  const body = { email: "admin", password: "Laboratorio2026!" };
  for (const origin of ["https://ajeno.example", ""])
    assert.equal(
      (
        await f.request("/auth/login", {
          method: "POST",
          body,
          headers: { origin },
        })
      ).status,
      403,
    );
  const wrongHost = await new Promise<number>((resolve, reject) => {
    const req = httpRequest(
      `${f.base}/api/v1/auth/login`,
      {
        method: "POST",
        headers: {
          host: "ajeno.example",
          origin: f.base,
          "content-type": "application/json",
        },
      },
      (res) => {
        res.resume();
        resolve(res.statusCode!);
      },
    );
    req.on("error", reject);
    req.end(JSON.stringify(body));
  });
  assert.equal(wrongHost, 403);
  assert.equal(
    (
      await f.request("/auth/login", {
        method: "POST",
        body,
        headers: { "content-type": "text/plain" },
      })
    ).status,
    415,
  );
  assert.equal(f.db.calls.length, 0);
});
test("workspace usa actor de sesión, limpia hashes y normaliza fechas, NULL y bigint", async (t) => {
  const f = await fixture(t);
  const cookie = await f.login();
  const res = await f.request("/workspace", { cookie });
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, Row[]>;
  assert.equal(Object.keys(body).length, 7);
  assert.equal(body.equipment[0].createdAt, "2026-12-01T10:00:00.000Z");
  assert.equal(body.maintenance[0].incidentId, "");
  assert.equal(body.audit[0].actorId, "");
  assert.equal(body.audit[0].id, "2");
  assert.ok(!JSON.stringify(body).includes("passwordHash"));
  assert.equal(f.db.calls.at(-1)!.params.ActorId, ids.admin);
});
test("SQL inesperado y conflictos no exponen detalles del motor", async (t) => {
  const f = await fixture(t);
  const cookie = await f.login();
  // ResolverSesion debe poder terminar antes de fallar el comando.
  const execute = f.db.execute.bind(f.db);
  f.db.execute = async (name, params) => {
    if (name.endsWith("GuardarCategoria"))
      throw { number: 51003, message: "secreto SQL contraseña" };
    return execute(name, params);
  };
  const res = await f.request("/categories", {
    method: "POST",
    cookie,
    body: { name: "Duplicada", description: "" },
  });
  assert.equal(res.status, 409);
  assert.ok(!(await res.text()).includes("secreto"));
  f.db.fail = { code: "ELOGIN", message: "clave=privada" };
  const health = await f.request("/health");
  assert.equal(health.status, 503);
  assert.ok(!(await health.text()).includes("privada"));
});
test("tipos y longitudes inválidos se rechazan antes del procedimiento", async (t) => {
  const f = await fixture(t);
  const cookie = await f.login();
  const body = {
    name: "Laboratorio",
    building: "A",
    capacity: "30",
    state: "Operativo",
  };
  assert.equal(
    (await f.request("/labs", { method: "POST", cookie, body })).status,
    422,
  );
  assert.equal(
    (
      await f.request("/labs/no-es-uuid", {
        method: "PATCH",
        cookie,
        body: { ...body, capacity: 30 },
      })
    ).status,
    422,
  );
  assert.equal(
    (
      await f.request("/categories", {
        method: "POST",
        cookie,
        body: { name: "x".repeat(51), description: "" },
      })
    ).status,
    422,
  );
  assert.ok(
    !f.db.calls.some(
      (x) =>
        x.name.endsWith("GuardarLaboratorio") ||
        x.name.endsWith("GuardarCategoria"),
    ),
  );
});
test("acepta GUID secuenciales de SQL Server aunque no tengan bits RFC de versión", async (t) => {
  const f = await fixture(t);
  const cookie = await f.login();
  const res = await f.request("/equipment", {
    method: "POST",
    cookie,
    body: {
      code: "SEQ",
      serial: "SEQ-1",
      brand: "Dell",
      model: "Prueba",
      labId: "4098943F-EBED-F111-AAC2-AEF23C480695",
      categoryId: ids.category,
      state: "Disponible",
    },
  });
  assert.equal(res.status, 204);
});
test("todas las mutaciones del panel traducen campos a procedimientos constantes", async (t) => {
  const f = await fixture(t);
  const cookie = await f.login();
  const cases: [string, string, unknown, string][] = [
    [
      "POST",
      "/labs",
      { name: "Lab", building: "A", capacity: 30, state: "Operativo" },
      "GuardarLaboratorio",
    ],
    [
      "POST",
      "/categories",
      { name: "PC", description: "" },
      "GuardarCategoria",
    ],
    [
      "POST",
      "/equipment",
      {
        code: "PC';--",
        serial: "S1",
        brand: "Dell",
        model: "1",
        labId: ids.lab,
        categoryId: ids.category,
        state: "Disponible",
      },
      "GuardarEquipo",
    ],
    [
      "POST",
      "/users",
      {
        name: "Docente",
        email: "nuevo@sglc.example",
        identifier: "N1",
        department: "Sistemas",
        role: "Docente",
        active: true,
        password: "Laboratorio2026!",
      },
      "GuardarUsuario",
    ],
    [
      "PATCH",
      `/incidents/${ids.incident}`,
      { state: "En revisión" },
      "RevisarIncidencia",
    ],
    [
      "POST",
      "/maintenance",
      {
        equipmentId: ids.equipment,
        incidentId: "",
        type: "Preventivo",
        diagnosis: "Revisión",
        actions: "Limpiar",
      },
      "IniciarMantenimiento",
    ],
    [
      "PATCH",
      `/maintenance/${ids.maintenance}`,
      { actions: "Limpieza" },
      "ActualizarMantenimiento",
    ],
    [
      "POST",
      `/maintenance/${ids.maintenance}/finish`,
      { actions: "Listo", result: "Disponible" },
      "FinalizarMantenimiento",
    ],
    [
      "PATCH",
      "/auth/me",
      { name: "Nombre", department: "Sistemas" },
      "ActualizarPerfil",
    ],
  ];
  for (const [method, route, body, name] of cases) {
    const res = await f.request(route, { method, cookie, body });
    assert.equal(res.status, 204, `${route}: ${await res.text()}`);
    assert.equal(f.db.calls.at(-1)!.name, `api.usp_${name}`);
    assert.equal(f.db.calls.at(-1)!.params.ActorId, ids.admin);
  }
  assert.equal(
    f.db.calls.find((x) => x.name.endsWith("GuardarEquipo"))!.params.Codigo,
    "PC';--",
  );
  assert.equal(
    f.db.calls.find((x) => x.name.endsWith("IniciarMantenimiento"))!.params
      .IdIncidencia,
    null,
  );
});
test("If-Match se valida y se envía como ocho bytes", async (t) => {
  const f = await fixture(t);
  const cookie = await f.login();
  const body = { name: "PC", description: "" };
  assert.equal(
    (
      await f.request(`/categories/${ids.category}`, {
        method: "PATCH",
        cookie,
        body,
        headers: { "if-match": "0x01" },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await f.request(`/categories/${ids.category}`, {
        method: "PATCH",
        cookie,
        body,
        headers: { "if-match": '"0x0000000000000001"' },
      })
    ).status,
    204,
  );
  assert.equal(
    (f.db.calls.at(-1)!.params.VersionEsperada as Buffer).toString("hex"),
    "0000000000000001",
  );
});
test("cambio de contraseña verifica la actual, revoca sesiones y elimina cookie", async (t) => {
  const f = await fixture(t);
  const cookie = await f.login();
  assert.equal(
    (
      await f.request("/auth/password", {
        method: "PUT",
        cookie,
        body: { current: "incorrecta", next: "NuevaContraseña2026!" },
      })
    ).status,
    422,
  );
  const res = await f.request("/auth/password", {
    method: "PUT",
    cookie,
    body: { current: "Laboratorio2026!", next: "NuevaContraseña2026!" },
  });
  assert.equal(res.status, 204);
  assert.match(res.headers.get("set-cookie")!, /Expires=Thu, 01 Jan 1970/);
  assert.equal((await f.request("/auth/me", { cookie })).status, 401);
});
test("recuperación responde neutro y no simula correo ni consulta existencia", async (t) => {
  const f = await fixture(t);
  assert.equal(
    (
      await f.request("/auth/recovery", {
        method: "POST",
        body: { email: "nadie@sglc.example" },
      })
    ).status,
    204,
  );
  assert.equal(f.db.calls.length, 0);
});
test("login tiene límite de intentos independiente del frontend", async (t) => {
  const f = await fixture(t);
  for (let i = 0; i < 10; i++)
    assert.equal(
      (
        await f.request("/auth/login", {
          method: "POST",
          body: { email: "nadie", password: "incorrecta" },
        })
      ).status,
      401,
    );
  assert.equal(
    (
      await f.request("/auth/login", {
        method: "POST",
        body: { email: "nadie", password: "incorrecta" },
      })
    ).status,
    429,
  );
});
test("rutas API desconocidas devuelven JSON y el workspace incompleto falla", async (t) => {
  const f = await fixture(t);
  const cookie = await f.login();
  const res = await f.request("/no-existe", { cookie });
  assert.equal(res.status, 404);
  assert.match(res.headers.get("content-type")!, /json/);
  assert.throws(() => workspace({ recordsets: [[]] }), /incompleto/);
});
test("configuración Windows/SQL y nombres de instancia se validan sin revelar claves", () => {
  assert.equal(parseConfig({}).dbAuth, "windows");
  assert.equal(
    parseConfig({ DB_SERVER: "localhost\\SQLEXPRESS" }).dbServer,
    "localhost\\SQLEXPRESS",
  );
  assert.throws(
    () => parseConfig({ DB_AUTH: "sql", DB_PASSWORD: "" }),
    /Completa/,
  );
  assert.throws(
    () => parseConfig({ DB_SERVER: "localhost\\SQLEXPRESS", DB_PORT: "1433" }),
    /instancia/,
  );
  assert.throws(
    () =>
      parseConfig({
        DB_AUTH: "sql",
        DB_PASSWORD: "no-mostrar",
        APP_PORT: "mal",
      }),
    (e) => !(e as Error).message.includes("no-mostrar"),
  );
});
test("el repositorio rechaza procedimientos fuera del contrato antes de conectar", async () => {
  await assert.rejects(
    new SqlDatabase(parseConfig({})).execute("dbo.procedimiento_ajeno"),
    /contrato/,
  );
});
