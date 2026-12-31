import { sql } from "drizzle-orm";

import { evaluateDerivedVariable, MathsQuestionTemplate } from "#lib/generator/index.ts";
import { db } from "#lib/server/db/index.ts";
import { fetchMathsQuestionTemplateById } from "#lib/server/db/query.ts";
import { multimaths_question_parts, multimaths_questions } from "#lib/server/db/schema.ts";
import type { GeneratedVariable } from "#lib/server/question/maths.ts";

import { Question } from "./index.ts";

export class MultimathsQuestion extends Question {
  public readonly type: string = "multimaths";

  public constructor(
    id: string,
    prompt: string,
    public steps: Question[],
  ) {
    const lastQuestion = steps.at(-1) ?? null;
    if (!lastQuestion) {
      throw new Error("MultimathsQuestion must have at least one step.");
    }
    const { answer } = lastQuestion;
    const totalMarks = steps.reduce((sum, step) => sum + step.marks, 0);
    super(id, prompt, totalMarks, answer);
  }

  public static load(id: string): Promise<MultimathsQuestion | null> {
    return MultimathsQuestion.loadWithVars(id, []);
  }

  public static async loadWithVars(
    questionId: string,
    generatedVariables: GeneratedVariable[],
  ): Promise<MultimathsQuestion | null> {
    const [multimathsData] = await db.execute<typeof multimaths_questions.$inferSelect>(sql`
      SELECT *
      FROM ${multimaths_questions}
      WHERE ${multimaths_questions.id} = ${questionId}
  `);
    if (multimathsData === undefined) {
      return null;
    }

    const rootTemplate = new MathsQuestionTemplate(
        multimathsData.id,
        multimathsData.prompt,
        0,
        multimathsData.constrained,
        multimathsData.derived,
        multimathsData.constraints,
        [],
        undefined,
        undefined,
      ),
      partsData = await db.execute<typeof multimaths_question_parts.$inferSelect>(sql`
        SELECT *
        FROM ${multimaths_question_parts}
        WHERE ${multimaths_question_parts.multimaths_id} = ${questionId}
        ORDER BY ${multimaths_question_parts.index} ASC
    `);

    for (let attempt = 0; attempt < 20; attempt += 1) {
      let rootQuestion: Question, stepQuestions: Question[];
      try {
        let variables: GeneratedVariable[];
        if (generatedVariables && generatedVariables.length > 0) {
          variables = [...generatedVariables];
        } else {
          variables = [...rootTemplate.generateVariables()];
        }
        rootQuestion = rootTemplate.generate(variables);

        stepQuestions = await Promise.all(
          partsData.map(async (part) => {
            let stepVariables: GeneratedVariable[] = [...variables];
            for (const [newVarName, expression] of Object.entries(part.variable_mapping)) {
              const derivedVariable = {
                  expression,
                  name: newVarName,
                },
                generatedVariable = evaluateDerivedVariable(derivedVariable, variables);
              stepVariables = stepVariables.filter((v) => v.name !== newVarName);
              stepVariables.push(generatedVariable);
            }

            let template: any = await fetchMathsQuestionTemplateById({
              questionId: part.part_question_id,
            });
            if (!template) {
              template = await MultimathsQuestion.loadWithVars(
                part.part_question_id,
                stepVariables,
              );
              if (!template) {
                throw new SyntaxError(
                  `Could not find question template for part question ID ${part.part_question_id}`,
                );
              }
            }

            let question: Question;
            if (template instanceof MathsQuestionTemplate) {
              question = template.generate(stepVariables);
            } else if (template instanceof MultimathsQuestion) {
              question = template;
            } else {
              throw new Error(
                `Unsupported question type for part question ID ${part.part_question_id}`,
              );
            }
            return question;
          }),
        );
      } catch (error) {
        // Is there an actual problem with the question template?
        if (error instanceof SyntaxError) {
          throw new SyntaxError(
            `Syntax error in derived variable expression for multimaths question ${questionId}: ${error.message}`,
            { cause: error },
          );
        }
        // Otherwise, try again with different generated variables, in case the first attempt failed due to invalid derived variable values.
        // TODO: Optimise this so we don't have to query the database every time we retry.
        // I've mostly done this already, but we still need to query for the actual part data (as there's currently no *easy* way of getting the reusable templates)
        continue;
      }

      return new MultimathsQuestion(rootQuestion.id, rootQuestion.prompt, stepQuestions);
    }
    throw new Error(
      `Failed to generate valid multimaths question ${questionId} after 20 attempts.`,
    );
  }
}
