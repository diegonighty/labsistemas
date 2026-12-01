import { useMemo, useState } from "react";
import { Link, useSearch } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Download,
  SlidersHorizontal,
  Monitor,
  Pencil,
  Shapes,
} from "lucide-react";
import {
  DataView,
  PageHeading,
  DataTable,
  Badge,
  AddButton,
  Button,
  exportCsv,
} from "../ui/shared";
import { EquipmentEditor, CategoryEditor } from "../ui/editors";
import { isManager, EQUIPMENT_STATES } from "../domain/types";
import type { Equipment, Workspace, User } from "../domain/types";
export default function Inventory() {
  return (
    <DataView>
      {(data, user) => <InventoryContent data={data} user={user} />}
    </DataView>
  );
}
function InventoryContent({ data, user }: { data: Workspace; user: User }) {
  const search = useSearch({ strict: false });
  const [lab, setLab] = useState(search.laboratorio || "");
  const [state, setState] = useState("");
  const [category, setCategory] = useState("");
  const [editor, setEditor] = useState<Equipment | "new" | null>(null);
  const [categories, setCategories] = useState(false);
  const manager = isManager(user);
  const labs = new Map(data.labs.map((l) => [l.id, l.name]));
  const cats = new Map(data.categories.map((c) => [c.id, c.name]));
  const filtered = data.equipment.filter(
    (e) =>
      (!lab || e.labId === lab) &&
      (!state || e.state === state) &&
      (!category || e.categoryId === category),
  );
  const columns = useMemo<ColumnDef<Equipment, unknown>[]>(
    () => [
      {
        accessorKey: "code",
        header: "Equipo",
        cell: ({ row }) => (
          <Link
            to="/inventario/$equipoId"
            params={{ equipoId: row.original.id }}
            className="equipment-cell"
          >
            <span className="equipment-icon">
              <Monitor size={18} />
            </span>
            <span>
              <strong>{row.original.code}</strong>
              <small>
                {row.original.brand} {row.original.model}
              </small>
            </span>
          </Link>
        ),
      },
      {
        id: "category",
        accessorFn: (e) => cats.get(e.categoryId),
        header: "Categoría",
      },
      {
        id: "lab",
        accessorFn: (e) => labs.get(e.labId),
        header: "Laboratorio",
      },
      {
        accessorKey: "serial",
        header: "Serie",
        cell: ({ getValue }) => (
          <span className="mono">{String(getValue())}</span>
        ),
      },
      {
        accessorKey: "state",
        header: "Estado",
        cell: ({ getValue }) => <Badge>{String(getValue())}</Badge>,
      },
      {
        id: "actions",
        header: "Acciones",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="row-actions">
            <Link
              to="/inventario/$equipoId"
              params={{ equipoId: row.original.id }}
              className="table-link"
            >
              Ver ficha
            </Link>
            {manager ? (
              <button
                className="icon-btn"
                onClick={() => setEditor(row.original)}
                aria-label={`Editar ${row.original.code}`}
              >
                <Pencil size={16} />
              </button>
            ) : null}
          </div>
        ),
      },
    ],
    [data.labs, data.categories, manager],
  );
  return (
    <>
      <PageHeading
        title="Inventario de equipos"
        description="Identifica cada recurso, su ubicación y su estado actual."
        action={
          manager ? (
            <AddButton onClick={() => setEditor("new")}>
              Registrar equipo
            </AddButton>
          ) : undefined
        }
      />
      <div className="summary-line">
        <span>
          <strong>{data.equipment.length}</strong> equipos registrados
        </span>
        <span>
          <i className="legend-green" />
          {data.equipment.filter((e) => e.state === "Disponible").length}{" "}
          disponibles
        </span>
        <div className="summary-actions">
          {manager ? (
            <Button variant="ghost" onClick={() => setCategories(true)}>
              <Shapes size={16} />
              Categorías
            </Button>
          ) : null}
          <Button
            variant="secondary"
            disabled={!filtered.length}
            onClick={() =>
              exportCsv(
                "inventario-sglc.csv",
                filtered.map((e) => ({
                  Código: e.code,
                  Serie: e.serial,
                  Marca: e.brand,
                  Modelo: e.model,
                  Categoría: cats.get(e.categoryId),
                  Laboratorio: labs.get(e.labId),
                  Estado: e.state,
                })),
              )
            }
          >
            <Download size={16} />
            Exportar CSV
          </Button>
        </div>
      </div>
      <DataTable
        data={filtered}
        columns={columns}
        searchLabel="Buscar código, marca o serie…"
        filter={
          <div className="table-filters">
            <SlidersHorizontal size={16} />
            <label>
              <span className="sr-only">Filtrar por laboratorio</span>
              <select value={lab} onChange={(e) => setLab(e.target.value)}>
                <option value="">Todos los laboratorios</option>
                {data.labs.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Filtrar por categoría</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Todas las categorías</option>
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Filtrar por estado</span>
              <select value={state} onChange={(e) => setState(e.target.value)}>
                <option value="">Todos los estados</option>
                {EQUIPMENT_STATES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
        }
      />
      {editor ? (
        <EquipmentEditor
          item={editor === "new" ? undefined : editor}
          data={data}
          onClose={() => setEditor(null)}
        />
      ) : null}
      {categories ? (
        <CategoryEditor data={data} onClose={() => setCategories(false)} />
      ) : null}
    </>
  );
}
