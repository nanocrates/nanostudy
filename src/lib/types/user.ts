import { findUserBySession } from "#lib/api/auth.remote";
import { getUserCourses } from "#lib/api/auth.remote.ts";
import type { Course } from "#lib/server/curriculum/course.ts";

export class User {
  public constructor(
    public id: number,
    public username: string,
    public admin = false,
  ) {}

  public static loadSession(sessionToken: string): User {
    return findUserBySession({ token: sessionToken });
  }

  public async courses(): Promise<Course[]> {
    return getUserCourses();
  }
}
