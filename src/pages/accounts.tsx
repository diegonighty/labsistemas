import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ShieldCheck } from "lucide-react";
import {
  DataView,
  PageHeading,
  DataTable,
  Badge,
  AddButton,
  Restricted,
} from "../ui/shared";
import { UserEditor } from "../ui/editors";
import { isManager, canSeeReports } from "../domain/types";
import type { User, Workspace } from "../domain/types";
export default function Accounts() {
  return (
    <DataView>
      {(data, user) =>
        canSeeReports(user) ? (
          <AccountsContent data={data} user={user} />
        ) : (
          <Restricted />
        )
      }
    </DataView>
  );
}
function AccountsContent({ data, user }: { data: Workspace; user: User }) {
  const [editor, setEditor] = useState<User | "new" | null>(null);
  const [filter, setFilter] = useState("all");
  const manager = isManager(user);
  const columns: ColumnDef<User, unknown>[] = [
    {
      accessorKey: "name",
      header: "Usuario",
      cell: ({ row }) => (
        <span className="user-cell">
          <span className="avatar">
            {row.original.name.slice(0, 2).toUpperCase()}
          </span>
          <span>
            <strong>{row.original.name}</strong>
            <small>{row.original.email}</small>
          </span>
        </span>
      ),
    },
    { accessorKey: "identifier", header: "Matrícula / clave" },
    {
      accessorKey: "role",
      header: "Rol",
      cell: ({ getValue }) => (
        <span className="role-cell">
          <ShieldCheck size={15} />
          {String(getValue())}
        </span>
      ),
    },
    { accessorKey: "department", header: "Departamento" },
    {
      id: "active",
      accessorFn: (u) => (u.active ? "Activa" : "Inactiva"),
      header: "Estado",
      cell: ({ getValue }) => <Badge>{String(getValue())}</Badge>,
    },
    ...(manager
      ? [
          {
            id: "actions",
            header: "Acciones",
            enableSorting: false,
            cell: ({ row }: { row: { original: User } }) => (
              <button
                className="table-link"
                onClick={() => setEditor(row.original)}
              >
                Administrar
              </button>
            ),
          },
        ]
      : []),
  ];
  return (
    <>
      <PageHeading
        title="Cuentas y roles"
        description="Administra el acceso institucional y los permisos de cada persona."
        action={
          manager ? (
            <AddButton onClick={() => setEditor("new")}>Crear cuenta</AddButton>
          ) : undefined
        }
      />
      <div className="tabs">
        {[
          ["all", "Todas las cuentas"],
          ["active", "Activas"],
          ["inactive", "Por activar / inactivas"],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={filter === key ? "selected" : ""}
            aria-pressed={filter === key}
          >
            {label}
            <span>
              {
                data.users.filter(
                  (u) => key === "all" || u.active === (key === "active"),
                ).length
              }
            </span>
          </button>
        ))}
      </div>
      <DataTable
        data={data.users.filter(
          (u) => filter === "all" || u.active === (filter === "active"),
        )}
        columns={columns}
        searchLabel="Buscar nombre, correo o matrícula…"
      />
      {editor ? (
        <UserEditor
          item={editor === "new" ? undefined : editor}
          onClose={() => setEditor(null)}
        />
      ) : null}
      <div className="info-note">
        <ShieldCheck size={19} />
        <p>
          Responsable administra; Coordinación consulta reportes y operación.
          Docentes y alumnos consultan recursos y registran sus propias
          incidencias.
        </p>
      </div>
    </>
  );
}
