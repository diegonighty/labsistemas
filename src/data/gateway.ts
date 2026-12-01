import { MockEngine } from "./engine";
import { DomainError } from "../domain/types";
import type {
  Gateway,
  User,
  Workspace,
  Registration,
  Command,
} from "../domain/types";
export const DATA_MODE =
  import.meta.env.VITE_DATA_MODE === "rest" ? "rest" : "mock";
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 180));
const BASE = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(
  /\/$/,
  "",
);
async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    method,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    let error: { message?: string; field?: string } = {};
    try {
      error = await response.json();
    } catch {
      /* Respuesta sin JSON. */
    }
    throw new DomainError(
      error.message ||
        `No se pudo completar la solicitud (${response.status}).`,
      error.field,
      response.status,
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
export class RestGateway implements Gateway {
  async me() {
    try {
      return await request<User>("/auth/me");
    } catch (e) {
      if (e instanceof DomainError && e.status === 401) return null;
      throw e;
    }
  }
  login(email: string, password: string) {
    return request<User>("/auth/login", "POST", { email, password });
  }
  logout() {
    return request<void>("/auth/logout", "POST");
  }
  register(data: Registration) {
    return request<void>("/auth/register", "POST", data);
  }
  recover(email: string) {
    return request<void>("/auth/recovery", "POST", { email });
  }
  async workspace() {
    const keys = [
      "users",
      "labs",
      "categories",
      "equipment",
      "incidents",
      "maintenance",
      "audit",
    ] as const;
    const values = await Promise.all(
      keys.map((k) => request<Workspace[typeof k]>(`/${k}`)),
    );
    return Object.fromEntries(
      keys.map((k, i) => [k, values[i]]),
    ) as unknown as Workspace;
  }
  execute(command: Command) {
    switch (command.type) {
      case "saveLab":
      case "saveCategory":
      case "saveEquipment":
      case "saveUser": {
        const resources = {
          saveLab: "labs",
          saveCategory: "categories",
          saveEquipment: "equipment",
          saveUser: "users",
        } as const;
        const { id, ...body } = command.data;
        return request<void>(
          `/${resources[command.type]}${id ? `/${encodeURIComponent(id)}` : ""}`,
          id ? "PATCH" : "POST",
          body,
        );
      }
      case "reportIncident":
        return request<void>("/incidents", "POST", command.data);
      case "reviewIncident":
        return request<void>(
          `/incidents/${encodeURIComponent(command.id)}`,
          "PATCH",
          { state: "En revisión" },
        );
      case "startMaintenance":
        return request<void>("/maintenance", "POST", command.data);
      case "updateMaintenance":
        return request<void>(
          `/maintenance/${encodeURIComponent(command.id)}`,
          "PATCH",
          { actions: command.actions },
        );
      case "finishMaintenance":
        return request<void>(
          `/maintenance/${encodeURIComponent(command.id)}/finish`,
          "POST",
          { actions: command.actions, result: command.result },
        );
      case "updateProfile":
        return request<void>("/auth/me", "PATCH", {
          name: command.name,
          department: command.department,
        });
      case "changePassword":
        return request<void>("/auth/password", "PUT", {
          current: command.current,
          next: command.next,
        });
    }
  }
  async resetDemo() {
    throw new DomainError(
      "La restauración de datos solo existe en modo de prueba.",
    );
  }
}
function mockGateway(): Gateway {
  const engine = new MockEngine(localStorage, sessionStorage);
  return {
    async me() {
      return engine.me();
    },
    async login(email, password) {
      await pause();
      return engine.login(email, password);
    },
    async logout() {
      engine.logout();
    },
    async register(data) {
      await pause();
      await engine.register(data);
    },
    async recover() {
      await pause();
    },
    async workspace() {
      await pause();
      return engine.workspace();
    },
    async execute(c) {
      await pause();
      await engine.execute(c);
    },
    async resetDemo() {
      engine.reset();
    },
  };
}
// Se instancia el adaptador elegido; la interfaz de usuario no depende de localStorage.
export const api: Gateway =
  DATA_MODE === "rest" ? new RestGateway() : mockGateway();
