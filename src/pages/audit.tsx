import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, ShieldCheck } from "lucide-react";
import {
  DataView,
  PageHeading,
  DataTable,
  Restricted,
  formatDate,
  Button,
  exportCsv,
} from "../ui/shared";
import { canSeeReports } from "../domain/types";
import type { Audit, Workspace } from "../domain/types";
export default function AuditPage() {
  return (
    <DataView>
      {(data, user) =>
        canSeeReports(user) ? <AuditContent data={data} /> : <Restricted />
      }
    </DataView>
  );
}
function AuditContent({ data }: { data: Workspace }) {
  const [actor, setActor] = useState("");
  const rows = data.audit
    .filter((a) => !actor || a.actorId === actor)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const columns: ColumnDef<Audit, unknown>[] = [
    {
      accessorKey: "createdAt",
      header: "Fecha y hora",
      cell: ({ getValue }) => (
        <span className="nowrap">{formatDate(String(getValue()), true)}</span>
      ),
    },
    {
      id: "actor",
      header: "Usuario",
      accessorFn: (a) =>
        data.users.find((u) => u.id === a.actorId)?.name ||
        (a.actorId ? "Usuario institucional" : "Sistema"),
    },
    { accessorKey: "action", header: "Operación" },
    {
      accessorKey: "entity",
      header: "Registro",
      cell: ({ row }) => (
        <span className="mono">
          {data.equipment.find((e) => e.id === row.original.entityId)?.code ||
            {
              lab: "Laboratorio",
              user: "Cuenta",
              category: "Categoría",
              session: "Sesión",
            }[row.original.entity] ||
            row.original.entity}
        </span>
      ),
    },
    {
      accessorKey: "detail",
      header: "Detalle",
      cell: ({ getValue }) => (
        <span className="table-description">{String(getValue())}</span>
      ),
    },
  ];
  return (
    <>
      <PageHeading
        title="Bitácora de auditoría"
        description="Consulta quién realizó cada operación y cuándo ocurrió."
        action={
          <Button
            variant="secondary"
            disabled={!rows.length}
            onClick={() =>
              exportCsv(
                "auditoria-sglc.csv",
                rows.map((a) => ({
                  Fecha: formatDate(a.createdAt, true),
                  Usuario: data.users.find((u) => u.id === a.actorId)?.name,
                  Operación: a.action,
                  Entidad: a.entity,
                  Detalle: a.detail,
                })),
              )
            }
          >
            <Download size={16} />
            Exportar auditoría
          </Button>
        }
      />
      <div className="info-note">
        <ShieldCheck size={19} />
        <p>
          Los eventos son de consulta. Las actualizaciones generan nuevos
          registros y conservan el historial anterior.
        </p>
      </div>
      <DataTable
        data={rows}
        columns={columns}
        searchLabel="Buscar operación o detalle…"
        filter={
          <label>
            <span className="sr-only">Filtrar por usuario</span>
            <select value={actor} onChange={(e) => setActor(e.target.value)}>
              <option value="">Todos los usuarios</option>
              {data.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
        }
      />
    </>
  );
}
