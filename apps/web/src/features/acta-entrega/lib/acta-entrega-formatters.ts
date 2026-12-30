import { ApiError } from "@/shared/api/api-error";
import { getLocalDateInputValue } from "@/shared/lib/date-input";

export function getTodayDateInputValue(): string {
  return getLocalDateInputValue();
}

export function getCurrentMonthInputValue(): string {
  return getTodayDateInputValue().slice(0, 7);
}

export function resolveActaEntregaApiError(error: unknown): string | null {
  if (error === null || error === undefined) {
    return null;
  }

  if (error instanceof ApiError) {
    return error.message;
  }

  if (error instanceof Error) {
    return "No fue posible completar la solicitud.";
  }

  return null;
}
