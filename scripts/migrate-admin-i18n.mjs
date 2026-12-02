/**
 * Move hardcoded Persian admin UI copy into messages/copy/{fa,en}.json.
 * English values are filled by a later translation pass; this script records
 * the source string under both locales so keys stay aligned.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("../apps/admin/node_modules/typescript");

const root = path.resolve("apps/admin/src");
const copyDir = path.join(root, "messages/copy");
const PERSIAN = /[\u0600-\u06FF]/;
const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice("--only=".length);

const KNOWN = [
  "formatDateFa",
  "formatTomanFa",
  "formatAxisDateFa",
  "formatBadgeCount",
  "userRoleLabel",
  "publicationStatusLabel",
  "offerKindLabel",
  "credentialsStatusLabel",
  "integrationStatusLabel",
  "configSourceLabel",
  "orderStatusLabel",
  "providerLabel",
  "licenseStatusLabel",
  "ticketStatusLabel",
  "platformLabel",
  "gatewayHealthPresentation",
  "relativePublished",
];

const faCatalog = JSON.parse(readFileSync(path.join(copyDir, "fa.json"), "utf8"));
const enCatalog = JSON.parse(readFileSync(path.join(copyDir, "en.json"), "utf8"));

function keyFor(text) {
  const norm = text.trim().replace(/\s+/g, " ");
  const key = `m${createHash("sha1").update(norm).digest("hex").slice(0, 12)}`;
  if (!faCatalog[key]) faCatalog[key] = norm;
  if (!enCatalog[key]) enCatalog[key] = norm;
  return { key, norm };
}

function parse(text, fileName) {
  const kind = fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, kind);
}

function isFunction(node) {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isConstructorDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node)
  );
}

function functionName(node) {
  if (node.name && ts.isIdentifier(node.name)) return node.name.text;
  const parent = node.parent;
  if (
    (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) &&
    parent &&
    ts.isVariableDeclaration(parent) &&
    ts.isIdentifier(parent.name)
  ) {
    return parent.name.text;
  }
  return null;
}

function isSkippedString(node) {
  const parent = node.parent;
  if (!parent) return true;
  if (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) return true;
  if (ts.isExternalModuleReference(parent)) return true;
  if (
    (ts.isPropertyAssignment(parent) ||
      ts.isPropertyDeclaration(parent) ||
      ts.isMethodDeclaration(parent) ||
      ts.isEnumMember(parent) ||
      ts.isPropertySignature(parent)) &&
    parent.name === node
  ) {
    return true;
  }
  if (ts.isJsxAttribute(parent) && parent.name === node) return true;
  if (ts.isCaseClause(parent) && parent.expression === node) return true;
  if (ts.isLiteralTypeNode(parent)) return true;
  let current = parent;
  while (current) {
    if (ts.isImportDeclaration(current) || ts.isExportDeclaration(current)) return true;
    current = current.parent;
  }
  return false;
}

function insideReplacedTemplate(node, templateNodes) {
  let current = node;
  while (current) {
    if (templateNodes.has(current)) return true;
    current = current.parent;
  }
  return false;
}

function rewriteSnippet(source) {
  let out = source;
  out = out.replaceAll(
    '.toLocaleString("fa-IR"',
    '.toLocaleString(locale === "en" ? "en-US" : "fa-IR"',
  );
  out = out.replaceAll(
    ".toLocaleString('fa-IR'",
    '.toLocaleString(locale === "en" ? "en-US" : "fa-IR"',
  );
  for (const name of KNOWN) {
    const re = new RegExp(`\\b${name}\\((?!locale\\b)`, "g");
    out = out.replace(re, `${name}(locale, `);
  }
  return out;
}

function collectEdits(sf, text) {
  const edits = [];
  const templates = new Set();

  function visit(node) {
    if (ts.isTemplateExpression(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const raw = node.getText(sf);
      if (PERSIAN.test(raw)) templates.add(node);
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);

  function add(start, end, replacement) {
    if (start === end) return;
    edits.push({ start, end, text: replacement });
  }

  function visitEdit(node) {
    if (templates.has(node) && ts.isNoSubstitutionTemplateLiteral(node)) {
      const cooked = node.text;
      if (PERSIAN.test(cooked)) {
        const { key } = keyFor(cooked);
        add(node.getStart(sf), node.end, `copy(locale, "${key}")`);
      }
      return;
    }
    if (templates.has(node) && ts.isTemplateExpression(node)) {
      const parts = [];
      const values = [];
      const head = node.head.text;
      if (head) parts.push(head);
      node.templateSpans.forEach((span, index) => {
        const expr = rewriteSnippet(span.expression.getText(sf));
        const name = `v${index}`;
        parts.push(`{${name}}`);
        values.push(`${name}: ${expr}`);
        if (span.literal.text) parts.push(span.literal.text);
      });
      const message = parts.join("");
      if (PERSIAN.test(message)) {
        const { key } = keyFor(message);
        const args =
          values.length > 0 ? `, { ${values.join(", ")} }` : "";
        add(node.getStart(sf), node.end, `copy(locale, "${key}"${args})`);
      }
      return;
    }
    if (
      (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
      PERSIAN.test(node.text) &&
      !isSkippedString(node) &&
      !insideReplacedTemplate(node, templates)
    ) {
      const { key } = keyFor(node.text);
      const call = `copy(locale, "${key}")`;
      if (ts.isJsxAttribute(node.parent)) add(node.getStart(sf), node.end, `{${call}}`);
      else add(node.getStart(sf), node.end, call);
    }
    if (ts.isJsxText(node) && PERSIAN.test(node.getText(sf))) {
      const { key } = keyFor(node.getText(sf));
      add(node.getStart(sf), node.end, `{copy(locale, "${key}")}`);
    }
    if (
      ts.isRegularExpressionLiteral(node) &&
      PERSIAN.test(node.getText(sf))
    ) {
      const next = node.getText(sf).replace(/[\u0600-\u06FF]/g, (ch) => {
        return `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`;
      });
      add(node.getStart(sf), node.end, next);
    }
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      KNOWN.includes(node.expression.text) &&
      !insideReplacedTemplate(node, templates)
    ) {
      const first = node.arguments[0];
      const firstText = first ? first.getText(sf) : "";
      if (firstText !== "locale") {
        const open = node.expression.end;
        add(open, open + 1, node.arguments.length ? "(locale, " : "(locale");
      }
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "toLocaleString" &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0]) &&
      node.arguments[0].text === "fa-IR" &&
      !insideReplacedTemplate(node, templates)
    ) {
      const arg = node.arguments[0];
      add(
        arg.getStart(sf),
        arg.end,
        'locale === "en" ? "en-US" : "fa-IR"',
      );
    }
    ts.forEachChild(node, visitEdit);
  }
  visitEdit(sf);
  return edits;
}

function applyEdits(text, edits) {
  const ordered = [...edits].sort((a, b) => b.start - a.start || b.end - a.end);
  let next = text;
  let last = Infinity;
  for (const edit of ordered) {
    if (edit.end > last) continue;
    next = next.slice(0, edit.start) + edit.text + next.slice(edit.end);
    last = edit.start;
  }
  return next;
}

function hasBareCopy(node) {
  let found = false;
  function walk(n, inFn) {
    if (found) return;
    if (n !== node && isFunction(n)) {
      ts.forEachChild(n, (child) => walk(child, true));
      return;
    }
    if (
      !inFn &&
      ts.isCallExpression(n) &&
      ts.isIdentifier(n.expression) &&
      n.expression.text === "copy"
    ) {
      found = true;
    }
    ts.forEachChild(n, (child) => walk(child, inFn));
  }
  walk(node, false);
  return found;
}

function wrapBareCopies(text, fileName) {
  const sf = parse(text, fileName);
  const edits = [];
  const wrapped = [];
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt) || !hasBareCopy(stmt)) continue;
    if (stmt.declarationList.declarations.length !== 1) {
      console.warn(`skip multi-declaration wrap in ${fileName}`);
      continue;
    }
    const decl = stmt.declarationList.declarations[0];
    if (!decl.initializer || !ts.isIdentifier(decl.name)) continue;
    const name = decl.name.text;
    const exported = stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    const init = text.slice(decl.initializer.getStart(sf), decl.initializer.end);
    const type = decl.type ? `: ${text.slice(decl.type.getStart(sf), decl.type.end)}` : "";
    edits.push({
      start: stmt.getStart(sf),
      end: stmt.end,
      text: `${exported ? "export " : ""}function ${name}(locale: string)${type} {\n  return ${init};\n}`,
    });
    wrapped.push(name);
  }
  let next = applyEdits(text, edits);
  if (wrapped.length === 0) return next;
  const again = parse(next, fileName);
  const refEdits = [];
  function visit(node) {
    if (
      ts.isIdentifier(node) &&
      wrapped.includes(node.text) &&
      !(ts.isFunctionDeclaration(node.parent) && node.parent.name === node)
    ) {
      const parent = node.parent;
      const isPropertyName =
        ts.isPropertyAccessExpression(parent) && parent.name === node;
      const isAlreadyCalled =
        ts.isCallExpression(parent) &&
        parent.expression === node &&
        parent.arguments[0] &&
        ts.isIdentifier(parent.arguments[0]) &&
        parent.arguments[0].text === "locale";
      if (!isPropertyName && !isAlreadyCalled) {
        refEdits.push({
          start: node.getStart(again),
          end: node.end,
          text: `${node.text}(locale)`,
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(again);
  return applyEdits(next, refEdits);
}

function declaresLocale(fn, sf) {
  if (fn.node.parameters?.some((p) => p.name && ts.isIdentifier(p.name) && p.name.text === "locale")) {
    return true;
  }
  let found = false;
  function walk(node, nested) {
    if (nested) return;
    if (node !== fn.node && isFunction(node)) {
      ts.forEachChild(node, (child) => walk(child, true));
      return;
    }
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === "locale"
    ) {
      found = true;
    }
    ts.forEachChild(node, (child) => walk(child, false));
  }
  if (fn.node.body) walk(fn.node.body, false);
  return found;
}

function componentAncestor(fn) {
  let current = fn;
  while (current) {
    if (current.isComponent) return current;
    current = current.parentFn;
  }
  return null;
}

function isComponentLike(node) {
  const name = functionName(node);
  if (name && (/^[A-Z]/.test(name) || /^use[A-Z]/.test(name))) return true;
  if (
    ts.isFunctionDeclaration(node) &&
    node.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)
  ) {
    return true;
  }
  let hook = false;
  function walk(n, nested) {
    if (hook || nested) return;
    if (n !== node && isFunction(n)) {
      ts.forEachChild(n, (c) => walk(c, true));
      return;
    }
    if (
      ts.isCallExpression(n) &&
      ts.isIdentifier(n.expression) &&
      /^use[A-Z0-9]/.test(n.expression.text)
    ) {
      hook = true;
    }
    ts.forEachChild(n, (c) => walk(c, false));
  }
  walk(node, false);
  return hook;
}

function threadLocale(text, fileName) {
  const sf = parse(text, fileName);
  const funcs = [];
  function visit(node, parentFn) {
    if (isFunction(node)) {
      const info = {
        node,
        parentFn,
        name: functionName(node),
        isComponent: isComponentLike(node),
        direct: false,
        addParam: false,
        inject: false,
      };
      funcs.push(info);
      ts.forEachChild(node, (child) => visit(child, info));
      return;
    }
    ts.forEachChild(node, (child) => visit(child, parentFn));
  }
  visit(sf, null);

  function nearest(node) {
    let current = node.parent;
    while (current) {
      if (isFunction(current)) return funcs.find((fn) => fn.node === current) ?? null;
      current = current.parent;
    }
    return null;
  }

  function markIdentifiers(node) {
    if (ts.isIdentifier(node) && node.text === "locale") {
      const parent = node.parent;
      const isDecl =
        (ts.isParameter(parent) && parent.name === node) ||
        (ts.isVariableDeclaration(parent) && parent.name === node);
      if (!isDecl) {
        const fn = nearest(node);
        if (fn) fn.direct = true;
      }
    }
    ts.forEachChild(node, markIdentifiers);
  }
  markIdentifiers(sf);

  for (const fn of funcs) {
    if (!fn.direct || declaresLocale(fn, sf)) continue;
    const comp = componentAncestor(fn);
    if (comp) comp.inject = true;
    else fn.addParam = true;
  }

  const named = new Map();
  for (const fn of funcs) {
    if (!fn.name) continue;
    const list = named.get(fn.name) ?? [];
    list.push(fn);
    named.set(fn.name, list);
  }

  let grew = true;
  while (grew) {
    grew = false;
    function walk(node) {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression)
      ) {
        const list = (named.get(node.expression.text) ?? []).filter((fn) => fn.addParam);
        if (list.length === 1) {
          const caller = nearest(node);
          if (caller) {
            const supplied =
              declaresLocale(caller, sf) ||
              caller.addParam ||
              caller.inject ||
              Boolean(componentAncestor(caller)?.inject);
            if (!supplied) {
              const comp = componentAncestor(caller);
              if (comp) {
                if (!comp.inject) {
                  comp.inject = true;
                  grew = true;
                }
              } else if (!caller.addParam) {
                caller.addParam = true;
                grew = true;
              }
            }
          }
        }
      }
      ts.forEachChild(node, walk);
    }
    walk(sf);
  }

  const edits = [];
  for (const fn of funcs) {
    if (fn.addParam && !fn.node.parameters?.some((p) => p.name && ts.isIdentifier(p.name) && p.name.text === "locale")) {
      const open = fn.node.parameters?.pos != null ? text.lastIndexOf("(", fn.node.parameters.pos) : -1;
      const paren = fn.node.getChildren(sf).find((child) => child.kind === ts.SyntaxKind.OpenParenToken);
      if (paren) {
        const hasArgs = (fn.node.parameters?.length ?? 0) > 0;
        edits.push({
          start: paren.end,
          end: paren.end,
          text: hasArgs ? "locale: string, " : "locale: string",
        });
      } else if (open >= 0) {
        edits.push({ start: open + 1, end: open + 1, text: "locale: string, " });
      }
    }
    if (fn.inject && !declaresLocale(fn, sf)) {
      const body = fn.node.body;
      if (body && ts.isBlock(body)) {
        edits.push({
          start: body.getStart(sf) + 1,
          end: body.getStart(sf) + 1,
          text: "\n  const locale = useLocale();\n",
        });
      } else if (body) {
        const expr = text.slice(body.getStart(sf), body.end);
        edits.push({
          start: body.getStart(sf),
          end: body.end,
          text: `{\n  const locale = useLocale();\n  return (${expr});\n}`,
        });
      }
    }
  }

  function walkCalls(node) {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const list = (named.get(node.expression.text) ?? []).filter((fn) => fn.addParam);
      if (list.length === 1) {
        const first = node.arguments[0];
        const firstText = first ? first.getText(sf) : "";
        if (firstText !== "locale") {
          const paren = node.getChildren(sf).find((child) => child.kind === ts.SyntaxKind.OpenParenToken);
          if (paren) {
            edits.push({
              start: paren.end,
              end: paren.end,
              text: node.arguments.length ? "locale, " : "locale",
            });
          }
        }
      }
    }
    ts.forEachChild(node, walkCalls);
  }
  walkCalls(sf);
  return { text: applyEdits(text, edits), needsLocale: funcs.some((fn) => fn.inject), needsCopy: text.includes("copy(locale") || edits.length > 0 && text.includes("copy(") };
}

function ensureImports(text, needs) {
  let next = text;
  const insertAt = () => {
    const directive = next.match(/^\s*["']use (?:client|server)["'];\s*\n/);
    return directive ? directive[0].length : 0;
  };
  if (needs.copy && !next.includes('from "@/i18n/copy"')) {
    const at = insertAt();
    next = `${next.slice(0, at)}import { copy } from "@/i18n/copy";\n${next.slice(at)}`;
  }
  if (needs.locale) {
    const imported = /import\s*\{[^}]*\buseLocale\b[^}]*\}\s*from\s*["']next-intl["']/.test(next);
    if (!imported) {
      if (/import\s*\{[^}]*\}\s*from\s*["']next-intl["']/.test(next)) {
        next = next.replace(
          /import\s*\{([^}]*)\}\s*from\s*(["']next-intl["']);/,
          (full, names, spec) => {
            if (/\buseLocale\b/.test(names)) return full;
            return `import { ${names.trim().replace(/,\s*$/, "")}, useLocale } from ${spec};`;
          },
        );
      } else {
        const at = insertAt();
        next = `${next.slice(0, at)}import { useLocale } from "next-intl";\n${next.slice(at)}`;
      }
    }
  }
  return next;
}

function replaceComments(text, fileName, archive) {
  const sf = parse(text, fileName);
  const ranges = new Map();
  function visit(node) {
    for (const group of [
      ts.getLeadingCommentRanges(text, node.getFullStart()) ?? [],
      ts.getTrailingCommentRanges(text, node.end) ?? [],
    ]) {
      for (const range of group) {
        const body = text.slice(range.pos, range.end);
        if (PERSIAN.test(body)) ranges.set(range.pos, range);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  const edits = [];
  for (const range of ranges.values()) {
    const body = text.slice(range.pos, range.end);
    const key = `c${createHash("sha1").update(body).digest("hex").slice(0, 10)}`;
    archive[key] = { file: fileName, text: body };
    const replacement = body.startsWith("//")
      ? "// Localized copy lives in the message catalog."
      : "/* Localized copy lives in the message catalog. */";
    edits.push({ start: range.pos, end: range.end, text: replacement });
  }
  return applyEdits(text, edits);
}

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === "node_modules" || name === "messages") continue;
      walk(full, out);
      continue;
    }
    if (!/\.(tsx|ts)$/.test(name)) continue;
    out.push(full);
  }
}

