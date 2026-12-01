import { useState, useEffect, useRef } from "react";
import {
  Link,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Monitor,
  Building2,
  TriangleAlert,
  Wrench,
  Users,
  ChartNoAxesCombined,
  History,
  Settings,
  LifeBuoy,
  LogOut,
  Menu,
  X,
  ChevronDown,
  PanelLeftClose,
  FolderOpen,
} from "lucide-react";
import { api, DATA_MODE } from "../data/gateway";
import { canSeeReports } from "../domain/types";
import { useSession, useWorkspace, Loading, ErrorState } from "./shared";
const nav = [
  { to: "/", name: "Vista general", icon: LayoutDashboard },
  { to: "/inventario", name: "Inventario", icon: Monitor },
  { to: "/laboratorios", name: "Laboratorios", icon: Building2 },
  { to: "/incidencias", name: "Incidencias", icon: TriangleAlert },
  {
    to: "/mantenimiento",
    name: "Mantenimiento",
    icon: Wrench,
    restricted: true,
  },
  { to: "/cuentas", name: "Cuentas y roles", icon: Users, restricted: true },
  {
    to: "/reportes",
    name: "Reportes",
    icon: ChartNoAxesCombined,
    restricted: true,
  },
  { to: "/auditoria", name: "Auditoría", icon: History, restricted: true },
];
export default function Shell() {
  const session = useSession();
  const [menu, setMenu] = useState(false);
  const [profile, setProfile] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const location = useLocation();
  const client = useQueryClient();
  const navigate = useNavigate();
  const workspace = useWorkspace();
  const sidebarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menu) return;
    const sidebar = sidebarRef.current;
    if (!sidebar) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const targets = () =>
      Array.from(sidebar.querySelectorAll<HTMLElement>("a,button")).filter(
        (el) => el.getBoundingClientRect().width > 0,
      );
    targets()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        return;
      }
      if (e.key !== "Tab") return;
      const items = targets();
      const first = items[0];
      const last = items.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [menu]);
  if (session.isPending) return <Loading />;
  if (session.error)
    return (
      <ErrorState error={session.error} retry={() => void session.refetch()} />
    );
  if (!session.data) return <Navigate to="/ingresar" />;
  const user = session.data;
  const visible = nav.filter((x) => !x.restricted || canSeeReports(user));
  const active = nav.find((x) =>
    x.to === "/"
      ? location.pathname === "/"
      : location.pathname.startsWith(x.to),
  );
  const openIncidents =
    workspace.data?.incidents.filter((x) => x.state === "Abierta").length || 0;
  async function logout() {
    try {
      await api.logout();
      client.clear();
      await navigate({ to: "/ingresar" });
    } catch (e) {
      setLogoutError(
        e instanceof Error ? e.message : "No se pudo cerrar la sesión.",
      );
    }
  }
  return (
    <div className="app-shell">
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      {menu ? (
        <button
          className="sidebar-scrim"
          aria-label="Cerrar navegación"
          onClick={() => setMenu(false)}
        />
      ) : null}
      <aside
        ref={sidebarRef}
        role={menu ? "dialog" : undefined}
        aria-label="Navegación del panel"
        aria-modal={menu ? true : undefined}
        className={`sidebar ${menu ? "is-open" : ""}`}
      >
        <Link to="/" className="brand" onClick={() => setMenu(false)}>
          <img
            className="brand-crest"
            src="/instituto.png"
            alt=""
            width={42}
            height={42}
          />
          <div>
            SGLC<span>ITPN · Laboratorios</span>
          </div>
        </Link>
        <button
          className="sidebar-close icon-btn"
          aria-label="Cerrar menú"
          onClick={() => setMenu(false)}
        >
          <X size={20} />
        </button>
        <div className="workspace-label">
          <span className="workspace-icon">
            <Building2 size={18} />
          </span>
          <div>
            Área de Sistemas<small>Instituto Tecnológico</small>
          </div>
          <ChevronDown size={14} />
        </div>
        <div className="nav-label">Espacio de trabajo</div>
        <nav aria-label="Navegación principal">
          {visible.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`nav-item ${active?.to === item.to ? "active" : ""}`}
              aria-current={active?.to === item.to ? "page" : undefined}
              onClick={() => setMenu(false)}
            >
              <item.icon size={19} />
              <span>{item.name}</span>
              {item.to === "/incidencias" && openIncidents ? (
                <span className="nav-count" aria-hidden="true">
                  {openIncidents}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link to="/ayuda" className="nav-item" onClick={() => setMenu(false)}>
            <LifeBuoy size={19} />
            Centro de ayuda
          </Link>
          <Link
            to="/configuracion"
            className="nav-item"
            onClick={() => setMenu(false)}
          >
            <Settings size={19} />
            Configuración
          </Link>
          <div className="institution">
            <img src="/instituto.png" alt="" />
            <div>
              Instituto Tecnológico<small>de Piedras Negras</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="app-main" inert={menu}>
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-btn mobile-menu"
              aria-label="Abrir navegación"
              aria-expanded={menu}
              onClick={() => setMenu(true)}
            >
              <Menu size={20} />
            </button>
            <PanelLeftClose className="desktop-only" size={18} />
            <span className="crumb-root">Espacio de trabajo</span>
            <span className="crumb-slash">/</span>
            <span>
              {active?.name ||
                (location.pathname === "/ayuda"
                  ? "Centro de ayuda"
                  : "Configuración")}
            </span>
          </div>
          <div className="topbar-right">
            <span
              className={`mode-pill ${DATA_MODE === "mock" ? "" : "mode-live"}`}
            >
              <span />
              {DATA_MODE === "mock" ? "Entorno de prueba" : "API conectada"}
            </span>
            <div className="profile-menu">
              <button
                className="profile-trigger"
                aria-label="Abrir menú de cuenta"
                aria-expanded={profile}
                onClick={() => setProfile((v) => !v)}
              >
                <span className="avatar">
                  {user.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="profile-info">
                  {user.role}
                  <small>Mi cuenta</small>
                </span>
                <ChevronDown size={15} />
              </button>
              {profile ? (
                <div className="profile-dropdown">
                  <div>
                    {user.name}
                    <small>{user.email}</small>
                  </div>
                  <Link to="/configuracion" onClick={() => setProfile(false)}>
                    <Settings size={16} />
                    Administrar perfil
                  </Link>
                  <button onClick={() => void logout()}>
                    <LogOut size={16} />
                    Cerrar sesión
                  </button>
                  {logoutError ? <p role="alert">{logoutError}</p> : null}
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <main id="contenido" className="page-content" tabIndex={-1}>
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>SGLC · Instituto Tecnológico de Piedras Negras</span>
          <span>
            <FolderOpen size={13} />
            Control de recursos tecnológicos
          </span>
        </footer>
      </div>
    </div>
  );
}
