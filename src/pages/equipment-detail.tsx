import { useState } from "react";
import { Link, useParams } from "@tanstack/react-router";
import {
  Monitor,
  MapPin,
  CalendarDays,
  QrCode,
  Pencil,
  Wrench,
  History,
  ArrowLeft,
  Download,
  Printer,
} from "lucide-react";
import {
  DataView,
  PageHeading,
  Badge,
  Button,
  formatDate,
  Modal,
  Empty,
  Loading,
} from "../ui/shared";
import { EquipmentEditor } from "../ui/editors";
import { MaintenanceEditor } from "../ui/maintenance-editor";
import { canSeeReports, isManager } from "../domain/types";
import type { Workspace, User } from "../domain/types";
export default function EquipmentDetail() {
  const { equipoId } = useParams({ strict: false });
  return (
    <DataView>
      {(data, user) => (
        <EquipmentContent id={equipoId || ""} data={data} user={user} />
      )}
    </DataView>
  );
}
function EquipmentContent({
  id,
  data,
  user,
}: {
  id: string;
  data: Workspace;
  user: User;
}) {
  const [edit, setEdit] = useState(false);
  const [maintenance, setMaintenance] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [qrError, setQrError] = useState("");
  const [qrOpen, setQrOpen] = useState(false);
  const equipment = data.equipment.find((e) => e.id === id);
  if (!equipment)
    return (
      <Empty
        title="Equipo no encontrado"
        detail="Comprueba el código o vuelve al inventario."
        action={
          <Link to="/inventario" className="btn btn-secondary">
            Volver al inventario
          </Link>
        }
      />
    );
  const e = equipment;
  const lab = data.labs.find((l) => l.id === e.labId);
  const category = data.categories.find((c) => c.id === e.categoryId);
  const incidents = data.incidents.filter((i) => i.equipmentId === id);
  const interventions = data.maintenance.filter((m) => m.equipmentId === id);
  const events = data.audit
    .filter((a) => a.entity === "equipment" && a.entityId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  async function showQr() {
    setQrOpen(true);
    setQrError("");
    try {
      const lib = await import("qrcode");
      setQr(
        await lib.toDataURL(`${window.location.origin}/inventario/${id}`, {
          width: 320,
          margin: 2,
          errorCorrectionLevel: "M",
        }),
      );
    } catch {
      setQrError("No se pudo generar la etiqueta. Intenta de nuevo.");
    }
  }
  return (
    <>
      <Link to="/inventario" className="back-link">
        <ArrowLeft size={16} />
        Volver al inventario
      </Link>
      <PageHeading
        title={e.code}
        description={`${e.brand} ${e.model} · ${category?.name}`}
        kicker="Ficha del equipo"
        action={
          <div className="button-group">
            <Button variant="secondary" onClick={() => void showQr()}>
              <QrCode size={17} />
              Etiqueta QR
            </Button>
            {isManager(user) ? (
              <Button onClick={() => setEdit(true)}>
                <Pencil size={16} />
                Editar equipo
              </Button>
            ) : null}
          </div>
        }
      />
      <div className="equipment-detail-grid">
        <section className="panel equipment-summary">
          <div className="equipment-large-icon">
            <Monitor size={54} />
          </div>
          <Badge>{e.state}</Badge>
          <h2>
            {e.brand} {e.model}
          </h2>
          <span className="mono">{e.serial}</span>
          <dl className="details-list">
            <div>
              <dt>
                <MapPin size={15} />
                Laboratorio
              </dt>
              <dd>{lab?.name}</dd>
            </div>
            <div>
              <dt>Ubicación</dt>
              <dd>{lab?.building}</dd>
            </div>
            <div>
              <dt>Categoría</dt>
              <dd>{category?.name}</dd>
            </div>
            <div>
              <dt>
                <CalendarDays size={15} />
                Fecha de alta
              </dt>
              <dd>{formatDate(e.createdAt)}</dd>
            </div>
          </dl>
          {isManager(user) && !interventions.some((m) => !m.finishedAt) ? (
            <Button variant="secondary" onClick={() => setMaintenance(true)}>
              <Wrench size={17} />
              Registrar mantenimiento
            </Button>
          ) : null}
        </section>
        <section className="panel equipment-history">
          <div className="panel-heading">
            <div>
              <h2>Historial del equipo</h2>
              <p>Trazabilidad de las intervenciones y cambios.</p>
            </div>
            <History size={20} />
          </div>
          {canSeeReports(user) ? (
            <>
              <div className="history-summary">
                <span>
                  <strong>{incidents.length}</strong> incidencias
                </span>
                <span>
                  <strong>{interventions.length}</strong> mantenimientos
                </span>
                <span>
                  <strong>{events.length}</strong> eventos
                </span>
              </div>
              {events.length ? (
                <ol className="timeline">
                  {events.map((event) => (
                    <li key={event.id}>
                      <span className="timeline-point" />
                      <div>
                        <h3>{event.action}</h3>
                        <p>{event.detail}</p>
                        <small>
                          {formatDate(event.createdAt, true)} ·{" "}
                          {data.users.find((u) => u.id === event.actorId)
                            ?.name || "Usuario institucional"}
                        </small>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <Empty
                  title="Sin eventos adicionales"
                  detail="Cada actualización se registrará en este historial."
                />
              )}
              {interventions.length ? (
                <div className="detail-note">
                  <h3>Intervenciones registradas</h3>
                  {interventions.map((m) => (
                    <div className="history-entry" key={m.id}>
                      <Badge>{m.finishedAt ? "Finalizado" : "En curso"}</Badge>
                      <strong>
                        {m.type} · {formatDate(m.startedAt)}
                      </strong>
                      <p>{m.diagnosis}</p>
                      <p>{m.actions}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <Empty
              title="Historial técnico restringido"
              detail="El responsable y Coordinación pueden consultar el historial completo. Tus reportes están en Mis incidencias."
            />
          )}
        </section>
      </div>
      {edit ? (
        <EquipmentEditor item={e} data={data} onClose={() => setEdit(false)} />
      ) : null}
      {maintenance ? (
        <MaintenanceEditor
          data={data}
          equipmentId={e.id}
          onClose={() => setMaintenance(false)}
        />
      ) : null}
      {qrOpen ? (
        <Modal
          title={`Etiqueta ${e.code}`}
          description="El QR abre la ficha del equipo y solicita iniciar sesión."
          onClose={() => setQrOpen(false)}
        >
          {qrError ? (
            <p role="alert">{qrError}</p>
          ) : qr ? (
            <div className="qr-label">
              <img src={qr} alt={`Código QR para consultar ${e.code}`} />
              <strong>{e.code}</strong>
              <span>
                {e.brand} {e.model}
              </span>
              <div className="button-group">
                <a
                  download={`${e.code}-qr.png`}
                  href={qr}
                  className="btn btn-primary"
                >
                  <Download size={16} />
                  Descargar QR
                </a>
                <Button variant="secondary" onClick={() => window.print()}>
                  <Printer size={16} />
                  Imprimir etiqueta
                </Button>
              </div>
            </div>
          ) : (
            <Loading />
          )}
        </Modal>
      ) : null}
    </>
  );
}
