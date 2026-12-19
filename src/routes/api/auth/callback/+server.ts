import { redirect } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { POST as authCallbackPost } from "../../../auth/callback/+server";

export const POST: RequestHandler = (event) => authCallbackPost(event as any);

export const GET: RequestHandler = async () => {
  throw redirect(303, "/");
};
