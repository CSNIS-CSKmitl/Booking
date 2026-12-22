import { env } from "node:process";
import type { RequestHandler } from "@sveltejs/kit";
import { jsonErrorResponse } from "#lib/server/error";

export const trailingSlash = "ignore";

function normalizeSubPath(pathname: string): string | null {
  let decoded = pathname.replace(/^\/api\/db/, "") || "/";
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    return null;
  }
  if (decoded.includes("\0") || decoded.includes("\\")) return null;
  const segments = decoded.split("/");
  const normalized: string[] = [];
  for (const seg of segments) {
    if (!seg || seg === ".") continue;
    if (seg === "..") return null;
    normalized.push(seg);
  }
  return "/" + normalized.join("/");
}

function isAllowedDbPath(subPath: string, method: string): boolean {
  if (
    subPath === "/api/realtime" ||
    subPath === "/api/oauth2-redirect" ||
    subPath === "/api/collections/users/auth-methods" ||
    subPath === "/api/collections/users/auth-with-oauth2" ||
    subPath === "/api/collections/users/auth-refresh"
  ) {
    return true;
  }
  if (
    method === "GET" &&
    (/^\/api\/collections\/rooms\/records(?:\/[a-zA-Z0-9_-]+)?$/.test(subPath) ||
      /^\/api\/collections\/bookings\/records(?:\/[a-zA-Z0-9_-]+)?$/.test(subPath))
  ) {
    return true;
  }
  return false;
}

export const fallback: RequestHandler = async (event) => {
  const { request, fetch, cookies } = event;
  const pbUrl =
    env.POCKETBASE_URL ??
    env.PUBLIC_POCKETBASE_URL ??
    "http://192.168.15.14:8080";
  const url = new URL(request.url);

  const subPath = normalizeSubPath(url.pathname);
  if (!subPath || !isAllowedDbPath(subPath, request.method)) {
    return new Response(null, { status: 404 });
  }

  const targetUrl = `${pbUrl.replace(/\/+$/, "")}${subPath}${url.search}`;

  const headers = new Headers();
  for (const [key, value] of request.headers.entries()) {
    if (
      ![
        "host",
        "cookie",
        "accept-encoding",
        "content-length",
        "connection",
        "transfer-encoding",
      ].includes(key.toLowerCase())
    ) {
      headers.set(key, value);
    }
  }

  // Forward verified httpOnly session token only for allowed read-only room/booking queries
  if (
    request.method === "GET" &&
    !headers.has("authorization") &&
    (subPath.startsWith("/api/collections/rooms/") ||
      subPath.startsWith("/api/collections/bookings/"))
  ) {
    const rawCookie = cookies.get("pb_auth");
    if (rawCookie) {
      try {
        const parsed = JSON.parse(rawCookie);
        if (typeof parsed?.token === "string" && parsed.token) {
          headers.set("authorization", parsed.token);
        }
      } catch {
        // Ignore malformed cookie
      }
    }
  }

  try {
    const body =
      request.method !== "GET" && request.method !== "HEAD" && request.body
        ? request.body
        : undefined;

    const upstream = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      redirect: "manual",
      // @ts-ignore
      duplex: body ? "half" : undefined,
    });

    const responseHeaders = new Headers(upstream.headers);
    for (const key of [
      "content-encoding",
      "content-length",
      "connection",
      "transfer-encoding",
      "set-cookie",
    ]) {
      responseHeaders.delete(key);
    }

    const location = responseHeaders.get("location");
    if (location) {
      const cleanPb = pbUrl.replace(/\/+$/, "");
      if (location.startsWith(cleanPb)) {
        responseHeaders.set("location", location.replace(cleanPb, "/api/db"));
      } else if (location.startsWith("/") && !location.startsWith("/api/db")) {
        responseHeaders.set("location", `/api/db${location}`);
      }
    }

    const isHtml =
      responseHeaders.get("content-type")?.includes("text/html") ?? false;
    const responseBody = isHtml ? await upstream.arrayBuffer() : upstream.body;

    return new Response(responseBody, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (err) {
    return jsonErrorResponse({
      status: 502,
      code: "UPSTREAM_UNAVAILABLE",
      message: "ไม่สามารถเชื่อมต่อบริการฐานข้อมูลได้",
      event,
      cause: err,
    });
  }
};
