import { isBookingAdmin } from "#lib/roles";
import { parseBookingTimestamp } from "#lib/utils/dashboard-helpers";
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import PocketBase from "pocketbase";
import { env } from "node:process";
import { writeAdminAction } from "#lib/server/audit-log";
import { formatPbError } from "#lib/server/pb-error";
import { jsonErrorResponse } from "#lib/server/error";

const PB_URL = env.POCKETBASE_URL ?? env.PUBLIC_POCKETBASE_URL ?? "";
const PB_ADMIN_EMAIL = env.PB_ADMIN_EMAIL || "";
const PB_ADMIN_PASSWORD = env.PB_ADMIN_PASSWORD || "";

export const PATCH: RequestHandler = async (event) => {
  const { params, request, locals } = event;
  if (!locals.user) {
    return jsonErrorResponse({
      status: 401,
      code: "UNAUTHORIZED",
      message: "กรุณาเข้าสู่ระบบก่อนทำการแก้ไข",
      event,
    });
  }

  const bookingId = params.bookingId;
  if (!bookingId) {
    return jsonErrorResponse({
      status: 400,
      code: "INVALID_BOOKING_ID",
      message: "รหัสรายการจอง (bookingId) ไม่ถูกต้อง",
      event,
    });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return jsonErrorResponse({
      status: 400,
      code: "INVALID_PAYLOAD",
      message: "ข้อมูลคำขอไม่ถูกต้อง (ต้องเป็น JSON object)",
      event,
    });
  }

  if (!PB_URL || !PB_ADMIN_EMAIL || !PB_ADMIN_PASSWORD) {
    return jsonErrorResponse({
      status: 500,
      code: "SERVER_CONFIG_ERROR",
      message: "ระบบยังไม่ได้ตั้งค่าฐานข้อมูล",
      event,
    });
  }

  const pb = new PocketBase(PB_URL);
  pb.autoCancellation(false);

  try {
    await pb.admins.authWithPassword(PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD);

    // 1. Fetch current booking details
    const booking = await pb.collection("bookings").getOne(bookingId);

    // 2. Validate permissions: must be superadmin or the original booker
    const isAdmin = isBookingAdmin(locals.user, PB_ADMIN_EMAIL);
    const isOwner =
      booking.booker_id === locals.user.id ||
      booking.bookerEmail === locals.user.email;
    if (!isAdmin && !isOwner) {
      return jsonErrorResponse({
        status: 403,
        code: "FORBIDDEN",
        message: "ไม่มีสิทธิ์แก้ไขรายการจองนี้",
        event,
      });
    }

    // 3. Perform updates
    const updates: Record<string, any> = {};
    if (body.action === "checkout") {
      if (booking.status !== "approved") {
        return jsonErrorResponse({
          status: 400,
          code: "INVALID_CHECKOUT_STATE",
          message: "สามารถคืนห้องได้เฉพาะรายการที่อนุมัติแล้วเท่านั้น",
          event,
        });
      }
      const now = Date.now();
      const startEpoch = parseBookingTimestamp(booking.start_time);
      const endEpoch = parseBookingTimestamp(booking.end_time);
      if (
        !Number.isFinite(startEpoch) ||
        !Number.isFinite(endEpoch) ||
        now < startEpoch ||
        now >= endEpoch
      ) {
        return jsonErrorResponse({
          status: 400,
          code: "INVALID_CHECKOUT_STATE",
          message: "สามารถคืนห้องได้เฉพาะช่วงเวลาที่กำลังใช้งานอยู่เท่านั้น",
          event,
        });
      }
      updates.end_time = new Date(now).toISOString();
    }

    if (body.title !== undefined) {
      const trimmedTitle = String(body.title).trim();
      if (!trimmedTitle) {
        return jsonErrorResponse({
          status: 400,
          code: "VALIDATION_ERROR",
          message: "กรุณากรอกหัวข้อการจอง",
          event,
        });
      }
      if (trimmedTitle.length > 200) {
        return jsonErrorResponse({
          status: 400,
          code: "VALIDATION_ERROR",
          message: "หัวข้อยาวเกิน 200 ตัวอักษร",
          event,
        });
      }
      updates.title = trimmedTitle;
    }
    if (body.detailLabel !== undefined) {
      const trimmedDetail = String(body.detailLabel).trim();
      if (trimmedDetail.length > 500) {
        return jsonErrorResponse({
          status: 400,
          code: "VALIDATION_ERROR",
          message: "รายละเอียดยาวเกิน 500 ตัวอักษร",
          event,
        });
      }
      updates.detailLabel = trimmedDetail;
    }

    if (body.bookerName !== undefined) {
      if (!isAdmin) {
        return jsonErrorResponse({
          status: 403,
          code: "FORBIDDEN",
          message: "เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถแก้ไขชื่อผู้จองได้",
          event,
        });
      }
      updates.bookerName = String(body.bookerName).trim();
    }

    if (Object.keys(updates).length === 0) {
      return jsonErrorResponse({
        status: 400,
        code: "VALIDATION_ERROR",
        message: "ไม่มีข้อมูลที่ต้องการแก้ไข",
        event,
      });
    }

    const updated = await pb
      .collection("bookings")
      .update(bookingId, { ...updates, updated_by: locals.user.id });
    return json({ success: true, booking: updated });
  } catch (err: any) {
    if (err?.status === 404) {
      return jsonErrorResponse({
        status: 404,
        code: "BOOKING_NOT_FOUND",
        message: "ไม่พบรายการจองนี้ในระบบ",
        event,
        cause: err,
      });
    }
    const status =
      typeof err?.status === "number" && err.status >= 400 && err.status < 500
        ? err.status
        : 500;
    return jsonErrorResponse({
      status,
      code: "BOOKING_UPDATE_FAILED",
      message:
        status < 500
          ? formatPbError(err, "ไม่สามารถแก้ไขข้อมูลการจองได้")
          : "ไม่สามารถแก้ไขข้อมูลการจองได้",
      event,
      cause: err,
    });
  } finally {
    pb.authStore.clear();
  }
};

