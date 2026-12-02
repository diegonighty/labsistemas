export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public field?: string,
  ) {
    super(message);
  }
}
export function databaseError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;
  const e = error as {
    name?: string;
    number?: number;
    code?: string;
    originalError?: { info?: { number?: number } };
    precedingErrors?: { number?: number }[];
  };
  const numbers = [
    e?.number,
    e?.originalError?.info?.number,
    ...(e?.precedingErrors?.map((x) => x.number) ?? []),
  ];
  const known: Record<number, [number, string]> = {
    51001: [401, "La cuenta está inactiva o la sesión ya no es válida."],
    51002: [403, "No tienes permiso para esta operación."],
    51003: [409, "Ya existe un registro con uno de los valores únicos."],
    2601: [409, "Ya existe un registro con uno de los valores únicos."],
    2627: [409, "Ya existe un registro con uno de los valores únicos."],
    51004: [409, "Revisa la capacidad y el estado del laboratorio."],
    51005: [404, "No se encontró el registro."],
    51006: [
      409,
      "El estado actual o la relación entre los registros no permite esta operación.",
    ],
    51007: [422, "Los datos no cumplen las reglas del registro."],
    51008: [409, "El registro cambió desde tu consulta. Vuelve a cargarlo."],
    51009: [
      409,
      "Debes conservar tu cuenta Responsable activa y al menos un Responsable habilitado.",
    ],
    51010: [503, "Hay otra operación en curso. Vuelve a intentarlo."],
    53001: [
      409,
      "El reporte requiere una cuenta habilitada y un estado inicial válido.",
    ],
    53002: [
      409,
      "El estado del equipo contradice una incidencia o intervención activa.",
    ],
    547: [
      409,
      "La relación o el valor del registro no cumple las restricciones de la base.",
    ],
    1205: [
      503,
      "La operación se revirtió por concurrencia. Vuelve a intentarlo.",
    ],
  };
  for (const n of numbers) if (n && known[n]) return new HttpError(...known[n]);
  if (
    e?.name === "ConnectionError" ||
    (e?.code &&
      /^(ELOGIN|ESOCKET|ETIMEOUT|ECONNCLOSED|ECONNRESET|EINSTLOOKUP|ENOTOPEN)$/.test(
        e.code,
      ))
  )
    return new HttpError(
      503,
      "No se pudo acceder a SQL Server. Comprueba la instancia y ejecuta npm run db:check-local.",
    );
  return new HttpError(
    500,
    "No se pudo completar la operación. Revisa el diagnóstico local del servidor.",
  );
}
