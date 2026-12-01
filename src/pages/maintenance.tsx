import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Link } from "@tanstack/react-router";
import {
  DataView,
  PageHeading,
  DataTable,
  Badge,
  AddButton,
  Restricted,
  formatDate,
  Modal,
  Button,
} from "../ui/shared";
import { MaintenanceEditor, MaintenanceClose } from "../ui/maintenance-editor";
import { isManager, canSeeReports } from "../domain/types";
import type { Maintenance, Workspace, User } from "../domain/types";
export default function MaintenancePage() {
  return (
    <DataView>
      {(data, user) =>
        canSeeReports(user) ? (
          <MaintenanceContent data={data} user={user} />
        ) : (
          <Restricted />
        )
      }
    </DataView>
  );
}
function MaintenanceContent({ data, user }: { data: Workspace; user: User }) {
  const [create, setCreate] = useState(false);
  const [tab, setTab] = useState("active");
  const [detail, setDetail] = useState<string | null>(null);
  const [edit, setEdit] = useState<{
    item: Maintenance;
    finish: boolean;
  } | null>(null);
  const selected = data.maintenance.find((m) => m.id === detail);
  const columns: ColumnDef<Maintenance, unknown>[] = [
    {
      id: "equipment",
      header: "Equipo",
      accessorFn: (m) =>
        data.equipment.find((e) => e.id === m.equipmentId)?.code,
      cell: ({ row, getValue }) => (
        <Link
          to="/inventario/$equipoId"
          params={{ equipoId: row.original.equipmentId }}
          className="table-link"
        >
          {String(getValue())}
        </Link>
      ),
    },
    { accessorKey: "type", header: "Tipo" },
    {
      accessorKey: "diagnosis",
      header: "Diagnóstico",
      cell: ({ getValue }) => (
        <span className="table-description">{String(getValue())}</span>
      ),
    },
    {
      id: "status",
      header: "Estado",
      accessorFn: (m) => (m.finishedAt ? "Finalizado" : "En curso"),
      cell: ({ getValue }) => <Badge>{String(getValue())}</Badge>,
    },
    {
      accessorKey: "startedAt",
      header: "Inicio",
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
          Ver intervención
        </button>
      ),
    },
  ];
  return (
    <>
      <PageHeading
        title="Mantenimiento"
        description="Documenta el diagnóstico, las acciones y el resultado técnico."
        action={
          isManager(user) ? (
            <AddButton onClick={() => setCreate(true)}>
              Iniciar mantenimiento
            </AddButton>
          ) : undefined
        }
      />
      <div className="tabs">
        {[
          ["active", "En curso"],
          ["finished", "Finalizados"],
          ["all", "Todos"],
        ].map(([key, label]) => (
          <button
            key={key}
            className={tab === key ? "selected" : ""}
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
            <span>
              {
                data.maintenance.filter(
                  (m) =>
                    key === "all" ||
                    (key === "active" ? !m.finishedAt : !!m.finishedAt),
                ).length
              }
            </span>
          </button>
        ))}
      </div>
      <DataTable
        data={data.maintenance.filter(
          (m) =>
            tab === "all" ||
            (tab === "active" ? !m.finishedAt : !!m.finishedAt),
        )}
        columns={columns}
        searchLabel="Buscar equipo o diagnóstico…"
      />
      {create ? (
        <MaintenanceEditor data={data} onClose={() => setCreate(false)} />
      ) : null}
      {selected ? (
        <Modal
          title="Detalle de mantenimiento"
          description={`${data.equipment.find((e) => e.id === selected.equipmentId)?.code} · ${selected.type}`}
          onClose={() => setDetail(null)}
        >
          <Badge>{selected.finishedAt ? "Finalizado" : "En curso"}</Badge>
          <dl className="details-list">
            <div>
              <dt>Responsable</dt>
              <dd>
                {data.users.find((u) => u.id === selected.ownerId)?.name ||
                  "Responsable"}
              </dd>
            </div>
            <div>
              <dt>Inicio</dt>
              <dd>{formatDate(selected.startedAt, true)}</dd>
            </div>
            {selected.finishedAt ? (
              <div>
                <dt>Cierre</dt>
                <dd>{formatDate(selected.finishedAt, true)}</dd>
              </div>
            ) : null}
            {selected.result ? (
              <div>
                <dt>Resultado</dt>
                <dd>
                  <Badge>{selected.result}</Badge>
                </dd>
              </div>
            ) : null}
          </dl>
          <div className="detail-note">
            <h3>Diagnóstico</h3>
            <p>{selected.diagnosis}</p>
            <h3>Acciones realizadas</h3>
            <p>{selected.actions}</p>
          </div>
          {isManager(user) && !selected.finishedAt ? (
            <div className="form-actions">
              <Button
                variant="secondary"
                onClick={() => {
                  setEdit({ item: selected, finish: false });
                  setDetail(null);
                }}
              >
                Actualizar avance
              </Button>
              <Button
                onClick={() => {
                  setEdit({ item: selected, finish: true });
                  setDetail(null);
                }}
              >
                Finalizar mantenimiento
              </Button>
            </div>
          ) : null}
        </Modal>
      ) : null}
      {edit ? (
        <MaintenanceClose
          item={edit.item}
          finish={edit.finish}
          onClose={() => setEdit(null)}
        />
      ) : null}
    </>
  );
}
