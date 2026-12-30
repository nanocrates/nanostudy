import { type Expression, simplify } from "@cortex-js/compute-engine";

export function parseTex(tex: string): Expression {
  const simplifiedTex = tex
    .replaceAll(String.raw`\left`, "")
    .replaceAll(String.raw`\right`, "")
    .replaceAll("bmatrix", "pmatrix")
    .replaceAll(String.raw`\begin{pmatrix}`, String.raw`(\begin{pmatrix}`)
    .replaceAll(String.raw`\end{pmatrix}`, String.raw`\end{pmatrix})`);

  return simplify(simplifiedTex);
}

export function simplifyAbnormalities(expression: string): string {
  if (!expression) {
    return "";
  }

  // Handle inline ($...$) or display ($$...$$) LaTeX blocks
  if (expression.includes("$")) {
    return expression.replaceAll(/(?<group1>\$\$[\s\S]*?\$\$|\$(?:\\\$|[^$])+\$)/gu, (match) => {
      if (match.startsWith("$$")) {
        return `$$${simplifyMathString(match.slice(2, -2))}$$`;
      }
      return `$${simplifyMathString(match.slice(1, -1))}$`;
    });
  }

  return simplifyMathString(expression);
}

function simplifyMathString(expr: string): string {
  let prev = "",
    current = expr,
    iterations = 0;

  // Run bounded passes until stable (max 5 passes)
  while (current !== prev && iterations < 5) {
    prev = current;
    iterations += 1;

    // 1. Unwrap redundant single-term scalar braces (e.g., {-3} -> -3, {+1} -> 1)
    // Preserves LaTeX command arguments (\sqrt{x}, \frac{a}{b}) and sub/superscripts (x_{-3})
    current = unwrapRedundantBraces(current);

    // 2. Resolve sign collisions with bracketed or parenthesized terms
    // E.g., -(-5) -> + 5, +(-5) -> - 5, -{-5} -> + 5
    current = current
      .replaceAll(/-\s*[({]\s*-\s*(?<group1>[a-zA-Z0-9_^.{}\\]+)\s*[)}]/gu, " + $1")
      .replaceAll(/\+\s*[({]\s*-\s*(?<group1>[a-zA-Z0-9_^.{}\\]+)\s*[)}]/gu, " - $1")
      .replaceAll(/-\s*[({]\s*\+\s*(?<group1>[a-zA-Z0-9_^.{}\\]+)\s*[)}]/gu, " - $1")
      .replaceAll(/\+\s*[({]\s*\+\s*(?<group1>[a-zA-Z0-9_^.{}\\]+)\s*[)}]/gu, " + $1");

    // 3. Collapse adjacent double signs without brackets
    // E.g., --5 -> + 5, +-5 -> - 5, -+5 -> - 5, ++5 -> + 5
    current = current
      .replaceAll(/-\s*-\s*/gu, " + ")
      .replaceAll(/\+\s*-\s*/gu, " - ")
      .replaceAll(/-\s*\+\s*/gu, " - ")
      .replaceAll(/\+\s*\+\s*/gu, " + ");

    // 4. Strip redundant unary plus signs across ALL contexts including matrices:
    // Matches after start of string, delimiters, operators, matrix column separators (&),
    // Matrix row breaks (\\), and environment openers (\begin{pmatrix})
    current = current.replaceAll(
      /(?<=^|[(={[<>+\-*/&,;^_~]|\\[\\a-zA-Z]+(?:\s*\{[^{}]*\})*)\s*\+\s*(?=[a-zA-Z0-9([{\\])/gu,
      "",
    );

    // 5. Unwrap redundant single-term parens after operators or structural delimiters
    // E.g., (+5) -> 5, (-x) at start -> -x (preserves function calls like sin(x) and 2(x))
    //Current = current.replace(
    //    /(?<=^|[\(\=\{\[\<\>\+\-\*\/\&\,;\^_\~]|\\[\\a-zA-Z]+(?:\s*\{[^{}]*\})*)\s*\(\s*([\+\-]?\s*(?:\d+(?:\.\d+)?|[a-zA-Z]|\\(?:[a-zA-Z]+)))\s*\)/g,
    //    '$1'
    //);

    // 6. Clean unit multipliers (* 1, 1 *, \cdot 1, \times 1) and division by 1
    //Current = current
    //    .replace(/\s*(?:\*|\\cdot|\\times)\s*1(?!\d|\.)/g, '')
    //    .replace(/(?<![\d\.[a-zA-Z\\])1\s*(?:\*|\\cdot|\\times)\s*/g, '')
    //    .replace(/\s*\/\s*1(?!\d|\.)/g, '');

    // 7. Remove explicit multiplication symbols before variables/parens/commands
    // E.g., 5 * x -> 5x, 5 \cdot x -> 5x, (a) * (b) -> (a)(b)
    current = current
      .replaceAll(
        /(?<group1>\d+(?:\.\d+)?)\s*(?:\*|\\cdot|\\times)\s*(?<group2>[a-zA-Z(]|\\(?:[a-zA-Z]+))/gu,
        "$1$2",
      )
      .replaceAll(
        /(?<group1>[a-zA-Z])\s*(?:\*|\\cdot|\\times)\s*(?<group2>[a-zA-Z(]|\\(?:[a-zA-Z]+))/gu,
        "$1$2",
      )
      .replaceAll(
        /(?<group1>\))\s*(?:\*|\\cdot|\\times)\s*(?<group2>[a-zA-Z(]|\\(?:[a-zA-Z]+))/gu,
        "$1$2",
      );

    // 8. Remove unit coefficients (e.g., 1x -> x, -1x -> -x, 1\alpha -> \alpha)
    current = current.replaceAll(/(?<![\d.[a-zA-Z\\])1(?<group1>[a-zA-Z]|\\(?:[a-zA-Z]+))/gu, "$1");

    // 9. Clean zero terms in addition/subtraction (e.g., x + 0 -> x, x - 0 -> x, 0 + x -> x)
    current = current
      .replaceAll(/(?<group1>\+|-)\s*0(?!\d|\.)/gu, "")
      .replaceAll(/(?<![\d.[a-zA-Z\\])0\s*\+\s*/gu, "");

    // 10. Normalize whitespace
    current = current.replaceAll(/\s+/gu, " ").trim();
  }

  return current;
}

/**
 * Safely unwraps single-term scalar braces (e.g., {-3} -> -3, {+1} -> +1).
 * Preserves structural macro arguments (\sqrt{x}, \frac{1}{2}) and subscripts/superscripts (x_{-3}).
 */
function unwrapRedundantBraces(str: string): string {
  const braceRegex = /\{\s*(?<group1>[+-]?\s*(?:\d+(?:\.\d+)?|[a-zA-Z]|\\(?:[a-zA-Z]+)))\s*\}/gu;

  return str.replaceAll(braceRegex, (match, inner, offset, fullStr) => {
    const prefix = fullStr.slice(0, offset);

    if (isStructuralBrace(prefix)) {
      return match;
    }

    return inner.replaceAll(/\s+/gu, "");
  });
}

function isStructuralBrace(prefix: string): boolean {
  // 1. Subscript or superscript: x_{-3}, x^{-3}
  if (/[_^]\s*$/u.test(prefix)) {
    return true;
  }

  // 2. Direct argument to structural/formatting LaTeX macros (\sqrt, \frac, \begin, \vec, etc.)
  if (
    /\\(?<group1>frac|dfrac|tfrac|binom|dbinom|tbinom|sqrt|vec|mathbf|mathrm|text|textbf|textit|overline|underline|hat|tilde|bar|dot|ddot|begin|end|operatorname|overset|underset)\s*$/u.test(
      prefix,
    )
  ) {
    return true;
  }

  // 3. Second argument of 2-argument macros: \frac{a}{-3}, \binom{n}{-3}
  if (
    /\\(?<group1>frac|dfrac|tfrac|binom|dbinom|tbinom|overset|underset)\s*\{[^{}]*\}\s*$/u.test(
      prefix,
    )
  ) {
    return true;
  }

  return false;
}
