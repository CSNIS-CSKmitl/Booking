import type { LayoutServerLoad } from "./$types";
import { env } from "node:process";
import { hasInvalidRoleConfiguration, isBookingAdmin } from "#lib/roles";

export const trailingSlash = "ignore";

export const load: LayoutServerLoad = async ({ locals }) => {
  const hasInvalidRole = locals.user
    ? Boolean(locals.user.hasInvalidRole || hasInvalidRoleConfiguration(locals.user))
    : false;
  const isAdmin =
    locals.user && !hasInvalidRole
      ? isBookingAdmin(locals.user, env.PB_ADMIN_EMAIL)
      : false;
  return {
    user: locals.user ? { ...locals.user, isAdmin, hasInvalidRole } : null,
  };
};
