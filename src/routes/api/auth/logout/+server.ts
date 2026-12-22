import { redirect } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { invalidateUserCache } from "../../../../hooks.server";

export const POST: RequestHandler = async ({ cookies }) => {
  const raw = cookies.get("pb_auth");
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.token === "string") {
        invalidateUserCache(parsed.token);
      }
    } catch {
      // Ignore malformed cookie
    }
  }
  cookies.delete("pb_auth", { path: "/" });
  throw redirect(303, "/login");
};
