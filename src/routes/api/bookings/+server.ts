import { isBookingAdmin, getUserRoles, formatDisplayRole, isStudentRole, getAdvisorFieldMode, canBookOnBehalf } from "#lib/roles";
import {
  resolveBookingRecipients,
  sendBookingNotificationEmail,
} from "#lib/server/notification";
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import PocketBase from "pocketbase";
import { env } from "node:process";
import { writeAdminAction } from "#lib/server/audit-log";
import { formatPbError } from "#lib/server/pb-error";
import { jsonErrorResponse } from "#lib/server/error";

const PB_URL = env.POCKETBASE_URL ?? env.PUBLIC_POCKETBASE_URL ?? "";
// ✅ เปลี่ยนมาดึงรหัสผ่านแอดมินตรงเพื่อไขระบบ Admin ตัวเก่าแทนเหรียญ Token ดิบ
const PB_ADMIN_EMAIL = env.PB_ADMIN_EMAIL || "";
const PB_ADMIN_PASSWORD = env.PB_ADMIN_PASSWORD || "";

// === Validation helpers ===
const SAFE_ID = /^[a-zA-Z0-9_-]{1,64}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const roomBookingLocks = new Map<string, Promise<void>>();

async function withRoomLock<T>(roomId: string, fn: () => Promise<T>): Promise<T> {
  const prev = roomBookingLocks.get(roomId) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => next);
  roomBookingLocks.set(roomId, chained);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (roomBookingLocks.get(roomId) === chained) {
      roomBookingLocks.delete(roomId);
    }
  }
}

function getTodayBangkok(): string {
  const now = new Date();
  const bangkok = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return bangkok.toISOString().slice(0, 10);
}

function isValidRoomId(s: string): boolean {
  return typeof s === "string" && SAFE_ID.test(s);
}
function isValidDate(s: string): boolean {
  return typeof s === "string" && DATE.test(s);
}
function isValidTime(s: string): boolean {
  return typeof s === "string" && TIME.test(s);
}

type CreateBookingBody = {
  roomId: string;
  date: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  title: string;
  notes?: string;
  advisorName?: string;
  advisorEmail?: string;
  isRecurring?: boolean;
  recurringUntil?: string; // YYYY-MM-DD
  recurringDays?: number[];
  customBookerName?: string;
};

