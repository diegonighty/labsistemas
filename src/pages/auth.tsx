import { useState } from "react";
import { Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { api, DATA_MODE } from "../data/gateway";
import { DEMO_PASSWORD } from "../domain/seed";
import { useSession, FormPanel, Field, Fields, Loading } from "../ui/shared";
import { DomainError } from "../domain/types";
import type { Registration } from "../domain/types";

export default function AuthPage({
  mode = "login",
}: {
  mode?: "login" | "register" | "recover";
}) {
  const session = useSession();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const [done, setDone] = useState(false);
  const [demoRole, setDemoRole] = useState("responsable");
  if (session.isPending) return <Loading />;
  if (session.data) return <Navigate to="/" />;
  const title =
    mode === "login"
      ? "Acceso al panel"
      : mode === "register"
        ? "Crea tu cuenta institucional"
        : "Recuperación de acceso";
  return (
    <div className="auth-page">
      <a className="skip-link" href="#acceso">
        Saltar al formulario
      </a>
      <aside className="auth-aside">
        <Link to="/ingresar" className="brand">
          <img
            className="brand-crest"
            src="/instituto.png"
            alt=""
            width={48}
            height={48}
          />
          <div>
            SGLC<span>ITPN · Laboratorios</span>
          </div>
        </Link>
        <div className="auth-intro">
          <span className="eyebrow">Sistemas y Computación</span>
          <h2>Gestión de laboratorios de cómputo.</h2>
          <p>
            Consulta el inventario y da seguimiento a las fallas y al
            mantenimiento de los equipos del ITPN.
          </p>
          <div className="auth-visual" aria-hidden="true">
            <div className="auth-visual-head">
              <span>Registro de recursos</span>
              <span>ITPN</span>
            </div>
            {[
              "Inventario de equipos",
              "Seguimiento de incidencias",
              "Historial de mantenimiento",
            ].map((text, i) => (
              <div className="auth-visual-row" key={text}>
                <span className="auth-visual-number">0{i + 1}</span>
                <span>{text}</span>
                <CheckCircle2 size={17} />
              </div>
            ))}
            <div className="auth-visual-bottom">
              <ShieldCheck size={17} />
              Acceso según tu rol institucional
            </div>
          </div>
        </div>
        <div className="auth-institution">
          <img
            src="/instituto.png"
            alt="Escudo del Instituto Tecnológico de Piedras Negras"
          />
          <span>
            Instituto Tecnológico
            <br />
            de Piedras Negras
          </span>
        </div>
      </aside>
      <main className="auth-main" id="acceso">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand">
            <img
              className="brand-crest"
              src="/instituto.png"
              alt=""
              width={42}
              height={42}
            />{" "}
            SGLC · ITPN
          </div>
          <span className="auth-step">
            {mode === "login"
              ? "Bienvenido al SGLC"
              : mode === "register"
                ? "Registro de usuario"
                : "Ayuda con tu cuenta"}
          </span>
          <h1>{title}</h1>
          <p className="auth-description">
            {mode === "login"
              ? "Ingresa tus credenciales para continuar."
              : mode === "register"
                ? "El responsable revisará tu solicitud y activará tu cuenta."
                : "Solicita al responsable que restablezca tu contraseña."}
          </p>
          {done ? (
            <div className="auth-success" role="status">
              <CheckCircle2 size={32} />
              <h2>
                {mode === "register"
                  ? "Solicitud registrada"
                  : "Solicitud recibida"}
              </h2>
              <p>
                {mode === "register"
                  ? "Tu cuenta quedó pendiente de activación. El responsable puede revisarla en Cuentas y roles."
                  : DATA_MODE === "mock"
                    ? "En este entorno no se envían correos. Un responsable puede establecer una contraseña desde Cuentas y roles."
                    : "Si el correo está registrado, recibirás instrucciones para recuperar el acceso."}
              </p>
              <Link to="/ingresar" className="btn btn-primary">
                Volver al acceso
              </Link>
            </div>
          ) : (
            <FormPanel
              key={`${mode}-${demoRole}`}
              submit={
                mode === "login"
                  ? "Iniciar sesión"
                  : mode === "register"
                    ? "Solicitar cuenta"
                    : "Solicitar recuperación"
              }
              onSubmit={async (v) => {
                if (mode === "login") {
                  const user = await api.login(v.email, v.password);
                  client.removeQueries({ queryKey: ["workspace"] });
                  client.setQueryData(["session"], user);
                  await navigate({ to: "/" });
                } else if (mode === "register") {
                  if (v.password !== v.confirm)
                    throw new DomainError(
                      "Las contraseñas no coinciden.",
                      "confirm",
                    );
                  await api.register({
                    name: v.name,
                    email: v.email,
                    identifier: v.identifier,
                    department: v.department,
                    role: v.role as Registration["role"],
                    password: v.password,
                  });
                  setDone(true);
                } else {
                  await api.recover(v.email);
                  setDone(true);
                }
              }}
            >
              {mode === "register" ? (
                <Fields
                  items={[
                    {
                      name: "name",
                      label: "Nombre completo",
                      autoComplete: "name",
                      maxLength: 120,
                      wide: true,
                    },
                    {
                      name: "identifier",
                      label: "Matrícula o clave",
                      maxLength: 20,
                    },
                    {
                      name: "role",
                      label: "Tipo de cuenta",
                      options: [
                        { value: "Alumno", label: "Alumno" },
                        { value: "Docente", label: "Docente" },
                      ],
                    },
                    {
                      name: "department",
                      label: "Carrera o departamento",
                      maxLength: 80,
                      wide: true,
                    },
                  ]}
                />
              ) : null}
              <Field
                name="email"
                label={
                  mode === "login"
                    ? "Correo o clave institucional"
                    : "Correo institucional"
                }
                type={mode === "login" ? "text" : "email"}
                autoComplete="username"
                value={
                  mode === "login" && DATA_MODE === "mock"
                    ? `${demoRole}@sglc.example`
                    : ""
                }
              />
              {mode !== "recover" ? (
                <>
                  <div className="password-field">
                    <Field
                      name="password"
                      label="Contraseña"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                      value={
                        mode === "login" && DATA_MODE === "mock"
                          ? DEMO_PASSWORD
                          : ""
                      }
                      min={10}
                      maxLength={128}
                      hint={
                        mode === "register"
                          ? "Entre 10 y 128 caracteres."
                          : undefined
                      }
                    />
                    <button
                      className="icon-btn"
                      type="button"
                      aria-label={
                        showPassword
                          ? "Ocultar contraseña"
                          : "Mostrar contraseña"
                      }
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {mode === "register" ? (
                    <Field
                      name="confirm"
                      label="Confirmar contraseña"
                      type="password"
                      autoComplete="new-password"
                      maxLength={128}
                    />
                  ) : (
                    <Link className="text-link forgot-link" to="/recuperar">
                      Recuperar acceso
                    </Link>
                  )}
                </>
              ) : null}
            </FormPanel>
          )}
          {!done ? (
            <div className="auth-switch">
              {mode === "login" ? (
                <>
                  ¿Aún no tienes una cuenta?{" "}
                  <Link className="text-link" to="/registro">
                    Solicitar registro <ArrowRight size={15} />
                  </Link>
                </>
              ) : (
                <Link className="text-link" to="/ingresar">
                  Volver al inicio de sesión
                </Link>
              )}
            </div>
          ) : null}
          {mode === "login" && DATA_MODE === "mock" ? (
            <div className="demo-access">
              <div>
                <span className="demo-dot" />
                Prueba la aplicación
              </div>
              <p>
                Selecciona un rol. Las credenciales de demostración se completan
                en el formulario.
              </p>
              <div className="demo-role-options">
                {[
                  ["responsable", "Responsable"],
                  ["coordinacion", "Coordinación"],
                  ["docente", "Docente"],
                  ["alumno", "Alumno"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    className={demoRole === key ? "selected" : ""}
                    onClick={() => setDemoRole(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <footer className="auth-footer">
          SGLC · ITPN{" "}
          <span>
            {DATA_MODE === "mock"
              ? "Versión de prueba · Datos ficticios"
              : "Acceso institucional"}
          </span>
        </footer>
      </main>
    </div>
  );
}
