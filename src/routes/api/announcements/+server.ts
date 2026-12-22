import { json } from "@sveltejs/kit";
import { createHash } from "node:crypto";
import PocketBase from "pocketbase";
import { env } from "node:process";
import type { RequestHandler } from "./$types";
import { jsonErrorResponse } from "#lib/server/error";

const site = "utmqt5k92gmsodh"; // Booking relation ID in services
const siteSlug = "booking";
const pbUrl =
  env.POCKETBASE_URL ??
  env.PUBLIC_POCKETBASE_URL ??
  "http://192.168.15.14:8080";

let cachedAdminPb: PocketBase | null = null;
let cachedAdminAt = 0;
const ADMIN_TTL_MS = 5 * 60 * 1000;

async function client() {
  if (
    cachedAdminPb &&
    cachedAdminPb.authStore.isValid &&
    Date.now() - cachedAdminAt < ADMIN_TTL_MS
  ) {
    return cachedAdminPb;
  }
  const pb = new PocketBase(pbUrl);
  pb.autoCancellation(false);
  if (env.PB_ADMIN_EMAIL && env.PB_ADMIN_PASSWORD) {
    await pb.admins.authWithPassword(env.PB_ADMIN_EMAIL, env.PB_ADMIN_PASSWORD);
  }
  cachedAdminPb = pb;
  cachedAdminAt = Date.now();
  return pb;
}

const readRateLimit = new Map<string, { count: number; resetAt: number }>();
function checkReadRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = readRateLimit.get(key);
  if (!entry || now > entry.resetAt) {
    if (readRateLimit.size > 5000) {
      for (const [k, v] of readRateLimit) {
        if (now > v.resetAt) readRateLimit.delete(k);
      }
    }
    readRateLimit.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 30) return false;
  entry.count += 1;
  return true;
}

export const GET: RequestHandler = async (event) => {
  try {
    const pb = await client();
    const items = await pb
      .collection("announcements")
      .getFullList({
        filter: 'status = "published"',
        sort: "-updated",
        fields:
          "id,title,body,priority,revision,link_label,link_url,source_url,start_at,end_at,targets",
      });
    return json(
      {
        items: items.filter(
          (x: any) =>
            !x.targets?.length ||
            x.targets.includes("all") ||
            x.targets.includes(siteSlug) ||
            x.targets.includes(site),
        ),
        configured: true,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    cachedAdminPb = null;
    return jsonErrorResponse({
      status: 503,
      code: "ANNOUNCEMENTS_UNAVAILABLE",
      message: "ไม่สามารถโหลดประกาศได้ในขณะนี้",
      event,
      cause: err,
    });
  }
};
export const POST: RequestHandler = async (event) => {
  const ip = event.getClientAddress();
  if (!checkReadRateLimit(event.locals.user?.id || ip)) {
    return json({ ok: false, recorded: false }, { status: 429 });
  }
  try {
    const p = await event.request.json().catch(() => null);
    if (!p || typeof p !== "object") {
      return jsonErrorResponse({
        status: 400,
        code: "INVALID_PAYLOAD",
        message: "ข้อมูลคำขอไม่ถูกต้อง",
        event,
      });
    }
    const announcement = String(p.announcement || p.id || "").trim();
    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(announcement)) {
      return jsonErrorResponse({
        status: 400,
        code: "INVALID_ANNOUNCEMENT_ID",
        message: "รหัสประกาศไม่ถูกต้อง",
        event,
      });
    }
    const user = event.locals.user?.id;
    const viewer_hash = createHash("sha256")
      .update(
        `${user || ip}:${event.request.headers.get("user-agent") || "unknown"}`,
      )
      .digest("hex");
    const pb = await client();
    await pb
      .collection("announcement_reads")
      .create({
        announcement,
        revision: String(p.revision || "default").slice(0, 100),
        site,
        ...(user ? { user } : {}),
        viewer_hash,
      });
    return json({ ok: true, recorded: true });
  } catch (err) {
    cachedAdminPb = null;
    return jsonErrorResponse({
      status: 500,
      code: "ANNOUNCEMENT_READ_FAILED",
      message: "ไม่สามารถบันทึกการรับทราบประกาศได้",
      event,
      cause: err,
    });
  }
};
