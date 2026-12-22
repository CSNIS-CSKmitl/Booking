import { redirect, error, isRedirect, isHttpError } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import PocketBase from "pocketbase";
import { env } from "node:process";
import { dev } from "$app/env";
import { logError } from "#lib/server/error";

export const GET: RequestHandler = async ({ url, cookies, locals }) => {
  const pbUrl =
    env.POCKETBASE_URL ??
    env.PUBLIC_POCKETBASE_URL ??
    "http://192.168.15.14:8080";
  const pb = new PocketBase(pbUrl);
  pb.autoCancellation(false);

  try {
    const authMethods = await pb.collection("users").listAuthMethods();
    const oidcProvider = authMethods.oauth2?.providers?.find(
      (p) => p.name === "oidc",
    );
    if (!oidcProvider) {
      logError("booking", {
        requestId: locals.requestId,
        method: "GET",
        path: url.pathname,
        status: 500,
        code: "OIDC_NOT_CONFIGURED",
        message: "OIDC provider is not configured in PocketBase",
      });
      throw error(500, {
        message: "ระบบยังไม่ได้ตั้งค่าการเข้าสู่ระบบ OIDC",
        code: "OIDC_NOT_CONFIGURED",
        requestId: locals.requestId,
      });
    }

    const redirectUri =
      env.PUBLIC_KMITL_REDIRECT_URI ?? `${url.origin}/auth/callback`;

    // Store the state & codeVerifier in cookies for callback verification
    cookies.set("pb_oauth_state", oidcProvider.state, {
      path: "/",
      httpOnly: true,
      secure: !dev,
      maxAge: 300,
      sameSite: "lax",
    });
    cookies.set("pb_oauth_verifier", oidcProvider.codeVerifier, {
      path: "/",
      httpOnly: true,
      secure: !dev,
      maxAge: 300,
      sameSite: "lax",
    });

    // Keep track of where to redirect after successful login (safe relative path only)
    const rawNext = url.searchParams.get("redirect") || "/book";
    const next =
      rawNext.startsWith("/") &&
      !rawNext.startsWith("//") &&
      !rawNext.startsWith("/\\")
        ? rawNext
        : "/book";
    cookies.set("pb_oauth_next", next, {
      path: "/",
      httpOnly: true,
      secure: !dev,
      maxAge: 300,
      sameSite: "lax",
    });

    // Override redirect_uri in authUrl to our SvelteKit callback
    const targetUrl = new URL(oidcProvider.authURL);
    if (targetUrl.protocol !== "https:" && !(dev && targetUrl.protocol === "http:")) {
      throw new Error("Invalid OIDC provider URL protocol");
    }
    targetUrl.searchParams.set("redirect_uri", redirectUri);

    throw redirect(302, targetUrl.toString(), { external: [targetUrl.origin] });
  } catch (err) {
    if (isRedirect(err) || isHttpError(err)) {
      throw err;
    }
    logError(
      "booking",
      {
        requestId: locals.requestId,
        method: "GET",
        path: url.pathname,
        status: 500,
        code: "OIDC_INIT_FAILED",
        message: "Failed to initiate OIDC login flow",
      },
      err,
    );
    throw error(500, {
      message: "ไม่สามารถเริ่มต้นการเข้าสู่ระบบ KMITL ได้",
      code: "OIDC_INIT_FAILED",
      requestId: locals.requestId,
    });
  }
};
