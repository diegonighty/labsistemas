import { z } from "zod";
import { HttpError } from "./errors.js";
export const roles = [
  "Responsable",
  "Coordinación",
  "Docente",
  "Alumno",
] as const;
export const roleIds: Record<(typeof roles)[number], number> = {
  Responsable: 1,
  Coordinación: 2,
  Docente: 3,
  Alumno: 4,
};
const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Este campo es obligatorio.")
    .max(max, `Máximo ${max} caracteres.`);
const password = z
  .string()
  .min(10, "Usa al menos 10 caracteres.")
  .max(128, "Máximo 128 caracteres.");
const email = z
  .email("El correo no es válido.")
  .max(100)
  .transform((x) => x.toLowerCase());
// NEWSEQUENTIALID de SQL Server puede usar orden de bytes que no conserva los bits RFC de versión.
const uuid = z.guid("El identificador no es válido.");
const profile = { name: text(120), department: text(80) };
const account = {
  ...profile,
  email,
  identifier: text(20),
  role: z.enum(roles),
  active: z.boolean(),
  password: password.optional(),
};
export const schemas = {
  login: z.strictObject({
    email: text(100),
    password: z.string().min(1).max(128),
  }),
  registration: z.strictObject({
    ...profile,
    email,
    identifier: text(20),
    role: z.enum(["Docente", "Alumno"]),
    password,
  }),
  recovery: z.strictObject({ email }),
  profile: z.strictObject(profile),
  password: z.strictObject({
    current: z.string().min(1).max(128),
    next: password,
  }),
  lab: z.strictObject({
    name: text(60),
    building: text(50),
    capacity: z.number().int().min(1).max(1000),
    state: z.enum(["Operativo", "Mantenimiento", "Cerrado"]),
  }),
  category: z.strictObject({
    name: text(50),
    description: z.string().trim().max(150),
  }),
  equipment: z.strictObject({
    code: text(30),
    serial: text(50),
    brand: text(50),
    model: text(50),
    labId: uuid,
    categoryId: uuid,
    state: z.enum(["Disponible", "En mantenimiento", "Fuera de servicio"]),
  }),
  account: z.strictObject(account),
  incident: z.strictObject({
    equipmentId: uuid,
    description: text(2000),
    priority: z.enum(["Baja", "Media", "Alta"]),
  }),
  review: z.strictObject({ state: z.literal("En revisión") }),
  maintenance: z.strictObject({
    equipmentId: uuid,
    incidentId: z.union([uuid, z.literal(""), z.null()]).optional(),
    type: z.enum(["Preventivo", "Correctivo"]),
    diagnosis: text(2000),
    actions: text(4000),
  }),
  actions: z.strictObject({ actions: text(4000) }),
  finish: z.strictObject({
    actions: text(4000),
    result: z.enum(["Disponible", "Fuera de servicio"]),
  }),
};
export function parse<T extends z.ZodType>(
  schema: T,
  data: unknown,
): z.output<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new HttpError(
      422,
      issue.message,
      typeof issue.path[0] === "string" ? issue.path[0] : undefined,
    );
  }
  return result.data;
}
export function id(value: unknown): string {
  return parse(uuid, value);
}
export function version(value: string | undefined): Buffer | null {
  if (!value) return null;
  const match = /^(?:"(0x[0-9a-fA-F]{16})"|(0x[0-9a-fA-F]{16}))$/.exec(value);
  if (!match)
    throw new HttpError(
      400,
      "If-Match debe contener una versión hexadecimal de ocho bytes.",
    );
  return Buffer.from((match[1] || match[2]).slice(2), "hex");
}
