import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  Outlet,
  lazyRouteComponent,
  Link,
  redirect,
} from "@tanstack/react-router";
import "@fontsource-variable/mona-sans";
import "./styles.css";
import { Loading, sessionOptions } from "./ui/shared";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: true },
    mutations: { retry: false },
  },
});

const root = createRootRoute({
  component: () => (
    <Suspense fallback={<Loading />}>
      <Outlet />
    </Suspense>
  ),
  notFoundComponent: () => (
    <div className="not-found">
      <h1>Página no encontrada</h1>
      <p>La dirección solicitada no existe.</p>
      <Link className="btn btn-primary" to="/">
        Volver al panel
      </Link>
    </div>
  ),
  errorComponent: ({ error, reset }) => (
    <div className="not-found" role="alert">
      <h1>No se pudo abrir la aplicación</h1>
      <p>{error instanceof Error ? error.message : "Intenta de nuevo."}</p>
      <button className="btn btn-secondary" onClick={reset}>
        Volver a intentar
      </button>
    </div>
  ),
});
const auth = lazyRouteComponent(() => import("./pages/auth"));
const login = createRoute({
  getParentRoute: () => root,
  path: "/ingresar",
  component: auth,
});
const register = createRoute({
  getParentRoute: () => root,
  path: "/registro",
  component: lazyRouteComponent(() => import("./pages/register")),
});
const recover = createRoute({
  getParentRoute: () => root,
  path: "/recuperar",
  component: lazyRouteComponent(() => import("./pages/recover")),
});
const demo = createRoute({
  getParentRoute: () => root,
  path: "/demo",
  component: lazyRouteComponent(() => import("./pages/demo")),
});
const shell = createRoute({
  getParentRoute: () => root,
  id: "app",
  beforeLoad: async () => {
    const user = await queryClient.fetchQuery(sessionOptions);
    if (!user) throw redirect({ to: "/ingresar", replace: true });
  },
  component: lazyRouteComponent(() => import("./ui/shell")),
});
const home = createRoute({
  getParentRoute: () => shell,
  path: "/",
  component: lazyRouteComponent(() => import("./pages/dashboard")),
});
const inventory = createRoute({
  getParentRoute: () => shell,
  path: "/inventario",
  validateSearch: (
    search: Record<string, unknown>,
  ): { laboratorio?: string } => ({
    laboratorio:
      typeof search.laboratorio === "string" ? search.laboratorio : undefined,
  }),
  component: lazyRouteComponent(() => import("./pages/inventory")),
});
const detail = createRoute({
  getParentRoute: () => shell,
  path: "/inventario/$equipoId",
  component: lazyRouteComponent(() => import("./pages/equipment-detail")),
});
const labs = createRoute({
  getParentRoute: () => shell,
  path: "/laboratorios",
  component: lazyRouteComponent(() => import("./pages/labs")),
});
const incidents = createRoute({
  getParentRoute: () => shell,
  path: "/incidencias",
  component: lazyRouteComponent(() => import("./pages/incidents")),
});
const maintenance = createRoute({
  getParentRoute: () => shell,
  path: "/mantenimiento",
  component: lazyRouteComponent(() => import("./pages/maintenance")),
});
const accounts = createRoute({
  getParentRoute: () => shell,
  path: "/cuentas",
  component: lazyRouteComponent(() => import("./pages/accounts")),
});
const reports = createRoute({
  getParentRoute: () => shell,
  path: "/reportes",
  component: lazyRouteComponent(() => import("./pages/reports")),
});
const audit = createRoute({
  getParentRoute: () => shell,
  path: "/auditoria",
  component: lazyRouteComponent(() => import("./pages/audit")),
});
const settings = createRoute({
  getParentRoute: () => shell,
  path: "/configuracion",
  component: lazyRouteComponent(() => import("./pages/settings")),
});
const help = createRoute({
  getParentRoute: () => shell,
  path: "/ayuda",
  component: lazyRouteComponent(() => import("./pages/help")),
});
const routeTree = root.addChildren([
  login,
  register,
  recover,
  demo,
  shell.addChildren([
    home,
    inventory,
    detail,
    labs,
    incidents,
    maintenance,
    accounts,
    reports,
    audit,
    settings,
    help,
  ]),
]);
const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  defaultPendingComponent: Loading,
});
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
export const appRoot = ReactDOM.createRoot(document.getElementById("root")!);
appRoot.render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </React.StrictMode>,
);

const motionScript = document.createElement("script");
motionScript.type = "module";
motionScript.src = "/assets/motion/motion.js";
document.head.appendChild(motionScript);
