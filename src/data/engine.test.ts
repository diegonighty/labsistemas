import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { MockEngine, STORE_KEY } from "./engine";
import type { StoragePort } from "./engine";
import { DEMO_PASSWORD } from "../domain/seed";
import type { Equipment, Registration } from "../domain/types";
class MemoryStorage implements StoragePort {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}
let db: MockEngine;
let storage: MemoryStorage;
let session: MemoryStorage;
const login = (role = "responsable") =>
  db.login(`${role}@sglc.example`, DEMO_PASSWORD);
const newEquipment = (): Omit<Equipment, "id" | "createdAt"> => ({
  code: "ITPN-0099",
  serial: "UNIQUE-SN",
  brand: "Dell",
  model: "OptiPlex",
  labId: "l1",
  categoryId: "c1",
  state: "Disponible",
});
const registration: Registration = {
  name: "Cuenta de prueba",
  email: "nueva@sglc.example",
  identifier: "TEST-001",
  department: "Sistemas",
  role: "Alumno",
  password: "Contraseña123!",
};
beforeEach(() => {
  storage = new MemoryStorage();
  session = new MemoryStorage();
  db = new MockEngine(storage, session);
});
afterEach(() => vi.useRealTimers());
describe("Acceso y roles", () => {
  it("requiere sesión para leer los datos", () =>
    expect(() => db.workspace()).toThrow("Inicia sesión"));
  it("inicia sesión por correo y por clave", async () => {
    await db.login("RESP-001", DEMO_PASSWORD);
    expect(db.me()?.role).toBe("Responsable");
    db.logout();
    expect(db.me()).toBeNull();
  });
  it("no permite iniciar sesión con cuenta inactiva", async () => {
    await expect(
      db.login("pendiente@sglc.example", DEMO_PASSWORD),
    ).rejects.toThrow("pendiente de activación");
  });
  it("bloquea después de tres intentos y permite reintentar tras 30 segundos", async () => {
    vi.useFakeTimers();
    for (let i = 0; i < 3; i++)
      await expect(
        db.login("responsable@sglc.example", "incorrecta"),
      ).rejects.toThrow();
    await expect(login()).rejects.toThrow("30 segundos");
    vi.advanceTimersByTime(31000);
    expect((await login()).active).toBe(true);
  });
  it("registra cuenta pendiente y no guarda la contraseña en texto claro", async () => {
    await db.register(registration);
    expect(storage.getItem(STORE_KEY)).not.toContain(registration.password);
    await expect(
      db.login(registration.email, registration.password),
    ).rejects.toThrow("pendiente");
    await login();
    const user = db
      .workspace()
      .users.find((u) => u.email === registration.email)!;
    await db.execute({ type: "saveUser", data: { ...user, active: true } });
    db.logout();
    await db.login(registration.email, registration.password);
    expect(db.me()?.role).toBe("Alumno");
  });
  it("rechaza un rol privilegiado en registro público", async () => {
    await expect(
      db.register({
        ...registration,
        role: "Responsable",
      } as unknown as Registration),
    ).rejects.toThrow("rol institucional");
  });
  it("no permite matrícula ni correo duplicados", async () => {
    await expect(
      db.register({ ...registration, email: "ALUMNO@sglc.example" }),
    ).rejects.toThrow("correo");
    await expect(
      db.register({ ...registration, identifier: "ALU-001" }),
    ).rejects.toThrow("matrícula");
  });
  it("Coordinación consulta y no modifica", async () => {
    await login("coordinacion");
    expect(db.workspace().users.length).toBeGreaterThan(1);
    await expect(
      db.execute({ type: "saveEquipment", data: newEquipment() }),
    ).rejects.toThrow("Tu rol");
    await expect(
      db.execute({
        type: "reportIncident",
        data: { equipmentId: "e1", description: "Falla", priority: "Alta" },
      }),
    ).rejects.toThrow("consulta");
  });
  it("filtra datos privados para alumnos y docentes", async () => {
    for (const role of ["alumno", "docente"]) {
      await login(role);
      const w = db.workspace();
      expect(w.users).toHaveLength(1);
      expect(w.incidents.every((i) => i.reporterId === db.me()!.id)).toBe(true);
      expect(w.audit).toEqual([]);
      expect(w.maintenance).toEqual([]);
      await expect(
        db.execute({
          type: "saveLab",
          data: { name: "L", building: "A", capacity: 5, state: "Operativo" },
        }),
      ).rejects.toThrow("Tu rol");
    }
  });
  it("conserva al responsable activo e impide su degradación", async () => {
    await login();
    const user = db.me()!;
    await expect(
      db.execute({ type: "saveUser", data: { ...user, role: "Alumno" } }),
    ).rejects.toThrow("Conserva tu cuenta");
  });
  it("cambia la contraseña y valida la actual", async () => {
    await login();
    await expect(
      db.execute({
        type: "changePassword",
        current: "mal",
        next: "OtraContraseña123!",
      }),
    ).rejects.toThrow("actual");
    await db.execute({
      type: "changePassword",
      current: DEMO_PASSWORD,
      next: "OtraContraseña123!",
    });
    db.logout();
    await expect(login()).rejects.toThrow("incorrectos");
    await db.login("responsable@sglc.example", "OtraContraseña123!");
  });
});
describe("Inventario y laboratorios", () => {
  beforeEach(() => login());
  it("normaliza códigos e impide códigos y series repetidos", async () => {
    await db.execute({
      type: "saveEquipment",
      data: { ...newEquipment(), code: " itpn-0099 " },
    });
    expect(db.workspace().equipment.at(-1)?.code).toBe("ITPN-0099");
    await expect(
      db.execute({
        type: "saveEquipment",
        data: { ...newEquipment(), serial: "OTRA" },
      }),
    ).rejects.toThrow("código");
    await expect(
      db.execute({
        type: "saveEquipment",
        data: { ...newEquipment(), code: "OTRO", serial: "unique-sn" },
      }),
    ).rejects.toThrow("serie");
  });
  it("valida referencias y conserva datos al fallar", async () => {
    const before = db.workspace();
    await expect(
      db.execute({
        type: "saveEquipment",
        data: { ...newEquipment(), labId: "no-existe" },
      }),
    ).rejects.toThrow("laboratorio");
    expect(db.workspace()).toEqual(before);
  });
  it("no permite exceder la capacidad", async () => {
    const l = db.workspace().labs[0];
    await db.execute({ type: "saveLab", data: { ...l, capacity: 8 } });
    await expect(
      db.execute({ type: "saveEquipment", data: newEquipment() }),
    ).rejects.toThrow("capacidad");
  });
  it("rechaza capacidad inferior a la ocupación actual y nombres duplicados", async () => {
    const l = db.workspace().labs[0];
    await expect(
      db.execute({ type: "saveLab", data: { ...l, capacity: 1 } }),
    ).rejects.toThrow("menor");
    await expect(
      db.execute({
        type: "saveLab",
        data: {
          name: ` ${l.name.toUpperCase()} `,
          building: "A",
          capacity: 30,
          state: "Operativo",
        },
      }),
    ).rejects.toThrow("Ya existe");
  });
  it("no incorpora equipos a laboratorios cerrados", async () => {
    const l = db.workspace().labs[0];
    await db.execute({ type: "saveLab", data: { ...l, state: "Cerrado" } });
    await expect(
      db.execute({ type: "saveEquipment", data: newEquipment() }),
    ).rejects.toThrow("operativo");
  });
  it("no cambia manualmente el estado de una intervención activa", async () => {
    const e = db.workspace().equipment.find((e) => e.id === "e3")!;
    await expect(
      db.execute({
        type: "saveEquipment",
        data: { ...e, state: "Disponible" },
      }),
    ).rejects.toThrow("Finaliza el mantenimiento");
  });
  it("no permite desbloquear un equipo con incidencia abierta", async () => {
    const e = db.workspace().equipment.find((e) => e.id === "e6")!;
    await expect(
      db.execute({
        type: "saveEquipment",
        data: { ...e, state: "Disponible" },
      }),
    ).rejects.toThrow("Atiende la incidencia");
  });
  it("mantiene un catálogo sin nombres duplicados", async () => {
    await expect(
      db.execute({
        type: "saveCategory",
        data: { name: "computadora", description: "" },
      }),
    ).rejects.toThrow("ya existe");
    await db.execute({
      type: "saveCategory",
      data: { name: "Accesorio", description: "Otros recursos" },
    });
    expect(db.workspace().categories).toHaveLength(6);
  });
});
describe("Incidencias y mantenimiento", () => {
  beforeEach(() => login());
  it("bloquea el equipo reportado y genera historial", async () => {
    await db.execute({
      type: "reportIncident",
      data: {
        equipmentId: "e1",
        description: "No enciende.",
        priority: "Alta",
      },
    });
    const w = db.workspace();
    expect(w.equipment.find((e) => e.id === "e1")?.state).toBe(
      "Fuera de servicio",
    );
    expect(w.incidents.at(-1)?.state).toBe("Abierta");
    expect(w.audit[0].entityId).toBe("e1");
  });
  it("rechaza incidencias abiertas duplicadas", async () => {
    await expect(
      db.execute({
        type: "reportIncident",
        data: {
          equipmentId: "e6",
          description: "Otra falla",
          priority: "Alta",
        },
      }),
    ).rejects.toThrow("ya tiene");
  });
  it("recorre falla, revisión, intervención y resolución con datos enlazados", async () => {
    await db.execute({ type: "reviewIncident", id: "i3" });
    await db.execute({
      type: "startMaintenance",
      data: {
        equipmentId: "e6",
        incidentId: "i3",
        type: "Correctivo",
        diagnosis: "Cable de alimentación",
        actions: "Revisión del cable",
      },
    });
    let w = db.workspace();
    const m = w.maintenance.at(-1)!;
    expect(w.equipment.find((e) => e.id === "e6")?.state).toBe(
      "En mantenimiento",
    );
    await db.execute({
      type: "updateMaintenance",
      id: m.id,
      actions: "Sustitución y pruebas",
    });
    await db.execute({
      type: "finishMaintenance",
      id: m.id,
      actions: "Sustitución y pruebas completas",
      result: "Disponible",
    });
    w = db.workspace();
    expect(w.equipment.find((e) => e.id === "e6")?.state).toBe("Disponible");
    expect(w.incidents.find((i) => i.id === "i3")?.state).toBe("Resuelta");
    expect(w.maintenance.at(-1)?.finishedAt).not.toBeNull();
    expect(w.audit.filter((a) => a.entityId === "e6")).toHaveLength(5);
  });
  it("marca baja definitiva cuando el equipo es irreparable", async () => {
    await db.execute({
      type: "finishMaintenance",
      id: "m1",
      actions: "Fuente y placa irreparables.",
      result: "Fuera de servicio",
    });
    expect(db.workspace().incidents.find((i) => i.id === "i1")?.state).toBe(
      "Baja definitiva",
    );
  });
  it("impide intervenir dos veces en paralelo", async () => {
    await expect(
      db.execute({
        type: "startMaintenance",
        data: {
          equipmentId: "e3",
          incidentId: "i1",
          type: "Correctivo",
          diagnosis: "Diagnóstico",
          actions: "Acciones",
        },
      }),
    ).rejects.toThrow("ya tiene un mantenimiento");
  });
  it("rechaza vincular incidencia de otro equipo", async () => {
    await expect(
      db.execute({
        type: "startMaintenance",
        data: {
          equipmentId: "e1",
          incidentId: "i3",
          type: "Correctivo",
          diagnosis: "Diagnóstico",
          actions: "Acciones",
        },
      }),
    ).rejects.toThrow("mismo equipo");
  });
  it("conserva el registro cerrado sin permitir reescribirlo", async () => {
    await db.execute({
      type: "finishMaintenance",
      id: "m1",
      actions: "Intervención completa",
      result: "Disponible",
    });
    const w = db.workspace();
    await expect(
      db.execute({
        type: "finishMaintenance",
        id: "m1",
        actions: "Cambio posterior",
        result: "Fuera de servicio",
      }),
    ).rejects.toThrow("cerrado");
    expect(db.workspace()).toEqual(w);
  });
  it("deriva el vínculo a una incidencia abierta al iniciar mantenimiento", async () => {
    await db.execute({
      type: "startMaintenance",
      data: {
        equipmentId: "e6",
        incidentId: "",
        type: "Correctivo",
        diagnosis: "Revisión",
        actions: "Revisión visual",
      },
    });
    expect(db.workspace().maintenance.at(-1)?.incidentId).toBe("i3");
  });
});
describe("Persistencia de demostración", () => {
  it("recupera datos y sesión en una nueva instancia", async () => {
    await login();
    await db.execute({
      type: "saveCategory",
      data: { name: "Prueba", description: "" },
    });
    const reloaded = new MockEngine(storage, session);
    expect(reloaded.me()?.id).toBe("u1");
    expect(reloaded.workspace().categories.at(-1)?.name).toBe("Prueba");
  });
  it("recupera valores iniciales ante JSON inválido", async () => {
    storage.setItem(STORE_KEY, "mal");
    db = new MockEngine(storage, session);
    await login();
    expect(db.workspace().equipment).toHaveLength(24);
  });
  it("no presenta como guardada una operación sin espacio", async () => {
    await login();
    const before = db.workspace();
    vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    await expect(
      db.execute({
        type: "saveCategory",
        data: { name: "No guardar", description: "" },
      }),
    ).rejects.toThrow("No se pudieron guardar");
    expect(db.workspace()).toEqual(before);
  });
  it("restaura datos únicamente con rol responsable y cierra la sesión", async () => {
    await login("docente");
    expect(() => db.reset()).toThrow("Solo el responsable");
    await login();
    await db.execute({
      type: "saveCategory",
      data: { name: "Temporal", description: "" },
    });
    db.reset();
    expect(db.me()).toBeNull();
    await login();
    expect(db.workspace().categories).toHaveLength(5);
  });
});
