import { afterEach, describe, it, expect, vi } from "vitest";
import { render, screen, cleanup, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DataTable, Field, FormPanel, exportCsv } from "./shared";
import { DomainError } from "../domain/types";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("Formularios accesibles", () => {
  it("muestra un error bajo el campo y conserva lo escrito", async () => {
    const user = userEvent.setup();
    render(
      <FormPanel
        onSubmit={async () => {
          throw new DomainError("Este correo ya existe.", "email");
        }}
      >
        <Field name="email" type="email" label="Correo institucional" />
      </FormPanel>,
    );
    const input = screen.getByLabelText(/Correo institucional/);
    await user.type(input, "test@sglc.example");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(screen.getByText("Este correo ya existe.")).toBeTruthy();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect((input as HTMLInputElement).value).toBe("test@sglc.example");
    await waitFor(() => expect(document.activeElement).toBe(input));
  });
  it("evita envíos duplicados mientras espera", async () => {
    const user = userEvent.setup();
    let finish: () => void = () => {};
    const submit = vi.fn(
      () =>
        new Promise<void>((r) => {
          finish = r;
        }),
    );
    render(
      <FormPanel onSubmit={submit}>
        <Field name="name" label="Nombre" value="Prueba" />
      </FormPanel>,
    );
    await user.dblClick(
      screen.getByRole("button", { name: "Guardar cambios" }),
    );
    expect(submit).toHaveBeenCalledTimes(1);
    finish();
    await waitFor(() =>
      expect(
        screen
          .getByRole("button", { name: "Guardar cambios" })
          .hasAttribute("disabled"),
      ).toBe(false),
    );
  });
});
describe("Tabla de recursos", () => {
  it("filtra, ordena y pagina registros", async () => {
    const user = userEvent.setup();
    const rows = Array.from({ length: 12 }, (_, i) => ({
      code: `ITPN-${String(i + 1).padStart(2, "0")}`,
      name: i === 11 ? "Epson" : "Dell",
    }));
    render(
      <DataTable
        data={rows}
        columns={[
          { accessorKey: "code", header: "Código" },
          { accessorKey: "name", header: "Marca" },
        ]}
        searchLabel="Buscar equipos"
      />,
    );
    expect(screen.queryByText("ITPN-12")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect(screen.getByText("ITPN-12")).toBeTruthy();
    await user.type(
      screen.getByRole("textbox", { name: "Buscar equipos" }),
      "Epson",
    );
    expect(screen.getByText("ITPN-12")).toBeTruthy();
    expect(screen.getByText(/1 registros/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Limpiar búsqueda" }));
    await user.click(screen.getByRole("button", { name: "Código" }));
    expect(screen.getByText("ITPN-01")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Código" }));
    expect(screen.getByText("ITPN-12")).toBeTruthy();
  });
  it("imprime todos los registros filtrados y restaura la paginación", async () => {
    render(
      <DataTable
        data={Array.from({ length: 12 }, (_, i) => ({ code: `E-${i + 1}` }))}
        columns={[{ accessorKey: "code", header: "Equipo" }]}
      />,
    );
    expect(screen.queryByText("E-12")).toBeNull();
    act(() => {
      window.dispatchEvent(new Event("beforeprint"));
    });
    expect(screen.getByText("E-12")).toBeTruthy();
    act(() => {
      window.dispatchEvent(new Event("afterprint"));
    });
    await waitFor(() => expect(screen.queryByText("E-12")).toBeNull());
  });
  it("muestra un estado vacío útil", () => {
    render(
      <DataTable
        data={[]}
        columns={[{ accessorKey: "code", header: "Código" }]}
      />,
    );
    expect(screen.getByText("Sin resultados")).toBeTruthy();
  });
});
describe("Exportación CSV", () => {
  it("escapa comillas y neutraliza fórmulas", async () => {
    let blob: Blob | undefined;
    vi.stubGlobal("URL", {
      createObjectURL: (b: Blob) => {
        blob = b;
        return "blob:test";
      },
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    exportCsv("reporte.csv", [
      { Descripción: '=HYPERLINK("mal")', Código: "ITPN-01" },
    ]);
    expect(blob?.type).toBe("text/csv;charset=utf-8");
    expect(blob?.size).toBeGreaterThan(50);
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsText(blob!);
    });
    expect(text).toContain(`"'=HYPERLINK(""mal"")"`);
    vi.unstubAllGlobals();
  });
});
