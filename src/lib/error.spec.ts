import { describe, expect, it } from "vitest";
import { extractErrorInfo, extractErrorMessage } from "./error";

describe("extractErrorInfo", () => {
  it("extracts standard { error: { code, message, requestId, details } } payload", () => {
    const info = extractErrorInfo({
      error: {
        code: "BOOKING_CONFLICT",
        message: "ช่วงเวลานี้ถูกจองแล้ว",
        requestId: "req_abc123",
        details: { field: "time" },
      },
    });
    expect(info).toEqual({
      message: "ช่วงเวลานี้ถูกจองแล้ว",
      code: "BOOKING_CONFLICT",
      requestId: "req_abc123",
      details: { field: "time" },
    });
  });

  it("extracts legacy { error: string } and { message: string } payloads", () => {
    expect(extractErrorInfo({ error: "invalid payload" })).toEqual({
      message: "invalid payload",
      code: undefined,
      requestId: undefined,
      details: undefined,
    });
    expect(extractErrorInfo({ message: "Not found", code: "NOT_FOUND" })).toEqual({
      message: "Not found",
      code: "NOT_FOUND",
      requestId: undefined,
      details: undefined,
    });
  });

  it("never returns [object Object] for malformed payloads", () => {
    expect(extractErrorMessage({ error: {} }, "fallback")).toBe("fallback");
    expect(extractErrorMessage("[object Object]", "fallback")).toBe("fallback");
    expect(extractErrorMessage({ message: "[object Object]" }, "fallback")).toBe(
      "fallback",
    );
    expect(extractErrorMessage(null, "fallback")).toBe("fallback");
  });

  it("extracts Error instances", () => {
    const err = new Error("Connection lost");
    expect(extractErrorMessage(err, "fallback")).toBe("Connection lost");
  });
});
