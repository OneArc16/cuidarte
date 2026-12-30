import { http, HttpResponse } from "msw";

type CategoriaState = {
  id: string;
  tenantId: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  deactivatedAt: string | null;
};

export const actaEntregaCategoriaFixture: CategoriaState = {
  id: "5a1c0f1e-9c43-4a7e-9d3a-0d6a2d3b7a10",
  tenantId: "7c11e9f0-1bb0-4a59-a1f9-5392ba7e0054",
  name: "Kit de aseo",
  isActive: true,
  createdAt: "2026-01-10T10:00:00.000Z",
  updatedAt: "2026-01-10T10:00:00.000Z",
  deactivatedAt: null,
};

export function createActaEntregaCategoriasHandlers(
  initial: CategoriaState[] = [actaEntregaCategoriaFixture],
) {
  const categorias = [...initial];
  const requests = {
    created: [] as unknown[],
    updated: [] as { id: string; body: unknown }[],
    statuses: [] as { id: string; body: unknown }[],
  };

  const handlers = [
    http.get("http://localhost:3001/api/acta-entrega-categorias", ({ request }) => {
      const includeInactive = new URL(request.url).searchParams.get("includeInactive") === "true";

      return HttpResponse.json({
        categorias: categorias.filter((categoria) => includeInactive || categoria.isActive),
      });
    }),
    http.post("http://localhost:3001/api/acta-entrega-categorias", async ({ request }) => {
      const body = (await request.json()) as { name: string };
      requests.created.push(body);
      const categoria: CategoriaState = {
        ...actaEntregaCategoriaFixture,
        id: "6b2d1a2f-ad54-4b8f-8e4b-1e7b3e4c8b21",
        name: body.name,
      };
      categorias.push(categoria);

      return HttpResponse.json({ categoria }, { status: 201 });
    }),
    http.patch(
      "http://localhost:3001/api/acta-entrega-categorias/:id/status",
      async ({ params, request }) => {
        const body = (await request.json()) as { isActive: boolean };
        requests.statuses.push({ id: String(params.id), body });
        const categoria = categorias.find((item) => item.id === params.id);

        if (categoria === undefined) return new HttpResponse(null, { status: 404 });

        categoria.isActive = body.isActive;
        categoria.deactivatedAt = body.isActive ? null : "2026-02-01T00:00:00.000Z";

        return HttpResponse.json({ categoria });
      },
    ),
    http.patch(
      "http://localhost:3001/api/acta-entrega-categorias/:id",
      async ({ params, request }) => {
        const body = (await request.json()) as { name: string };
        requests.updated.push({ id: String(params.id), body });
        const categoria = categorias.find((item) => item.id === params.id);

        if (categoria === undefined) return new HttpResponse(null, { status: 404 });

        categoria.name = body.name;

        return HttpResponse.json({ categoria });
      },
    ),
  ];

  return { handlers, requests };
}
