import {User} from "#lib/types/user.ts";
import {getNow} from "#lib/common/clock.ts";
import {db} from "#lib/server/db";
import {user_sessions, users} from "#lib/server/db/schema.ts";
import {sql} from "drizzle-orm";

const SESSION_TIME_TO_LIVE: number = 30 * 24 * 60 * 60 * 1000; // 30 days
export async function fetchUserFromSession(
    sessionToken: string,
): Promise<User | null> {
    const currentTime = getNow().getTime();
    const [data] = await db.execute<typeof users.$inferSelect>(sql`
        SELECT *
        FROM ${users},
             ${user_sessions}
        WHERE ${users.id} = ${user_sessions.user_id}
          AND ${user_sessions.token} = ${sessionToken}
          AND ${user_sessions.expiration} > ${currentTime}
    `);
    if (!data) return null;
    return new User(data.id, data.username, data.password_hash, data.admin);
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