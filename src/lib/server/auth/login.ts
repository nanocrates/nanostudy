import {User} from "#lib/types/user.ts";
import {db} from "#lib/server/db";
import {users} from "#lib/server/db/schema.ts";
import {sql} from "drizzle-orm";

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
    return new User(data.id, data.username, data.admin);
}