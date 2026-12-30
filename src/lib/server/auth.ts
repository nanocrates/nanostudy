import {getRequestEvent} from "$app/server";
import {courses, user_courses, user_sessions, users} from "./db/schema";
import {db} from "./db";
import {redirect} from "@sveltejs/kit";
import {User} from "#lib/types/user";
import {sql} from "drizzle-orm";
import {getNow} from "#lib/common/clock";
import {Course} from "#lib/types/curriculum";
import {col} from "./db/query";

const SESSION_TIME_TO_LIVE: number = 30 * 24 * 60 * 60 * 1000; // 30 days

export function getUser(): User | null {
    const { locals } = getRequestEvent();
    const user = locals.user;
    if (!user) return null;
    return user;
}

export function requireLogin(): User {
    const user = getUser();
    if (!user) redirect(303, "/login");
    return user;
}

export async function fetchUserFromSession(
    sessionToken: string,
): Promise<User | null> {
    const currentTime = getNow().getTime();
    const [data] = await db.execute<typeof users.$inferSelect>(sql`
        SELECT *
        FROM ${users}, ${user_sessions}
        WHERE ${users.id} = ${user_sessions.user_id} AND ${user_sessions.token} = ${sessionToken} AND ${user_sessions.expiration} > ${currentTime}
    `);
    if (!data) return null;
    return new User(data.id, data.username, data.password_hash, data.admin);
}

export async function fetchUserFromUsername(
    username: string,
): Promise<User | null> {
    const [data] = await db.execute<typeof users.$inferSelect>(sql`
        SELECT *
        FROM ${users}
        WHERE ${users.username} = ${username}
    `);
    if (!data) {
        return null;
    }
    const courses = await fetchCoursesByUserId(data.id);
    return new User(data.id, data.username, data.password_hash, data.admin, courses);
}

export async function insertUser(user: User, passwordHash: string): Promise<number> {
    const [data] = await db.execute<Pick<typeof users.$inferSelect, "id">>(sql`
	    INSERT INTO ${users}
        (${sql.raw(users.username.name)}, ${sql.raw(users.password_hash.name)})
        VALUES (${user.username}, ${passwordHash})
        RETURNING ${sql.raw(users.id.name)} as id
    `);

    return data.id;
}

export async function insertLoginSession(user: User): Promise<string> {
    const token = crypto.randomUUID();
    const expiration = getNow().getTime() + SESSION_TIME_TO_LIVE;
    await db.execute(sql`
        INSERT INTO ${user_sessions}
        (${sql.raw(user_sessions.user_id.name)}, ${sql.raw(user_sessions.token.name)}, ${sql.raw(user_sessions.expiration.name)})
        VALUES (${user.id}, ${token}, ${expiration})
    `);
    return token;
}

export async function fetchCoursesByUserId(
    userId: number,
): Promise<Course[]> {
    const data = await db.execute<typeof courses.$inferSelect>(sql`
        SELECT ${courses}.*
        FROM ${courses}
        JOIN ${user_courses} ON ${courses.id} = ${user_courses.course_id}
        WHERE ${col(user_courses.user_id)} = ${userId}
    `);
    console.log(data);
    return data.map((row) => new Course(
        row.id,
        row.title,
        row.level,
        row.exam_board,
        row.grade_scale,
    ));
}

