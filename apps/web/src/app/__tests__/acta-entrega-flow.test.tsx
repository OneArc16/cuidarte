import { http, HttpResponse } from "msw";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { ActaEntregaPage } from "../../features/acta-entrega/pages/acta-entrega-page";
import { canManageActaEntrega } from "../../features/acta-entrega/lib/acta-entrega-permissions";
import { actaEntregaHandlers } from "../../test/handlers/acta-entrega.handlers";
import {
  actaEntregaAdultoOptionFixture,
  actaEntregaCategoriaFixture,
  actaEntregaFixture,
  actaEntregaSecondAdultoOptionFixture,
} from "../../test/fixtures/acta-entrega.fixtures";
import { server } from "../../test/test-server";
import { renderWithProviders } from "../../test/render-with-providers";

const BASE = "http://localhost:3001/api/actas-entrega";

const adminUserFixtureForActas = {
  id: "9f75c51f-74ab-40b7-84ef-9e4a93d14af1",
  tenantId: "7c11e9f0-1bb0-4a59-a1f9-5392ba7e0054",
  email: "admin@centro-demo.test",
  fullName: "Admin Centro Demo",
  role: "admin",
  passwordSetByAdmin: true,
} as const;
const auditorUserFixtureForActas = {
  ...adminUserFixtureForActas,
  id: "6f41f9cb-b7bc-4d4b-a9d9-020ea028f787",
  role: "auditor",
} as const;

type CreatePayload = {
  tenantId: string | null;
  categoriaId: string;
  deliveryDate: string;
  description: string;
  adultoMayorIds: string[];
};

function Harness({
  initialPath,
  user,
  visited,
}: {
  initialPath: string;
  user: typeof adminUserFixtureForActas | typeof auditorUserFixtureForActas;
  visited: string[];
}) {
  const [path, setPath] = useState(initialPath);

  return (
    <ActaEntregaPage
      path={path}
      user={user as never}
      navigate={(nextPath) => {
        visited.push(nextPath);
        setPath(nextPath);
      }}
    />
  );
}

