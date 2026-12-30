import {
  type CreateActaEntregaCategoriaRequest,
  type UpdateActaEntregaCategoriaRequest,
  type UpdateActaEntregaCategoriaStatusRequest,
} from "@cuidarte/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as actaEntregaCategoriasApi from "../api/acta-entrega-categorias-api";

export const actaEntregaCategoriasQueryKeys = {
  all: () => ["acta-entrega-categorias"] as const,
  list: (params: { tenantId: string | null; includeInactive: boolean }) =>
    ["acta-entrega-categorias", params] as const,
};

export function useActaEntregaCategoriasQuery(
  params: { tenantId: string | null; includeInactive: boolean },
  enabled = true,
) {
  return useQuery({
    queryKey: actaEntregaCategoriasQueryKeys.list(params),
    queryFn: () => actaEntregaCategoriasApi.listActaEntregaCategorias(params),
    enabled,
    retry: false,
  });
}

function useInvalidateActaEntregaCategorias() {
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: actaEntregaCategoriasQueryKeys.all() }),
      queryClient.invalidateQueries({ queryKey: ["acta-entrega"] }),
    ]);
}

export function useCreateActaEntregaCategoriaMutation() {
  const invalidate = useInvalidateActaEntregaCategorias();

  return useMutation({
    mutationFn: (request: CreateActaEntregaCategoriaRequest) =>
      actaEntregaCategoriasApi.createActaEntregaCategoria(request),
    onSuccess: invalidate,
  });
}

export function useUpdateActaEntregaCategoriaMutation() {
  const invalidate = useInvalidateActaEntregaCategorias();

  return useMutation({
    mutationFn: (request: { id: string; payload: UpdateActaEntregaCategoriaRequest }) =>
      actaEntregaCategoriasApi.updateActaEntregaCategoria(request.id, request.payload),
    onSuccess: invalidate,
  });
}

export function useUpdateActaEntregaCategoriaStatusMutation() {
  const invalidate = useInvalidateActaEntregaCategorias();

  return useMutation({
    mutationFn: (request: { id: string; payload: UpdateActaEntregaCategoriaStatusRequest }) =>
      actaEntregaCategoriasApi.updateActaEntregaCategoriaStatus(request.id, request.payload),
    onSuccess: invalidate,
  });
}
