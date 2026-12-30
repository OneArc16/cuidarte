export const ACTAS_ENTREGA_PATH = "/actas-entrega";
export const ACTAS_ENTREGA_NEW_PATH = `${ACTAS_ENTREGA_PATH}/new`;

const ACTAS_ENTREGA_EDIT_PATTERN = /^\/actas-entrega\/([^/]+)\/edit$/;

export function isActaEntregaPath(path: string): boolean {
  return path === ACTAS_ENTREGA_PATH || path.startsWith(`${ACTAS_ENTREGA_PATH}/`);
}

export function buildActaEntregaEditPath(recordId: string): string {
  return `${ACTAS_ENTREGA_PATH}/${recordId}/edit`;
}

export function getActaEntregaEditIdFromPath(path: string): string | null {
  const match = ACTAS_ENTREGA_EDIT_PATTERN.exec(path);

  return match?.[1] ?? null;
}
