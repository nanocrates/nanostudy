import { findUserBySession } from "#lib/api/auth.remote";

export class User {
    constructor(
        public id: number,
        public username: string,
        public passwordHash: string,
    ) {}

    static async loadSession(sessionToken: string) {
        return await findUserBySession(sessionToken);
    }
}

