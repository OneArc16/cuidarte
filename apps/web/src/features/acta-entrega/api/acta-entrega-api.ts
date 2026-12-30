import {
  type ActaEntregaAdultoOptionsResponse,
  type ActaEntregaCategoriaOptionsResponse,
  type ActaEntregaDetail,
  type ActaEntregaListResponse,
  type ActaEntregaTenantOptionsResponse,
  type CreateActaEntregaBatchRequest,
  type CreateActaEntregaBatchResponse,
  type DeleteActaEntregaRecordsRequest,
  type DeleteActaEntregaRecordsResponse,
  type DeleteActaEntregaResponse,
  type UpdateActaEntregaRequest,
  actaEntregaAdultoOptionsResponseSchema,
  actaEntregaCategoriaOptionsResponseSchema,
  actaEntregaDetailSchema,
  actaEntregaListResponseSchema,
  actaEntregaTenantOptionsResponseSchema,
  createActaEntregaBatchResponseSchema,
  deleteActaEntregaRecordsResponseSchema,
  deleteActaEntregaResponseSchema,
} from "@cuidarte/contracts";

import { getApiBaseUrl } from "@/shared/api/api-config";
import { fetchJson } from "@/shared/api/fetch-json";

export type ListActasEntregaParams = {
  search: string;
  deliveryMonth: string | null;
  tenantId: string | null;
};

export type SearchActaEntregaAdultosParams = {
  search: string;
  deliveryDate: string;
  limit?: "suggestions" | "all";
  tenantId: string | null;
};

const BASE_PATH = "actas-entrega";

export function listActasEntrega(params: ListActasEntregaParams): Promise<ActaEntregaListResponse> {
  const searchParams = new URLSearchParams();

  if (params.search.trim() !== "") {
    searchParams.set("search", params.search.trim());
  }

  if (params.deliveryMonth !== null) {
    searchParams.set("deliveryMonth", params.deliveryMonth);
  }

  if (params.tenantId !== null) {
    searchParams.set("tenantId", params.tenantId);
  }

  const queryString = searchParams.toString();

  return fetchJson(
    `${getApiBaseUrl()}/${BASE_PATH}${queryString === "" ? "" : `?${queryString}`}`,
    actaEntregaListResponseSchema,
  );
}

export function listActaEntregaTenantOptions(): Promise<ActaEntregaTenantOptionsResponse> {
  return fetchJson(
    `${getApiBaseUrl()}/${BASE_PATH}/tenant-options`,
    actaEntregaTenantOptionsResponseSchema,
  );
}

export function listActaEntregaCategoriaOptions(
  tenantId: string | null,
): Promise<ActaEntregaCategoriaOptionsResponse> {
  const searchParams = new URLSearchParams();

  if (tenantId !== null) {
    searchParams.set("tenantId", tenantId);
  }

  const queryString = searchParams.toString();

  return fetchJson(
    `${getApiBaseUrl()}/${BASE_PATH}/categoria-options${queryString === "" ? "" : `?${queryString}`}`,
    actaEntregaCategoriaOptionsResponseSchema,
  );
}

export function searchActaEntregaAdultosMayoresOptions(
  params: SearchActaEntregaAdultosParams,
): Promise<ActaEntregaAdultoOptionsResponse> {
  const searchParams = new URLSearchParams({ deliveryDate: params.deliveryDate });

  if (params.search.trim() !== "") {
    searchParams.set("search", params.search.trim());
  }

  if (params.limit !== undefined) {
    searchParams.set("limit", params.limit);
  }

  if (params.tenantId !== null) {
    searchParams.set("tenantId", params.tenantId);
  }

  return fetchJson(
    `${getApiBaseUrl()}/${BASE_PATH}/adultos-mayores-options?${searchParams.toString()}`,
    actaEntregaAdultoOptionsResponseSchema,
  );
}

export function createActaEntregaBatch(
  request: CreateActaEntregaBatchRequest,
): Promise<CreateActaEntregaBatchResponse> {
  return fetchJson(`${getApiBaseUrl()}/${BASE_PATH}`, createActaEntregaBatchResponseSchema, {
    method: "POST",
    body: request,
  });
}

export function getActaEntrega(recordId: string): Promise<ActaEntregaDetail> {
  return fetchJson(`${getApiBaseUrl()}/${BASE_PATH}/${recordId}`, actaEntregaDetailSchema);
}

export function updateActaEntrega(
  recordId: string,
  request: UpdateActaEntregaRequest,
): Promise<ActaEntregaDetail> {
  return fetchJson(`${getApiBaseUrl()}/${BASE_PATH}/${recordId}`, actaEntregaDetailSchema, {
    method: "PATCH",
    body: request,
  });
}

export function deleteActaEntrega(recordId: string): Promise<DeleteActaEntregaResponse> {
  return fetchJson(`${getApiBaseUrl()}/${BASE_PATH}/${recordId}`, deleteActaEntregaResponseSchema, {
    method: "DELETE",
  });
}

export function deleteActasEntrega(
  request: DeleteActaEntregaRecordsRequest,
): Promise<DeleteActaEntregaRecordsResponse> {
  return fetchJson(`${getApiBaseUrl()}/${BASE_PATH}/bulk`, deleteActaEntregaRecordsResponseSchema, {
    method: "DELETE",
    body: request,
  });
}
