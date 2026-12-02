import { createRequire } from "node:module";
import type sqlTypes from "mssql";
import type { Config } from "./config.js";
type Value = string | number | boolean | Buffer | Date | null;
export type Params = Record<string, Value>;
export type Row = Record<string, unknown>;
export interface DbResult {
  recordsets: Row[][];
}
export interface Database {
  execute(procedure: string, params?: Params): Promise<DbResult>;
  health(): Promise<void>;
  close(): Promise<void>;
}
const require = createRequire(import.meta.url);
const types: Record<string, string> = {
  ActorId: "uuid",
  IdLaboratorio: "uuid",
  IdCategoria: "uuid",
  IdEquipo: "uuid",
  IdUsuario: "uuid",
  IdIncidencia: "uuid",
  IdMantenimiento: "uuid",
  Nombre: "text",
  Edificio: "text",
  Estado: "text",
  Descripcion: "text",
  Codigo: "text",
  Serie: "text",
  Marca: "text",
  Modelo: "text",
  Prioridad: "text",
  Tipo: "text",
  Diagnostico: "text",
  Acciones: "text",
  Resultado: "text",
  Correo: "text",
  Matricula: "text",
  Departamento: "text",
  PasswordHash: "ascii",
  HashAnterior: "ascii",
  HashNuevo: "ascii",
  Capacidad: "int",
  IdRol: "tinyint",
  Activo: "bit",
  VersionEsperada: "version",
  TokenHash: "token",
  ExpiraEn: "date",
  AnteriorA: "date",
  Login: "text",
};
const procedures = new Set(
  [
    "GuardarLaboratorio",
    "GuardarCategoria",
    "GuardarEquipo",
    "GuardarUsuario",
    "RegistrarCuenta",
    "ReportarIncidencia",
    "RevisarIncidencia",
    "IniciarMantenimiento",
    "ActualizarMantenimiento",
    "FinalizarMantenimiento",
    "ActualizarPerfil",
    "CambiarHash",
    "CrearSesion",
    "RevocarSesion",
    "DepurarSesiones",
    "ObtenerCredencial",
    "ResolverSesion",
    "ObtenerWorkspace",
    "ConsultarEquipos",
    "BuscarEquipo",
  ].map((x) => `api.usp_${x}`),
);
export class SqlDatabase implements Database {
  private poolPromise?: Promise<sqlTypes.ConnectionPool>;
  private driver?: typeof sqlTypes;
  constructor(
    private config: Config,
    driver?: typeof sqlTypes,
  ) {
    this.driver = driver;
  }
  private library(): typeof sqlTypes {
    if (!this.driver) {
      try {
        this.driver = require(
          this.config.dbAuth === "windows" ? "mssql/msnodesqlv8" : "mssql",
        ) as typeof sqlTypes;
      } catch {
        throw new Error(
          "No se pudo cargar el controlador SQL. Para Windows ejecuta npm run db:driver-windows e instala Microsoft ODBC Driver 18.",
        );
      }
    }
    return this.driver;
  }
  private async pool(): Promise<sqlTypes.ConnectionPool> {
    if (!this.poolPromise) {
      const sql = this.library();
      const c = this.config;
      const config: sqlTypes.config = {
        server: c.dbServer,
        database: c.dbName,
        connectionTimeout: 5000,
        requestTimeout: 10000,
        pool: { max: 5, min: 0, idleTimeoutMillis: 30000 },
        options: {
          encrypt: c.dbEncrypt,
          trustServerCertificate: c.dbTrustCertificate,
          useUTC: true,
          enableArithAbort: true,
        },
      };
      if (c.dbPort) config.port = c.dbPort;
      if (c.dbAuth === "windows")
        Object.assign(config, {
          driver: c.odbcDriver,
          options: { ...config.options, trustedConnection: true },
          // El driver ODBC no traslada options.trustServerCertificate al connection string.
          beforeConnect: (connection: { conn_str: string }) => {
            connection.conn_str += `;TrustServerCertificate=${c.dbTrustCertificate ? "Yes" : "No"};`;
          },
        });
      else Object.assign(config, { user: c.dbUser, password: c.dbPassword });
      const pool = new sql.ConnectionPool(config);
      // Los errores del pool no deben convertirse en eventos sin listener ni imprimir secretos.
      pool.on("error", () =>
        console.error("SQL Server: se interrumpió una conexión del pool."),
      );
      this.poolPromise = pool.connect().catch(async (error) => {
        this.poolPromise = undefined;
        await pool.close().catch(() => {});
        throw error;
      });
    }
    return this.poolPromise;
  }
  async execute(procedure: string, params: Params = {}): Promise<DbResult> {
    if (!procedures.has(procedure))
      throw new Error("Procedimiento fuera del contrato.");
    const sql = this.library();
    const pool = await this.pool();
    const request = pool.request();
    const map = {
      uuid: sql.UniqueIdentifier,
      text: sql.NVarChar(sql.MAX),
      ascii: sql.VarChar(sql.MAX),
      int: sql.Int,
      tinyint: sql.TinyInt,
      bit: sql.Bit,
      version: sql.VarBinary(8),
      token: sql.VarBinary(sql.MAX),
      date: sql.DateTime2(3),
    };
    for (const [name, value] of Object.entries(params)) {
      const type = map[types[name] as keyof typeof map];
      if (!type) throw new Error("Parámetro SQL fuera del contrato.");
      // msnodesqlv8 convierte binarios NULL en buffers vacíos: conservar NULL como constante SQL.
      if (value !== null) request.input(name, type, value);
    }
    const args = Object.keys(params)
      .map((name) => `@${name}=${params[name] === null ? "NULL" : `@${name}`}`)
      .join(",");
    // Un único batch reserva la misma conexión para el comando y su limpieza de contexto.
    const batch = `SET ANSI_NULLS ON; SET ANSI_WARNINGS ON; SET ANSI_PADDING ON; SET ARITHABORT ON;
      SET QUOTED_IDENTIFIER ON; SET CONCAT_NULL_YIELDS_NULL ON; SET NUMERIC_ROUNDABORT OFF;
      EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
      BEGIN TRY
        EXEC ${procedure} ${args};
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
      END TRY BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        EXEC sys.sp_set_session_context @key=N'actor_id',@value=NULL;
        THROW;
      END CATCH;`;
    try {
      const result = await request.query(batch);
      return { recordsets: result.recordsets as unknown as Row[][] };
    } catch (error) {
      if (
        ["ETIMEOUT", "ECANCEL", "ESOCKET", "ECONNCLOSED"].includes(
          (error as { code: string }).code,
        )
      )
        await this.close();
      throw error;
    }
  }
  async health(): Promise<void> {
    const pool = await this.pool();
    await pool
      .request()
      .query(
        "IF OBJECT_ID(N'api.usp_ObtenerWorkspace',N'P') IS NULL THROW 51000,N'Instala primero el esquema de SGLC.',1; SELECT 1 AS disponible;",
      );
  }
  async close(): Promise<void> {
    const pending = this.poolPromise;
    this.poolPromise = undefined;
    if (pending) await pending.then((pool) => pool.close()).catch(() => {});
  }
}
export function first(result: DbResult): Row | undefined {
  return result.recordsets[0]?.[0];
}
const userFields = [
  "id",
  "name",
  "email",
  "identifier",
  "department",
  "role",
  "active",
  "version",
];
const fields: Record<string, string[]> = {
  users: userFields,
  labs: ["id", "name", "building", "capacity", "state", "version"],
  categories: ["id", "name", "description", "version"],
  equipment: [
    "id",
    "code",
    "serial",
    "brand",
    "model",
    "labId",
    "categoryId",
    "state",
    "createdAt",
    "version",
  ],
  incidents: [
    "id",
    "folio",
    "equipmentId",
    "reporterId",
    "description",
    "priority",
    "state",
    "createdAt",
    "version",
  ],
  maintenance: [
    "id",
    "equipmentId",
    "incidentId",
    "ownerId",
    "type",
    "diagnosis",
    "actions",
    "startedAt",
    "finishedAt",
    "result",
    "version",
  ],
  audit: [
    "id",
    "actorId",
    "action",
    "entity",
    "entityId",
    "detail",
    "createdAt",
  ],
};
function normalize(value: unknown, field = ""): unknown {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  if (
    (field === "id" || field.endsWith("Id")) &&
    typeof value === "string" &&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
  )
    return value.toLowerCase();
  return value;
}
export function publicUser(row: Row): Row {
  return Object.fromEntries(
    userFields.filter((k) => k in row).map((k) => [k, normalize(row[k], k)]),
  );
}
export function workspace(result: DbResult): Record<string, Row[]> {
  const entries = Object.entries(fields);
  if (result.recordsets.length !== 7)
    throw new Error("SQL Server devolvió un workspace incompleto.");
  return Object.fromEntries(
    entries.map(([key, names], i) => [
      key,
      result.recordsets[i].map((row) => {
        const value = Object.fromEntries(
          names.filter((k) => k in row).map((k) => [k, normalize(row[k], k)]),
        );
        if (key === "maintenance" && value.incidentId === null)
          value.incidentId = "";
        if (key === "audit" && value.actorId === null) value.actorId = "";
        return value;
      }),
    ]),
  );
}