describe("acta de entrega flow", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    server.use(...actaEntregaHandlers);
  });

  it("lists actas and shows the floating add button with its tooltip", async () => {
    const visited: string[] = [];

    renderWithProviders(
      <Harness initialPath="/actas-entrega" user={adminUserFixtureForActas} visited={visited} />,
    );

    expect(await screen.findByText(actaEntregaFixture.fullName)).toBeInTheDocument();
    expect(screen.queryByText(actaEntregaFixture.categoriaName)).not.toBeInTheDocument();
    expect(screen.queryByText(actaEntregaFixture.description)).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: `Mostrar actas de ${actaEntregaFixture.fullName}` }),
    );

    expect(await screen.findByText(actaEntregaFixture.categoriaName)).toBeInTheDocument();
    expect(screen.getByText(actaEntregaFixture.description)).toBeInTheDocument();

    const addButton = screen.getByRole("button", { name: "Agregar acta de entrega" });

    expect(addButton).toHaveAttribute("data-tooltip", "Agregar acta de entrega");
    expect(addButton).toHaveClass("alimentacion-floating-action");

    await userEvent.click(addButton);

    expect(visited).toEqual(["/actas-entrega/new"]);
    expect(await screen.findByLabelText("Categoría")).toBeInTheDocument();
  });

  it("hides the add button for read-only users", async () => {
    expect(canManageActaEntrega(auditorUserFixtureForActas)).toBe(false);

    renderWithProviders(
      <Harness initialPath="/actas-entrega" user={auditorUserFixtureForActas} visited={[]} />,
    );

    expect(await screen.findByText(actaEntregaFixture.fullName)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Agregar acta de entrega" }),
    ).not.toBeInTheDocument();
  });

  it("creates one acta per selected adulto with categoria, date and description", async () => {
    const user = userEvent.setup();
    const visited: string[] = [];
    let payload: CreatePayload | null = null;

    server.use(
      http.post(BASE, async ({ request }) => {
        payload = (await request.json()) as CreatePayload;

        return HttpResponse.json({ createdCount: payload.adultoMayorIds.length });
      }),
    );
    renderWithProviders(
      <Harness
        initialPath="/actas-entrega/new"
        user={adminUserFixtureForActas}
        visited={visited}
      />,
    );

    const categoria = await screen.findByLabelText("Categoría");

    await waitFor(() =>
      expect(
        within(categoria).getByRole("option", { name: actaEntregaCategoriaFixture.name }),
      ).toBeInTheDocument(),
    );
    await user.selectOptions(categoria, actaEntregaCategoriaFixture.id);
    await user.type(screen.getByLabelText("Descripción"), "Kit de aseo mensual");
    await user.click(screen.getByRole("button", { name: /Agregar todos/ }));

    expect(await screen.findByText("2 ADULTOS")).toBeInTheDocument();
    expect(screen.getByText(actaEntregaAdultoOptionFixture.fullName)).toBeInTheDocument();
    expect(screen.getByText(actaEntregaSecondAdultoOptionFixture.fullName)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Guardar acta de entrega" }));

    await waitFor(() => expect(payload).not.toBeNull());
    expect(payload).toEqual({
      tenantId: adminUserFixtureForActas.tenantId,
      categoriaId: actaEntregaCategoriaFixture.id,
      deliveryDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      description: "Kit de aseo mensual",
      adultoMayorIds: [actaEntregaAdultoOptionFixture.id, actaEntregaSecondAdultoOptionFixture.id],
    });
    await waitFor(() => expect(visited).toContain("/actas-entrega"));
  });

  it("shows floating save and cancel actions once four adultos are selected", async () => {
    const user = userEvent.setup();
    const visited: string[] = [];
    const adultos = Array.from({ length: 4 }, (_, index) => ({
      ...actaEntregaAdultoOptionFixture,
      id: `0b7a5d2e-6c1f-4a8b-9d3e-00000000000${index + 1}`,
      documentNumber: `1000${index + 1}`,
      fullName: `Adulto Flotante ${index + 1}`,
    }));

    server.use(
      http.get(`${BASE}/adultos-mayores-options`, () =>
        HttpResponse.json({ adultosMayores: adultos }),
      ),
    );
    renderWithProviders(
      <Harness
        initialPath="/actas-entrega/new"
        user={adminUserFixtureForActas}
        visited={visited}
      />,
    );

    await screen.findByLabelText("Categoría");
    await user.click(await screen.findByRole("button", { name: /Agregar todos/ }));
    expect(await screen.findByText("4 ADULTOS")).toBeInTheDocument();

    const floating = screen.getByRole("region", { name: "Acciones del acta" });

    expect(within(floating).getByText("4 adultos")).toBeInTheDocument();
    expect(
      within(floating).getByRole("button", { name: "Guardar acta de entrega" }),
    ).toHaveAttribute("type", "submit");

    await user.click(within(floating).getByRole("button", { name: "Cancelar" }));

    expect(visited).toContain("/actas-entrega");
  });

  it("requires description and at least one adulto before saving", async () => {
    const user = userEvent.setup();
    let posted = false;

    server.use(
      http.post(BASE, () => {
        posted = true;

        return HttpResponse.json({ createdCount: 1 });
      }),
    );
    renderWithProviders(
      <Harness initialPath="/actas-entrega/new" user={adminUserFixtureForActas} visited={[]} />,
    );

    await screen.findByLabelText("Categoría");
    await user.click(screen.getByRole("button", { name: "Guardar acta de entrega" }));

    expect(await screen.findByText("Selecciona una categoría.")).toBeInTheDocument();
    expect(screen.getByText("Describe lo que se entregó.")).toBeInTheDocument();
    expect(posted).toBe(false);
  });

  it("shows the empty categorias hint", async () => {
    server.use(http.get(`${BASE}/categoria-options`, () => HttpResponse.json({ categorias: [] })));
    renderWithProviders(
      <Harness initialPath="/actas-entrega/new" user={adminUserFixtureForActas} visited={[]} />,
    );

    expect(
      await screen.findByText("No hay categorías activas. Créalas en Ajustes."),
    ).toBeInTheDocument();
  });

  it("edits categoria, date and description of an acta", async () => {
    const user = userEvent.setup();
    let payload: unknown = null;

    server.use(
      http.patch(`${BASE}/:id`, async ({ request }) => {
        payload = await request.json();

        return HttpResponse.json({ ...actaEntregaFixture, ...(payload as object) });
      }),
    );
    renderWithProviders(
      <Harness
        initialPath={`/actas-entrega/${actaEntregaFixture.id}/edit`}
        user={adminUserFixtureForActas}
        visited={[]}
      />,
    );

    const description = await screen.findByLabelText("Descripción");

    await waitFor(() => expect(description).toHaveValue(actaEntregaFixture.description));
    await user.clear(description);
    await user.type(description, "Solo jabón");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(payload).not.toBeNull());
    expect(payload).toEqual({
      categoriaId: actaEntregaFixture.categoriaId,
      deliveryDate: actaEntregaFixture.deliveryDate,
      description: "Solo jabón",
    });
  });

  it("groups actas by person and expands them showing each categoria", async () => {
    const user = userEvent.setup();
    const secondActa = {
      ...actaEntregaFixture,
      id: "5d0c2b8e-3f4a-4c6b-9e1d-7a8b9c0d1e2f",
      categoriaId: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
      categoriaName: "Salida de campo",
      deliveryDate: "2026-12-20",
      description: "Paseo al parque",
    };

    server.use(
      http.get(BASE, () => HttpResponse.json({ actas: [actaEntregaFixture, secondActa] })),
    );
    renderWithProviders(
      <Harness initialPath="/actas-entrega" user={adminUserFixtureForActas} visited={[]} />,
    );

    const trigger = await screen.findByRole("button", { name: actaEntregaFixture.fullName });

    expect(screen.getAllByText(actaEntregaFixture.fullName)).toHaveLength(1);
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(actaEntregaFixture.description)).not.toBeInTheDocument();
    expect(screen.queryByText("Paseo al parque")).not.toBeInTheDocument();
    expect(screen.queryByText("Salida de campo")).not.toBeInTheDocument();

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(await screen.findByText(actaEntregaFixture.description)).toBeInTheDocument();
    expect(screen.getAllByText("Paseo al parque")).toHaveLength(1);
    expect(screen.getAllByText("Salida de campo")).toHaveLength(1);
    expect(
      screen.getByRole("button", {
        name: `Editar acta de ${actaEntregaFixture.fullName} del día 2026-12-20`,
      }),
    ).toBeInTheDocument();
  });

  it("deletes the selected actas of a person through the bulk endpoint", async () => {
    const user = userEvent.setup();
    let payload: unknown = null;

    server.use(
      http.delete(`${BASE}/bulk`, async ({ request }) => {
        payload = await request.json();

        return HttpResponse.json({ success: true, deletedCount: 1 });
      }),
    );
    renderWithProviders(
      <Harness initialPath="/actas-entrega" user={adminUserFixtureForActas} visited={[]} />,
    );

    await user.click(
      await screen.findByRole("button", {
        name: `Mostrar actas de ${actaEntregaFixture.fullName}`,
      }),
    );
    await user.click(
      await screen.findByRole("checkbox", {
        name: `Seleccionar el acta del ${actaEntregaFixture.deliveryDate} de ${actaEntregaFixture.fullName}`,
      }),
    );
    await user.click(
      screen.getByRole("button", { name: `Eliminar 1 actas de ${actaEntregaFixture.fullName}` }),
    );

    await waitFor(() => expect(payload).toEqual({ recordIds: [actaEntregaFixture.id] }));
  });

  it("hides the bulk export for users without export permission", async () => {
    renderWithProviders(
      <Harness initialPath="/actas-entrega" user={auditorUserFixtureForActas} visited={[]} />,
    );

    expect(await screen.findByText(actaEntregaFixture.fullName)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Descargar actas" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Ver historial de descargas" }),
    ).not.toBeInTheDocument();
  });

  function captureReportRequests() {
    const requestedBodies: unknown[] = [];
    let syncExports = 0;

    server.use(
      http.get(`${BASE}/export.zip`, () => {
        syncExports += 1;
        return new HttpResponse("zip");
      }),
      http.post("http://localhost:3001/api/reports", async ({ request }) => {
        requestedBodies.push(await request.json());
        return HttpResponse.json({ message: "stop" }, { status: 400 });
      }),
    );

    return { requestedBodies, getSyncExports: () => syncExports };
  }

  async function openExportDialog(search?: string) {
    renderWithProviders(
      <Harness initialPath="/actas-entrega" user={adminUserFixtureForActas} visited={[]} />,
    );

    expect(await screen.findByText(actaEntregaFixture.fullName)).toBeInTheDocument();
    if (search !== undefined) {
      await userEvent.type(screen.getByLabelText("Buscar por nombre o documento"), search);
    }

    const button = screen.getByRole("button", { name: "Descargar actas" });

    expect(button).toHaveClass("alimentacion-zip-action");
    expect(screen.getByRole("button", { name: "Ver historial de descargas" })).toBeInTheDocument();
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);

    return await screen.findByRole("dialog", { name: "Descargar actas de entrega" });
  }

  it("requests the async report for the chosen categoria with the current filters", async () => {
    const { requestedBodies, getSyncExports } = captureReportRequests();
    const dialog = await openExportDialog("Rosa");
    const select = within(dialog).getByLabelText("Categoría");

    await within(dialog).findByRole("option", { name: actaEntregaCategoriaFixture.name });
    expect(
      within(dialog).getByRole("option", { name: "Todas las categorías" }),
    ).toBeInTheDocument();
    await userEvent.selectOptions(select, actaEntregaCategoriaFixture.id);
    await userEvent.click(within(dialog).getByRole("button", { name: "Descargar" }));

    await waitFor(() => expect(requestedBodies).toHaveLength(1));
    expect(requestedBodies[0]).toMatchObject({
      type: "ACTAS_ENTREGA",
      period: expect.stringMatching(/^\d{4}-\d{2}$/),
      tenantId: adminUserFixtureForActas.tenantId,
      filters: { search: "Rosa", categoriaId: actaEntregaCategoriaFixture.id },
    });
    expect(getSyncExports()).toBe(0);
  });

  it("sends categoriaId null for Todas las categorías", async () => {
    const { requestedBodies } = captureReportRequests();
    const dialog = await openExportDialog();

    await userEvent.click(within(dialog).getByRole("button", { name: "Descargar" }));

    await waitFor(() => expect(requestedBodies).toHaveLength(1));
    expect(requestedBodies[0]).toMatchObject({
      type: "ACTAS_ENTREGA",
      filters: { categoriaId: null },
    });
  });

  it("closes the export dialog on Cancelar without creating a report", async () => {
    const { requestedBodies } = captureReportRequests();
    const dialog = await openExportDialog();

    await userEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Descargar actas de entrega" }),
      ).not.toBeInTheDocument(),
    );
    expect(requestedBodies).toHaveLength(0);
  });

  it("downloads the actas of one person from its row", async () => {
    const requestedUrls: string[] = [];

    server.use(
      http.get(`${BASE}/export.zip`, ({ request }) => {
        requestedUrls.push(request.url);

        return new HttpResponse("pdf", {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition":
              "attachment; filename=\"1 ROSA Dotacion.pdf\"; filename*=UTF-8''1%20ROSA%20Dotaci%C3%B3n.pdf",
          },
        });
      }),
    );
    renderWithProviders(
      <Harness initialPath="/actas-entrega" user={adminUserFixtureForActas} visited={[]} />,
    );

    expect(await screen.findByText(actaEntregaFixture.fullName)).toBeInTheDocument();
    const personButton = screen.getByRole("button", {
      name: `Descargar actas de ${actaEntregaFixture.fullName}`,
    });

    expect(personButton).toHaveClass("alimentacion-row-action--export");
    await userEvent.click(personButton);

    await waitFor(() => expect(requestedUrls).toHaveLength(1));

    const url = new URL(requestedUrls[0] ?? "");

    expect(url.searchParams.get("adultoMayorId")).toBe(actaEntregaFixture.adultoMayorId);
    expect(url.searchParams.get("deliveryMonth")).toMatch(/^\d{4}-\d{2}$/);
  });

  it("hides the per-person download without the export permission", async () => {
    renderWithProviders(
      <Harness initialPath="/actas-entrega" user={auditorUserFixtureForActas} visited={[]} />,
    );

    expect(await screen.findByText(actaEntregaFixture.fullName)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: `Descargar actas de ${actaEntregaFixture.fullName}` }),
    ).not.toBeInTheDocument();
  });

  it("paginates people 20 per page while the bulk download keeps every filter", async () => {
    const user = userEvent.setup();
    const actas = Array.from({ length: 25 }, (_, index) => ({
      ...actaEntregaFixture,
      id: `0c1d2e3f-4a5b-4c6d-8e7f-0000000000${String(index).padStart(2, "0")}`,
      adultoMayorId: `1c1d2e3f-4a5b-4c6d-8e7f-0000000000${String(index).padStart(2, "0")}`,
      documentNumber: `200${index}`,
      fullName: `Persona Paginada ${String(index + 1).padStart(2, "0")}`,
    }));

    server.use(http.get(BASE, () => HttpResponse.json({ actas })));
    renderWithProviders(
      <Harness initialPath="/actas-entrega" user={adminUserFixtureForActas} visited={[]} />,
    );

    expect(await screen.findByText("Persona Paginada 01")).toBeInTheDocument();
    expect(screen.getByText("Persona Paginada 20")).toBeInTheDocument();
    expect(screen.queryByText("Persona Paginada 21")).not.toBeInTheDocument();

    const pagination = screen.getByRole("navigation", { name: "Paginación de actas de entrega" });

    expect(within(pagination).getByRole("button", { name: "Página anterior" })).toBeDisabled();
    await user.click(within(pagination).getByRole("button", { name: "Página siguiente" }));

    expect(await screen.findByText("Persona Paginada 21")).toBeInTheDocument();
    expect(screen.getByText("Persona Paginada 25")).toBeInTheDocument();
    expect(screen.queryByText("Persona Paginada 01")).not.toBeInTheDocument();
    expect(within(pagination).getByRole("button", { name: "Página siguiente" })).toBeDisabled();
  });

  it("hides the pagination when everyone fits in one page", async () => {
    renderWithProviders(
      <Harness initialPath="/actas-entrega" user={adminUserFixtureForActas} visited={[]} />,
    );

    expect(await screen.findByText(actaEntregaFixture.fullName)).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Paginación de actas de entrega" }),
    ).not.toBeInTheDocument();
  });
});