function validateBody(
  b: any,
  user?: any,
): { ok: true; data: CreateBookingBody } | { ok: false; error: string } {
  if (!b || typeof b !== "object")
    return { ok: false, error: "ข้อมูลคำขอไม่ถูกต้อง (ต้องเป็น JSON object)" };
  const {
    roomId,
    date,
    startTime,
    endTime,
    title,
    notes,
    isRecurring,
    recurringUntil,
    recurringDays,
    customBookerName,
  } = b;
  const { advisorName, advisorEmail } = b;
  if (
    advisorEmail !== undefined &&
    (typeof advisorEmail !== "string" || advisorEmail.length > 100)
  ) {
    return { ok: false, error: "อีเมลอาจารย์ที่ปรึกษาไม่ถูกต้อง" };
  }
  const advisorMode = getAdvisorFieldMode(user);
  if (advisorMode === "strict_select") {
    if (!advisorName || typeof advisorName !== "string" || !advisorName.trim()) {
      return { ok: false, error: "กรุณาเลือกอาจารย์ที่ปรึกษา" };
    }
  }
  if (advisorName && typeof advisorName === "string" && advisorName.length > 100) {
    return {
      ok: false,
      error: "ชื่ออาจารย์ที่ปรึกษาต้องเป็นข้อความไม่เกิน 100 ตัวอักษร",
    };
  }

  if (!isValidRoomId(roomId))
    return { ok: false, error: "รหัสห้อง (roomId) ไม่ถูกต้อง" };
  if (!isValidDate(date))
    return { ok: false, error: "รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)" };
  if (date < getTodayBangkok()) {
    return { ok: false, error: "ไม่สามารถจองวันที่ในอดีตได้" };
  }
  if (!isValidTime(startTime) || !isValidTime(endTime)) {
    return { ok: false, error: "รูปแบบเวลาไม่ถูกต้อง (ต้องเป็น HH:mm)" };
  }
  if (startTime >= endTime) {
    return { ok: false, error: "เวลาเริ่มต้องน้อยกว่าเวลาจบ" };
  }
  const endEpoch = Date.parse(`${date}T${endTime}:00+07:00`);
  if (Number.isFinite(endEpoch) && endEpoch <= Date.now()) {
    return { ok: false, error: "ไม่สามารถจองช่วงเวลาที่ผ่านไปแล้วได้" };
  }
  if (!title || typeof title !== "string" || !title.trim()) {
    return { ok: false, error: "กรุณากรอกหัวข้อการจอง" };
  }
  if (title.length > 200) {
    return { ok: false, error: "หัวข้อยาวเกิน 200 ตัวอักษร" };
  }
  if (
    notes !== undefined &&
    (typeof notes !== "string" || notes.length > 500)
  ) {
    return { ok: false, error: "รายละเอียดยาวเกิน 500 ตัวอักษร" };
  }
  if (
    customBookerName &&
    (typeof customBookerName !== "string" || customBookerName.length > 100)
  ) {
    return { ok: false, error: "ชื่อผู้จองยาวเกิน 100 ตัวอักษร" };
  }
  if (isRecurring) {
    if (!recurringUntil || !isValidDate(recurringUntil)) {
      return { ok: false, error: "กรุณาระบุวันที่สิ้นสุดการจองซ้ำให้ถูกต้อง" };
    }
    if (recurringUntil < date) {
      return {
        ok: false,
        error: "วันที่สิ้นสุดการจองซ้ำต้องอยู่หลังวันที่เริ่มต้น",
      };
    }
    if (recurringDays !== undefined) {
      if (!Array.isArray(recurringDays) || recurringDays.length === 0) {
        return { ok: false, error: "กรุณาระบุวันในสัปดาห์ที่ต้องการจองซ้ำ" };
      }
      for (const d of recurringDays) {
        if (typeof d !== "number" || d < 0 || d > 6) {
          return { ok: false, error: "วันในสัปดาห์ไม่ถูกต้อง" };
        }
      }
    }
  }

  return {
    ok: true,
    data: {
      roomId,
      date,
      startTime,
      endTime,
      title: title.trim(),
      notes: typeof notes === "string" ? notes.trim() : "",
      advisorName: advisorName?.trim() || "",
      advisorEmail: advisorEmail?.trim() || "",
      isRecurring: !!isRecurring,
      recurringUntil: recurringUntil || "",
      recurringDays: Array.isArray(recurringDays) ? recurringDays : [],
      customBookerName: customBookerName ? customBookerName.trim() : undefined,
    },
  };
}

