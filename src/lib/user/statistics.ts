import { fetchUserStatistics } from "#lib/api/statistics.remote.ts";

export class UserStatistics {
    public questionsAnswered: number;
    public questionsCorrect: number;
    public questionsIncorrect: number;
    public currentStreak: number;
    public longestStreak: number;
    public marksAwarded: number;
    public marksLost: number;
    public marksAnswered: number;
    public dailyMarks: { date: string; value: number }[];
    public dailyAccuracy: { date: string; value: number }[];
    public hourlyMarks: { label: string; value: number }[];
    public hourlyAccuracy: { label: string; value: number }[];
    public percentageCorrect: number;

    public static       async load(): Promise<UserStatistics> {
        return fetchUserStatistics();
    }
}
