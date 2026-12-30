import {User} from "#lib/types/user.ts";
import {getNow} from "#lib/common/clock.ts";
import {db} from "#lib/server/db";
import {user_sessions, users} from "#lib/server/db/schema.ts";
import {sql} from "drizzle-orm";

const SESSION_TIME_TO_LIVE: number = 30 * 24 * 60 * 60 * 1000; // 30 days
export async function fetchUserFromSession(
    sessionToken: string,
): Promise<User | null> {
    const currentTime = getNow().getTime(),
     [data] = await db.execute<typeof users.$inferSelect>(sql`
        SELECT *
        FROM ${users},
             ${user_sessions}
        WHERE ${users.id} = ${user_sessions.user_id}
          AND ${user_sessions.token} = ${sessionToken}
          AND ${user_sessions.expiration} > ${currentTime}
    `);
    if (!data) {return ;}
    return new User(data.id, data.username, data.admin);
}

export async function insertLoginSession(user: User): Promise<string> {
    const token = crypto.randomUUID(),
     expiration = getNow().getTime() + SESSION_TIME_TO_LIVE;
    await db.execute(sql`
        INSERT INTO ${user_sessions}
            (${sql.raw(user_sessions.user_id.name)}, ${sql.raw(user_sessions.token.name)}, ${sql.raw(user_sessions.expiration.name)})
        VALUES (${user.id}, ${token}, ${expiration})
    `);
    return token;
}

async function getExpirationDate(token: string): Promise<string> {
    const [data] = await db.execute<{ expiration: string }>(sql`
        SELECT ${user_sessions.expiration}
        FROM ${user_sessions}
        WHERE ${user_sessions.token} = ${token}
    `);
    return data?.expiration;
}

export class LoginSession {
    public constructor(
        public token: string,
        public user: User,
        public expiration: Date,
    ) {}

    public static async load(token: string): Promise<LoginSession | LoginSessionError> {
        const [data] = await db.execute<typeof user_sessions.$inferSelect>(sql`
            SELECT *
            FROM ${user_sessions}
            WHERE ${user_sessions.token} = ${token}
        `);
        if (!data) {
            return new LoginSessionError(SessionErrorType.InvalidToken);
        }
        
    }

    public static fromUser(_user: User) { /* Empty */ }
}

export enum SessionErrorType {
    InvalidToken = "InvalidToken",
    ExpiredToken = "ExpiredToken",
}

export class LoginSessionError extends Error {
    public constructor(public type: SessionErrorType) {
        if (type === SessionErrorType.InvalidToken) {
            super("The provided session token is invalid.");
        } else if (type === SessionErrorType.ExpiredToken) {
            super("The provided session token has expired.");
        } else {
            super("An unknown session error occurred.");
        }
    }
}