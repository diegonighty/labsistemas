import { Link } from "@tanstack/react-router";
import {
  Monitor,
  CheckCircle2,
  TriangleAlert,
  Wrench,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Users,
  ChevronRight,
  Activity,
} from "lucide-react";
import { DataView, PageHeading, Badge, formatDate, Empty } from "../ui/shared";
import { canSeeReports, isManager } from "../domain/types";
import type { Workspace, User } from "../domain/types";
export default function Dashboard() {
  return (
    <DataView>
      {(data, user) => <DashboardContent data={data} user={user} />}
    </DataView>
  );
}
function DashboardContent({ data, user }: { data: Workspace; user: User }) {
  const total = data.equipment.length;
  const available = data.equipment.filter(
    (e) => e.state === "Disponible",
  ).length;
  const open = data.incidents.filter((i) =>
    ["Abierta", "En revisión"].includes(i.state),
  );
  const active = data.maintenance.filter((m) => !m.finishedAt);
  const manager = canSeeReports(user);
  const metrics = [
    {
      label: "Equipos registrados",
      value: total,
      detail: `En ${data.labs.length} laboratorios`,
      icon: Monitor,
      tone: "blue",
      to: "/inventario",
    },
    {
      label: "Equipos disponibles",
      value: available,
      detail: `${total ? Math.round((available / total) * 100) : 0}% del inventario`,
      icon: CheckCircle2,
      tone: "green",
      to: "/inventario",
    },
    {
      label:
        user.role === "Alumno" || user.role === "Docente"
          ? "Mis incidencias abiertas"
          : "Incidencias abiertas",
      value: open.length,
      detail: `${open.filter((i) => i.priority === "Alta").length} de prioridad alta`,
      icon: TriangleAlert,
      tone: "amber",
      to: "/incidencias",
    },
    {
      label: "En mantenimiento",
      value: data.equipment.filter((e) => e.state === "En mantenimiento")
        .length,
      detail: manager
        ? `${active.length} intervenciones en curso`
        : "Equipos en revisión técnica",
      icon: Wrench,
      tone: "blue",
      to: manager ? "/mantenimiento" : "/inventario",
    },
  ];
  const recent = [...data.incidents]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4);
  return (
    <>
      <PageHeading
        title="Vista general"
        description="El estado de tus laboratorios, en un solo lugar."
        kicker="Panel de control"
        action={
          <span className="date-label">
            <CalendarDays size={16} />
            {formatDate(new Date().toISOString())}
          </span>
        }
      />
      <div className="metric-grid">
        {metrics.map((m) => (
          <Link key={m.label} to={m.to} className="metric-card">
            <div className="metric-top">
              <span>{m.label}</span>
              <m.icon size={18} className={`text-${m.tone}`} />
            </div>
            <div className="metric-value">
              {m.value}
              <ArrowUpRight size={17} />
            </div>
            <p>{m.detail}</p>
          </Link>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel availability-panel">
          <div className="panel-heading">
            <div>
              <h2>Disponibilidad por laboratorio</h2>
              <p>Distribución actual de los recursos.</p>
            </div>
            <Building2 size={19} />
          </div>
          <div className="chart-legend">
            <span>
              <i className="legend-green" />
              Disponible
            </span>
            <span>
              <i className="legend-amber" />
              Mantenimiento
            </span>
            <span>
              <i className="legend-red" />
              Fuera de servicio
            </span>
          </div>
          <div className="lab-bars">
            {data.labs.map((l) => {
              const resources = data.equipment.filter((e) => e.labId === l.id);
              return (
                <div className="lab-bar-row" key={l.id}>
                  <div>
                    <span>{l.name}</span>
                    <strong>
                      {resources.length}
                      <small> equipos</small>
                    </strong>
                  </div>
                  <div
                    className="stacked-bar"
                    role="img"
                    aria-label={`${l.name}: ${resources.filter((e) => e.state === "Disponible").length} disponibles de ${resources.length}`}
                  >
                    {(
                      [
                        "Disponible",
                        "En mantenimiento",
                        "Fuera de servicio",
                      ] as const
                    ).map((state, i) => (
                      <span
                        key={state}
                        className={["bar-green", "bar-amber", "bar-red"][i]}
                        style={{
                          width: `${resources.length ? (resources.filter((e) => e.state === state).length / resources.length) * 100 : 0}%`,
                        }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="panel-bottom">
            <span>
              <Activity size={14} />
              {data.labs.filter((l) => l.state === "Operativo").length}{" "}
              laboratorios operativos
            </span>
            <Link to="/laboratorios" className="text-link">
              Ver laboratorios <ChevronRight size={15} />
            </Link>
          </div>
        </section>
        <section className="panel attention-panel">
          <div className="panel-heading">
            <div>
              <h2>Requiere atención</h2>
              <p>Seguimiento de la operación.</p>
            </div>
            <span className="small-icon">
              <TriangleAlert size={17} />
            </span>
          </div>
          <Link to="/incidencias" className="attention-row">
            <span className="attention-icon amber">
              <TriangleAlert size={19} />
            </span>
            <div>
              <strong>
                {open.filter((i) => i.priority === "Alta").length} incidencias
                prioritarias
              </strong>
              <span>Revisar reportes de prioridad alta</span>
            </div>
            <ChevronRight size={17} />
          </Link>
          <Link
            to={manager ? "/mantenimiento" : "/inventario"}
            className="attention-row"
          >
            <span className="attention-icon blue">
              <Wrench size={19} />
            </span>
            <div>
              <strong>
                {
                  data.equipment.filter((e) => e.state === "En mantenimiento")
                    .length
                }{" "}
                equipos en revisión
              </strong>
              <span>Consultar el avance técnico</span>
            </div>
            <ChevronRight size={17} />
          </Link>
          {isManager(user) ? (
            <Link to="/cuentas" className="attention-row">
              <span className="attention-icon green">
                <Users size={19} />
              </span>
              <div>
                <strong>
                  {data.users.filter((u) => !u.active).length} cuentas por
                  revisar
                </strong>
                <span>Validar acceso institucional</span>
              </div>
              <ChevronRight size={17} />
            </Link>
          ) : (
            <Link to="/ayuda" className="attention-row">
              <span className="attention-icon green">
                <CheckCircle2 size={19} />
              </span>
              <div>
                <strong>Guía de uso del panel</strong>
                <span>Consulta las operaciones de tu rol</span>
              </div>
              <ChevronRight size={17} />
            </Link>
          )}
        </section>
      </div>
      <section className="panel recent-panel">
        <div className="panel-heading">
          <div>
            <h2>
              {manager ? "Incidencias recientes" : "Mis incidencias recientes"}
            </h2>
            <p>Últimos reportes registrados en el sistema.</p>
          </div>
          <Link to="/incidencias" className="text-link">
            Ver incidencias <ChevronRight size={15} />
          </Link>
        </div>
        {recent.length ? (
          <div className="recent-list">
            {recent.map((i) => {
              const e = data.equipment.find((e) => e.id === i.equipmentId);
              return (
                <Link to="/incidencias" key={i.id} className="recent-row">
                  <span
                    className={`incident-symbol ${i.priority === "Alta" ? "priority-high" : ""}`}
                  >
                    <TriangleAlert size={18} />
                  </span>
                  <div className="recent-info">
                    <strong>
                      {e?.code}{" "}
                      <span>
                        {e?.brand} {e?.model}
                      </span>
                    </strong>
                    <p>{i.description}</p>
                  </div>
                  <div className="recent-meta">
                    <Badge>{i.state}</Badge>
                    <small>{formatDate(i.createdAt)}</small>
                  </div>
                  <ChevronRight size={17} />
                </Link>
              );
            })}
          </div>
        ) : (
          <Empty
            title="Sin incidencias registradas"
            detail="Los reportes de fallas aparecerán aquí."
          />
        )}
      </section>
    </>
  );
}
