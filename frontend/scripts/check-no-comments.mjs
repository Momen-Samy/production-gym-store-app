import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";

const DIRECTIVE =
  /^(\/\/\/\s*<reference|\/\/\s*biome-ignore|\/\*\s*biome-ignore|\/\/\s*@ts-(expect-error|nocheck)|\/\/\s*#(region|endregion))/;
const CODE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
const CSS = /\.css$/;
const JSONC = /\.jsonc$/;
const YAML = /\.ya?ml$/;
const SKIP =
  /(^|\/)(db\/migrations|db\/schema\/auth\.ts|app\/components\/ui|app\/hooks|\.react-router|node_modules)(\/|$)/;

const SKIPPED_TOKENS = new Set([
  ts.SyntaxKind.JsxText,
  ts.SyntaxKind.JsxTextAllWhiteSpaces,
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateHead,
  ts.SyntaxKind.TemplateMiddle,
  ts.SyntaxKind.TemplateTail,
  ts.SyntaxKind.RegularExpressionLiteral,
]);

function lineOf(text, pos) {
  let line = 1;
  for (let i = 0; i < pos; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
    }
  }
  return line;
}

function codeComments(file, text) {
  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const found = new Map();

  const collect = (pos) => {
    const ranges = [
      ...(ts.getLeadingCommentRanges(text, pos) ?? []),
      ...(ts.getTrailingCommentRanges(text, pos) ?? []),
    ];
    for (const range of ranges) {
      found.set(range.pos, text.slice(range.pos, range.end));
    }
  };

  const visit = (node) => {
    const children = node.getChildren(source);
    if (children.length === 0) {
      if (!SKIPPED_TOKENS.has(node.kind)) {
        collect(node.getFullStart());
      }
      return;
    }
    for (const child of children) {
      visit(child);
    }
  };

  visit(source);
  return [...found].map(([pos, body]) => ({ line: lineOf(text, pos), text: body }));
}

function cssComments(text) {
  const out = [];
  const pattern = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\//g;
  for (const m of text.matchAll(pattern)) {
    if (m[0].startsWith("/*")) {
      out.push({ line: lineOf(text, m.index), text: m[0] });
    }
  }
  return out;
}

function jsoncComments(text) {
  const out = [];
  const pattern = /"(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
  for (const m of text.matchAll(pattern)) {
    if (m[0].startsWith("//") || m[0].startsWith("/*")) {
      out.push({ line: lineOf(text, m.index), text: m[0] });
    }
  }
  return out;
}

function yamlComments(text) {
  const out = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trimStart().startsWith("#") && !line.startsWith("#!")) {
      out.push({ line: i + 1, text: line });
    }
  }
  return out;
}

export function findComments(file, text) {
  let list;
  if (CODE.test(file)) {
    list = codeComments(file, text);
  } else if (CSS.test(file)) {
    list = cssComments(text);
  } else if (JSONC.test(file)) {
    list = jsoncComments(text);
  } else if (YAML.test(file)) {
    list = yamlComments(text);
  } else {
    return [];
  }
  return list.filter((c) => !DIRECTIVE.test(c.text.trimStart()));
}

const isCli = process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop());

if (isCli) {
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter((f) => f && !SKIP.test(f) && existsSync(f));

  const found = [];
  for (const file of files) {
    for (const c of findComments(file, readFileSync(file, "utf8"))) {
      found.push(`${file}:${c.line}`);
    }
  }

  if (found.length > 0) {
    console.error(`Comments are not allowed (${found.length}). Put documentation in docs/.`);
    for (const f of found) {
      console.error(`  ${f}`);
    }
    process.exitCode = 1;
  }
}
