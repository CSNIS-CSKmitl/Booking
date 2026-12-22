import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import PocketBase from "pocketbase";
import { env } from "node:process";
import { getUserRoles } from "#lib/roles";
import { jsonErrorResponse } from "#lib/server/error";

export const GET: RequestHandler = async (event) => {
  if (!event.locals.user) {
    return jsonErrorResponse({
      status: 401,
      code: "UNAUTHORIZED",
      message: "กรุณาเข้าสู่ระบบก่อนใช้งาน",
      event,
    });
  }
  if (event.locals.user.hasInvalidRole) {
    return jsonErrorResponse({
      status: 403,
      code: "INVALID_ROLE_CONFIGURATION",
      message: "Role ของบัญชีไม่ถูกต้อง",
      event,
    });
  }

  const pbUrl =
    env.POCKETBASE_URL ??
    env.PUBLIC_POCKETBASE_URL ??
    "http://192.168.15.14:8080";
  const pb = new PocketBase(pbUrl);
  pb.autoCancellation(false);

  try {
    if (env.PB_ADMIN_EMAIL && env.PB_ADMIN_PASSWORD) {
      await pb.admins.authWithPassword(
        env.PB_ADMIN_EMAIL,
        env.PB_ADMIN_PASSWORD,
      );
    }
    const records = await pb.collection("users").getFullList({
      sort: "name",
      expand: "user_type",
      requestKey: null,
    });
    const teachers = records
      .filter((u: any) => {
        const roles = getUserRoles(u);
        return roles.includes("teachers") || roles.includes("teacher");
      })
      .map((u: any) => ({
        id: u.id,
        name: u.name || u.username || u.email,
        email: u.email || "",
      }));

    return json(teachers);
  } catch (err: any) {
    return jsonErrorResponse({
      status: 500,
      code: "TEACHERS_FETCH_FAILED",
      message: "ไม่สามารถโหลดรายชื่ออาจารย์ได้ในขณะนี้",
      event,
      cause: err,
    });
  } finally {
    pb.authStore.clear();
  }
};
