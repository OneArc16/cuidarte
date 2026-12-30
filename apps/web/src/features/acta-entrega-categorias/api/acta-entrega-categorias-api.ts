import {
  type ActaEntregaCategoriaResponse,
  type ActaEntregaCategoriasListResponse,
  type CreateActaEntregaCategoriaRequest,
  type UpdateActaEntregaCategoriaRequest,
  type UpdateActaEntregaCategoriaStatusRequest,
  actaEntregaCategoriaResponseSchema,
  actaEntregaCategoriasListResponseSchema,
} from "@cuidarte/contracts";

import { getApiBaseUrl } from "@/shared/api/api-config";
import { fetchJson } from "@/shared/api/fetch-json";

type ListActaEntregaCategoriasParams = {
  tenantId: string | null;
  includeInactive: boolean;
};

export function listActaEntregaCategorias(
  params: ListActaEntregaCategoriasParams,
): Promise<ActaEntregaCategoriasListResponse> {
  const searchParams = new URLSearchParams();

  if (params.tenantId !== null) {
    searchParams.set("tenantId", params.tenantId);
  }

  if (params.includeInactive) {
    searchParams.set("includeInactive", "true");
  }

  const queryString = searchParams.toString();

  return fetchJson(
    `${getApiBaseUrl()}/acta-entrega-categorias${queryString === "" ? "" : `?${queryString}`}`,
    actaEntregaCategoriasListResponseSchema,
  );
}

export function createActaEntregaCategoria(
  request: CreateActaEntregaCategoriaRequest,
): Promise<ActaEntregaCategoriaResponse> {
  return fetchJson(
    `${getApiBaseUrl()}/acta-entrega-categorias`,
    actaEntregaCategoriaResponseSchema,
    {
      method: "POST",
      body: request,
    },
  );
}

export function updateActaEntregaCategoria(
  id: string,
  request: UpdateActaEntregaCategoriaRequest,
): Promise<ActaEntregaCategoriaResponse> {
  return fetchJson(
    `${getApiBaseUrl()}/acta-entrega-categorias/${id}`,
    actaEntregaCategoriaResponseSchema,
    { method: "PATCH", body: request },
  );
}

export function updateActaEntregaCategoriaStatus(
  id: string,
  request: UpdateActaEntregaCategoriaStatusRequest,
): Promise<ActaEntregaCategoriaResponse> {
  return fetchJson(
    `${getApiBaseUrl()}/acta-entrega-categorias/${id}/status`,
    actaEntregaCategoriaResponseSchema,
    { method: "PATCH", body: request },
  );
}
