import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { UserRound, ShieldCheck, Database, RotateCcw } from "lucide-react";
import {
  DataView,
  PageHeading,
  FormPanel,
  Fields,
  Modal,
  Button,
  useCommand,
} from "../ui/shared";
import { api, DATA_MODE } from "../data/gateway";
import { DomainError, isManager } from "../domain/types";
import type { User } from "../domain/types";
export default function Settings() {
  return <DataView>{(_, user) => <SettingsContent user={user} />}</DataView>;
}
function SettingsContent({ user }: { user: User }) {
  const command = useCommand();
  const [reset, setReset] = useState(false);
  const client = useQueryClient();
  const navigate = useNavigate();
  return (
    <>
      <PageHeading
        title="Configuración"
        description="Actualiza tu perfil y administra las credenciales de acceso."
      />
      <div className="settings-grid">
        <section className="panel settings-panel">
          <div className="section-icon">
            <UserRound size={20} />
          </div>
          <h2>Perfil institucional</h2>
          <p>
            {user.email} · {user.role}
          </p>
          <FormPanel
            success="El perfil se actualizó."
            submit="Guardar perfil"
            onSubmit={async (v) => {
              await command.mutateAsync({
                type: "updateProfile",
                name: v.name,
                department: v.department,
              });
            }}
          >
            <Fields
              items={[
                {
                  name: "name",
                  label: "Nombre completo",
                  value: user.name,
                  maxLength: 120,
                  wide: true,
                },
                {
                  name: "department",
                  label: "Carrera o departamento",
                  value: user.department,
                  maxLength: 80,
                  wide: true,
                },
              ]}
            />
          </FormPanel>
        </section>
        <section className="panel settings-panel">
          <div className="section-icon">
            <ShieldCheck size={20} />
          </div>
          <h2>Seguridad de la cuenta</h2>
          <p>Utiliza una contraseña de al menos 10 caracteres.</p>
          <FormPanel
            success="La contraseña se actualizó."
            submit="Cambiar contraseña"
            onSubmit={async (v) => {
              if (v.next !== v.confirm)
                throw new DomainError(
                  "Las contraseñas no coinciden.",
                  "confirm",
                );
              await command.mutateAsync({
                type: "changePassword",
                current: v.current,
                next: v.next,
              });
              if (DATA_MODE === "rest") {
                client.clear();
                await navigate({ to: "/ingresar" });
              }
            }}
          >
            <Fields
              items={[
                {
                  name: "current",
                  label: "Contraseña actual",
                  type: "password",
                  autoComplete: "current-password",
                  maxLength: 128,
                  wide: true,
                },
                {
                  name: "next",
                  label: "Nueva contraseña",
                  type: "password",
                  autoComplete: "new-password",
                  maxLength: 128,
                  wide: true,
                },
                {
                  name: "confirm",
                  label: "Confirmar nueva contraseña",
                  type: "password",
                  autoComplete: "new-password",
                  maxLength: 128,
                  wide: true,
                },
              ]}
            />
          </FormPanel>
        </section>
      </div>
      <section className="panel environment-panel">
        <div className="section-icon">
          <Database size={20} />
        </div>
        <div>
          <h2>
            {DATA_MODE === "mock"
              ? "Entorno de demostración"
              : "Conexión de producción"}
          </h2>
          <p>
            {DATA_MODE === "mock"
              ? "Los datos de prueba se guardan en este navegador. Puedes restaurar el inventario inicial."
              : "La aplicación consulta la API REST configurada para este despliegue."}
          </p>
        </div>
        {DATA_MODE === "mock" && isManager(user) ? (
          <Button variant="secondary" onClick={() => setReset(true)}>
            <RotateCcw size={16} />
            Restaurar demostración
          </Button>
        ) : null}
      </section>
      {reset ? (
        <Modal
          title="Restaurar datos de prueba"
          description="Se eliminarán los cambios locales de la demostración y se cerrará tu sesión."
          onClose={() => setReset(false)}
        >
          <FormPanel
            submit="Restaurar datos"
            onCancel={() => setReset(false)}
            onSubmit={async (v) => {
              if (v.confirm !== "RESTAURAR")
                throw new DomainError(
                  "Escribe RESTAURAR para confirmar.",
                  "confirm",
                );
              await api.resetDemo();
              client.clear();
              await navigate({ to: "/ingresar" });
            }}
          >
            <Fields
              items={[
                { name: "confirm", label: "Escribe RESTAURAR", wide: true },
              ]}
            />
          </FormPanel>
        </Modal>
      ) : null}
    </>
  );
}
