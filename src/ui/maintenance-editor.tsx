import { useState } from "react";
import { Modal, FormPanel, Fields, option, useCommand } from "./shared";
import type { Workspace, Maintenance } from "../domain/types";
export function MaintenanceEditor({
  data,
  equipmentId = "",
  incidentId = "",
  onClose,
}: {
  data: Workspace;
  equipmentId?: string;
  incidentId?: string;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState(equipmentId);
  const command = useCommand();
  const incidents = data.incidents.filter(
    (i) =>
      i.equipmentId === selected &&
      ["Abierta", "En revisión"].includes(i.state),
  );
  return (
    <Modal
      title="Iniciar mantenimiento"
      description="El recurso quedará bloqueado mientras se realiza la intervención."
      onClose={onClose}
    >
      <FormPanel
        submit="Iniciar intervención"
        onCancel={onClose}
        onSubmit={async (v) => {
          await command.mutateAsync({
            type: "startMaintenance",
            data: {
              equipmentId: v.equipmentId,
              incidentId: v.incidentId,
              type: v.type as "Preventivo" | "Correctivo",
              diagnosis: v.diagnosis,
              actions: v.actions,
            },
          });
          onClose();
        }}
      >
        <Fields
          items={[
            {
              name: "equipmentId",
              label: "Equipo",
              value: equipmentId,
              options: [
                { value: "", label: "Selecciona un equipo" },
                ...data.equipment
                  .filter(
                    (e) =>
                      !data.maintenance.some(
                        (m) => m.equipmentId === e.id && !m.finishedAt,
                      ),
                  )
                  .map((e) => ({
                    value: e.id,
                    label: `${e.code} · ${e.brand} ${e.model}`,
                  })),
              ],
              onChange: setSelected,
              wide: true,
            },
            {
              name: "type",
              label: "Tipo de mantenimiento",
              value: incidentId ? "Correctivo" : "Preventivo",
              options: ["Preventivo", "Correctivo"].map(option),
            },
          ]}
        />
        <Fields
          key={selected}
          items={[
            {
              name: "incidentId",
              label: "Incidencia relacionada",
              value: incidentId,
              required: false,
              options: [
                {
                  value: "",
                  label: incidents.length
                    ? "Vincular incidencia abierta automáticamente"
                    : "Sin incidencia relacionada",
                },
                ...incidents.map((i) => ({ value: i.id, label: i.folio })),
              ],
            },
            {
              name: "diagnosis",
              label: "Diagnóstico",
              type: "textarea",
              wide: true,
              maxLength: 2000,
            },
            {
              name: "actions",
              label: "Acciones iniciales",
              type: "textarea",
              wide: true,
              maxLength: 4000,
            },
          ]}
        />
      </FormPanel>
    </Modal>
  );
}
export function MaintenanceClose({
  item,
  finish,
  onClose,
}: {
  item: Maintenance;
  finish: boolean;
  onClose: () => void;
}) {
  const command = useCommand();
  return (
    <Modal
      title={finish ? "Finalizar mantenimiento" : "Actualizar seguimiento"}
      description={
        finish
          ? "El resultado actualizará el equipo y cerrará sus incidencias abiertas."
          : "Registra el avance de la intervención."
      }
      onClose={onClose}
    >
      <FormPanel
        submit={finish ? "Confirmar resultado" : "Guardar seguimiento"}
        onCancel={onClose}
        onSubmit={async (v) => {
          if (finish)
            await command.mutateAsync({
              type: "finishMaintenance",
              id: item.id,
              actions: v.actions,
              result: v.result as "Disponible" | "Fuera de servicio",
            });
          else
            await command.mutateAsync({
              type: "updateMaintenance",
              id: item.id,
              actions: v.actions,
            });
          onClose();
        }}
      >
        <Fields
          items={[
            {
              name: "actions",
              label: "Acciones realizadas",
              value: item.actions,
              type: "textarea",
              wide: true,
              maxLength: 4000,
            },
            ...(finish
              ? [
                  {
                    name: "result",
                    label: "Resultado del equipo",
                    value: "Disponible",
                    options: [
                      { value: "Disponible", label: "Reparado · Disponible" },
                      {
                        value: "Fuera de servicio",
                        label: "Sin reparación viable · Fuera de servicio",
                      },
                    ],
                    wide: true,
                  },
                ]
              : []),
          ]}
        />
      </FormPanel>
    </Modal>
  );
}
