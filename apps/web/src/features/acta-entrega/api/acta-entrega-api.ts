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
import { ApiError } from "@/shared/api/api-error";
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

function buildListSearchParams(params: ListActasEntregaParams): URLSearchParams {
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

  return searchParams;
}

export function listActasEntrega(params: ListActasEntregaParams): Promise<ActaEntregaListResponse> {
  const queryString = buildListSearchParams(params).toString();

  return fetchJson(
    `${getApiBaseUrl()}/${BASE_PATH}${queryString === "" ? "" : `?${queryString}`}`,
    actaEntregaListResponseSchema,
  );
}

export type ActaEntregaZipDownload = {
  blob: Blob;
  filename: string;
};

const DEFAULT_EXPORT_FILENAME = "actas-entrega.zip";

/** Downloads the ZIP of actas matching the filters, keeping the server-provided filename. */
export async function downloadActasEntregaZip(
  params: ListActasEntregaParams & { adultoMayorId?: string | null },
): Promise<ActaEntregaZipDownload> {
  const searchParams = buildListSearchParams(params);

  if (params.adultoMayorId !== undefined && params.adultoMayorId !== null) {
    searchParams.set("adultoMayorId", params.adultoMayorId);
  }

  const queryString = searchParams.toString();
  const response = await fetch(
    `${getApiBaseUrl()}/${BASE_PATH}/export.zip${queryString === "" ? "" : `?${queryString}`}`,
    { credentials: "include", headers: { Accept: "application/zip, application/pdf" } },
  );

  if (!response.ok) {
    throw new ApiError(await resolveDownloadErrorMessage(response), response.status);
  }

  return {
    blob: await response.blob(),
    filename: parseContentDispositionFilename(response.headers.get("Content-Disposition")),
  };
}

export function parseContentDispositionFilename(header: string | null): string {
  if (header === null) {
    return DEFAULT_EXPORT_FILENAME;
  }

  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header)?.[1]?.trim();

  if (encoded !== undefined && encoded !== "") {
    try {
      return decodeURIComponent(encoded);
    } catch {
      // Fall back to the plain filename below.
    }
  }

  const filename = /filename="?([^";]+)"?/i.exec(header)?.[1]?.trim();

  return filename === undefined || filename === "" ? DEFAULT_EXPORT_FILENAME : filename;
}

async function resolveDownloadErrorMessage(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();

    if (typeof data === "object" && data !== null && "message" in data) {
      if (typeof data.message === "string") {
        return data.message;
      }

      if (Array.isArray(data.message)) {
        return data.message.join(" ");
      }
    }
  } catch {
    // Fall through to the generic message.
  }

  return "No fue posible descargar las actas de entrega.";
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
