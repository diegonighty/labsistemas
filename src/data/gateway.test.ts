import { afterEach, describe, it, expect, vi } from "vitest";
import { RestGateway } from "./gateway";
import { DomainError } from "../domain/types";
afterEach(() => vi.unstubAllGlobals());
describe("Adaptador REST sin servidor", () => {
  it("consulta una instantánea del workspace con cookie de sesión", async () => {
    const pending: ((v: unknown) => void)[] = [];
    const fetcher = vi.fn(
      () => new Promise((resolve) => pending.push(resolve)),
    );
    vi.stubGlobal("fetch", fetcher);
    const workspace = new RestGateway().workspace();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(
      (fetcher.mock.calls as unknown as [string, RequestInit][])[0][0],
    ).toBe("/api/v1/workspace");
    for (const [, config] of fetcher.mock.calls as unknown as [
      string,
      RequestInit,
    ][]) {
      expect(config.credentials).toBe("include");
      expect(config.signal).toBeTruthy();
    }
    pending.forEach((resolve) =>
      resolve({
        ok: true,
        status: 200,
        json: async () => ({
          users: [],
          labs: [],
          categories: [],
          equipment: [],
          incidents: [],
          maintenance: [],
          audit: [],
        }),
      }),
    );
    expect(Object.keys(await workspace)).toHaveLength(7);
  });
  it("envía un comando y admite una respuesta vacía 204", async () => {
    const fetcher = vi.fn(async () => ({
      ok: true,
      status: 204,
      json: vi.fn(),
    }));
    vi.stubGlobal("fetch", fetcher);
    const c = { type: "reviewIncident" as const, id: "i1" };
    await new RestGateway().execute(c);
    expect(fetcher.mock.calls[0]).toEqual([
      "/api/v1/incidents/i1",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ state: "En revisión" }),
        credentials: "include",
      }),
    ]);
  });
  it("convierte un error de campo en un error del formulario", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 409,
        json: async () => ({ message: "El código ya existe.", field: "code" }),
      })),
    );
    await expect(
      new RestGateway().execute({ type: "reviewIncident", id: "i1" }),
    ).rejects.toMatchObject({
      message: "El código ya existe.",
      field: "code",
      status: 409,
    });
  });
  it("trata 401 de me como sesión ausente y propaga errores de red", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) })),
    );
    expect(await new RestGateway().me()).toBeNull();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Sin conexión");
      }),
    );
    await expect(new RestGateway().me()).rejects.toThrow("Sin conexión");
  });
  it("no permite restaurar datos de producción", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    await expect(new RestGateway().resetDemo()).rejects.toBeInstanceOf(
      DomainError,
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
});
