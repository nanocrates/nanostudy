import { sql } from "drizzle-orm";

import { db } from "#lib/server/db/index.ts";
import { users } from "#lib/server/db/schema.ts";
import type { User } from "#lib/types/user.ts";

export async function insertUser(user: User, passwordHash: string): Promise<number> {
  const [data] = await db.execute<Pick<typeof users.$inferSelect, "id">>(sql`
        INSERT INTO ${users}
            (${sql.raw(users.username.name)}, ${sql.raw(users.password_hash.name)})
        VALUES (${user.username}, ${passwordHash})
            RETURNING ${sql.raw(users.id.name)} as id
    `);

  return data.id;
}
