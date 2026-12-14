import { json } from "@sveltejs/kit";
import { createHash } from "node:crypto";
import PocketBase from "pocketbase";
import { env } from "$env/dynamic/private";
import type { RequestHandler } from "./$types";
import { jsonErrorResponse } from "$lib/server/error";

const site = "utmqt5k92gmsodh"; // Booking relation ID in services
const siteSlug = "booking";
const pbUrl =
  env.POCKETBASE_URL ??
  env.PUBLIC_POCKETBASE_URL ??
  "http://192.168.15.14:8080";
async function client() {
  const pb = new PocketBase(pbUrl);
  pb.autoCancellation(false);
  if (env.PB_ADMIN_EMAIL && env.PB_ADMIN_PASSWORD)
    await pb.admins.authWithPassword(env.PB_ADMIN_EMAIL, env.PB_ADMIN_PASSWORD);
  return pb;
}
export const GET: RequestHandler = async (event) => {
  let pb: PocketBase | null = null;
  try {
    pb = await client();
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
    return jsonErrorResponse({
      status: 503,
      code: "ANNOUNCEMENTS_UNAVAILABLE",
      message: "ไม่สามารถโหลดประกาศได้ในขณะนี้",
      event,
      cause: err,
    });
  } finally {
    pb?.authStore.clear();
  }
};
export const POST: RequestHandler = async (event) => {
  let pb: PocketBase | null = null;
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
    const ip = event.getClientAddress();
    const viewer_hash = createHash("sha256")
      .update(
        `${user || ip}:${event.request.headers.get("user-agent") || "unknown"}`,
      )
      .digest("hex");
    pb = await client();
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
    return jsonErrorResponse({
      status: 500,
      code: "ANNOUNCEMENT_READ_FAILED",
      message: "ไม่สามารถบันทึกการรับทราบประกาศได้",
      event,
      cause: err,
    });
  } finally {
    pb?.authStore.clear();
  }
};
