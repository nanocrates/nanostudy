import { sql } from "drizzle-orm";

import { db } from "#lib/server/db/index.ts";
import { users } from "#lib/server/db/schema.ts";
import { User } from "#lib/types/user.ts";

export async function fetchUserFromUsername(username: string): Promise<User | null> {
  const [data] = await db.execute<typeof users.$inferSelect>(sql`
        SELECT *
        FROM ${users}
        WHERE ${users.username} = ${username}
    `);
  if (!data) {
    return;
  }
  return new User(data.id, data.username, data.admin);
}
