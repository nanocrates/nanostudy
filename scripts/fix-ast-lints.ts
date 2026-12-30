import path from "node:path";

import ts from "typescript";

interface OxlintDiagnostic {
  code: string;
  filename: string;
}

const proc = Bun.spawn(["bunx", "oxlint", "--format=json"], { stdout: "pipe" });
const rawJson = await new Response(proc.stdout).text();
const { diagnostics } = JSON.parse(rawJson) as { diagnostics: OxlintDiagnostic[] };

const filesToFix = new Map<string, Set<string>>();
for (const d of diagnostics) {
  const set = filesToFix.get(d.filename) ?? new Set();
  set.add(d.code);
  filesToFix.set(d.filename, set);
}

function fixRegexLiteral(text: string, addUnicode: boolean, nameGroups: boolean): string {
  const lastSlash = text.lastIndexOf("/");
  if (lastSlash <= 0) return text;

  let pattern = text.slice(1, lastSlash);
  let flags = text.slice(lastSlash + 1);

  if (nameGroups) {
    let groupIndex = 1;
    let inCharClass = false;
    let out = "";

    for (let i = 0; i < pattern.length; i++) {
      const ch = pattern[i]!;
      if (ch === "\\") {
        out += ch + (pattern[i + 1] ?? "");
        i++;
        continue;
      }
      if (ch === "[" && !inCharClass) {
        inCharClass = true;
        out += ch;
        continue;
      }
      if (ch === "]" && inCharClass) {
        inCharClass = false;
        out += ch;
        continue;
      }
      if (!inCharClass && ch === "(") {
        const next = pattern[i + 1];
        if (next !== "?") {
          out += `(?<group${groupIndex++}>`;
          continue;
        }
      }
      out += ch;
    }
    pattern = out;
  }

  if (addUnicode && !flags.includes("u") && !flags.includes("v")) {
    flags += "u";
  }

  return `/${pattern}/${flags}`;
}

function applyEdits(
  source: string,
  edits: Array<{ start: number; end: number; replacement: string }>,
): string {
  let out = source;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.replacement + out.slice(edit.end);
  }
  return out;
}

