import {
  type CreateActaEntregaBatchRequest,
  type DeleteActaEntregaRecordsRequest,
  type UpdateActaEntregaRequest,
} from "@cuidarte/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as actaEntregaApi from "../api/acta-entrega-api";

export const actaEntregaQueryKeys = {
  all: ["actas-entrega"] as const,
  list: (params: actaEntregaApi.ListActasEntregaParams) =>
    ["actas-entrega", "list", params] as const,
  detail: (recordId: string) => ["actas-entrega", "detail", recordId] as const,
  tenantOptions: () => ["actas-entrega", "tenant-options"] as const,
  categoriaOptions: (tenantId: string | null) =>
    ["actas-entrega", "categoria-options", tenantId] as const,
  adultoOptions: (params: actaEntregaApi.SearchActaEntregaAdultosParams) =>
    ["actas-entrega", "adultos-mayores-options", params] as const,
};

export function useActaEntregaListQuery(params: actaEntregaApi.ListActasEntregaParams) {
  return useQuery({
    queryKey: actaEntregaQueryKeys.list(params),
    queryFn: () => actaEntregaApi.listActasEntrega(params),
    retry: false,
  });
}

export function useActaEntregaTenantOptionsQuery(enabled: boolean) {
  return useQuery({
    queryKey: actaEntregaQueryKeys.tenantOptions(),
    queryFn: () => actaEntregaApi.listActaEntregaTenantOptions(),
    enabled,
    retry: false,
  });
}

export function useActaEntregaCategoriaOptionsQuery(tenantId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: actaEntregaQueryKeys.categoriaOptions(tenantId),
    queryFn: () => actaEntregaApi.listActaEntregaCategoriaOptions(tenantId),
    enabled,
    retry: false,
  });
}

export function useActaEntregaAdultosMayoresOptionsQuery(
  params: actaEntregaApi.SearchActaEntregaAdultosParams,
  enabled: boolean,
) {
  return useQuery({
    queryKey: actaEntregaQueryKeys.adultoOptions(params),
    queryFn: () => actaEntregaApi.searchActaEntregaAdultosMayoresOptions(params),
    enabled,
    retry: false,
  });
}

export function useActaEntregaRecordQuery(recordId: string) {
  return useQuery({
    queryKey: actaEntregaQueryKeys.detail(recordId),
    queryFn: () => actaEntregaApi.getActaEntrega(recordId),
    retry: false,
  });
}

export function useCreateActaEntregaBatchMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: CreateActaEntregaBatchRequest) =>
      actaEntregaApi.createActaEntregaBatch(request),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: actaEntregaQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["home"] }),
      ]);
    },
  });
}

export function useUpdateActaEntregaMutation(recordId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: UpdateActaEntregaRequest) =>
      actaEntregaApi.updateActaEntrega(recordId, request),
    onSuccess: async (detail) => {
      queryClient.setQueryData(actaEntregaQueryKeys.detail(recordId), detail);
      await queryClient.invalidateQueries({ queryKey: actaEntregaQueryKeys.all });
    },
  });
}

export function useDeleteActaEntregaMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (recordId: string) => actaEntregaApi.deleteActaEntrega(recordId),
    onSuccess: async (_response, recordId: string) => {
      queryClient.removeQueries({ queryKey: actaEntregaQueryKeys.detail(recordId) });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: actaEntregaQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["home"] }),
      ]);
    },
  });
}

export function useDeleteActasEntregaMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: DeleteActaEntregaRecordsRequest) =>
      actaEntregaApi.deleteActasEntrega(request),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: actaEntregaQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["home"] }),
      ]);
    },
  });
}
