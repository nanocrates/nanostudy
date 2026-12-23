import { findUserBySession } from "#lib/api/auth.remote";
import type { Course } from "./curriculum";

export class User {
    constructor(
        public id: number,
        public username: string,
        public passwordHash: string,
        public admin: boolean = false,
        public courses: Course[] = [],
    ) {}

    static async loadSession(sessionToken: string): Promise<User> {
        return await findUserBySession(sessionToken);
    }
}

