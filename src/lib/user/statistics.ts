import { fetchUserStatistics } from "#lib/api/statistics.remote.ts";

export class UserStatistics {
    questionsAnswered: number;

    static async load(): Promise<UserStatistics> {
        return await fetchUserStatistics();
    }
}
