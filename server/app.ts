import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { parse as parseCookies } from "cookie";
import type { Config } from "./config.js";
import type { Database, Params, Row } from "./db.js";
import { first, publicUser, workspace } from "./db.js";
import { HttpError, databaseError } from "./errors.js";
import { schemas, parse, id, version, roleIds } from "./validation.js";
import {
  passwords as defaultPasswords,
  sessionToken,
  tokenHash,
  validToken,
  type Passwords,
} from "./security.js";
const cookieName = "sglc_session";
const cookieOptions = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: false,
  path: "/api/v1",
};
interface Options {
  database: Database;
  config: Config;
  passwords?: Passwords;
  development?: boolean;
  logger?: (code: string) => void;
}
export function createApp({
  database: db,
  config,
  passwords = defaultPasswords,
  development = false,
  logger = (code) => console.error(`SGLC API: ${code}`),
}: Options) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", false);
  app.use(
    helmet({
      contentSecurityPolicy: development
        ? false
        : {
            directives: {
              "script-src": ["'self'"],
              "upgrade-insecure-requests": null,
            },
          },
      strictTransportSecurity: false,
      crossOriginEmbedderPolicy: false,
    }),
  );
  const allowed = new Set([
    `http://localhost:${config.port}`,
    `http://127.0.0.1:${config.port}`,
  ]);
  app.use((req, res, next) => {
    if (!["localhost", "127.0.0.1"].includes(req.hostname)) {
      res.status(403).json({ message: "Host local no permitido." });
      return;
    }
    if (req.path.startsWith("/api/"))
      res.setHeader("Cache-Control", "no-store");
    if (
      req.path.startsWith("/api/") &&
      !["GET", "HEAD", "OPTIONS"].includes(req.method)
    ) {
      if (
        !allowed.has(req.get("origin") || "") ||
        req.get("sec-fetch-site") === "cross-site"
      ) {
        res
          .status(403)
          .json({ message: "Origen de la solicitud no permitido." });
        return;
      }
      if (req.headers["content-type"] && !req.is("application/json")) {
        res.status(415).json({ message: "Usa JSON para esta solicitud." });
        return;
      }
    }
    next();
  });
  app.get("/runtime-config.js", (_req, res) =>
    res
      .set("Cache-Control", "no-store")
      .type("application/javascript")
      .send('window.__SGLC_CONFIG__={dataMode:"rest",apiBaseUrl:"/api/v1"};'),
  );
  const router = express.Router();
  app.use("/api/v1", router);
  router.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 600,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: {
        message: "Demasiadas solicitudes. Espera antes de volver a intentarlo.",
      },
    }),
  );
  router.use(express.json({ limit: "32kb", strict: true }));
  const authLimit = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Demasiados intentos de acceso. Espera diez minutos." },
  });
  const registerLimit = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      message: "Se alcanzó el límite de solicitudes. Inténtalo más tarde.",
    },
  });
  const getToken = (req: Request) => {
    const value = parseCookies(req.headers.cookie || "")[cookieName];
    return validToken(value) ? value : undefined;
  };
  const call = (name: string, params: Params = {}) =>
    db.execute(`api.usp_${name}`, params);
  router.get("/health", async (_req, res) => {
    await db.health();
    res.json({ status: "ok", database: "connected" });
  });
  let dummyHash: Promise<string> | undefined;
  router.post("/auth/login", authLimit, async (req, res) => {
    const data = parse(schemas.login, req.body);
    const credential = first(
      await call("ObtenerCredencial", { Login: data.email }),
    );
    const hash = credential
      ? String(credential.passwordHash)
      : await (dummyHash ??= passwords.hash(sessionToken()).catch((error) => {
          dummyHash = undefined;
          throw error;
        }));
    const verified = await passwords.verify(data.password, hash);
    if (!credential || !verified || !credential.active)
      throw new HttpError(
        401,
        "Las credenciales no son válidas o la cuenta no está habilitada.",
      );
    const old = getToken(req);
    if (old) await call("RevocarSesion", { TokenHash: tokenHash(old) });
    const token = sessionToken();
    const expires = new Date(Date.now() + config.sessionHours * 3600000);
    await call("CrearSesion", {
      ActorId: String(credential.id),
      TokenHash: tokenHash(token),
      ExpiraEn: expires,
    });
    const user = first(
      await call("ResolverSesion", { TokenHash: tokenHash(token) }),
    );
    if (!user)
      throw new HttpError(
        401,
        "No se pudo iniciar la sesión. Repite el acceso.",
      );
    res.cookie(cookieName, token, { ...cookieOptions, expires });
    res.json(publicUser(user));
  });
  router.post("/auth/register", registerLimit, async (req, res) => {
    const d = parse(schemas.registration, req.body);
    await call("RegistrarCuenta", {
      Nombre: d.name,
      Correo: d.email,
      Matricula: d.identifier,
      Departamento: d.department,
      IdRol: roleIds[d.role],
      PasswordHash: await passwords.hash(d.password),
    });
    res.sendStatus(204);
  });
  router.post("/auth/recovery", registerLimit, (req, res) => {
    parse(schemas.recovery, req.body);
    // Recuperación administrada en Cuentas: no se simula el envío de correo ni se filtra existencia.
    res.sendStatus(204);
  });
  router.post("/auth/logout", async (req, res) => {
    const token = getToken(req);
    if (token) await call("RevocarSesion", { TokenHash: tokenHash(token) });
    res.clearCookie(cookieName, cookieOptions).sendStatus(204);
  });
  router.use(async (req, res, next) => {
    const token = getToken(req);
    const user = token
      ? first(await call("ResolverSesion", { TokenHash: tokenHash(token) }))
      : undefined;
    if (!user) {
      res.clearCookie(cookieName, cookieOptions);
      throw new HttpError(401, "Inicia sesión para continuar.");
    }
    res.locals.user = publicUser(user);
    next();
  });
  const actor = (res: Response) => String((res.locals.user as Row).id);
  const admin = (res: Response) => {
    if ((res.locals.user as Row).role !== "Responsable")
      throw new HttpError(403, "Esta operación requiere el rol Responsable.");
  };
  router.get("/auth/me", (_req, res) => res.json(res.locals.user));
  router.patch("/auth/me", async (req, res) => {
    const d = parse(schemas.profile, req.body);
    await call("ActualizarPerfil", {
      ActorId: actor(res),
      Nombre: d.name,
      Departamento: d.department,
    });
    res.sendStatus(204);
  });
  router.put("/auth/password", async (req, res) => {
    const d = parse(schemas.password, req.body);
    const credential = first(
      await call("ObtenerCredencial", {
        Login: String((res.locals.user as Row).email),
      }),
    );
    if (
      !credential ||
      !(await passwords.verify(d.current, String(credential.passwordHash)))
    )
      throw new HttpError(
        422,
        "La contraseña actual no es correcta.",
        "current",
      );
    await call("CambiarHash", {
      ActorId: actor(res),
      HashAnterior: String(credential.passwordHash),
      HashNuevo: await passwords.hash(d.next),
    });
    res.clearCookie(cookieName, cookieOptions).sendStatus(204);
  });
  router.get("/workspace", async (_req, res) =>
    res.json(
      workspace(await call("ObtenerWorkspace", { ActorId: actor(res) })),
    ),
  );
  for (const key of [
    "users",
    "labs",
    "categories",
    "equipment",
    "incidents",
    "maintenance",
    "audit",
  ])
    router.get(`/${key}`, async (_req, res) =>
      res.json(
        workspace(await call("ObtenerWorkspace", { ActorId: actor(res) }))[key],
      ),
    );
  for (const kind of ["labs", "categories", "equipment", "users"] as const) {
    const save = async (req: Request, res: Response) => {
      admin(res);
      const recordId = req.params.id === undefined ? null : id(req.params.id);
      const expected = version(req.get("if-match"));
      const params: Params = { ActorId: actor(res), VersionEsperada: expected };
      let procedure: string;
      if (kind === "labs") {
        const d = parse(schemas.lab, req.body);
        procedure = "GuardarLaboratorio";
        Object.assign(params, {
          IdLaboratorio: recordId,
          Nombre: d.name,
          Edificio: d.building,
          Capacidad: d.capacity,
          Estado: d.state,
        });
      } else if (kind === "categories") {
        const d = parse(schemas.category, req.body);
        procedure = "GuardarCategoria";
        Object.assign(params, {
          IdCategoria: recordId,
          Nombre: d.name,
          Descripcion: d.description,
        });
      } else if (kind === "equipment") {
        const d = parse(schemas.equipment, req.body);
        procedure = "GuardarEquipo";
        Object.assign(params, {
          IdEquipo: recordId,
          IdLaboratorio: d.labId,
          IdCategoria: d.categoryId,
          Codigo: d.code,
          Serie: d.serial,
          Marca: d.brand,
          Modelo: d.model,
          Estado: d.state,
        });
      } else {
        const d = parse(schemas.account, req.body);
        procedure = "GuardarUsuario";
        if (!recordId && !d.password)
          throw new HttpError(
            422,
            "La cuenta nueva necesita una contraseña.",
            "password",
          );
        Object.assign(params, {
          IdUsuario: recordId,
          Nombre: d.name,
          Correo: d.email,
          Matricula: d.identifier,
          Departamento: d.department,
          IdRol: roleIds[d.role],
          Activo: d.active,
          PasswordHash: d.password ? await passwords.hash(d.password) : null,
        });
      }
      await call(procedure, params);
      res.sendStatus(204);
    };
    router.post(`/${kind}`, save);
    router.patch(`/${kind}/:id`, save);
  }
  router.post("/incidents", async (req, res) => {
    if ((res.locals.user as Row).role === "Coordinación")
      throw new HttpError(403, "Coordinación tiene acceso de consulta.");
    const d = parse(schemas.incident, req.body);
    await call("ReportarIncidencia", {
      ActorId: actor(res),
      IdEquipo: d.equipmentId,
      Descripcion: d.description,
      Prioridad: d.priority,
    });
    res.sendStatus(204);
  });
  router.patch("/incidents/:id", async (req, res) => {
    admin(res);
    parse(schemas.review, req.body);
    await call("RevisarIncidencia", {
      ActorId: actor(res),
      IdIncidencia: id(req.params.id),
    });
    res.sendStatus(204);
  });
  router.post("/maintenance", async (req, res) => {
    admin(res);
    const d = parse(schemas.maintenance, req.body);
    await call("IniciarMantenimiento", {
      ActorId: actor(res),
      IdEquipo: d.equipmentId,
      IdIncidencia: d.incidentId || null,
      Tipo: d.type,
      Diagnostico: d.diagnosis,
      Acciones: d.actions,
    });
    res.sendStatus(204);
  });
  router.patch("/maintenance/:id", async (req, res) => {
    admin(res);
    const d = parse(schemas.actions, req.body);
    await call("ActualizarMantenimiento", {
      ActorId: actor(res),
      IdMantenimiento: id(req.params.id),
      Acciones: d.actions,
      VersionEsperada: version(req.get("if-match")),
    });
    res.sendStatus(204);
  });
  router.post("/maintenance/:id/finish", async (req, res) => {
    admin(res);
    const d = parse(schemas.finish, req.body);
    await call("FinalizarMantenimiento", {
      ActorId: actor(res),
      IdMantenimiento: id(req.params.id),
      Acciones: d.actions,
      Resultado: d.result,
      VersionEsperada: version(req.get("if-match")),
    });
    res.sendStatus(204);
  });
  router.use((_req, res) =>
    res.status(404).json({ message: "La ruta de API no existe." }),
  );
  app.use("/api", (_req, res) =>
    res.status(404).json({ message: "La ruta de API no existe." }),
  );
  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      const syntax = error as { type?: string; status?: number; code?: string };
      const failure =
        syntax?.type === "entity.parse.failed"
          ? new HttpError(400, "El cuerpo JSON no es válido.")
          : syntax?.type === "entity.too.large"
            ? new HttpError(
                413,
                "El cuerpo de la solicitud es demasiado grande.",
              )
            : databaseError(error);
      if (failure.status >= 500)
        logger(syntax?.code || "DATABASE_OR_SERVER_ERROR");
      res
        .status(failure.status)
        .json({
          message: failure.message,
          ...(failure.field ? { field: failure.field } : {}),
        });
    },
  );
  return app;
}
