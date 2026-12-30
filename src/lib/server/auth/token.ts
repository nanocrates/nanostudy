import { getRequestEvent } from "$app/server";
import { redirect } from "@sveltejs/kit";

import type { User } from "#lib/types/user.ts";

export function getUser(): User | null {
  const { locals } = getRequestEvent(),
    { user } = locals;
  if (!user) {
    return;
  }
  return user;
}

export function requireLogin(): User {
  const user = getUser();
  if (!user) {
    redirect(303, "/login");
  }
  return user;
}
