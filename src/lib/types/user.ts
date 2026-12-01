import { findUserBySession } from "#lib/api/auth.remote";

export class User {
    constructor(
        public id: number,
        public username: string,
        public passwordHash: string,
        public admin: boolean,
    ) {}

    static async loadSession(sessionToken: string): Promise<User> {
        return await findUserBySession(sessionToken);
    }
}

