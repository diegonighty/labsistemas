import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import express from "express";
import { createApp } from "./app.js";
import { loadConfig, root } from "./config.js";
import { SqlDatabase } from "./db.js";
import { databaseError } from "./errors.js";
const development = process.argv.includes("--dev");
const runtime = '<script src="/runtime-config.js"></script>';
async function main() {
  const config = await loadConfig();
  const database = new SqlDatabase(config);
  const app = createApp({ config, database, development });
  const server = createServer(app);
  let vite: { close(): Promise<void> } | undefined;
  if (development) {
    const { createServer: createViteServer } = await import("vite");
    const dev = await createViteServer({
      root,
      server: { middlewareMode: true, hmr: { server } },
      appType: "custom",
    });
    vite = dev;
    app.use(dev.middlewares);
    app.get("/{*path}", async (req, res, next) => {
      try {
        const html = await readFile(path.join(root, "index.html"), "utf8");
        res
          .type("html")
          .send(
            await dev.transformIndexHtml(
              req.originalUrl,
              html.replace("</head>", `${runtime}</head>`),
            ),
          );
      } catch (error) {
        next(error);
      }
    });
  } else {
    let index: string;
    try {
      index = (
        await readFile(path.join(root, "dist/index.html"), "utf8")
      ).replace("</head>", `${runtime}</head>`);
    } catch {
      throw new Error(
        "Falta el frontend compilado. Ejecuta npm run build antes de npm start.",
      );
    }
    app.use(
      express.static(path.join(root, "dist"), {
        index: false,
        dotfiles: "deny",
      }),
    );
    app.get("/{*path}", (req, res) => {
      if (path.extname(req.path)) {
        res.sendStatus(404);
        return;
      }
      res.type("html").set("Cache-Control", "no-store").send(index);
    });
  }
  app.use(
    (
      _error: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => res.status(500).type("text").send("No se pudo cargar la aplicación."),
  );
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(config.port, config.host, () => {
      server.removeListener("error", reject);
      resolve();
    });
  });
  console.log(
    `SGLC listo en http://localhost:${config.port} (${development ? "desarrollo" : "demostración local"}).`,
  );
  console.log(
    `Modo REST; autenticación SQL Server: ${config.dbAuth === "windows" ? "Windows" : "usuario SQL"}. Comprueba la conexión con npm run db:check-local.`,
  );
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    const timeout = setTimeout(() => process.exit(1), 12000);
    timeout.unref();
    server.closeIdleConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await vite?.close();
    await database.close();
    clearTimeout(timeout);
  };
  process.once("SIGINT", () => void stop());
  process.once("SIGTERM", () => void stop());
}
main().catch((error) => {
  console.error(
    error instanceof Error
      ? databaseError(error).status === 500
        ? error.message
        : databaseError(error).message
      : "No se pudo iniciar SGLC.",
  );
  process.exitCode = 1;
});
