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
    dailyMarks: { date: string, marks: number }[];
    hourlyMarks: { hour: string, marks: number }[];

    static async load(): Promise<UserStatistics> {
        return await fetchUserStatistics();
    }

    async hourlyMarksBar() {
        console.log(this.hourlyMarks);
        let labels = [];
        let data = [];
        for (const { hour, marks } of this.hourlyMarks) {
            labels.push(hour);
            data.push(marks);
        }
        console.log( { labels, data } );
        return { labels, data };
    }
}