const files = [];
walk(root, files);
const archive = {};
let changed = 0;

for (const full of files) {
  const rel = path.relative(root, full);
  if (only && !rel.includes(only)) continue;
  const original = readFileSync(full, "utf8");
  if (
    !PERSIAN.test(original) &&
    !KNOWN.some((name) => original.includes(`${name}(`)) &&
    !original.includes("copy(") &&
    !original.includes("useLocale(")
  ) {
    continue;
  }
  const sf = parse(original, rel);
  let next = applyEdits(original, collectEdits(sf, original));
  next = wrapBareCopies(next, rel);
  const threaded = threadLocale(next, rel);
  next = threaded.text;
  next = ensureImports(next, {
    copy: next.includes("copy("),
    locale: next.includes("useLocale(") || threaded.needsLocale,
  });
  next = replaceComments(next, rel, archive);
  if (next !== original) {
    writeFileSync(full, next);
    changed += 1;
    console.log(rel);
  }
}

mkdirSync(copyDir, { recursive: true });
writeFileSync(path.join(copyDir, "fa.json"), `${JSON.stringify(faCatalog, null, 2)}\n`);
writeFileSync(path.join(copyDir, "en.json"), `${JSON.stringify(enCatalog, null, 2)}\n`);
writeFileSync(path.join(copyDir, "comment-archive.json"), `${JSON.stringify(archive, null, 2)}\n`);
console.log(`updated files: ${changed}`);
console.log(`copy keys: ${Object.keys(faCatalog).length}`);
