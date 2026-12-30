export const actaEntregaCategoriaFixture = {
  id: "0f1f1f1f-1111-4111-8111-111111111111",
  name: "Kit de aseo",
} as const;

export const actaEntregaAdultoOptionFixture = {
  id: "0b17e370-8f81-48c0-b707-c7046f497855",
  tenantId: "7c11e9f0-1bb0-4a59-a1f9-5392ba7e0054",
  tenantName: "Centro de Vida Demo",
  documentNumber: "1020304050",
  fullName: "Rosa Elena Martinez Rojas",
} as const;

export const actaEntregaSecondAdultoOptionFixture = {
  ...actaEntregaAdultoOptionFixture,
  id: "84544a75-bf27-4dc8-950f-0c97cf108e47",
  documentNumber: "1004462425",
  fullName: "Daniel Andres Castano Navarro",
} as const;

export const actaEntregaFixture = {
  id: "1a3782f0-b999-412c-a0f4-31ed47cb8f3f",
  tenantId: "7c11e9f0-1bb0-4a59-a1f9-5392ba7e0054",
  tenantName: "Centro de Vida Demo",
  adultoMayorId: actaEntregaAdultoOptionFixture.id,
  documentNumber: actaEntregaAdultoOptionFixture.documentNumber,
  fullName: actaEntregaAdultoOptionFixture.fullName,
  categoriaId: actaEntregaCategoriaFixture.id,
  categoriaName: actaEntregaCategoriaFixture.name,
  deliveryDate: "2026-04-24",
  description: "Jabón, crema y cepillo de dientes",
  createdAt: "2026-04-24T12:00:00.000Z",
  updatedAt: "2026-04-24T12:00:00.000Z",
  canDelete: true,
} as const;
