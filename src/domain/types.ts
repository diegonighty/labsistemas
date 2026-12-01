export type Role = "Responsable" | "Coordinación" | "Docente" | "Alumno";
export type EquipmentState =
  "Disponible" | "En mantenimiento" | "Fuera de servicio";
export type IncidentState =
  "Abierta" | "En revisión" | "Resuelta" | "Baja definitiva";
export type LabState = "Operativo" | "Mantenimiento" | "Cerrado";
export interface User {
  id: string;
  name: string;
  email: string;
  identifier: string;
  department: string;
  role: Role;
  active: boolean;
}
export interface Lab {
  id: string;
  name: string;
  building: string;
  capacity: number;
  state: LabState;
}
export interface Category {
  id: string;
  name: string;
  description: string;
}
export interface Equipment {
  id: string;
  code: string;
  serial: string;
  brand: string;
  model: string;
  labId: string;
  categoryId: string;
  state: EquipmentState;
  createdAt: string;
}
export interface Incident {
  id: string;
  folio: string;
  equipmentId: string;
  reporterId: string;
  description: string;
  priority: "Baja" | "Media" | "Alta";
  state: IncidentState;
  createdAt: string;
}
export interface Maintenance {
  id: string;
  equipmentId: string;
  incidentId: string;
  ownerId: string;
  type: "Preventivo" | "Correctivo";
  diagnosis: string;
  actions: string;
  startedAt: string;
  finishedAt: string | null;
  result: "Disponible" | "Fuera de servicio" | null;
}
export interface Audit {
  id: string;
  actorId: string;
  action: string;
  entity: string;
  entityId: string;
  detail: string;
  createdAt: string;
}
export interface Workspace {
  users: User[];
  labs: Lab[];
  categories: Category[];
  equipment: Equipment[];
  incidents: Incident[];
  maintenance: Maintenance[];
  audit: Audit[];
}
export type Registration = Pick<
  User,
  "name" | "email" | "identifier" | "department"
> & { role: "Alumno" | "Docente"; password: string };
export type Command =
  | { type: "saveLab"; data: Omit<Lab, "id"> & { id?: string } }
  | { type: "saveCategory"; data: Omit<Category, "id"> & { id?: string } }
  | {
      type: "saveEquipment";
      data: Omit<Equipment, "id" | "createdAt"> & { id?: string };
    }
  | {
      type: "saveUser";
      data: Omit<User, "id"> & { id?: string; password?: string };
    }
  | {
      type: "reportIncident";
      data: Pick<Incident, "equipmentId" | "description" | "priority">;
    }
  | { type: "reviewIncident"; id: string }
  | {
      type: "startMaintenance";
      data: Pick<
        Maintenance,
        "equipmentId" | "incidentId" | "type" | "diagnosis" | "actions"
      >;
    }
  | { type: "updateMaintenance"; id: string; actions: string }
  | {
      type: "finishMaintenance";
      id: string;
      actions: string;
      result: "Disponible" | "Fuera de servicio";
    }
  | { type: "updateProfile"; name: string; department: string }
  | { type: "changePassword"; current: string; next: string };
export interface Gateway {
  me(): Promise<User | null>;
  login(email: string, password: string): Promise<User>;
  logout(): Promise<void>;
  register(data: Registration): Promise<void>;
  recover(email: string): Promise<void>;
  workspace(): Promise<Workspace>;
  execute(command: Command): Promise<void>;
  resetDemo(): Promise<void>;
}
export class DomainError extends Error {
  constructor(
    message: string,
    public field?: string,
    public status = 400,
  ) {
    super(message);
    this.name = "DomainError";
  }
}
export const ROLES: Role[] = [
  "Responsable",
  "Coordinación",
  "Docente",
  "Alumno",
];
export const EQUIPMENT_STATES: EquipmentState[] = [
  "Disponible",
  "En mantenimiento",
  "Fuera de servicio",
];
export const isManager = (u: User | null | undefined) =>
  u?.role === "Responsable";
export const canReport = (u: User | null | undefined) =>
  !!u && u.role !== "Coordinación";
export const canSeeReports = (u: User | null | undefined) =>
  u?.role === "Responsable" || u?.role === "Coordinación";
