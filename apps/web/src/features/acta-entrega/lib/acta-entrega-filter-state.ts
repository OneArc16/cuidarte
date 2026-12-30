export type ActaEntregaFilterState = {
  search: string;
  deliveryMonth: string;
  tenantId: string;
};

const STORAGE_KEY_PREFIX = "cuidarte:actas-entrega:filters:";

export function loadActaEntregaFilters(
  userId: string,
  fallback: ActaEntregaFilterState,
): ActaEntregaFilterState {
  try {
    const rawValue = window.sessionStorage.getItem(`${STORAGE_KEY_PREFIX}${userId}`);

    if (rawValue === null) {
      return fallback;
    }

    const parsedValue: unknown = JSON.parse(rawValue);

    if (typeof parsedValue !== "object" || parsedValue === null) {
      return fallback;
    }

    const record = parsedValue as Record<string, unknown>;

    return {
      search: typeof record.search === "string" ? record.search : fallback.search,
      deliveryMonth:
        record.deliveryMonth === "" ||
        (typeof record.deliveryMonth === "string" &&
          /^\d{4}-(0[1-9]|1[0-2])$/.test(record.deliveryMonth))
          ? record.deliveryMonth
          : fallback.deliveryMonth,
      tenantId:
        typeof record.tenantId === "string" &&
        (record.tenantId === "" ||
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            record.tenantId,
          ))
          ? record.tenantId
          : fallback.tenantId,
    };
  } catch {
    return fallback;
  }
}

export function saveActaEntregaFilters(userId: string, filters: ActaEntregaFilterState): void {
  try {
    window.sessionStorage.setItem(`${STORAGE_KEY_PREFIX}${userId}`, JSON.stringify(filters));
  } catch {
    // Filter persistence is optional and must not block the list.
  }
}
