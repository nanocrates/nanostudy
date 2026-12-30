import { form, getRequestEvent, query } from "$app/server";
import { redirect } from "@sveltejs/kit";
import * as v from "valibot";
import { User } from "#lib/types/user";
import { db } from "../server/db";
import { sql } from "drizzle-orm";
import { user_courses, users } from "#lib/server/db/schema.ts";
import { col } from "#lib/server/db/query.ts";
import type { Course } from "#lib/types/curriculum.ts";
import {hashPassword, matchPassword} from "#lib/server/auth/password.ts";
import {fetchUserFromUsername} from "#lib/server/auth/login.ts";
import {insertUser} from "#lib/server/auth/register.ts";
import {fetchUserFromSession, insertLoginSession} from "#lib/server/auth/session.ts";
import {requireLogin} from "#lib/server/auth/token.ts";
import {fetchCoursesByUserId} from "#lib/server/user/courses.ts";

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
            user = new User(null, username, false);
            const insertedId = await insertUser(user, passwordHash);
            user.id = insertedId; // Ensure user has the new DB ID before creating a session
        }

        const [correctPasswordHashData] = (await db.execute<{ password_hash: string }>(sql`
            SELECT ${users.password_hash}
            FROM ${users}
            WHERE ${users.id} = ${user.id}
        `));
        const correctPasswordHash: string = correctPasswordHashData?.password_hash;
        const matches = await matchPassword(password, correctPasswordHash);
        if (!matches) {
            return { success: false, reason: "Your username or password is incorrect" };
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

export const getUserCourses = query(
    async (): Promise<Course[]> => {
        const user = requireLogin();
        return await fetchCoursesByUserId(user.id);
    },
);
