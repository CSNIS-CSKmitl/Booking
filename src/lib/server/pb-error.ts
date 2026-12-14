/**
 * Formats PocketBase ClientResponseError details (including per-field validation
 * errors under `err.data.data`) into a concise, readable message without leaking
 * internal stack traces.
 */
export function formatPbError(err: any, fallback: string): string {
  const fieldMap = err?.data?.data;
  if (fieldMap && typeof fieldMap === "object") {
    const details = Object.entries(fieldMap)
      .map(([field, info]: [string, any]) => {
        const msg =
          typeof info?.message === "string" && info.message
            ? info.message
            : "ข้อมูลไม่ถูกต้อง";
        return `${field}: ${msg}`;
      })
      .filter(Boolean);
    if (details.length > 0) {
      return `${fallback} (${details.join(", ")})`;
    }
  }
  const msg = typeof err?.message === "string" ? err.message.trim() : "";
  return msg ? `${fallback}: ${msg}` : fallback;
}
