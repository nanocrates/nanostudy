const SYSTEM_PROMPT = `You are an expert curriculum designer for UK A-Level and GCSE (AQA, Edexcel, OCR).

Given a specification, generate a complete topic with lessons and questions.

Return ONLY valid JSON matching this schema:

{
  "topic_id": "kebab-case-id",
  "title": "Human Title",
  "lessons": [
    {
      "id": "kebab-case-lesson-id",
      "title": "Lesson Title",
      "read_content": "Markdown content explaining the concept thoroughly",
      "questions": [
        {
          "id": "unique-kebab-case-question-id",
          "type": "basic" | "maths" | "multimaths" | "cloze",
          "prompt": "Question text. Use $...$ for inline LaTeX, $$...$$ for display.",
          "hint": "Optional hint",
          "explanation": "Optional worked explanation",
          "answers": ["..."],
          "constrained": [{ "name": "a", "type": "number", "min": 1, "max": 9, "exclude": [] }],
          "derived": [{ "name": "ans", "type": "maths", "expression": "[[a]] * 2" }],
          "parts": [
            { "id": "unique-part-id", "type": "maths", "prompt": "...", "answers": ["[[derived_var]]"] }
          ]
        }
      ]
    }
  ]
}

Guidelines:
- Question types:
  * "basic": recall / comprehension, answers is an array of accepted strings
  * "maths": calculation, answers is an array of exact answers; use [[varname]] for variable substitution
  * "multimaths": multi-step with randomisation, uses "constrained" + "derived" + "parts"
  * "cloze": fill-in-the-blank, answers is array of arrays of accepted strings for each blank
- For maths questions with randomisation, use "constrained" (variable defs) + "derived" (computed values) + "[[varname]]" placeholders.
- Use \\\\ for line breaks in matrices (LaTeX).
- Question ids must be globally unique.
- Include a mix: start with basic recall, progress to calculations, end with multi-step.
- Each lesson should have 5-15 questions.
- Keep read_content substantial but focused (200-500 words per lesson).
- Prompts must be unambiguous and mathematically correct.

Return ONLY the JSON object, no markdown fences.`;

export async function generateWithAI(spec: string): Promise<any> {
    const apiKey = process.env.OPENAI_API_KEY || process.env.AI_API_KEY;
    const baseUrl = process.env.AI_BASE_URL || "https://api.openai.com/v1";
    const model = process.env.AI_MODEL || "gpt-4o";

    if (!apiKey) throw new Error("Set OPENAI_API_KEY (or AI_API_KEY + AI_BASE_URL)");

    const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model,
            messages: [
                { role: "system", content: SYSTEM_PROMPT },
                { role: "user", content: `Specification:\n\n${spec}` },
            ],
            response_format: { type: "json_object" },
            temperature: 0.7,
        }),
    });

    if (!response.ok) {
        throw new Error(`AI request failed: ${response.status} ${await response.text()}`);
    }

    const data: any = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("No content in AI response");
    return JSON.parse(content);
}
