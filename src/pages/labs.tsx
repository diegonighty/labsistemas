import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Building2, MapPin, Monitor, Pencil, CheckCircle2 } from "lucide-react";
import {
  DataView,
  PageHeading,
  AddButton,
  Badge,
  Button,
  Empty,
} from "../ui/shared";
import { LabEditor } from "../ui/editors";
import { isManager } from "../domain/types";
import type { Lab, Workspace, User } from "../domain/types";
export default function Labs() {
  return (
    <DataView>
      {(data, user) => <LabsContent data={data} user={user} />}
    </DataView>
  );
}
function LabsContent({ data, user }: { data: Workspace; user: User }) {
  const [editor, setEditor] = useState<Lab | "new" | null>(null);
  const [selected, setSelected] = useState("");
  return (
    <>
      <PageHeading
        title="Laboratorios"
        description="Organiza los espacios y consulta su capacidad operativa."
        action={
          isManager(user) ? (
            <AddButton onClick={() => setEditor("new")}>
              Registrar laboratorio
            </AddButton>
          ) : undefined
        }
      />
      <div className="tabs" aria-label="Filtrar laboratorios">
        {["", "Operativo", "Mantenimiento", "Cerrado"].map((s) => (
          <button
            key={s}
            className={selected === s ? "selected" : ""}
            onClick={() => setSelected(s)}
            aria-pressed={selected === s}
          >
            {s || "Todos"}{" "}
            <span>{data.labs.filter((l) => !s || l.state === s).length}</span>
          </button>
        ))}
      </div>
      <div className="labs-grid">
        {data.labs
          .filter((l) => !selected || l.state === selected)
          .map((l) => {
            const resources = data.equipment.filter((e) => e.labId === l.id);
            const available = resources.filter(
              (e) => e.state === "Disponible",
            ).length;
            return (
              <article key={l.id} className="panel lab-card">
                <div className="lab-card-top">
                  <span className="lab-card-icon">
                    <Building2 size={25} />
                  </span>
                  <Badge>{l.state}</Badge>
                </div>
                <h2>{l.name}</h2>
                <p className="lab-location">
                  <MapPin size={15} />
                  {l.building}
                </p>
                <div className="lab-card-metrics">
                  <div>
                    <Monitor size={17} />
                    <strong>
                      {resources.length}
                      <small> / {l.capacity}</small>
                    </strong>
                    <span>Equipos / capacidad</span>
                  </div>
                  <div>
                    <CheckCircle2 size={17} />
                    <strong>{available}</strong>
                    <span>Disponibles</span>
                  </div>
                </div>
                <div className="capacity-bar">
                  <span
                    style={{
                      width: `${Math.min(100, (resources.length / l.capacity) * 100)}%`,
                    }}
                  />
                </div>
                <div className="lab-card-footer">
                  <Link
                    to="/inventario"
                    search={{ laboratorio: l.id }}
                    className="text-link"
                  >
                    Consultar inventario
                  </Link>
                  {isManager(user) ? (
                    <Button variant="ghost" onClick={() => setEditor(l)}>
                      <Pencil size={15} />
                      Editar
                    </Button>
                  ) : null}
                </div>
              </article>
            );
          })}
      </div>
      {!data.labs.some((l) => !selected || l.state === selected) ? (
        <Empty title="Sin laboratorios en este estado" />
      ) : null}
      {editor ? (
        <LabEditor
          item={editor === "new" ? undefined : editor}
          onClose={() => setEditor(null)}
        />
      ) : null}
    </>
  );
}
