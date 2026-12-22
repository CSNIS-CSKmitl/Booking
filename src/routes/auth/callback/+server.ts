import { json, redirect } from "@sveltejs/kit";
import {
  isAdminOrSuperadmin,
  syncMissingStaffNames,
} from "#lib/server/iam-staff-sync";
import type { RequestHandler } from "./$types";
import PocketBase from "pocketbase";
import { env } from "node:process";
import { dev } from "$app/env";
import { jsonErrorResponse } from "#lib/server/error";
import { ensureOidcUserAndRole } from "#lib/server/oidc-role";

export const POST: RequestHandler = async (event) => {
  const { request, cookies } = event;
  const payload = await request.json().catch(() => null);
  if (!payload?.token || !payload?.record?.id) {
    return jsonErrorResponse({
      status: 400,
      code: "INVALID_PAYLOAD",
      message: "ข้อมูลคำขอไม่ถูกต้อง",
      event,
    });
  }

  const pbUrl =
    env.POCKETBASE_URL ??
    env.PUBLIC_POCKETBASE_URL ??
    "http://192.168.15.14:8080";
  const pbVerify = new PocketBase(pbUrl);
  pbVerify.autoCancellation(false);
  pbVerify.authStore.save(payload.token, null);

  let record: any;
  try {
    const verified = await pbVerify
      .collection("users")
      .authRefresh({ expand: "user_type" });
    if (!verified?.record?.id || verified.record.id !== payload.record.id) {
      return jsonErrorResponse({
        status: 401,
        code: "INVALID_SESSION_TOKEN",
        message: "โทเค็นเซสชันไม่ถูกต้อง",
        event,
      });
    }
    record = verified.record;
  } catch (err) {
    return jsonErrorResponse({
      status: 401,
      code: "INVALID_SESSION_TOKEN",
      message: "โทเค็นเซสชันไม่ถูกต้องหรือหมดอายุ",
      event,
      cause: err,
    });
  } finally {
    pbVerify.authStore.clear();
  }

  record = await ensureOidcUserAndRole(pbUrl, record, payload.meta);

  const cookiePayload = {
    token: payload.token,
    model: record,
  };

  cookies.set("pb_auth", JSON.stringify(cookiePayload), {
    path: "/",
    secure: !dev,
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
  });

  if (isAdminOrSuperadmin(record)) {
    void syncMissingStaffNames();
  }

  return json({ ok: true });
};

export const GET: RequestHandler = async ({ url, cookies }) => {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expectedState = cookies.get("pb_oauth_state");
  const codeVerifier = cookies.get("pb_oauth_verifier") || "";
  const redirectUri =
    env.PUBLIC_KMITL_REDIRECT_URI ?? `${url.origin}/auth/callback`;

  if (!state || state !== expectedState) {
    throw redirect(
      302,
      "/login?error=" +
        encodeURIComponent(
          "การยืนยันรหัสความปลอดภัย (State) ล้มเหลว กรุณาลองใหม่อีกครั้ง",
        ),
    );
  }

  cookies.delete("pb_oauth_state", { path: "/" });
  cookies.delete("pb_oauth_verifier", { path: "/" });

  if (!code) {
    throw redirect(
      302,
      "/login?error=" +
        encodeURIComponent("ไม่ได้รับรหัสยืนยันตัวตนจาก KMITL กรุณาลองใหม่"),
    );
  }

  let next = "/book";
  try {
    const pbUrl =
      env.POCKETBASE_URL ??
      env.PUBLIC_POCKETBASE_URL ??
      "http://192.168.15.14:8080";
    const pb = new PocketBase(pbUrl);
    pb.autoCancellation(false);

    // Exchange code for token
    const authData = await pb
      .collection("users")
      .authWithOAuth2Code("oidc", code, codeVerifier, redirectUri);

    let record = await ensureOidcUserAndRole(pbUrl, authData.record, authData.meta, {
      trustRawUser: true,
    });

    const rawNext = cookies.get("pb_oauth_next") || "/book";
    next =
      rawNext.startsWith("/") &&
      !rawNext.startsWith("//") &&
      !rawNext.startsWith("/\\")
        ? rawNext
        : "/book";
    cookies.delete("pb_oauth_next", { path: "/" });

    const cookiePayload = {
      token: authData.token,
      model: record,
    };

    cookies.set("pb_auth", JSON.stringify(cookiePayload), {
      path: "/",
      secure: !dev,
      httpOnly: true,
      maxAge: 60 * 60 * 24 * 7,
      sameSite: "lax",
    });

    if (isAdminOrSuperadmin(record)) {
      void syncMissingStaffNames();
    }
  } catch (err) {
    console.error("[auth/callback] OAuth exchange failed:", err);
    const message = err instanceof Error ? err.message : "เข้าสู่ระบบล้มเหลว";
    throw redirect(302, "/login?error=" + encodeURIComponent(message));
  }

  throw redirect(302, next);
};
