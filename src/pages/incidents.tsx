import { useState } from "react";
import { Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { TriangleAlert, Wrench } from "lucide-react";
import {
  DataView,
  PageHeading,
  DataTable,
  Badge,
  AddButton,
  Modal,
  FormPanel,
  Fields,
  option,
  useCommand,
  formatDate,
} from "../ui/shared";
import { MaintenanceEditor } from "../ui/maintenance-editor";
import { canReport, isManager } from "../domain/types";
import type { Incident, User, Workspace } from "../domain/types";
export default function Incidents() {
  return (
    <DataView>
      {(data, user) => <IncidentsContent data={data} user={user} />}
    </DataView>
  );
}
function IncidentsContent({ data, user }: { data: Workspace; user: User }) {
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [maintenance, setMaintenance] = useState<Incident | null>(null);
  const [state, setState] = useState("");
  const command = useCommand();
  const manager = isManager(user);
  const selected = data.incidents.find((i) => i.id === detail);
  const columns: ColumnDef<Incident, unknown>[] = [
    {
      accessorKey: "folio",
      header: "Folio",
      cell: ({ getValue }) => (
        <strong className="mono">{String(getValue())}</strong>
      ),
    },
    {
      id: "equipment",
      header: "Equipo",
      accessorFn: (i) =>
        data.equipment.find((e) => e.id === i.equipmentId)?.code,
    },
    {
      accessorKey: "description",
      header: "Falla reportada",
      cell: ({ getValue }) => (
        <span className="table-description">{String(getValue())}</span>
      ),
    },
    {
      accessorKey: "priority",
      header: "Prioridad",
      cell: ({ getValue }) => <Badge>{String(getValue())}</Badge>,
    },
    {
      accessorKey: "state",
      header: "Estado",
      cell: ({ getValue }) => <Badge>{String(getValue())}</Badge>,
    },
    {
      accessorKey: "createdAt",
      header: "Fecha",
      cell: ({ getValue }) => formatDate(String(getValue())),
    },
    {
      id: "actions",
      header: "Acciones",
      enableSorting: false,
      cell: ({ row }) => (
        <button
          className="table-link"
          onClick={() => setDetail(row.original.id)}
        >
          Ver reporte
        </button>
      ),
    },
  ];
  return (
    <>
      <PageHeading
        title={
          user.role === "Alumno" || user.role === "Docente"
            ? "Mis incidencias"
            : "Incidencias"
        }
        description="Registra las fallas y consulta el seguimiento de cada equipo."
        action={
          canReport(user) ? (
            <AddButton onClick={() => setCreating(true)}>
              Reportar falla
            </AddButton>
          ) : undefined
        }
      />
      <div className="summary-line">
        <span>
          <TriangleAlert size={17} />
          <strong>
            {
              data.incidents.filter((i) =>
                ["Abierta", "En revisión"].includes(i.state),
              ).length
            }
          </strong>{" "}
          reportes por atender
        </span>
        <span>Las fallas bloquean el equipo hasta su revisión técnica.</span>
      </div>
      <DataTable
        data={data.incidents.filter((i) => !state || i.state === state)}
        columns={columns}
        searchLabel="Buscar folio, equipo o descripción…"
        filter={
          <label className="filter-label">
            <span className="sr-only">Filtrar por estado</span>
            <select value={state} onChange={(e) => setState(e.target.value)}>
              <option value="">Todos los estados</option>
              {["Abierta", "En revisión", "Resuelta", "Baja definitiva"].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
          </label>
        }
      />
      {creating ? (
        <Modal
          title="Reportar falla de equipo"
          description="Describe lo que ocurrió para facilitar el diagnóstico."
          onClose={() => setCreating(false)}
        >
          <FormPanel
            submit="Registrar incidencia"
            onCancel={() => setCreating(false)}
            onSubmit={async (v) => {
              await command.mutateAsync({
                type: "reportIncident",
                data: {
                  equipmentId: v.equipmentId,
                  description: v.description,
                  priority: v.priority as Incident["priority"],
                },
              });
              setCreating(false);
            }}
          >
            <Fields
              items={[
                {
                  name: "equipmentId",
                  label: "Equipo afectado",
                  options: [
                    { value: "", label: "Selecciona el equipo" },
                    ...data.equipment.map((e) => ({
                      value: e.id,
                      label: `${e.code} · ${e.brand} ${e.model}`,
                    })),
                  ],
                  wide: true,
                },
                {
                  name: "priority",
                  label: "Prioridad",
                  value: "Media",
                  options: ["Baja", "Media", "Alta"].map(option),
                  wide: true,
                },
                {
                  name: "description",
                  label: "Descripción de la falla",
                  type: "textarea",
                  wide: true,
                  maxLength: 2000,
                  hint: "Indica qué falla, cuándo sucede y qué observaste.",
                },
              ]}
            />
          </FormPanel>
        </Modal>
      ) : null}
      {selected ? (
        <Modal
          title={`Reporte ${selected.folio}`}
          description={`Registrado el ${formatDate(selected.createdAt, true)}`}
          onClose={() => setDetail(null)}
        >
          <div className="detail-badges">
            <Badge>{selected.state}</Badge>
            <Badge>{selected.priority}</Badge>
          </div>
          <dl className="details-list">
            <div>
              <dt>Equipo</dt>
              <dd>
                <Link
                  className="text-link"
                  to="/inventario/$equipoId"
                  params={{ equipoId: selected.equipmentId }}
                >
                  {
                    data.equipment.find((e) => e.id === selected.equipmentId)
                      ?.code
                  }
                </Link>
              </dd>
            </div>
            <div>
              <dt>Reportado por</dt>
              <dd>
                {data.users.find((u) => u.id === selected.reporterId)?.name ||
                  "Usuario institucional"}
              </dd>
            </div>
          </dl>
          <div className="detail-note">
            <h3>Descripción de la falla</h3>
            <p>{selected.description}</p>
          </div>
          {manager && selected.state === "Abierta" ? (
            <FormPanel
              submit="Marcar en revisión"
              onSubmit={async () => {
                await command.mutateAsync({
                  type: "reviewIncident",
                  id: selected.id,
                });
              }}
            >
              <p className="muted">
                Confirma que el reporte está siendo revisado.
              </p>
            </FormPanel>
          ) : null}
          {manager &&
          ["Abierta", "En revisión"].includes(selected.state) &&
          !data.maintenance.some(
            (m) => m.equipmentId === selected.equipmentId && !m.finishedAt,
          ) ? (
            <button
              className="btn btn-secondary full-width"
              onClick={() => {
                setMaintenance(selected);
                setDetail(null);
              }}
            >
              <Wrench size={16} />
              Registrar intervención
            </button>
          ) : null}
          {data.maintenance
            .filter((m) => m.incidentId === selected.id)
            .map((m) => (
              <div className="detail-note" key={m.id}>
                <h3>Intervención técnica</h3>
                <p>{m.actions}</p>
                <Badge>{m.finishedAt ? "Finalizado" : "En curso"}</Badge>
              </div>
            ))}
        </Modal>
      ) : null}
      {maintenance ? (
        <MaintenanceEditor
          data={data}
          equipmentId={maintenance.equipmentId}
          incidentId={maintenance.id}
          onClose={() => setMaintenance(null)}
        />
      ) : null}
    </>
  );
}
