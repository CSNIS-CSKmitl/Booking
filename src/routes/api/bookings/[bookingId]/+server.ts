import { isBookingAdmin } from "$lib/roles";
import { parseBookingTimestamp } from "$lib/utils/dashboard-helpers";
import { json, error, isHttpError } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import PocketBase from "pocketbase";
import { env } from "$env/dynamic/private";
import { writeAdminAction } from "$lib/server/audit-log";
import { formatPbError } from "$lib/server/pb-error";

const PB_URL = env.POCKETBASE_URL ?? env.PUBLIC_POCKETBASE_URL ?? "";
const PB_ADMIN_EMAIL = env.PB_ADMIN_EMAIL || "";
const PB_ADMIN_PASSWORD = env.PB_ADMIN_PASSWORD || "";

export const PATCH: RequestHandler = async ({ params, request, locals }) => {
  if (!locals.user) throw error(401, "กรุณาเข้าสู่ระบบก่อนทำการแก้ไข");

  const bookingId = params.bookingId;
  if (!bookingId) throw error(400, "รหัสรายการจอง (bookingId) ไม่ถูกต้อง");

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object")
    throw error(400, "ข้อมูลคำขอไม่ถูกต้อง (ต้องเป็น JSON object)");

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
      throw error(403, "ไม่มีสิทธิ์แก้ไขรายการจองนี้");
    }

    // 3. Perform updates
    const updates: Record<string, any> = {};
    if (body.title !== undefined) {
      const trimmedTitle = String(body.title).trim();
      if (!trimmedTitle) throw error(400, "กรุณากรอกหัวข้อการจอง");
      if (trimmedTitle.length > 200)
        throw error(400, "หัวข้อยาวเกิน 200 ตัวอักษร");
      updates.title = trimmedTitle;
    }
    if (body.detailLabel !== undefined) {
      const trimmedDetail = String(body.detailLabel).trim();
      if (trimmedDetail.length > 500)
        throw error(400, "รายละเอียดยาวเกิน 500 ตัวอักษร");
      updates.detailLabel = trimmedDetail;
    }

    if (body.bookerName !== undefined) {
      if (!isAdmin)
        throw error(403, "เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถแก้ไขชื่อผู้จองได้");
      updates.bookerName = String(body.bookerName).trim();
    }

    if (Object.keys(updates).length === 0) {
      throw error(400, "ไม่มีข้อมูลที่ต้องการแก้ไข");
    }

    const updated = await pb
      .collection("bookings")
      .update(bookingId, { ...updates, updated_by: locals.user.id });
    return json({ success: true, booking: updated });
  } catch (err: any) {
    if (isHttpError(err)) throw err;
    console.error("PATCH Booking Error:", err);
    if (err?.status === 404) {
      throw error(404, "ไม่พบรายการจองนี้ในระบบ");
    }
    throw error(
      err.status || 500,
      formatPbError(err, "ไม่สามารถแก้ไขข้อมูลการจองได้"),
    );
  } finally {
    pb.authStore.clear();
  }
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
  if (!locals.user) throw error(401, "กรุณาเข้าสู่ระบบก่อนทำการยกเลิก");

  const bookingId = params.bookingId;
  if (!bookingId) throw error(400, "รหัสรายการจอง (bookingId) ไม่ถูกต้อง");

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
      throw error(403, "ไม่มีสิทธิ์ยกเลิกรายการจองนี้");
    }

    // 2.5 Disallow cancelling bookings that have already ended (including admins/head)
    const endEpoch = parseBookingTimestamp(booking.end_time);
    if (Number.isFinite(endEpoch) && endEpoch < Date.now()) {
      throw error(400, "ไม่สามารถยกเลิกการจองที่สิ้นสุดลงแล้วได้");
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
    if (isHttpError(err)) throw err;
    console.error("DELETE Booking Error:", err);
    if (err?.status === 404) {
      throw error(404, "ไม่พบรายการจองนี้ในระบบ");
    }
    throw error(
      err.status || 500,
      formatPbError(err, "ไม่สามารถยกเลิกการจองได้"),
    );
  } finally {
    pb.authStore.clear();
  }
};