export const POST: RequestHandler = async (event) => {
  const { request, locals } = event;

  if (!PB_URL) {
    return jsonErrorResponse({
      status: 500,
      code: "SERVER_CONFIG_ERROR",
      message: "ระบบยังไม่ได้ตั้งค่าฐานข้อมูล",
      event,
    });
  }

  // 🔒 ระบบดักสิทธิ์ขั้นต้น: ต้องผ่านด่านการล็อกอินของสถาบันมาก่อนเสมอ
  if (!locals.user) {
    return jsonErrorResponse({
      status: 401,
      code: "UNAUTHORIZED",
      message: "กรุณาเข้าสู่ระบบก่อนทำการจอง",
      event,
    });
  }

  // แกะตรวจสอบฟอร์มข้อมูลที่ยิงมาหน้าเบราว์เซอร์
  const body = await request.json().catch(() => null);
  const result = validateBody(body, locals.user);
  if (!result.ok) {
    return jsonErrorResponse({
      status: 400,
      code: "VALIDATION_ERROR",
      message: result.error,
      event,
    });
  }
  const data = result.data;

  // ตรวจสอบสิทธิ์ Superadmin
  const isAdmin = isBookingAdmin(locals.user, PB_ADMIN_EMAIL);
  if (data.isRecurring && !isAdmin) {
    return jsonErrorResponse({
      status: 403,
      code: "FORBIDDEN",
      message: "คุณไม่มีสิทธิ์ทำรายการจองซ้ำรายสัปดาห์",
      event,
    });
  }

  // ✅ ปรับปรุงโครงสร้างเปิดอินสแตนซ์แยกเดี่ยว ป้องกันสายสัญญาณแชร์ชนกันใน RAM
  const pb = new PocketBase(PB_URL);
  pb.autoCancellation(false);

  try {
    try {
      // ✅ ยืนยันตัวตนแอดมินผ่าน admins เพื่อ bypass กฎการเขียน 'Admin only' ของ PocketBase
      await pb.admins.authWithPassword(PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD);
    } catch (adminErr) {
      return jsonErrorResponse({
        status: 500,
        code: "ADMIN_AUTH_FAILED",
        message: "ระบบภายในไม่สามารถเปิดสิทธิ์ผู้ดูแลเพื่อเขียนจองได้",
        event,
        cause: adminErr,
      });
    }

    // ตรวจหาห้องประชุม
    if (data.advisorName) {
      try {
        const collection = await pb.collections.getOne("bookings");
        const fields = collection.fields ?? collection.schema ?? [];
        if (
          !fields.some(
            (field: { name: string; type: string }) =>
              field.name === "advisorName" && field.type === "text",
          )
        ) {
          return jsonErrorResponse({
            status: 500,
            code: "SCHEMA_MISMATCH",
            message:
              "ฐานข้อมูลยังไม่มีฟิลด์ advisorName กรุณาอัปเดตโครงสร้างฐานข้อมูลก่อน",
            event,
          });
        }
      } catch (schemaErr) {
        return jsonErrorResponse({
          status: 500,
          code: "SCHEMA_CHECK_FAILED",
          message: "ไม่สามารถตรวจสอบโครงสร้างฐานข้อมูลการจองได้",
          event,
          cause: schemaErr,
        });
      }
    }
    try {
      await pb.collection("rooms").getOne(data.roomId);
    } catch (roomErr: any) {
      const status = roomErr?.status === 404 ? 404 : 400;
      return jsonErrorResponse({
        status,
        code: "ROOM_NOT_FOUND",
        message: "ไม่พบห้องนี้ในระบบ",
        event,
        cause: roomErr,
      });
    }

    // สร้างชุดวันที่การจอง
    const dates: string[] = [];
    if (data.isRecurring && data.recurringUntil) {
      const startMs = Date.parse(data.date);
      const untilMs = Date.parse(data.recurringUntil);
      if (Number.isNaN(startMs) || Number.isNaN(untilMs) || untilMs < startMs) {
        return jsonErrorResponse({
          status: 400,
          code: "INVALID_RECURRING_RANGE",
          message: "วันที่สิ้นสุดการจองซ้ำไม่ถูกต้อง",
          event,
        });
      }
      const maxWeeks = 24;
      const diffWeeks = (untilMs - startMs) / (1000 * 60 * 60 * 24 * 7);
      if (diffWeeks > maxWeeks) {
        return jsonErrorResponse({
          status: 400,
          code: "RECURRING_LIMIT_EXCEEDED",
          message: `ระบบอนุญาตให้จองซ้ำได้สูงสุดไม่เกิน ${maxWeeks} สปดาห์`.replace("สปดาห์", "สัปดาห์"),
          event,
        });
      }

      const targetDays =
        Array.isArray(data.recurringDays) && data.recurringDays.length > 0
          ? data.recurringDays
          : [new Date(`${data.date}T00:00:00`).getDay()];

      const current = new Date(`${data.date}T00:00:00`);
      const end = new Date(`${data.recurringUntil}T00:00:00`);
      while (current <= end) {
        const dayOfWeek = current.getDay();
        if (targetDays.includes(dayOfWeek)) {
          const yyyy = current.getFullYear();
          const mm = String(current.getMonth() + 1).padStart(2, "0");
          const dd = String(current.getDate()).padStart(2, "0");
          dates.push(`${yyyy}-${mm}-${dd}`);
        }
        current.setDate(current.getDate() + 1);
      }

      if (dates.length === 0) {
        return jsonErrorResponse({
          status: 400,
          code: "NO_MATCHING_RECURRING_DATES",
          message: "ไม่มีวันที่ตรงกับเงื่อนไขการจองซ้ำในช่วงเวลาที่กำหนด",
          event,
        });
      }
    } else {
      dates.push(data.date);
    }

    // ตรวจสอบการทับซ้อน + สร้างรายการจองภายใน per-room mutex เพื่อกัน race condition
    const createdBookings: any[] = [];
    const lockedResult = await withRoomLock(data.roomId, async () => {
      const filter = pb.filter(
        'field = {:roomId} && date >= {:startDate} && date <= {:endDate} && status != "cancelled"',
        {
          roomId: data.roomId,
          startDate: dates[0],
          endDate: dates[dates.length - 1],
        },
      );
      let existingBookings;
      try {
        existingBookings = await pb.collection("bookings").getFullList({
          filter,
          sort: "start_time",
        });
      } catch (err) {
        return jsonErrorResponse({
          status: 500,
          code: "BOOKING_CONFLICT_CHECK_FAILED",
          message: "ไม่สามารถตรวจสอบการทับซ้อนเวลาได้",
          event,
          cause: err,
        });
      }

      // ตรวจหาความขัดแย้ง (Overlap check)
      const conflicts: string[] = [];
      for (const date of dates) {
        const startISO = `${date}T${data.startTime}:00+07:00`;
        const endISO = `${date}T${data.endTime}:00+07:00`;
        const startMs = Date.parse(startISO);
        const endMs = Date.parse(endISO);

        const dayBookings = existingBookings.filter((b) => b.date === date);
        for (const b of dayBookings) {
          const bsMs = Date.parse(String(b.start_time).replace(" ", "T"));
          const beMs = Date.parse(String(b.end_time).replace(" ", "T"));
          if (Number.isNaN(bsMs) || Number.isNaN(beMs)) continue;
          if (startMs < beMs && endMs > bsMs) {
            const formattedDate = new Date(`${date}T00:00:00`).toLocaleDateString(
              "th-TH",
              {
                year: "numeric",
                month: "short",
                day: "numeric",
              },
            );
            conflicts.push(`${formattedDate} (ชนการจอง "${b.title}")`);
          }
        }
      }

      if (conflicts.length > 0) {
        const showLimit = 3;
        const listText = conflicts.slice(0, showLimit).join(", ");
        const suffix =
          conflicts.length > showLimit
            ? ` และวันอื่น ๆ อีก ${conflicts.length - showLimit} รายการ`
            : "";
        return jsonErrorResponse({
          status: 409,
          code: "BOOKING_CONFLICT",
          message: `ไม่สามารถจองได้เนื่องจากเวลาทับซ้อนในวันที่: ${listText}${suffix}`,
          event,
        });
      }

      let bookerName = locals.user!.name || locals.user!.email;
      if (canBookOnBehalf(locals.user, PB_ADMIN_EMAIL) && data.customBookerName) {
        bookerName = data.customBookerName;
      }
      const bookerEmail = locals.user!.email;

      try {
        for (const date of dates) {
          const startISO = `${date}T${data.startTime}:00+07:00`;
          const endISO = `${date}T${data.endTime}:00+07:00`;

          const b = await pb.collection("bookings").create({
            created_by: locals.user!.id,
            updated_by: locals.user!.id,
            approved_by: locals.user!.id,
            approved_at: new Date().toISOString(),
            field: data.roomId,
            date: date,
            start_time: startISO,
            end_time: endISO,
            title: data.title,
            bookerName,
            bookerEmail,
            booker_id: locals.user!.id,
            advisorName: data.advisorName || "",
            detailLabel: data.notes || "",
            status: "approved",
          });
          createdBookings.push(b);
        }
        return null;
      } catch (err: any) {
        for (const cb of createdBookings) {
          try {
            await pb.collection("bookings").delete(cb.id);
          } catch (delErr) {
            console.error(`Rollback delete failed for ${cb.id}:`, delErr);
          }
        }
        const status =
          typeof err?.status === "number" && err.status >= 400 && err.status < 500
            ? err.status
            : 500;
        const detailMsg =
          status < 500
            ? formatPbError(err, "สร้างรายการจองไม่สำเร็จ")
            : "สร้างรายการจองไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
        return jsonErrorResponse({
          status,
          code: "BOOKING_CREATE_FAILED",
          message: detailMsg,
          event,
          cause: err,
        });
      }
    });

    if (lockedResult) {
      return lockedResult;
    }

    let bookerName = locals.user.name || locals.user.email;
    if (canBookOnBehalf(locals.user, PB_ADMIN_EMAIL) && data.customBookerName) {
      bookerName = data.customBookerName;
    }

    try {
      for (const b of createdBookings) {
        await writeAdminAction({
          actorId: locals.user.id,
          action: "approve",
          targetId: b.id,
          targetLabel: data.title,
          metadata: { auto: true, date: b.date },
        });
      }

      // Notification routing & email sending
      try {
        let roomName = data.roomId;
        try {
          const roomRecord = await pb.collection("rooms").getOne(data.roomId);
          roomName = roomRecord.name || roomRecord.title || data.roomId;
        } catch (roomLookupErr) {
          console.warn(
            "[Notification] Room lookup fallback to roomId:",
            roomLookupErr instanceof Error
              ? roomLookupErr.message
              : roomLookupErr,
          );
        }

        // Resolve advisor email strictly from verified PocketBase teacher records (never relay to arbitrary client-supplied emails)
        let resolvedAdvisorEmail = "";
        if (data.advisorName || data.advisorEmail) {
          try {
            const matchedTeachers = await pb.collection("users").getFullList({
              filter: data.advisorName
                ? pb.filter("name = {:name}", { name: data.advisorName })
                : pb.filter("email = {:email}", { email: data.advisorEmail }),
              expand: "user_type",
              requestKey: null,
            });
            const verifiedTeacher = matchedTeachers.find((u: any) => {
              const roles = getUserRoles(u);
              return (
                (roles.includes("teachers") || roles.includes("teacher")) &&
                typeof u.email === "string" &&
                u.email.includes("@")
              );
            });
            if (verifiedTeacher?.email) {
              resolvedAdvisorEmail = verifiedTeacher.email;
            }
          } catch (advisorLookupErr) {
            console.warn(
              "[Notification] Advisor email lookup failed:",
              advisorLookupErr instanceof Error
                ? advisorLookupErr.message
                : advisorLookupErr,
            );
          }
        }

        const recipients = await resolveBookingRecipients(
          pb,
          locals.user,
          resolvedAdvisorEmail,
        );
        const bookerRole = formatDisplayRole(locals.user);

        if (recipients.length > 0) {
          void sendBookingNotificationEmail(recipients, {
            roomName,
            date: data.date,
            startTime: data.startTime,
            endTime: data.endTime,
            title: data.title,
            notes: data.notes,
            bookerName,
            bookerEmail: locals.user.email,
            bookerRole,
            advisorName: data.advisorName,
            advisorEmail: resolvedAdvisorEmail,
            datesCount: dates.length,
          }).catch((e) =>
            console.error(
              "[Notification] sendBookingNotificationEmail error:",
              e,
            ),
          );
        }
      } catch (notifyErr) {
        console.error("[Notification] Error preparing notification:", notifyErr);
      }
    } catch (postCreateErr) {
      console.error("[Booking] Post-create audit error:", postCreateErr);
    }

    return json({
      success: true,
      booking: createdBookings[0],
      count: createdBookings.length,
    });
  } finally {
    // ✅ เคลียร์สิทธิ์ออกจากหน่วยความจำของคลาสเสมอเพื่อสุขอนามัยของระบบ
    pb.authStore.clear();
  }
};
