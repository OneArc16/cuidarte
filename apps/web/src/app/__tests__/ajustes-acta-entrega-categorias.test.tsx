import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { canManageActaEntregaCategorias } from "@/features/acta-entrega-categorias/lib/acta-entrega-categorias-permissions";
import { authUserFixture } from "../../test/fixtures";
import { renderAppAtPath, resetAppTestState } from "../../test/helpers/app-test.helpers";
import { mockAuthMe } from "../../test/helpers/msw-auth.helpers";
import { createActaEntregaCategoriasHandlers } from "../../test/handlers/acta-entrega-categorias.handlers";
import { server } from "../../test/test-server";

describe("Ajustes acta de entrega categorias", () => {
  beforeEach(() => {
    resetAppTestState();
  });

  it("lists, creates, renames and toggles categories from the Ajustes dialog", async () => {
    const { handlers, requests } = createActaEntregaCategoriasHandlers();
    server.use(mockAuthMe(authUserFixture), ...handlers);
    const user = userEvent.setup();
    renderAppAtPath("/ajustes");

    await user.click(await screen.findByRole("button", { name: "Categorías de actas de entrega" }));

    const dialog = await screen.findByRole("dialog", { name: "Categorías de actas de entrega" });
    expect(await within(dialog).findByText("Kit de aseo")).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText("Nueva categoría"), "  Ropa ");
    await user.click(within(dialog).getByRole("button", { name: "Crear categoría" }));

    expect(await within(dialog).findByText("Ropa")).toBeInTheDocument();
    expect(requests.created).toEqual([{ tenantId: null, name: "Ropa" }]);

    await user.click(within(dialog).getByRole("button", { name: "Editar Ropa" }));
    const input = within(dialog).getByLabelText("Nombre de Ropa");
    await user.clear(input);
    await user.type(input, "Vestuario");
    await user.click(within(dialog).getByRole("button", { name: "Guardar Ropa" }));

    expect(await within(dialog).findByText("Vestuario")).toBeInTheDocument();
    expect(requests.updated).toEqual([
      { id: "6b2d1a2f-ad54-4b8f-8e4b-1e7b3e4c8b21", body: { name: "Vestuario" } },
    ]);

    await user.click(within(dialog).getByRole("button", { name: "Desactivar Kit de aseo" }));

    expect(await within(dialog).findByText("Inactiva")).toBeInTheDocument();
    expect(requests.statuses).toEqual([
      { id: "5a1c0f1e-9c43-4a7e-9d3a-0d6a2d3b7a10", body: { isActive: false } },
    ]);

    await user.click(within(dialog).getByRole("button", { name: "Activar Kit de aseo" }));

    await waitFor(() => expect(within(dialog).queryByText("Inactiva")).not.toBeInTheDocument());
    expect(requests.statuses[1]?.body).toEqual({ isActive: true });
  });

  it("hides the button for a user without actas_entrega create or edit permission", async () => {
    const { handlers } = createActaEntregaCategoriasHandlers();
    server.use(
      mockAuthMe({
        ...authUserFixture,
        permissions: ["ajustes.actividades.manage", "actas_entrega.view"],
      }),
      ...handlers,
    );
    renderAppAtPath("/ajustes");

    expect(await screen.findByRole("button", { name: "Administrar equipos" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Categorías de actas de entrega" }),
    ).not.toBeInTheDocument();
  });

  it("shows the button with actas_entrega.create and no activity manage permission in settings", () => {
    expect(
      canManageActaEntregaCategorias({ role: "admin", permissions: ["actas_entrega.create"] }),
    ).toBe(true);
    expect(
      canManageActaEntregaCategorias({
        role: "admin",
        permissions: ["ajustes.actividades.manage"],
      }),
    ).toBe(false);
  });
});
