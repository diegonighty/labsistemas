import { createSeed, DEMO_PASSWORD } from "../domain/seed";
import { DomainError, isManager, canSeeReports } from "../domain/types";
import type { Workspace, User, Registration, Command } from "../domain/types";

export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
export const STORE_KEY = "sglc:workspace:v1";
const SESSION_KEY = "sglc:session:v1";
interface Stored {
  version: 1;
  data: Workspace;
  passwords: Record<string, string>;
}
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
function requireText(value: string, label: string, field: string, max = 200) {
  if (!value.trim() || value.trim().length > max)
    throw new DomainError(
      `${label}: escribe entre 1 y ${max} caracteres.`,
      field,
    );
}
function validatePassword(value: string, field = "password") {
  if (value.length < 10 || value.length > 128)
    throw new DomainError(
      "La contraseña debe tener entre 10 y 128 caracteres.",
      field,
    );
}
async function hash(value: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`sglc-demo-v1:${value}`),
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}

/** Simulador local. Las reglas deberán volver a validarse en el servidor real. */
export class MockEngine {
  private stored: Stored;
  private failures = new Map<string, { count: number; until: number }>();
  constructor(
    private persistent: StoragePort,
    private session: StoragePort,
  ) {
    const initial: Stored = { version: 1, data: createSeed(), passwords: {} };
    try {
      const raw = persistent.getItem(STORE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      this.stored =
        parsed?.version === 1 &&
        [
          "users",
          "labs",
          "categories",
          "equipment",
          "incidents",
          "maintenance",
          "audit",
        ].every((k) => Array.isArray(parsed.data?.[k]))
          ? parsed
          : initial;
    } catch {
      this.stored = initial;
    }
  }
  private commit() {
    try {
      this.persistent.setItem(STORE_KEY, JSON.stringify(this.stored));
    } catch {
      throw new DomainError(
        "No se pudieron guardar los cambios. Revisa el espacio y los permisos del navegador.",
      );
    }
  }
  me(): User | null {
    let id: string | null = null;
    try {
      id = this.session.getItem(SESSION_KEY);
    } catch {
      return null;
    }
    const u = this.stored.data.users.find((x) => x.id === id && x.active);
    return u ? structuredClone(u) : null;
  }
  private actor() {
    const u = this.me();
    if (!u)
      throw new DomainError("Inicia sesión para continuar.", undefined, 401);
    return u;
  }
  private audit(
    actor: User,
    action: string,
    entity: string,
    entityId: string,
    detail: string,
  ) {
    this.stored.data.audit.unshift({
      id: uid(),
      actorId: actor.id,
      action,
      entity,
      entityId,
      detail,
      createdAt: now(),
    });
  }
  async login(email: string, password: string) {
    const key = email.trim().toLowerCase();
    const attempt = this.failures.get(key);
    if (attempt && attempt.until > Date.now())
      throw new DomainError(
        "Espera 30 segundos antes de volver a intentar.",
        "password",
        429,
      );
    const u = this.stored.data.users.find(
      (x) =>
        x.email.toLowerCase() === key || x.identifier.toLowerCase() === key,
    );
    const valid =
      u &&
      (this.stored.passwords[u.id]
        ? (await hash(password)) === this.stored.passwords[u.id]
        : password === DEMO_PASSWORD);
    if (!valid) {
      const count =
        (attempt?.until && attempt.until < Date.now()
          ? 0
          : (attempt?.count ?? 0)) + 1;
      this.failures.set(key, {
        count,
        until: count >= 3 ? Date.now() + 30000 : 0,
      });
      throw new DomainError(
        count >= 3
          ? "Tres intentos fallidos. Intenta de nuevo en 30 segundos."
          : "El usuario o la contraseña son incorrectos.",
        "password",
        401,
      );
    }
    if (!u.active)
      throw new DomainError(
        "La cuenta está pendiente de activación. Contacta al responsable.",
        "email",
        403,
      );
    this.failures.delete(key);
    try {
      this.session.setItem(SESSION_KEY, u.id);
    } catch {
      throw new DomainError(
        "Permite el almacenamiento de sesión en tu navegador.",
      );
    }
    return structuredClone(u);
  }
  logout() {
    this.session.removeItem(SESSION_KEY);
  }
  async register(data: Registration) {
    if (!["Alumno", "Docente"].includes(data.role))
      throw new DomainError("Selecciona un rol institucional válido.", "role");
    this.validateUser({ ...data, active: false });
    validatePassword(data.password);
    const user: User = {
      id: uid(),
      name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      identifier: data.identifier.trim(),
      department: data.department.trim(),
      role: data.role,
      active: false,
    };
    const previous = structuredClone(this.stored);
    this.stored.data.users.push(user);
    this.stored.passwords[user.id] = await hash(data.password);
    this.audit(
      user,
      "Solicitud de cuenta",
      "user",
      user.id,
      "Cuenta pendiente de activación por el responsable.",
    );
    try {
      this.commit();
    } catch (e) {
      this.stored = previous;
      throw e;
    }
  }
  private validateUser(data: Omit<User, "id">, id?: string) {
    requireText(data.name, "Nombre", "name", 120);
    requireText(data.identifier, "Matrícula o clave", "identifier", 20);
    requireText(data.department, "Carrera o departamento", "department", 80);
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) ||
      data.email.length > 100
    )
      throw new DomainError("Escribe un correo válido.", "email");
    if (
      !["Responsable", "Coordinación", "Docente", "Alumno"].includes(data.role)
    )
      throw new DomainError("El rol no es válido.", "role");
    if (
      this.stored.data.users.some(
        (u) =>
          u.id !== id &&
          u.email.toLowerCase() === data.email.trim().toLowerCase(),
      )
    )
      throw new DomainError("Este correo ya está registrado.", "email");
    if (
      this.stored.data.users.some(
        (u) =>
          u.id !== id &&
          u.identifier.toLowerCase() === data.identifier.trim().toLowerCase(),
      )
    )
      throw new DomainError(
        "Esta matrícula o clave ya está registrada.",
        "identifier",
      );
  }
  workspace(): Workspace {
    const actor = this.actor();
    const data = structuredClone(this.stored.data);
    if (!canSeeReports(actor)) {
      data.users = [actor];
      data.incidents = data.incidents.filter((x) => x.reporterId === actor.id);
      data.maintenance = [];
      data.audit = [];
    }
    return data;
  }
  async execute(command: Command) {
    const actor = this.actor();
    if (
      !["reportIncident", "updateProfile", "changePassword"].includes(
        command.type,
      ) &&
      !isManager(actor)
    )
      throw new DomainError(
        "Tu rol no permite realizar esta operación.",
        undefined,
        403,
      );
    if (command.type === "reportIncident" && actor.role === "Coordinación")
      throw new DomainError(
        "Coordinación tiene acceso de consulta.",
        undefined,
        403,
      );
    const previous = structuredClone(this.stored);
    try {
      await this.apply(command, actor);
      this.commit();
    } catch (e) {
      this.stored = previous;
      throw e;
    }
  }
  private async apply(c: Command, actor: User) {
    const db = this.stored.data;
    if (c.type === "saveLab") {
      const d = {
        ...c.data,
        name: c.data.name.trim(),
        building: c.data.building.trim(),
      };
      requireText(d.name, "Nombre", "name", 60);
      requireText(d.building, "Ubicación", "building", 50);
      if (!["Operativo", "Mantenimiento", "Cerrado"].includes(d.state))
        throw new DomainError("El estado no es válido.", "state");
      if (
        db.labs.some(
          (x) => x.id !== d.id && x.name.toLowerCase() === d.name.toLowerCase(),
        )
      )
        throw new DomainError(
          "Ya existe un laboratorio con este nombre.",
          "name",
        );
      if (!Number.isInteger(d.capacity) || d.capacity < 1 || d.capacity > 1000)
        throw new DomainError(
          "La capacidad debe estar entre 1 y 1000.",
          "capacity",
        );
      if (db.equipment.filter((e) => e.labId === d.id).length > d.capacity)
        throw new DomainError(
          "La capacidad es menor al número de equipos asignados.",
          "capacity",
        );
      const old = db.labs.find((x) => x.id === d.id);
      if (d.id && !old) throw new DomainError("Laboratorio no encontrado.");
      const item = { ...d, id: d.id || uid() };
      if (old) Object.assign(old, item);
      else db.labs.push(item);
      this.audit(
        actor,
        old ? "Actualización de laboratorio" : "Alta de laboratorio",
        "lab",
        item.id,
        item.name,
      );
    } else if (c.type === "saveCategory") {
      requireText(c.data.name, "Nombre", "name", 50);
      if (c.data.description.length > 150)
        throw new DomainError(
          "La descripción admite hasta 150 caracteres.",
          "description",
        );
      if (
        db.categories.some(
          (x) =>
            x.id !== c.data.id &&
            x.name.toLowerCase() === c.data.name.trim().toLowerCase(),
        )
      )
        throw new DomainError("La categoría ya existe.", "name");
      const old = db.categories.find((x) => x.id === c.data.id);
      if (c.data.id && !old) throw new DomainError("Categoría no encontrada.");
      const item = {
        ...c.data,
        name: c.data.name.trim(),
        id: c.data.id || uid(),
      };
      if (old) Object.assign(old, item);
      else db.categories.push(item);
      this.audit(
        actor,
        "Actualización de catálogo",
        "category",
        item.id,
        item.name,
      );
    } else if (c.type === "saveEquipment") {
      const d = {
        ...c.data,
        code: c.data.code.trim().toUpperCase(),
        serial: c.data.serial.trim(),
        brand: c.data.brand.trim(),
        model: c.data.model.trim(),
      };
      for (const [field, label, max] of [
        ["code", "Código", 30],
        ["serial", "Serie", 50],
        ["brand", "Marca", 50],
        ["model", "Modelo", 50],
      ] as const)
        requireText(d[field], label, field, max);
      if (
        !["Disponible", "En mantenimiento", "Fuera de servicio"].includes(
          d.state,
        )
      )
        throw new DomainError("Estado no válido.", "state");
      const lab = db.labs.find((x) => x.id === d.labId);
      if (!lab) throw new DomainError("Selecciona un laboratorio.", "labId");
      if (!db.categories.some((x) => x.id === d.categoryId))
        throw new DomainError("Selecciona una categoría.", "categoryId");
      const old = db.equipment.find((x) => x.id === d.id);
      if (d.id && !old) throw new DomainError("Equipo no encontrado.");
      if ((!old || old.labId !== lab.id) && lab.state !== "Operativo")
        throw new DomainError(
          "El laboratorio debe estar operativo para recibir equipos.",
          "labId",
        );
      if (
        db.equipment.filter((e) => e.labId === lab.id && e.id !== d.id)
          .length >= lab.capacity
      )
        throw new DomainError("El laboratorio alcanzó su capacidad.", "labId");
      if (db.equipment.some((x) => x.id !== d.id && x.code === d.code))
        throw new DomainError("El código de inventario ya existe.", "code");
      if (
        db.equipment.some(
          (x) =>
            x.id !== d.id && x.serial.toLowerCase() === d.serial.toLowerCase(),
        )
      )
        throw new DomainError("El número de serie ya existe.", "serial");
      const pending = db.maintenance.some(
        (m) => m.equipmentId === d.id && !m.finishedAt,
      );
      const open = db.incidents.some(
        (i) =>
          i.equipmentId === d.id &&
          ["Abierta", "En revisión"].includes(i.state),
      );
      if (pending && d.state !== "En mantenimiento")
        throw new DomainError(
          "Finaliza el mantenimiento para cambiar el estado.",
          "state",
        );
      if (open && !pending && d.state !== "Fuera de servicio")
        throw new DomainError(
          "Atiende la incidencia mediante un mantenimiento.",
          "state",
        );
      if (!pending && d.state === "En mantenimiento")
        throw new DomainError(
          "Registra una intervención desde Mantenimiento.",
          "state",
        );
      const item = {
        ...d,
        id: d.id || uid(),
        createdAt: old?.createdAt || now(),
      };
      if (old) Object.assign(old, item);
      else db.equipment.push(item);
      this.audit(
        actor,
        old ? "Actualización de equipo" : "Alta de equipo",
        "equipment",
        item.id,
        `${item.code} · ${item.state}`,
      );
    } else if (c.type === "saveUser") {
      const d = c.data;
      this.validateUser(d, d.id);
      const old = db.users.find((x) => x.id === d.id);
      if (d.id && !old) throw new DomainError("Usuario no encontrado.");
      if (d.id === actor.id && (!d.active || d.role !== "Responsable"))
        throw new DomainError(
          "Conserva tu cuenta activa con rol Responsable.",
          "role",
        );
      if (
        old?.role === "Responsable" &&
        (!d.active || d.role !== "Responsable") &&
        db.users.filter((x) => x.active && x.role === "Responsable").length <= 1
      )
        throw new DomainError(
          "Debe existir al menos un responsable activo.",
          "role",
        );
      if (!old && !d.password)
        throw new DomainError("Escribe una contraseña inicial.", "password");
      if (d.password) validatePassword(d.password);
      const item: User = {
        id: d.id || uid(),
        name: d.name.trim(),
        email: d.email.trim().toLowerCase(),
        identifier: d.identifier.trim(),
        department: d.department.trim(),
        role: d.role,
        active: d.active,
      };
      if (old) Object.assign(old, item);
      else db.users.push(item);
      if (d.password) this.stored.passwords[item.id] = await hash(d.password);
      this.audit(
        actor,
        old ? "Actualización de cuenta" : "Alta de cuenta",
        "user",
        item.id,
        `${item.identifier} · ${item.role} · ${item.active ? "Activa" : "Inactiva"}`,
      );
    } else if (c.type === "reportIncident") {
      const d = c.data;
      const e = db.equipment.find((x) => x.id === d.equipmentId);
      if (!e) throw new DomainError("Selecciona un equipo.", "equipmentId");
      requireText(
        d.description,
        "Descripción de la falla",
        "description",
        2000,
      );
      if (!["Baja", "Media", "Alta"].includes(d.priority))
        throw new DomainError("La prioridad no es válida.", "priority");
      if (
        db.incidents.some(
          (x) =>
            x.equipmentId === e.id &&
            ["Abierta", "En revisión"].includes(x.state),
        )
      )
        throw new DomainError(
          "El equipo ya tiene una incidencia abierta.",
          "equipmentId",
        );
      const incident = {
        ...d,
        id: uid(),
        folio: `INC-${String(db.incidents.length + 1).padStart(4, "0")}`,
        reporterId: actor.id,
        state: "Abierta" as const,
        createdAt: now(),
      };
      db.incidents.push(incident);
      if (e.state !== "En mantenimiento") e.state = "Fuera de servicio";
      this.audit(
        actor,
        "Reporte de incidencia",
        "equipment",
        e.id,
        `${incident.folio} · ${d.description}`,
      );
    } else if (c.type === "reviewIncident") {
      const i = db.incidents.find((x) => x.id === c.id);
      if (!i || i.state !== "Abierta")
        throw new DomainError("Solo se pueden revisar incidencias abiertas.");
      i.state = "En revisión";
      this.audit(
        actor,
        "Revisión de incidencia",
        "equipment",
        i.equipmentId,
        i.folio,
      );
    } else if (c.type === "startMaintenance") {
      const d = c.data;
      const e = db.equipment.find((x) => x.id === d.equipmentId);
      if (!e) throw new DomainError("Selecciona un equipo.", "equipmentId");
      if (db.maintenance.some((x) => x.equipmentId === e.id && !x.finishedAt))
        throw new DomainError(
          "El equipo ya tiene un mantenimiento en curso.",
          "equipmentId",
        );
      requireText(d.diagnosis, "Diagnóstico", "diagnosis", 2000);
      requireText(d.actions, "Acciones", "actions", 4000);
      if (!["Preventivo", "Correctivo"].includes(d.type))
        throw new DomainError("Selecciona un tipo de mantenimiento.", "type");
      const open = db.incidents.find(
        (x) =>
          x.equipmentId === e.id &&
          ["Abierta", "En revisión"].includes(x.state),
      );
      const incident = d.incidentId
        ? db.incidents.find((x) => x.id === d.incidentId)
        : open;
      if (
        d.incidentId &&
        (!incident ||
          incident.equipmentId !== e.id ||
          !["Abierta", "En revisión"].includes(incident.state))
      )
        throw new DomainError(
          "Selecciona una incidencia abierta del mismo equipo.",
          "incidentId",
        );
      if (incident) incident.state = "En revisión";
      db.maintenance.push({
        ...d,
        id: uid(),
        incidentId: incident?.id || "",
        ownerId: actor.id,
        startedAt: now(),
        finishedAt: null,
        result: null,
      });
      e.state = "En mantenimiento";
      this.audit(
        actor,
        "Inicio de mantenimiento",
        "equipment",
        e.id,
        d.diagnosis,
      );
    } else if (
      c.type === "finishMaintenance" ||
      c.type === "updateMaintenance"
    ) {
      const m = db.maintenance.find((x) => x.id === c.id);
      if (!m || m.finishedAt)
        throw new DomainError("El mantenimiento ya está cerrado o no existe.");
      requireText(c.actions, "Acciones realizadas", "actions", 4000);
      m.actions = c.actions.trim();
      if (c.type === "finishMaintenance") {
        if (!["Disponible", "Fuera de servicio"].includes(c.result))
          throw new DomainError("Selecciona un resultado válido.", "result");
        m.finishedAt = now();
        m.result = c.result;
        const e = db.equipment.find((x) => x.id === m.equipmentId)!;
        e.state = c.result;
        db.incidents
          .filter(
            (i) =>
              i.equipmentId === e.id &&
              ["Abierta", "En revisión"].includes(i.state),
          )
          .forEach((i) => {
            i.state =
              c.result === "Disponible" ? "Resuelta" : "Baja definitiva";
          });
      }
      this.audit(
        actor,
        c.type === "finishMaintenance"
          ? "Cierre de mantenimiento"
          : "Seguimiento de mantenimiento",
        "equipment",
        m.equipmentId,
        `${c.actions}${c.type === "finishMaintenance" ? ` · ${c.result}` : ""}`,
      );
    } else if (c.type === "updateProfile") {
      requireText(c.name, "Nombre", "name", 120);
      requireText(c.department, "Carrera o departamento", "department", 80);
      Object.assign(
        db.users.find((x) => x.id === actor.id)!,
        { name: c.name.trim(), department: c.department.trim() },
      );
      this.audit(
        actor,
        "Actualización de perfil",
        "user",
        actor.id,
        "Nombre y departamento actualizados.",
      );
    } else if (c.type === "changePassword") {
      validatePassword(c.next, "next");
      const valid = this.stored.passwords[actor.id]
        ? (await hash(c.current)) === this.stored.passwords[actor.id]
        : c.current === DEMO_PASSWORD;
      if (!valid)
        throw new DomainError("La contraseña actual es incorrecta.", "current");
      this.stored.passwords[actor.id] = await hash(c.next);
      this.audit(
        actor,
        "Cambio de contraseña",
        "user",
        actor.id,
        "Credenciales actualizadas.",
      );
    }
  }
  reset() {
    if (!isManager(this.actor()))
      throw new DomainError(
        "Solo el responsable puede restaurar la demostración.",
        undefined,
        403,
      );
    const previous = this.stored;
    this.stored = { version: 1, data: createSeed(), passwords: {} };
    try {
      this.commit();
      this.logout();
    } catch (e) {
      this.stored = previous;
      throw e;
    }
  }
}
