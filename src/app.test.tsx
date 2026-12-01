import { it, expect, vi } from "vitest";
import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act } from "react";
import { STORE_KEY } from "./data/engine";

it("recorre la aplicación: acceso, inventario, incidencia, intervención, cierre, reportes y roles", async () => {
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    value: function () {
      this.setAttribute("open", "");
    },
    configurable: true,
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    value: function () {
      this.removeAttribute("open");
    },
    configurable: true,
  });
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  document.body.innerHTML = '<div id="root"></div>';
  const user = userEvent.setup();
  let app: typeof import("./main");
  await act(async () => {
    app = await import("./main");
  });
  try {
    await user.click(
      await screen.findByRole("button", { name: "Iniciar sesión" }),
    );
    await screen.findByRole("heading", { name: "Vista general" });
    await user.click(screen.getByRole("link", { name: "Inventario" }));
    await screen.findByRole("heading", { name: "Inventario de equipos" });
    await user.click(screen.getByRole("button", { name: "Registrar equipo" }));
    let dialog = screen.getByRole("dialog");
    await user.type(
      within(dialog).getByLabelText(/Código de inventario/),
      "ITPN-0100",
    );
    await user.type(
      within(dialog).getByLabelText(/Número de serie/),
      "UI-SERIAL-100",
    );
    await user.type(within(dialog).getByLabelText(/^Marca/), "Dell");
    await user.type(within(dialog).getByLabelText(/^Modelo/), "OptiPlex");
    await user.selectOptions(
      within(dialog).getByLabelText(/^Laboratorio/),
      "l1",
    );
    await user.selectOptions(within(dialog).getByLabelText(/^Categoría/), "c1");
    await user.click(
      within(dialog).getByRole("button", { name: "Registrar equipo" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.type(
      screen.getByRole("textbox", { name: /Buscar código/ }),
      "ITPN-0100",
    );
    await screen.findByText("ITPN-0100");
    await user.click(screen.getByRole("link", { name: "Incidencias" }));
    await screen.findByRole("heading", { name: "Incidencias" });
    await user.click(screen.getByRole("button", { name: "Reportar falla" }));
    dialog = screen.getByRole("dialog");
    const stored = JSON.parse(localStorage.getItem(STORE_KEY)!);
    const equipmentId = stored.data.equipment.find(
      (e: { code: string }) => e.code === "ITPN-0100",
    ).id;
    await user.selectOptions(
      within(dialog).getByLabelText(/Equipo afectado/),
      equipmentId,
    );
    await user.selectOptions(
      within(dialog).getByLabelText(/^Prioridad/),
      "Alta",
    );
    await user.type(
      within(dialog).getByLabelText(/Descripción de la falla/),
      "No enciende durante la prueba de interfaz.",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Registrar incidencia" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.type(
      screen.getByRole("textbox", { name: /Buscar folio/ }),
      "ITPN-0100",
    );
    await user.click(
      await screen.findByRole("button", { name: "Ver reporte" }),
    );
    dialog = screen.getByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Registrar intervención" }),
    );
    dialog = screen.getByRole("dialog");
    await user.type(
      within(dialog).getByLabelText(/^Diagnóstico/),
      "Revisión de alimentación.",
    );
    await user.type(
      within(dialog).getByLabelText(/Acciones iniciales/),
      "Comprobación del cable de energía.",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Iniciar intervención" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.click(screen.getByRole("link", { name: "Mantenimiento" }));
    await screen.findByRole("heading", { name: "Mantenimiento" });
    await user.type(
      screen.getByRole("textbox", { name: /Buscar equipo o diagnóstico/ }),
      "ITPN-0100",
    );
    await user.click(screen.getByRole("button", { name: "Ver intervención" }));
    dialog = screen.getByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Finalizar mantenimiento" }),
    );
    dialog = screen.getByRole("dialog");
    await user.clear(within(dialog).getByLabelText(/Acciones realizadas/));
    await user.type(
      within(dialog).getByLabelText(/Acciones realizadas/),
      "Cable sustituido y funcionamiento confirmado.",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Confirmar resultado" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const result = JSON.parse(localStorage.getItem(STORE_KEY)!);
    expect(
      result.data.equipment.find((e: { id: string }) => e.id === equipmentId)
        .state,
    ).toBe("Disponible");
    expect(result.data.incidents.at(-1).state).toBe("Resuelta");
    await user.click(screen.getByRole("link", { name: "Reportes" }));
    await screen.findByRole("heading", { name: "Reportes de operación" });
    await user.click(
      screen.getByRole("button", { name: "Fallas recurrentes" }),
    );
    expect(
      screen.getByRole("heading", { name: "Fallas recurrentes" }),
    ).toBeTruthy();
    await user.click(screen.getByRole("link", { name: "Cuentas y roles" }));
    await screen.findByRole("heading", { name: "Cuentas y roles" });
    await user.click(screen.getByRole("button", { name: /Por activar/ }));
    await user.click(screen.getByRole("button", { name: "Administrar" }));
    dialog = screen.getByRole("dialog");
    await user.selectOptions(
      within(dialog).getByLabelText(/Estado de la cuenta/),
      "true",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Guardar cuenta" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.click(
      screen.getByRole("button", { name: "Abrir menú de cuenta" }),
    );
    await user.click(screen.getByRole("button", { name: "Cerrar sesión" }));
    await screen.findByRole("heading", { name: "Acceso al panel" });
    await user.click(screen.getByRole("button", { name: "Alumno" }));
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    await screen.findByRole("heading", { name: "Vista general" });
    expect(screen.queryByRole("link", { name: "Cuentas y roles" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Mantenimiento" })).toBeNull();
    await user.click(screen.getByRole("link", { name: "Incidencias" }));
    await screen.findByRole("heading", { name: "Mis incidencias" });
    expect(
      screen.queryByText("No enciende durante la prueba de interfaz."),
    ).toBeNull();
  } finally {
    await act(async () => app!.appRoot.unmount());
    vi.unstubAllGlobals();
  }
}, 30000);
