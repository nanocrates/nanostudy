import { fetchUserStatistics } from "#lib/api/statistics.remote.ts";

export class UserStatistics {
    questionsAnswered: number;
    questionsCorrect: number;
    questionsIncorrect: number;
    currentStreak: number;
    longestStreak: number;
    marksAwarded: number;
    marksLost: number;
    marksAnswered: number;
    dailyMarks: { date: string; value: number }[];
    dailyAccuracy: { date: string; value: number }[];
    hourlyMarks: { label: string; value: number }[];
    hourlyAccuracy: { label: string; value: number }[];
    percentageCorrect: number;

    static async load(): Promise<UserStatistics> {
        return await fetchUserStatistics();
    }
}