export const DELETE: RequestHandler = async (event) => {
  const { params, locals } = event;
  if (!locals.user) {
    return jsonErrorResponse({
      status: 401,
      code: "UNAUTHORIZED",
      message: "กรุณาเข้าสู่ระบบก่อนทำการยกเลิก",
      event,
    });
  }

  const bookingId = params.bookingId;
  if (!bookingId) {
    return jsonErrorResponse({
      status: 400,
      code: "INVALID_BOOKING_ID",
      message: "รหัสรายการจอง (bookingId) ไม่ถูกต้อง",
      event,
    });
  }

  if (!PB_URL || !PB_ADMIN_EMAIL || !PB_ADMIN_PASSWORD) {
    return jsonErrorResponse({
      status: 500,
      code: "SERVER_CONFIG_ERROR",
      message: "ระบบยังไม่ได้ตั้งค่าฐานข้อมูล",
      event,
    });
  }

  const pb = new PocketBase(PB_URL);
  pb.autoCancellation(false);

  try {
    await pb.admins.authWithPassword(PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD);

    // 1. Fetch booking details
    const booking = await pb.collection("bookings").getOne(bookingId);

    // 2. Validate permissions: must be superadmin or the original booker
    const isAdmin = isBookingAdmin(locals.user, PB_ADMIN_EMAIL);
    const isOwner =
      booking.booker_id === locals.user.id ||
      booking.bookerEmail === locals.user.email;
    if (!isAdmin && !isOwner) {
      return jsonErrorResponse({
        status: 403,
        code: "FORBIDDEN",
        message: "ไม่มีสิทธิ์ยกเลิกรายการจองนี้",
        event,
      });
    }

    // 2.5 Disallow cancelling bookings that have already ended (including admins/head)
    const endEpoch = parseBookingTimestamp(booking.end_time);
    if (Number.isFinite(endEpoch) && endEpoch < Date.now()) {
      return jsonErrorResponse({
        status: 400,
        code: "BOOKING_ALREADY_ENDED",
        message: "ไม่สามารถยกเลิกการจองที่สิ้นสุดลงแล้วได้",
        event,
      });
    }

    // 3. Update status to 'cancelled' to release slot and retain history
    const updated = await pb
      .collection("bookings")
      .update(bookingId, { status: "cancelled", updated_by: locals.user.id });
    if (isAdmin) {
      await writeAdminAction({
        actorId: locals.user.id,
        action: "cancel",
        targetId: bookingId,
        targetLabel: booking.title ?? "",
        metadata: { via: "api" },
      });
    }
    return json({ success: true, booking: updated });
  } catch (err: any) {
    if (err?.status === 404) {
      return jsonErrorResponse({
        status: 404,
        code: "BOOKING_NOT_FOUND",
        message: "ไม่พบรายการจองนี้ในระบบ",
        event,
        cause: err,
      });
    }
    const status =
      typeof err?.status === "number" && err.status >= 400 && err.status < 500
        ? err.status
        : 500;
    return jsonErrorResponse({
      status,
      code: "BOOKING_CANCEL_FAILED",
      message:
        status < 500
          ? formatPbError(err, "ไม่สามารถยกเลิกการจองได้")
          : "ไม่สามารถยกเลิกการจองได้",
      event,
      cause: err,
    });
  } finally {
    pb.authStore.clear();
  }
};
