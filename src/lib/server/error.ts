import { randomUUID } from "node:crypto";
import { isHttpError, json } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import type { HandleServerError } from "@sveltejs/kit/hooks";

export const DEFAULT_SERVICE_NAME = "booking";

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: unknown;
  };
}

export interface LogErrorContext {
  requestId?: string;
  method?: string;
  path?: string;
  status?: number;
  code?: string;
  userId?: string | null;
  message?: string;
}

export interface JsonErrorOptions {
  status: number;
  code: string;
  message: string;
  requestId?: string;
  details?: unknown;
  headers?: HeadersInit;
  cause?: unknown;
  event?: Pick<RequestEvent, "locals" | "request" | "url">;
  service?: string;
  log?: boolean;
}

/**
 * Application-level error carrying HTTP status, machine-readable code, and safe exposure flag.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly expose: boolean;

  constructor(
    status: number,
    code: string,
    message: string,
    options?: {
      details?: unknown;
      expose?: boolean;
      cause?: unknown;
    },
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = options?.details;
    this.expose = options?.expose ?? status < 500;
  }
}

/**
 * Generates a compact, URL-safe request identifier prefixed with `req_`.
 */
export function generateRequestId(): string {
  return `req_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

/**
 * Maps an HTTP status code to a fallback machine-readable error code.
 */
export function httpStatusToCode(status: number): string {
  switch (status) {
    case 400:
      return "BAD_REQUEST";
    case 401:
      return "UNAUTHORIZED";
    case 403:
      return "FORBIDDEN";
    case 404:
      return "NOT_FOUND";
    case 405:
      return "METHOD_NOT_ALLOWED";
    case 409:
      return "CONFLICT";
    case 422:
      return "UNPROCESSABLE_ENTITY";
    case 429:
      return "RATE_LIMITED";
    case 502:
      return "BAD_GATEWAY";
    case 503:
      return "SERVICE_UNAVAILABLE";
    default:
      return status >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR";
  }
}

function serializeCause(err: unknown): Record<string, unknown> | string | undefined {
  if (err === undefined || err === null) return undefined;
  if (err instanceof Error) {
    return {
      name: err.name,
      message: err.message,
      ...(err.stack ? { stack: err.stack } : {}),
      ...(err.cause !== undefined ? { cause: serializeCause(err.cause) } : {}),
    };
  }
  if (typeof err === "object") {
    const anyErr = err as Record<string, unknown>;
    return {
      ...(typeof anyErr.status === "number" ? { status: anyErr.status } : {}),
      ...(typeof anyErr.message === "string" ? { message: anyErr.message } : {}),
      ...(anyErr.data !== undefined ? { data: anyErr.data } : {}),
    };
  }
  return String(err);
}

/**
 * Logs structured server errors with requestId and diagnostic context without exposing secrets to clients.
 */
export function logError(
  service: string,
  context: LogErrorContext,
  error?: unknown,
): void {
  const status = context.status ?? 500;
  const entry = {
    level: status >= 500 ? "error" : "warn",
    service,
    timestamp: new Date().toISOString(),
    requestId: context.requestId ?? "unknown",
    status,
    code: context.code ?? httpStatusToCode(status),
    method: context.method,
    path: context.path,
    userId: context.userId ?? undefined,
    message: context.message,
    ...(error !== undefined ? { error: serializeCause(error) } : {}),
  };

  if (status >= 500) {
    console.error(`[${service}]`, JSON.stringify(entry));
  } else {
    console.warn(`[${service}]`, JSON.stringify(entry));
  }
}

/**
 * Builds a standardized JSON error Response with `x-request-id` header.
 */
export function jsonErrorResponse(options: JsonErrorOptions): Response {
  const service = options.service ?? DEFAULT_SERVICE_NAME;
  const requestId =
    options.requestId ??
    options.event?.locals?.requestId ??
    generateRequestId();

  if (options.event?.locals && !options.event.locals.requestId) {
    options.event.locals.requestId = requestId;
  }

  const shouldLog =
    options.log ?? (options.status >= 500 || options.cause !== undefined);

  if (shouldLog) {
    logError(
      service,
      {
        requestId,
        method: options.event?.request?.method,
        path: options.event?.url?.pathname,
        status: options.status,
        code: options.code,
        userId: options.event?.locals?.user?.id ?? null,
        message: options.message,
      },
      options.cause,
    );
  }

  const headers = new Headers(options.headers);
  headers.set("x-request-id", requestId);
  if (!headers.has("cache-control")) {
    headers.set("cache-control", "no-store");
  }

  const payload: ApiErrorBody = {
    error: {
      code: options.code,
      message: options.message,
      requestId,
      ...(options.details !== undefined ? { details: options.details } : {}),
    },
  };

  return json(payload, {
    status: options.status,
    headers,
  });
}

/**
 * Creates a SvelteKit `handleError` hook that logs unexpected errors and returns safe `App.Error` metadata.
 */
export function createHandleError(service: string = DEFAULT_SERVICE_NAME): HandleServerError {
  return ({ error, event, kind }) => {
    const requestId =
      event.locals.requestId ??
      event.request.headers.get("x-request-id") ??
      generateRequestId();
    event.locals.requestId = requestId;

    const status =
      error instanceof AppError
        ? error.status
        : isHttpError(error)
          ? error.status
          : kind === "framework" || kind === "validation"
            ? error.status
            : typeof (error as { status?: unknown })?.status === "number"
              ? Number((error as { status: number }).status)
              : 500;
    const message =
      kind === "framework" || kind === "validation" || kind === "app"
        ? error.message
        : error instanceof Error
          ? error.message
          : "";

    let code = httpStatusToCode(status);
    let userMessage =
      status >= 500
        ? "เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง"
        : message || "ไม่สามารถดำเนินการตามคำขอได้";

    if (error instanceof AppError) {
      code = error.code;
      userMessage = error.expose
        ? error.message
        : "เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง";
    } else if (isHttpError(error)) {
      const body = error.body as unknown as Record<string, unknown> | undefined;
      if (body && typeof body.code === "string" && body.code.trim()) {
        code = body.code.trim();
      }
      if (body && typeof body.message === "string" && body.message.trim()) {
        userMessage = body.message.trim();
      }
    } else if (status === 404) {
      code = "NOT_FOUND";
      userMessage = "ไม่พบหน้าที่คุณต้องการ";
    }

    logError(
      service,
      {
        requestId,
        method: event.request.method,
        path: event.url.pathname,
        status,
        code,
        userId: event.locals.user?.id ?? null,
        message: userMessage,
      },
      error,
    );

    return {
      message: userMessage,
      code,
      requestId,
    };
  };
}
