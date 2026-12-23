import { QuestionAttempt } from "#lib/types/question";
import { sql } from "drizzle-orm";
import { db } from "../db";
import { review_schedule } from "../db/schema";
import { DefaultScheduler, Rating, type DefaultSchedulerCard } from "ts-fsrs";
import { col } from "../db/query";
import { getNow } from "#lib/common/clock";

/** The scheduler instance used to calculate FSRS information and the next review date for a question. */
const scheduler = await DefaultScheduler({
    desiredRetention: 0.85,
    learningSteps: ["1m"],
    relearningSteps: ["1m"],
    maximumInterval: 90,
    enableFuzz: true,
});

export const recordQuestionReview = async (
    userId: number,
    attempt: QuestionAttempt,
) => {
    const existingData = (
        await db.execute<typeof review_schedule.$inferSelect>(sql`
        SELECT *
        FROM ${review_schedule}
        WHERE ${review_schedule.user_id} = ${userId}
            AND ${review_schedule.question_id} = ${attempt.question.id}
    `)
    )[0];

    const currentCard: DefaultSchedulerCard = existingData
        ? {
              cardId: attempt.question.id,
              dueAt: new Date(existingData.due),
              lastReviewAt: existingData.last_review_at
                  ? new Date(existingData.last_review_at)
                  : null,
              stability: existingData.stability,
              stabilityFast: existingData.stability_fast,
              difficulty: existingData.difficulty,
              scheduledDays: existingData.scheduled_days,
              learningStep: existingData.learning_step,
              reps: existingData.reps,
              lapses: existingData.lapses,
              state: existingData.state as DefaultSchedulerCard["state"],
              scheduleStatus:
                  existingData.schedule_status as DefaultSchedulerCard["scheduleStatus"],
          }
        : scheduler.newCard({ cardId: attempt.question.id });

    const grade =
        attempt.marksAwarded == attempt.question.marks
            ? Rating.Good
            : Rating.Again;

    const { card: newCard } = scheduler.review({
        card: currentCard,
        grade,
        now: getNow(),
    });

    if (grade === Rating.Again) {
        // If the user fails the question, schedule it for review almost instantly (10ms).
        newCard.dueAt = new Date(getNow().getTime() + 10);
    }


    await db.execute(sql`
        INSERT INTO ${review_schedule} (
            ${col(review_schedule.user_id)},
            ${col(review_schedule.question_id)},
            ${col(review_schedule.due)},
            ${col(review_schedule.last_review_at)},
            ${col(review_schedule.stability)},
            ${col(review_schedule.stability_fast)},
            ${col(review_schedule.difficulty)},
            ${col(review_schedule.scheduled_days)},
            ${col(review_schedule.learning_step)},
            ${col(review_schedule.reps)},
            ${col(review_schedule.lapses)},
            ${col(review_schedule.state)},
            ${col(review_schedule.schedule_status)}
        ) VALUES (
            ${userId},
            ${attempt.question.id},
            ${newCard.dueAt.toISOString()},
            ${newCard.lastReviewAt?.toISOString()},
            ${newCard.stability},
            ${newCard.stabilityFast},
            ${newCard.difficulty},
            ${newCard.scheduledDays},
            ${newCard.learningStep},
            ${newCard.reps},
            ${newCard.lapses},
            ${newCard.state},
            ${newCard.scheduleStatus}
        )
        ON CONFLICT (${col(review_schedule.user_id)}, ${col(review_schedule.question_id)})
        DO UPDATE SET
            ${col(review_schedule.due)} = ${newCard.dueAt.toISOString()},
            ${col(review_schedule.last_review_at)} = ${newCard.lastReviewAt?.toISOString()},
            ${col(review_schedule.stability)} = ${newCard.stability},
            ${col(review_schedule.stability_fast)} = ${newCard.stabilityFast},
            ${col(review_schedule.difficulty)} = ${newCard.difficulty},
            ${col(review_schedule.scheduled_days)} = ${newCard.scheduledDays},
            ${col(review_schedule.learning_step)} = ${newCard.learningStep},
            ${col(review_schedule.reps)} = ${newCard.reps},
            ${col(review_schedule.lapses)} = ${newCard.lapses},
            ${col(review_schedule.state)} = ${newCard.state},
            ${col(review_schedule.schedule_status)} = ${newCard.scheduleStatus}
    `);
};
