export interface ExtractedErrorInfo {
  message: string;
  code?: string;
  requestId?: string;
  details?: unknown;
}

const DEFAULT_FALLBACK_MESSAGE = "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง";

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed === "[object Object]") return undefined;
  return trimmed;
}

/**
 * Normalizes API, SvelteKit, and Error payloads into structured error metadata
 * without ever returning `[object Object]`.
 */
export function extractErrorInfo(
  payload: unknown,
  fallback: string = DEFAULT_FALLBACK_MESSAGE,
): ExtractedErrorInfo {
  const safeFallback = nonEmptyString(fallback) ?? DEFAULT_FALLBACK_MESSAGE;

  if (payload === null || payload === undefined) {
    return { message: safeFallback };
  }

  if (typeof payload === "string") {
    return { message: nonEmptyString(payload) ?? safeFallback };
  }

  if (payload instanceof Error) {
    const anyErr = payload as Error & {
      code?: unknown;
      requestId?: unknown;
      details?: unknown;
    };
    return {
      message: nonEmptyString(payload.message) ?? safeFallback,
      code: nonEmptyString(anyErr.code),
      requestId: nonEmptyString(anyErr.requestId),
      details: anyErr.details,
    };
  }

  if (typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    const topCode = nonEmptyString(obj.code);
    const topRequestId = nonEmptyString(obj.requestId);

    // Standard payload: { error: { code, message, requestId, details? } }
    if (obj.error && typeof obj.error === "object") {
      const errObj = obj.error as Record<string, unknown>;
      return {
        message:
          nonEmptyString(errObj.message) ??
          nonEmptyString(obj.message) ??
          safeFallback,
        code: nonEmptyString(errObj.code) ?? topCode,
        requestId: nonEmptyString(errObj.requestId) ?? topRequestId,
        details: errObj.details ?? obj.details,
      };
    }

    // Legacy string error: { error: "invalid payload" }
    if (typeof obj.error === "string") {
      return {
        message: nonEmptyString(obj.error) ?? safeFallback,
        code: topCode,
        requestId: topRequestId,
        details: obj.details,
      };
    }

    // Legacy SvelteKit / PocketBase / generic message payload: { message: "..." }
    const msg = nonEmptyString(obj.message) ?? nonEmptyString(obj.detail);
    if (msg) {
      return {
        message: msg,
        code: topCode,
        requestId: topRequestId,
        details: obj.details,
      };
    }

    return {
      message: safeFallback,
      code: topCode,
      requestId: topRequestId,
      details: obj.details,
    };
  }

  return { message: safeFallback };
}

/**
 * Extracts a safe user-facing error message from an API response payload or Error object.
 */
export function extractErrorMessage(
  payload: unknown,
  fallback: string = DEFAULT_FALLBACK_MESSAGE,
): string {
  return extractErrorInfo(payload, fallback).message;
}
