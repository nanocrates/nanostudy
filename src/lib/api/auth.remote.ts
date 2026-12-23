import { form, getRequestEvent, query } from "$app/server";
import { redirect } from "@sveltejs/kit";
import * as v from "valibot";
import { User } from "#lib/types/user";
import {
    fetchUserFromSession,
    fetchUserFromUsername,
    hashPassword,
    insertLoginSession,
    insertUser,
    matchPassword,
    requireLogin,
} from "#lib/server/auth.ts";
import { db } from "../server/db";
import { sql } from "drizzle-orm";
import { user_courses } from "#lib/server/db/schema.ts";
import { col } from "#lib/server/db/query.ts";

export const findUserBySession = query(
    v.object({
        token: v.string(),
    }),
    async ({ token }): Promise<User> => {
        return await fetchUserFromSession(token);
    },
);

export const createLoginSession = form(
    v.object({
        username: v.pipe(v.string(), v.nonEmpty("Username is required")),
        password: v.pipe(v.string(), v.nonEmpty("Password is required")),
    }),
    async ({ username, password }) => {
        const { cookies } = getRequestEvent();
        let user = await fetchUserFromUsername(username);

        if (!user) {
            const passwordHash = await hashPassword(password);
            user = new User(null, username, passwordHash, false);
            const insertedId = await insertUser(user);
            user.id = insertedId; // Ensure user has the new DB ID before creating a session
        }

        const matches = await matchPassword(password, user.passwordHash);
        if (!matches) {
            return { success: false };
        }

        const token = await insertLoginSession(user);
        cookies.set("session_token", token, { path: "/" });

        redirect(303, "/home");
    },
);

export const addUserCourse = query(
    v.object({
        courseId: v.string(),
    }),
    async ({ courseId }): Promise<void> => {
        const user = requireLogin();
        await db.execute(sql`
            INSERT INTO ${user_courses} (${col(user_courses.user_id)}, ${col(user_courses.course_id)})
            VALUES (${user.id}, ${courseId})
        `);
    },
);