function transformTsCode(
  filename: string,
  code: string,
  rules: Set<string>,
  isSvelte: boolean,
): string {
  let source = code;

  if (
    rules.has("eslint(require-unicode-regexp)") ||
    rules.has("eslint(prefer-named-capture-group)")
  ) {
    const sf = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true);
    const edits: Array<{ start: number; end: number; replacement: string }> = [];

    const visit = (node: ts.Node) => {
      if (ts.isRegularExpressionLiteral(node)) {
        const fixed = fixRegexLiteral(
          node.getText(sf),
          rules.has("eslint(require-unicode-regexp)"),
          rules.has("eslint(prefer-named-capture-group)"),
        );
        if (fixed !== node.getText(sf)) {
          edits.push({ start: node.getStart(sf), end: node.end, replacement: fixed });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    source = applyEdits(source, edits);
  }

  if (rules.has("eslint(prefer-destructuring)")) {
    const sf = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true);
    const edits: Array<{ start: number; end: number; replacement: string }> = [];

    const visit = (node: ts.Node) => {
      if (
        ts.isVariableDeclaration(node) &&
        ts.isIdentifier(node.name) &&
        node.initializer &&
        ts.isElementAccessExpression(node.initializer) &&
        ts.isNumericLiteral(node.initializer.argumentExpression) &&
        node.initializer.argumentExpression.text === "0"
      ) {
        const varName = node.name.getText(sf);
        const arrExpr = node.initializer.expression.getText(sf);
        const typeAnn = node.type ? `: ${node.type.getText(sf)}` : "";
        edits.push({
          start: node.getStart(sf),
          end: node.end,
          replacement: `[${varName}]${typeAnn} = ${arrExpr}`,
        });
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    source = applyEdits(source, edits);
  }

  if (rules.has("unicorn(no-await-expression-member)")) {
    const sf = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true);
    const edits: Array<{ start: number; end: number; replacement: string }> = [];
    let counter = 1;

    const findEnclosingStatement = (node: ts.Node): ts.Statement | undefined => {
      let curr: ts.Node | undefined = node.parent;
      while (curr) {
        if (ts.isStatement(curr) && curr.parent && ts.isBlock(curr.parent)) return curr;
        curr = curr.parent;
      }
      return undefined;
    };

    const visit = (node: ts.Node) => {
      if (
        (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) &&
        ts.isParenthesizedExpression(node.expression) &&
        ts.isAwaitExpression(node.expression.expression)
      ) {
        const stmt = findEnclosingStatement(node);
        if (stmt) {
          const lineStart = source.lastIndexOf("\n", stmt.getStart(sf)) + 1;
          const indent = source.slice(lineStart, stmt.getStart(sf));
          const tempName = `awaitedResult${counter++}`;
          const awaitExpr = node.expression.expression.getText(sf);

          edits.push({
            start: stmt.getStart(sf),
            end: stmt.getStart(sf),
            replacement: `const ${tempName} = ${awaitExpr};\n${indent}`,
          });
          edits.push({
            start: node.expression.getStart(sf),
            end: node.expression.end,
            replacement: tempName,
          });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    source = applyEdits(source, edits);
  }

  return source;
}

let totalFilesUpdated = 0;

for (const [filename, rules] of filesToFix) {
  const original = await Bun.file(filename).text();
  let updated = original;

  if (filename.endsWith(".svelte")) {
    const match = /(<script\b[^>]*>)([\s\S]*?)(<\/script>)/u.exec(original);
    if (match && match[1] !== undefined && match[2] !== undefined && match[3] !== undefined) {
      const fixedScript = transformTsCode(`${filename}.ts`, match[2], rules, true);
      updated =
        original.slice(0, match.index) +
        match[1] +
        fixedScript +
        match[3] +
        original.slice(match.index + match[0].length);
    }
  } else if (filename.endsWith(".ts")) {
    updated = transformTsCode(filename, original, rules, false);
  }

  if (updated !== original) {
    await Bun.write(filename, updated);
    totalFilesUpdated++;
    console.log(`AST updated: ${filename}`);
  }
}

const configPath = ts.findConfigFile("./", ts.sys.fileExists, "tsconfig.json");
if (configPath) {
  const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, path.dirname(configPath));
  const program = ts.createProgram(parsed.fileNames, parsed.options);
  const checker = program.getTypeChecker();

  for (const sf of program.getSourceFiles()) {
    if (
      sf.isDeclarationFile ||
      sf.fileName.includes("node_modules") ||
      sf.fileName.includes("/scripts/")
    )
      continue;
    const relPath = path.relative(process.cwd(), sf.fileName);
    const rules = filesToFix.get(relPath);
    if (!rules) continue;

    const src = sf.getFullText();
    const edits: Array<{ start: number; end: number; replacement: string }> = [];

    for (const diag of program.getSemanticDiagnostics(sf)) {
      if (diag.start === undefined || diag.length === undefined) continue;
      if (diag.code === 4114) {
        edits.push({ start: diag.start, end: diag.start, replacement: "override " });
      } else if (diag.code === 4111) {
        const propName = src.slice(diag.start, diag.start + diag.length);
        if (src[diag.start - 1] === ".") {
          edits.push({
            start: diag.start - 1,
            end: diag.start + diag.length,
            replacement: `['${propName}']`,
          });
        }
      }
    }

    if (
      rules.has("typescript(explicit-function-return-type)") ||
      rules.has("typescript(explicit-module-boundary-types)")
    ) {
      const visit = (node: ts.Node) => {
        if (
          (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) &&
          !node.type &&
          node.body
        ) {
          const sig = checker.getSignatureFromDeclaration(node);
          if (sig) {
            const retType = checker.getReturnTypeOfSignature(sig);
            const typeStr = checker.typeToString(retType, node, ts.TypeFormatFlags.NoTruncation);
            if (
              typeStr &&
              !typeStr.includes("any") &&
              !typeStr.includes("error") &&
              !typeStr.includes("import(")
            ) {
              const closeParen = node.parameters.end;
              const parenPos = src.indexOf(")", closeParen);
              if (parenPos !== -1) {
                edits.push({ start: parenPos + 1, end: parenPos + 1, replacement: `: ${typeStr}` });
              }
            }
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(sf);
    }

    if (edits.length > 0) {
      const nextSrc = applyEdits(src, edits);
      if (nextSrc !== src) {
        await Bun.write(sf.fileName, nextSrc);
        totalFilesUpdated++;
        console.log(`TS-compiler updated: ${relPath}`);
      }
    }
  }
}

console.log(`\nAll done! Updated ${totalFilesUpdated} files.`);
