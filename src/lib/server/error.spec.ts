import { describe, expect, it, vi } from "vitest";
import {
  AppError,
  createHandleError,
  generateRequestId,
  jsonErrorResponse,
} from "./error";

describe("server error helpers", () => {
  it("generates req_ prefixed request IDs", () => {
    const id = generateRequestId();
    expect(id).toMatch(/^req_[a-f0-9]{16}$/);
  });

  it("builds standard JSON error response with x-request-id header", async () => {
    const res = jsonErrorResponse({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "ข้อมูลไม่ถูกต้อง",
      requestId: "req_test12345678",
      details: { field: "title" },
      log: false,
    });

    expect(res.status).toBe(400);
    expect(res.headers.get("x-request-id")).toBe("req_test12345678");
    const body = await res.json();
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "ข้อมูลไม่ถูกต้อง",
        requestId: "req_test12345678",
        details: { field: "title" },
      },
    });
  });

  it("handleError masks 5xx internals and preserves AppError code", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const handleError = createHandleError("booking");

    const event = {
      locals: { requestId: "req_handle1234" },
      request: new Request("http://localhost/book", { method: "GET" }),
      url: new URL("http://localhost/book"),
    } as any;

    const internalResult = handleError({
      error: new Error("DB password leaked"),
      event,
      status: 500,
      message: "Internal Error",
    });

    expect(internalResult).toEqual({
      message: "เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง",
      code: "INTERNAL_ERROR",
      requestId: "req_handle1234",
    });

    const appErrResult = handleError({
      error: new AppError(403, "FORBIDDEN", "ไม่มีสิทธิ์"),
      event,
      status: 403,
      message: "Forbidden",
    });

    expect(appErrResult).toEqual({
      message: "ไม่มีสิทธิ์",
      code: "FORBIDDEN",
      requestId: "req_handle1234",
    });

    spy.mockRestore();
  });
});
