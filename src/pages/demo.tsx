import { useEffect, useState, useRef } from "react";
import { Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { api, DATA_MODE } from "../data/gateway";
import { DEMO_PASSWORD } from "../domain/seed";
import { Loading } from "../ui/shared";
/** Entrada explícita y pública a los datos ficticios. Nunca está activa en modo REST. */
export default function Demo() {
  const [error, setError] = useState("");
  const demoLogin = useRef<ReturnType<typeof api.login> | null>(null);
  const client = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    if (DATA_MODE !== "mock") return;
    demoLogin.current ??= api.login("responsable@sglc.example", DEMO_PASSWORD);
    void demoLogin.current
      .then(async (user) => {
        client.removeQueries({ queryKey: ["workspace"] });
        client.setQueryData(["session"], user);
        await navigate({ to: "/" });
      })
      .catch((e) => {
        demoLogin.current = null;
        setError(e instanceof Error ? e.message : "No se pudo abrir la demo.");
      });
  }, [client, navigate]);
  if (DATA_MODE !== "mock") return <Navigate to="/ingresar" />;
  return error ? (
    <div className="not-found">
      <h1>No se pudo abrir la demo</h1>
      <p>{error}</p>
      <Link to="/ingresar" className="btn btn-secondary">
        Ir al acceso
      </Link>
    </div>
  ) : (
    <Loading />
  );
}
