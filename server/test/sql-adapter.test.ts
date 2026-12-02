import test from "node:test";
import assert from "node:assert/strict";
import sql from "mssql";
import { SqlDatabase } from "../db.js";
import { parseConfig } from "../config.js";
function driver() {
  const state = {
    config: undefined as sql.config | undefined,
    inputs: [] as { name: string; value: unknown }[],
    batch: "",
    closed: 0,
    created: 0,
    fail: false,
  };
  class Pool {
    constructor(config: sql.config) {
      state.config = config;
      state.created++;
    }
    on() {
      return this;
    }
    async connect() {
      return this;
    }
    async close() {
      state.closed++;
    }
    request() {
      return {
        input(name: string, _type: unknown, value: unknown) {
          state.inputs.push({ name, value });
          return this;
        },
        async query(batch: string) {
          state.batch = batch;
          if (state.fail) throw { code: "ETIMEOUT" };
          return { recordsets: [[]] };
        },
      };
    }
  }
  return {
    state,
    sql: { ...sql, ConnectionPool: Pool } as unknown as typeof sql,
  };
}
test("ODBC recibe confianza de certificado explícita y autenticación integrada", async () => {
  const fake = driver();
  const db = new SqlDatabase(parseConfig({}), fake.sql);
  await db.health();
  const config = fake.state.config!;
  const native = config as sql.config & {
    driver: string;
    beforeConnect: (value: { conn_str: string }) => void;
  };
  assert.equal(native.driver, "ODBC Driver 18 for SQL Server");
  assert.equal(
    (native.options as { trustedConnection?: boolean }).trustedConnection,
    true,
  );
  const connection = {
    conn_str: "Driver={ODBC Driver 18 for SQL Server};Encrypt=Yes;",
  };
  native.beforeConnect(connection);
  assert.match(connection.conn_str, /TrustServerCertificate=Yes;/);
  await db.close();
});
test("SQL separa valores de texto del batch y prepara opciones de índices filtrados", async () => {
  const fake = driver();
  const db = new SqlDatabase(parseConfig({}), fake.sql);
  const value = "nombre'; DROP TABLE Equipo;--";
  await db.execute("api.usp_GuardarCategoria", {
    ActorId: "a0000000-0000-4000-8000-000000000001",
    Nombre: value,
    Descripcion: "",
    IdCategoria: null,
    VersionEsperada: null,
  });
  assert.ok(!fake.state.batch.includes(value));
  assert.equal(
    fake.state.inputs.find((x) => x.name === "Nombre")!.value,
    value,
  );
  assert.match(fake.state.batch, /SET ARITHABORT ON/);
  assert.match(
    fake.state.batch,
    /EXEC api\.usp_GuardarCategoria @ActorId=@ActorId/,
  );
  assert.equal(
    (fake.state.batch.match(/sp_set_session_context/g) || []).length,
    3,
  );
  assert.ok(!fake.state.batch.includes("BEGIN TRANSACTION"));
  assert.match(fake.state.batch, /@VersionEsperada=NULL/);
  assert.ok(!fake.state.inputs.some((x) => x.name === "VersionEsperada"));
  await db.close();
});
test("un timeout descarta el pool antes de atender otra solicitud", async () => {
  const fake = driver();
  const db = new SqlDatabase(parseConfig({}), fake.sql);
  fake.state.fail = true;
  await assert.rejects(
    db.execute("api.usp_ResolverSesion", { TokenHash: Buffer.alloc(32) }),
  );
  assert.equal(fake.state.closed, 1);
  fake.state.fail = false;
  await db.execute("api.usp_ResolverSesion", { TokenHash: Buffer.alloc(32) });
  assert.equal(fake.state.created, 2);
  await db.close();
});
