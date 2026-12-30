import { fetchClozeQuestionById } from "#lib/api/question.remote";
import { Question } from "#lib/types/question/question";
import { Answer } from "#lib/types/question/answer";

export class ClozeQuestion extends Question {
    public readonly type: string = "cloze";

    public constructor(id: string, prompt: string, answer: ClozeAnswer) {
        const marks = answer.answerBoxes.length;
        super(id, prompt, marks, answer);
    }

    public static       async load(id: string): Promise<ClozeQuestion | null> {
        return fetchClozeQuestionById({ questionId: id });
    }
}

export class ClozeAnswer extends Answer {
    public constructor(
        public answerBoxes: string[][], // [box][option]
        public clozeHint: string | null,
        public clozeExplanation: string | null,
    ) {
        super();
    }

    public display(): string {
        let displayedAnswer = "";
        for (const validAnswer of this.answerBoxes) {
            displayedAnswer += `${validAnswer[0]  }; `;
        }
        displayedAnswer = displayedAnswer.endsWith("; ")
            ? displayedAnswer.slice(0, -2)
            : displayedAnswer;
        return displayedAnswer;
    }

    public hint(): string | null {
        return this.clozeHint;
    }

    public explanation(): string | null {
        return this.clozeExplanation;
    }

    public awardMarks(studentAnswer: string, maxMarks: number): number {
        let marks = maxMarks,
         studentAnswers = studentAnswer.split("; ");
        for (let i = 0; i < this.answerBoxes.length; i += 1) {
            if (!this.answerBoxes[i].includes(studentAnswers[i])) {
                marks -= 1;
            }
        }
        return marks;
    }
}
