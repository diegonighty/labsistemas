import { useState } from "react";
import {
  Download,
  Printer,
  ChartNoAxesCombined,
  Monitor,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  DataView,
  PageHeading,
  DataTable,
  Button,
  Restricted,
  exportCsv,
  formatDate,
} from "../ui/shared";
import { canSeeReports } from "../domain/types";
import type { Workspace } from "../domain/types";
type ReportRow = Record<string, string | number>;
export default function Reports() {
  return (
    <DataView>
      {(data, user) =>
        canSeeReports(user) ? <ReportsContent data={data} /> : <Restricted />
      }
    </DataView>
  );
}
function ReportsContent({ data }: { data: Workspace }) {
  const [type, setType] = useState("availability");
  const [lab, setLab] = useState("");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const equipment = data.equipment.filter((e) => !lab || e.labId === lab);
  const ids = new Set(equipment.map((e) => e.id));
  const inRange = (date: string) => {
    const local = new Date(date);
    const dateKey = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, "0")}-${String(local.getDate()).padStart(2, "0")}`;
    return (!from || dateKey >= from) && (!until || dateKey <= until);
  };
  const incidents = data.incidents.filter(
    (i) => ids.has(i.equipmentId) && inRange(i.createdAt),
  );
  const maintenance = data.maintenance.filter(
    (m) => ids.has(m.equipmentId) && inRange(m.startedAt),
  );
  let rows: ReportRow[] = [];
  if (type === "availability")
    rows = equipment.map((e) => ({
      Código: e.code,
      Equipo: `${e.brand} ${e.model}`,
      Laboratorio: data.labs.find((l) => l.id === e.labId)?.name || "",
      Categoría: data.categories.find((c) => c.id === e.categoryId)?.name || "",
      Estado: e.state,
    }));
  else if (type === "incidents")
    rows = incidents.map((i) => ({
      Folio: i.folio,
      Equipo: data.equipment.find((e) => e.id === i.equipmentId)?.code || "",
      Descripción: i.description,
      Prioridad: i.priority,
      Estado: i.state,
      Fecha: formatDate(i.createdAt),
    }));
  else if (type === "recurrence")
    rows = equipment
      .map((e) => ({
        Código: e.code,
        Equipo: `${e.brand} ${e.model}`,
        Incidencias: incidents.filter((i) => i.equipmentId === e.id).length,
        Mantenimientos: maintenance.filter((m) => m.equipmentId === e.id)
          .length,
        Estado: e.state,
      }))
      .filter((r) => r.Incidencias > 0)
      .sort((a, b) => b.Incidencias - a.Incidencias);
  else
    rows = maintenance.map((m) => ({
      Equipo: data.equipment.find((e) => e.id === m.equipmentId)?.code || "",
      Tipo: m.type,
      Diagnóstico: m.diagnosis,
      Estado: m.finishedAt ? "Finalizado" : "En curso",
      Resultado: m.result || "Pendiente",
      Inicio: formatDate(m.startedAt),
      Cierre: m.finishedAt ? formatDate(m.finishedAt) : "Sin cierre",
    }));
  const columns: ColumnDef<ReportRow, unknown>[] = (
    rows.length ? Object.keys(rows[0]) : ["Equipo", "Estado"]
  ).map((key) => ({
    accessorKey: key,
    header: key,
    cell: ({ getValue }) => (
      <span
        className={
          key === "Descripción" || key === "Diagnóstico"
            ? "table-description"
            : ""
        }
      >
        {String(getValue() ?? "")}
      </span>
    ),
  }));
  const titles: Record<string, string> = {
    availability: "Disponibilidad actual",
    incidents: "Incidencias registradas",
    recurrence: "Fallas recurrentes",
    maintenance: "Intervenciones técnicas",
  };
  return (
    <>
      <PageHeading
        title="Reportes de operación"
        description="Consulta el inventario y los registros técnicos para planificar recursos."
        action={
          <div className="button-group">
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer size={16} />
              Imprimir reporte
            </Button>
            <Button
              disabled={
                !rows.length ||
                !!(type !== "availability" && from && until && from > until)
              }
              onClick={() => exportCsv(`reporte-${type}.csv`, rows)}
            >
              <Download size={16} />
              Exportar CSV
            </Button>
          </div>
        }
      />
      <div className="report-cards">
        {[
          { key: "availability", label: "Disponibilidad", icon: Monitor },
          { key: "incidents", label: "Incidencias", icon: TriangleAlert },
          {
            key: "recurrence",
            label: "Fallas recurrentes",
            icon: ChartNoAxesCombined,
          },
          { key: "maintenance", label: "Mantenimiento", icon: Wrench },
        ].map((item) => (
          <button
            key={item.key}
            className={type === item.key ? "selected" : ""}
            aria-pressed={type === item.key}
            onClick={() => setType(item.key)}
          >
            <item.icon size={21} />
            {item.label}
          </button>
        ))}
      </div>
      <div className="panel report-filters">
        <label>
          Laboratorio
          <select value={lab} onChange={(e) => setLab(e.target.value)}>
            <option value="">Todos los laboratorios</option>
            {data.labs.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        {type !== "availability" ? (
          <>
            <label>
              Desde
              <input
                type="date"
                value={from}
                max={until || undefined}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label>
              Hasta
              <input
                type="date"
                value={until}
                min={from || undefined}
                onChange={(e) => setUntil(e.target.value)}
              />
            </label>
          </>
        ) : (
          <p>Este reporte muestra el estado actual del inventario.</p>
        )}
      </div>
      {from && until && from > until && type !== "availability" ? (
        <p className="form-alert" role="alert">
          La fecha inicial debe ser anterior o igual a la fecha final.
        </p>
      ) : null}
      <section className="report-result">
        <div className="report-title">
          <h2>{titles[type]}</h2>
          <span>
            {rows.length} registros · Generado el{" "}
            {formatDate(new Date().toISOString(), true)}
          </span>
        </div>
        <DataTable
          key={type}
          data={rows}
          columns={columns}
          searchLabel="Buscar en el reporte…"
        />
      </section>
    </>
  );
}
