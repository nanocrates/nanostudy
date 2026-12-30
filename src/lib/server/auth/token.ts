import {User} from "#lib/types/user.ts";
import {getRequestEvent} from "$app/server";
import {redirect} from "@sveltejs/kit";

export function getUser(): User | null {
    const {locals} = getRequestEvent();
    const user = locals.user;
    if (!user) return null;
    return user;
}

export function requireLogin(): User {
    const user = getUser();
    if (!user) redirect(303, "/login");
    return user;
}