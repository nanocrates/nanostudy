import { findUserBySession } from "#lib/api/auth.remote";
import { getUserCourses } from "#lib/api/auth.remote.ts";
import type { Course } from "./curriculum";

export class User {
    constructor(
        public id: number,
        public username: string,
        public admin: boolean = false,
    ) {}

    static async loadSession(sessionToken: string): Promise<User> {
        return await findUserBySession({ token: sessionToken });
    }

    async courses(): Promise<Course[]> {
        return await getUserCourses();
    }
}

