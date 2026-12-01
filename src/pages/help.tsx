import {
  BookOpen,
  Monitor,
  TriangleAlert,
  Wrench,
  Users,
  ChartNoAxesCombined,
} from "lucide-react";
import { PageHeading } from "../ui/shared";
const guides = [
  {
    icon: Monitor,
    title: "Registrar y localizar equipos",
    text: "En Inventario puedes buscar por código, marca o serie y filtrar por laboratorio, categoría o estado. El responsable puede dar de alta equipos y actualizar su ubicación. Cada ficha conserva el historial técnico y permite generar una etiqueta QR.",
  },
  {
    icon: TriangleAlert,
    title: "Reportar una falla",
    text: "Abre Incidencias y selecciona Reportar falla. Elige el equipo, establece la prioridad y describe el problema. El equipo se bloquea para su revisión. Los alumnos y docentes pueden consultar sus propios reportes; el responsable atiende todos.",
  },
  {
    icon: Wrench,
    title: "Dar seguimiento al mantenimiento",
    text: "El responsable registra una intervención preventiva o correctiva, documenta el diagnóstico y las acciones realizadas. Al finalizar, confirma si el equipo está disponible o fuera de servicio. El resultado también cierra las incidencias abiertas del equipo.",
  },
  {
    icon: Users,
    title: "Activar cuentas y asignar roles",
    text: "Las cuentas solicitadas desde Registro quedan pendientes de activación. El responsable verifica la identidad, activa la cuenta y asigna sus permisos en Cuentas y roles. Para restablecer el acceso puede establecer una nueva contraseña.",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Consultar reportes y auditoría",
    text: "Responsable y Coordinación pueden consultar disponibilidad, incidencias, fallas recurrentes e intervenciones. Filtra los reportes por laboratorio y, cuando corresponda, por fecha. Exporta en CSV o utiliza Imprimir reporte para guardar un PDF desde el navegador.",
  },
];
export default function Help() {
  return (
    <>
      <PageHeading
        title="Centro de ayuda"
        description="Guía rápida para la operación de los laboratorios."
        kicker="Documentación de uso"
      />
      <div className="help-intro panel">
        <BookOpen size={28} />
        <div>
          <h2>Operaciones según tu rol</h2>
          <p>
            Responsable administra el sistema. Coordinación tiene acceso de
            consulta. Docentes y alumnos consultan el inventario y reportan
            fallas.
          </p>
        </div>
      </div>
      <div className="help-guides">
        {guides.map((g) => (
          <section className="panel help-guide" key={g.title}>
            <span className="section-icon">
              <g.icon size={22} />
            </span>
            <div>
              <h2>{g.title}</h2>
              <p>{g.text}</p>
            </div>
          </section>
        ))}
      </div>
      <div className="info-note">
        <p>
          Si necesitas activar tu cuenta o recuperar el acceso, contacta al
          responsable del Área de Sistemas y Computación del ITPN.
        </p>
      </div>
    </>
  );
}
