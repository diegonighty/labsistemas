import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useId,
} from "react";
import type { ReactNode, FormEvent, ButtonHTMLAttributes } from "react";
import { Link } from "@tanstack/react-router";
import { flushSync, createPortal } from "react-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  Plus,
  AlertCircle,
  ArrowUpDown,
  Inbox,
  LoaderCircle,
} from "lucide-react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { api } from "../data/gateway";
import { DomainError } from "../domain/types";
import type { Command, User, Workspace } from "../domain/types";

export const sessionOptions = {
  queryKey: ["session"],
  queryFn: () => api.me(),
  staleTime: 30_000,
  retry: false as const,
};
export const workspaceOptions = {
  queryKey: ["workspace"],
  queryFn: () => api.workspace(),
  staleTime: 20_000,
  retry: false as const,
};
export function useSession() {
  return useQuery(sessionOptions);
}
export function useWorkspace() {
  const session = useSession();
  return useQuery({ ...workspaceOptions, enabled: !!session.data });
}
export const formatDate = (v: string, withTime = false) =>
  new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(new Date(v));
export function useCommand() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (c: Command) => api.execute(c),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["workspace"] }),
        client.invalidateQueries({ queryKey: ["session"] }),
      ]);
    },
  });
}
export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}) {
  return (
    <button className={`btn btn-${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}
export function PageHeading({
  title,
  description,
  action,
  kicker = "Laboratorios de cómputo",
}: {
  title: string;
  description: string;
  action?: ReactNode;
  kicker?: string;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{kicker}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action ? <div className="heading-action">{action}</div> : null}
    </div>
  );
}
export function Badge({ children }: { children: ReactNode }) {
  const text = String(children);
  const tone = [
    "Disponible",
    "Operativo",
    "Resuelta",
    "Activa",
    "Finalizado",
  ].includes(text)
    ? "green"
    : [
          "Fuera de servicio",
          "Alta",
          "Baja definitiva",
          "Cerrado",
          "Inactiva",
        ].includes(text)
      ? "red"
      : [
            "En mantenimiento",
            "Mantenimiento",
            "En revisión",
            "Media",
            "En curso",
            "Pendiente",
          ].includes(text)
        ? "amber"
        : "blue";
  return (
    <span className={`badge badge-${tone}`}>
      <span className="badge-dot" />
      {children}
    </span>
  );
}
export function Empty({
  title = "Sin registros",
  detail = "Los registros aparecerán aquí cuando se agreguen.",
  action,
}: {
  title?: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <Inbox size={30} />
      <h2>{title}</h2>
      <p>{detail}</p>
      {action}
    </div>
  );
}
export function Loading() {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spinner" size={24} /> Cargando información…
    </div>
  );
}
export function ErrorState({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div className="error-state" role="alert">
      <AlertCircle />
      <h2>No se pudo cargar la información</h2>
      <p>{error instanceof Error ? error.message : "Intenta de nuevo."}</p>
      <Button variant="secondary" onClick={retry}>
        Volver a intentar
      </Button>
    </div>
  );
}
export function DataView({
  children,
}: {
  children: (data: Workspace, user: User) => ReactNode;
}) {
  const workspace = useWorkspace();
  const session = useSession();
  if (workspace.isPending || session.isPending) return <Loading />;
  if (workspace.error)
    return (
      <ErrorState
        error={workspace.error}
        retry={() => void workspace.refetch()}
      />
    );
  if (!workspace.data || !session.data) return null;
  return children(workspace.data, session.data);
}
export function Restricted() {
  return (
    <Empty
      title="Acceso de consulta restringido"
      detail="Tu rol no tiene acceso a este módulo."
      action={
        <Link to="/" className="btn btn-secondary">
          Volver al inicio
        </Link>
      }
    />
  );
}

export function Modal({
  title,
  description,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      dialog.close();
    };
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      aria-label={title}
      className={`modal ${wide ? "modal-wide" : ""}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-inner">
        <header className="modal-header">
          <div>
            <h2>{title}</h2>
            {description ? <p>{description}</p> : null}
          </div>
          <button
            className="icon-btn"
            aria-label="Cerrar ventana"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
const FormError = createContext<{ error: DomainError | null }>({ error: null });
export type FormValues = Record<string, string>;
export function FormPanel({
  children,
  onSubmit,
  submit = "Guardar cambios",
  onCancel,
  success,
}: {
  children: ReactNode;
  onSubmit: (values: FormValues) => Promise<void>;
  submit?: string;
  onCancel?: () => void;
  success?: string;
}) {
  const [error, setError] = useState<DomainError | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const lock = useRef(false);
  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true;
    const form = e.currentTarget;
    setError(null);
    setDone(false);
    setBusy(true);
    try {
      await onSubmit(
        Object.fromEntries(new FormData(form).entries()) as FormValues,
      );
      setDone(true);
    } catch (err) {
      const issue =
        err instanceof DomainError
          ? err
          : new DomainError(
              err instanceof Error
                ? err.message
                : "No se pudo guardar. Intenta de nuevo.",
            );
      setError(issue);
      requestAnimationFrame(() => {
        const field = issue.field ? form.elements.namedItem(issue.field) : null;
        if (field instanceof HTMLElement) field.focus();
      });
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <FormError.Provider value={{ error }}>
      <form className="form" onSubmit={handle}>
        <fieldset disabled={busy}>{children}</fieldset>
        {error ? (
          <div className="form-alert" role="alert">
            <AlertCircle size={18} />
            {error.field ? "Revisa el campo señalado." : error.message}
          </div>
        ) : null}
        {done && success ? (
          <p role="status" className="success-message">
            {success}
          </p>
        ) : null}
        <div className="form-actions">
          {onCancel ? (
            <Button variant="secondary" type="button" onClick={onCancel}>
              Cancelar
            </Button>
          ) : null}
          <Button disabled={busy} type="submit">
            {busy ? <LoaderCircle size={17} className="spinner" /> : null}
            {busy ? "Guardando…" : submit}
          </Button>
        </div>
      </form>
    </FormError.Provider>
  );
}
export interface FieldSpec {
  name: string;
  label: string;
  value?: string | number;
  type?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
  hint?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  autoComplete?: string;
  onChange?: (v: string) => void;
  disabled?: boolean;
  wide?: boolean;
}
export function Field({
  name,
  label,
  value = "",
  type = "text",
  required = true,
  options,
  hint,
  min,
  max,
  maxLength,
  autoComplete,
  onChange,
  disabled,
  wide,
}: FieldSpec) {
  const { error } = useContext(FormError);
  const issue = error?.field === name ? error.message : null;
  const unique = useId();
  const id = `field-${name}-${unique}`;
  const attrs = {
    id,
    name,
    required,
    disabled,
    defaultValue: value,
    "aria-invalid": issue ? true : undefined,
    "aria-describedby": issue ? `${id}-error` : hint ? `${id}-hint` : undefined,
    onChange: (e: { target: { value: string } }) => onChange?.(e.target.value),
  };
  return (
    <div className={`field ${wide ? "field-wide" : ""}`}>
      <label htmlFor={id}>
        {label}
        {required ? <span className="required"> *</span> : null}
      </label>
      {options ? (
        <select {...attrs}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea {...attrs} rows={3} maxLength={maxLength || 2000} />
      ) : (
        <input
          {...attrs}
          type={type}
          min={min}
          max={max}
          maxLength={maxLength || 200}
          autoComplete={autoComplete}
        />
      )}
      {hint ? <small id={`${id}-hint`}>{hint}</small> : null}
      {issue ? (
        <small className="field-error" id={`${id}-error`}>
          {issue}
        </small>
      ) : null}
    </div>
  );
}
export function Fields({ items }: { items: FieldSpec[] }) {
  return (
    <div className="form-grid">
      {items.map((item) => (
        <Field key={item.name} {...item} />
      ))}
    </div>
  );
}
export const option = (value: string) => ({ value, label: value });
export function AddButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <Button onClick={onClick}>
      <Plus size={18} />
      {children}
    </Button>
  );
}

export function DataTable<T>({
  data,
  columns,
  searchLabel = "Buscar registros",
  initialSearch = "",
  filter,
  emptyTitle = "Sin resultados",
}: {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  searchLabel?: string;
  initialSearch?: string;
  filter?: ReactNode;
  emptyTitle?: string;
}) {
  const [search, setSearch] = useState(initialSearch);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  const table = useReactTable({
    data,
    columns,
    state: { globalFilter: search, sorting },
    onGlobalFilterChange: setSearch,
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 8 } },
    autoResetPageIndex: true,
  });
  return (
    <div className="table-panel">
      <div className="table-toolbar">
        <label className="search-input">
          <Search size={17} />
          <span className="sr-only">{searchLabel}</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchLabel}
          />
          {search ? (
            <button
              className="clear-search"
              onClick={() => setSearch("")}
              aria-label="Limpiar búsqueda"
            >
              <X size={16} />
            </button>
          ) : null}
        </label>
        {filter}
      </div>
      {table.getRowModel().rows.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => (
                    <th key={header.id} scope="col">
                      {header.column.getCanSort() ? (
                        <button
                          className="sort-btn"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                          <ArrowUpDown size={13} />
                        </button>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {(printing
                ? table.getSortedRowModel().rows
                : table.getRowModel().rows
              ).map((row) => (
                <tr key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      data-label={
                        typeof cell.column.columnDef.header === "string"
                          ? cell.column.columnDef.header
                          : ""
                      }
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title={emptyTitle}
          detail="Prueba otra búsqueda o agrega un registro."
        />
      )}
      <div className="table-footer">
        <span>
          {table.getFilteredRowModel().rows.length} registros · Página{" "}
          {table.getState().pagination.pageIndex + 1} de{" "}
          {Math.max(table.getPageCount(), 1)}
        </span>
        <div>
          <button
            className="icon-btn"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
            aria-label="Página anterior"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="icon-btn"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
            aria-label="Página siguiente"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
export function exportCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const escape = (v: unknown) =>
    `"${String(v ?? "")
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""')}"`;
  const keys = Object.keys(rows[0]);
  const text =
    "\uFEFF" +
    [
      keys.map(escape).join(","),
      ...rows.map((row) => keys.map((k) => escape(row[k])).join(",")),
    ].join("\r\n");
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
