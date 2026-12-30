import { http, HttpResponse } from "msw";

import {
  actaEntregaAdultoOptionFixture,
  actaEntregaCategoriaFixture,
  actaEntregaFixture,
  actaEntregaSecondAdultoOptionFixture,
} from "../fixtures/acta-entrega.fixtures";

const BASE = "http://localhost:3001/api/actas-entrega";

export const actaEntregaHandlers = [
  http.get(BASE, () => HttpResponse.json({ actas: [actaEntregaFixture] })),
  http.get(
    `${BASE}/export.zip`,
    () =>
      new HttpResponse("zip", {
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": 'attachment; filename="actas-entrega-2026-04.zip"',
        },
      }),
  ),
  http.get(`${BASE}/tenant-options`, () =>
    HttpResponse.json({
      tenants: [{ id: actaEntregaFixture.tenantId, name: actaEntregaFixture.tenantName }],
    }),
  ),
  http.get(`${BASE}/categoria-options`, () =>
    HttpResponse.json({ categorias: [actaEntregaCategoriaFixture] }),
  ),
  http.get(`${BASE}/adultos-mayores-options`, ({ request }) => {
    const search = new URL(request.url).searchParams.get("search")?.toLowerCase() ?? "";
    const adultosMayores = [
      actaEntregaAdultoOptionFixture,
      actaEntregaSecondAdultoOptionFixture,
    ].filter((adulto) =>
      [adulto.documentNumber, adulto.fullName].join(" ").toLowerCase().includes(search),
    );

    return HttpResponse.json({ adultosMayores });
  }),
  http.post(BASE, async ({ request }) => {
    const body = (await request.json()) as { adultoMayorIds: string[] };

    return HttpResponse.json({ createdCount: body.adultoMayorIds.length });
  }),
  http.get(`${BASE}/:id`, () => HttpResponse.json(actaEntregaFixture)),
  http.patch(`${BASE}/:id`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;

    return HttpResponse.json({ ...actaEntregaFixture, ...body });
  }),
  http.delete(`${BASE}/bulk`, async ({ request }) => {
    const body = (await request.json()) as { recordIds: string[] };

    return HttpResponse.json({ success: true, deletedCount: body.recordIds.length });
  }),
  http.delete(`${BASE}/:id`, () => HttpResponse.json({ success: true })),
];
