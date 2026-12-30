import { findUserBySession } from "#lib/api/auth.remote.ts";
import type { Handle } from "@sveltejs/kit/hooks";
import {fetchUserFromSession} from "#lib/server/auth/session.ts";

export const handle: Handle = async ({ event, resolve }) => {
    const sessionId = event.cookies.get("session_token");

    if (sessionId) {
        event.locals.user = await fetchUserFromSession(sessionId);
    } else {
        event.locals.user = null;
    }

    return await resolve(event);
};
