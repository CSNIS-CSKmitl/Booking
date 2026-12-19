import PocketBase from "pocketbase";
import crypto from "node:crypto";
import { env } from "$env/dynamic/private";

export const DEFAULT_USER_TYPE_ID = "000000000000001";
const DEFAULT_OIDC_USERINFO_URL =
  "https://api.science.kmitl.ac.th/iam/oidc2/userinfo";

const ROLE_MAP: Record<string, string> = {
  student: "000000000000001",
  students: "000000000000001",
  teacher: "000000000000002",
  teachers: "000000000000002",
  guest: "000000000000003",
  guests: "000000000000003",
  staff: "000000000000004",
  reporter: "000000000000010",
  csnis_member: "000000000000011",
};

export interface OidcMeta {
  accessToken?: string;
  rawUser?: Record<string, any>;
}

async function fetchOidcUserInfo(
  meta?: OidcMeta,
  trustRawUser = false,
): Promise<Record<string, any> | null> {
  if (meta?.accessToken) {
    try {
      const url = env.OIDC_USERINFO_URL || DEFAULT_OIDC_USERINFO_URL;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${meta.accessToken}` },
      });
      if (res.ok) {
        return (await res.json()) as Record<string, any>;
      }
    } catch (err) {
      console.warn("[oidc-role] Failed to fetch OIDC userinfo:", err);
    }
  }
  if (trustRawUser && meta?.rawUser && typeof meta.rawUser === "object") {
    return meta.rawUser;
  }
  return null;
}

export function resolveOidcUserTypeId(
  identity: Record<string, any> | null,
  record?: Record<string, any> | null,
): string {
  const claimedRole =
    identity?.profile?.role ?? identity?.role ?? record?.iam_role;
  const normalized =
    typeof claimedRole === "string" ? claimedRole.trim().toLowerCase() : "";
  return ROLE_MAP[normalized] || DEFAULT_USER_TYPE_ID;
}

async function createAdminPb(pbUrl: string): Promise<PocketBase | null> {
  if (!env.PB_ADMIN_EMAIL || !env.PB_ADMIN_PASSWORD) return null;
  const pbAdmin = new PocketBase(pbUrl);
  pbAdmin.autoCancellation(false);
  try {
    await pbAdmin
      .collection("_superusers")
      .authWithPassword(env.PB_ADMIN_EMAIL, env.PB_ADMIN_PASSWORD);
  } catch {
    await pbAdmin.admins.authWithPassword(
      env.PB_ADMIN_EMAIL,
      env.PB_ADMIN_PASSWORD,
    );
  }
  return pbAdmin;
}

export async function ensureOidcUserAndRole(
  pbUrl: string,
  record: Record<string, any> | null,
  meta?: OidcMeta,
  options: { trustRawUser?: boolean } = {},
): Promise<Record<string, any> | null> {
  const hasNoRole =
    !record?.user_type ||
    (Array.isArray(record.user_type) && record.user_type.length === 0);

  if (record?.id && !hasNoRole) {
    return record;
  }

  try {
    const pbAdmin = await createAdminPb(pbUrl);
    if (!pbAdmin) return record;

    const identity = await fetchOidcUserInfo(meta, Boolean(options.trustRawUser));
    if (identity && identity.email_verified === false) {
      return record;
    }
    const identityEmail = String(identity?.email || "").trim().toLowerCase();
    const recordEmail = String(record?.email || "").trim().toLowerCase();
    if (record?.id && identityEmail && recordEmail && identityEmail !== recordEmail) {
      console.warn("[oidc-role] OIDC email does not match PocketBase record email");
      return record;
    }

    const userTypeId = resolveOidcUserTypeId(identity, record);

    if (!record?.id) {
      if (!identityEmail) return record;
      const existing = await pbAdmin
        .collection("users")
        .getFirstListItem(pbAdmin.filter("email = {:email}", { email: identityEmail }), {
          expand: "user_type",
        })
        .catch(() => null);
      if (existing) {
        record = existing;
      } else {
        const randomPassword = crypto.randomBytes(24).toString("hex");
        return await pbAdmin.collection("users").create(
          {
            email: identityEmail,
            emailVisibility: true,
            verified: true,
            name: String(identity?.name || identityEmail.split("@")[0]),
            password: randomPassword,
            passwordConfirm: randomPassword,
            user_type: [userTypeId],
          },
          { expand: "user_type" },
        );
      }
    }

    const stillNoRole =
      !record.user_type ||
      (Array.isArray(record.user_type) && record.user_type.length === 0);
    if (!stillNoRole) return record;

    const patch: Record<string, any> = { user_type: [userTypeId] };
    if (!record.name && identity?.name) {
      patch.name = String(identity.name);
    }
    if (record.verified === false) {
      patch.verified = true;
    }

    return await pbAdmin
      .collection("users")
      .update(record.id, patch, { expand: "user_type" });
  } catch (e) {
    console.error("[oidc-role] Failed to assign OIDC user_type:", e);
    return record;
  }
}
