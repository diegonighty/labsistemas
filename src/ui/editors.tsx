import { useState } from "react";
import type {
  Equipment,
  Lab,
  Category,
  User,
  Workspace,
  Role,
  EquipmentState,
  LabState,
} from "../domain/types";
import { EQUIPMENT_STATES, ROLES } from "../domain/types";
import { Modal, FormPanel, Fields, option, useCommand } from "./shared";
export function EquipmentEditor({
  item,
  data,
  onClose,
}: {
  item?: Equipment;
  data: Workspace;
  onClose: () => void;
}) {
  const command = useCommand();
  return (
    <Modal
      title={item ? "Editar equipo" : "Registrar equipo"}
      description="El código y el número de serie deben ser únicos."
      onClose={onClose}
    >
      <FormPanel
        onCancel={onClose}
        submit={item ? "Guardar equipo" : "Registrar equipo"}
        onSubmit={async (v) => {
          await command.mutateAsync({
            type: "saveEquipment",
            data: {
              id: item?.id,
              code: v.code,
              serial: v.serial,
              brand: v.brand,
              model: v.model,
              labId: v.labId,
              categoryId: v.categoryId,
              state: v.state as EquipmentState,
            },
          });
          onClose();
        }}
      >
        <Fields
          items={[
            {
              name: "code",
              label: "Código de inventario",
              value: item?.code,
              maxLength: 30,
            },
            {
              name: "serial",
              label: "Número de serie",
              value: item?.serial,
              maxLength: 50,
            },
            {
              name: "brand",
              label: "Marca",
              value: item?.brand,
              maxLength: 50,
            },
            {
              name: "model",
              label: "Modelo",
              value: item?.model,
              maxLength: 50,
            },
            {
              name: "labId",
              label: "Laboratorio",
              value: item?.labId,
              options: [
                { value: "", label: "Selecciona un laboratorio" },
                ...data.labs.map((l) => ({ value: l.id, label: l.name })),
              ],
            },
            {
              name: "categoryId",
              label: "Categoría",
              value: item?.categoryId,
              options: [
                { value: "", label: "Selecciona una categoría" },
                ...data.categories.map((c) => ({ value: c.id, label: c.name })),
              ],
            },
            {
              name: "state",
              label: "Estado del equipo",
              value: item?.state || "Disponible",
              options: EQUIPMENT_STATES.map(option),
              wide: true,
              hint: "Para iniciar o cerrar una intervención utiliza el módulo Mantenimiento.",
            },
          ]}
        />
      </FormPanel>
    </Modal>
  );
}
export function LabEditor({
  item,
  onClose,
}: {
  item?: Lab;
  onClose: () => void;
}) {
  const command = useCommand();
  return (
    <Modal
      title={item ? "Editar laboratorio" : "Registrar laboratorio"}
      onClose={onClose}
    >
      <FormPanel
        onCancel={onClose}
        submit="Guardar laboratorio"
        onSubmit={async (v) => {
          await command.mutateAsync({
            type: "saveLab",
            data: {
              id: item?.id,
              name: v.name,
              building: v.building,
              capacity: Number(v.capacity),
              state: v.state as LabState,
            },
          });
          onClose();
        }}
      >
        <Fields
          items={[
            {
              name: "name",
              label: "Nombre del laboratorio",
              value: item?.name,
              maxLength: 60,
              wide: true,
            },
            {
              name: "building",
              label: "Edificio y ubicación",
              value: item?.building,
              maxLength: 50,
              wide: true,
            },
            {
              name: "capacity",
              label: "Capacidad de equipos",
              type: "number",
              min: 1,
              max: 1000,
              value: item?.capacity || 30,
            },
            {
              name: "state",
              label: "Estado operativo",
              value: item?.state || "Operativo",
              options: ["Operativo", "Mantenimiento", "Cerrado"].map(option),
            },
          ]}
        />
      </FormPanel>
    </Modal>
  );
}
export function CategoryEditor({
  data,
  onClose,
}: {
  data: Workspace;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<Category>();
  const command = useCommand();
  return (
    <Modal
      title="Categorías de equipo"
      description="Clasifica los recursos del inventario."
      onClose={onClose}
    >
      <div className="category-list">
        {data.categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelected(c)}
            className={selected?.id === c.id ? "selected" : ""}
          >
            {c.name}
            <span>Editar</span>
          </button>
        ))}
      </div>
      <FormPanel
        key={selected?.id || "new"}
        submit={selected ? "Guardar categoría" : "Agregar categoría"}
        onCancel={selected ? () => setSelected(undefined) : onClose}
        onSubmit={async (v) => {
          await command.mutateAsync({
            type: "saveCategory",
            data: {
              id: selected?.id,
              name: v.name,
              description: v.description,
            },
          });
          setSelected(undefined);
        }}
      >
        <Fields
          items={[
            {
              name: "name",
              label: "Nombre",
              value: selected?.name,
              maxLength: 50,
              wide: true,
            },
            {
              name: "description",
              label: "Descripción",
              value: selected?.description,
              required: false,
              maxLength: 150,
              wide: true,
            },
          ]}
        />
      </FormPanel>
    </Modal>
  );
}
export function UserEditor({
  item,
  onClose,
}: {
  item?: User;
  onClose: () => void;
}) {
  const command = useCommand();
  return (
    <Modal
      title={item ? "Administrar cuenta" : "Crear cuenta"}
      description="Los cambios de rol y estado quedan registrados en la auditoría."
      onClose={onClose}
    >
      <FormPanel
        submit="Guardar cuenta"
        onCancel={onClose}
        onSubmit={async (v) => {
          await command.mutateAsync({
            type: "saveUser",
            data: {
              id: item?.id,
              name: v.name,
              email: v.email,
              identifier: v.identifier,
              department: v.department,
              role: v.role as Role,
              active: v.active === "true",
              password: v.password || undefined,
            },
          });
          onClose();
        }}
      >
        <Fields
          items={[
            {
              name: "name",
              label: "Nombre completo",
              value: item?.name,
              maxLength: 120,
              wide: true,
            },
            {
              name: "email",
              label: "Correo institucional",
              type: "email",
              value: item?.email,
              maxLength: 100,
            },
            {
              name: "identifier",
              label: "Matrícula o clave",
              value: item?.identifier,
              maxLength: 20,
            },
            {
              name: "department",
              label: "Carrera o departamento",
              value: item?.department,
              maxLength: 80,
              wide: true,
            },
            {
              name: "role",
              label: "Rol del sistema",
              value: item?.role || "Alumno",
              options: ROLES.map(option),
            },
            {
              name: "active",
              label: "Estado de la cuenta",
              value: item ? String(item.active) : "true",
              options: [
                { value: "true", label: "Activa" },
                { value: "false", label: "Inactiva / por activar" },
              ],
            },
            {
              name: "password",
              label: item
                ? "Nueva contraseña (opcional)"
                : "Contraseña inicial",
              type: "password",
              required: !item,
              autoComplete: "new-password",
              maxLength: 128,
              wide: true,
              hint: "Entre 10 y 128 caracteres. Comunica la contraseña inicial por un canal privado.",
            },
          ]}
        />
      </FormPanel>
    </Modal>
  );
}
