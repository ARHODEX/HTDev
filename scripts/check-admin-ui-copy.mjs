import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve("apps/admin/src");
const skip = new Set([
  path.normalize("messages/fa.json"),
  path.normalize("messages/en.json"),
]);
const persian = /[\u0600-\u06FF]/;
const files = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === "node_modules") continue;
      walk(full);
      continue;
    }
    if (!/\.(tsx|ts)$/.test(name)) continue;
    const rel = path.relative(root, full);
    if (skip.has(path.normalize(rel))) continue;
    const text = readFileSync(full, "utf8");
    if (persian.test(text)) files.push(rel);
  }
}

walk(root);
console.log(`admin UI files still containing Persian: ${files.length}`);
for (const file of files.sort()) console.log(file);

const messageRoot = path.join(root, "messages");
const catalogErrors = [];

function flatten(value, prefix = "") {
  const out = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const [key, child] of Object.entries(value)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === "object" && !Array.isArray(child)) {
      Object.assign(out, flatten(child, next));
    } else {
      out[next] = child;
    }
  }
  return out;
}

function checkPair(faPath, enPath) {
  const fa = flatten(JSON.parse(readFileSync(faPath, "utf8")));
  const en = flatten(JSON.parse(readFileSync(enPath, "utf8")));
  const faKeys = new Set(Object.keys(fa));
  const enKeys = new Set(Object.keys(en));
  for (const key of faKeys) {
    if (!enKeys.has(key)) catalogErrors.push(`missing en key ${path.relative(root, enPath)} ${key}`);
  }
  for (const key of enKeys) {
    if (!faKeys.has(key)) catalogErrors.push(`missing fa key ${path.relative(root, faPath)} ${key}`);
  }
  for (const [key, value] of Object.entries(en)) {
    if (typeof value === "string" && persian.test(value)) {
      catalogErrors.push(`Persian in English catalog ${path.relative(root, enPath)} ${key}`);
    }
  }
}

checkPair(path.join(messageRoot, "fa.json"), path.join(messageRoot, "en.json"));
checkPair(
  path.join(messageRoot, "slices/enums.fa.json"),
  path.join(messageRoot, "slices/enums.en.json"),
);
checkPair(
  path.join(messageRoot, "slices/money.fa.json"),
  path.join(messageRoot, "slices/money.en.json"),
);
checkPair(
  path.join(messageRoot, "slices/errors.fa.json"),
  path.join(messageRoot, "slices/errors.en.json"),
);
checkPair(path.join(messageRoot, "copy/fa.json"), path.join(messageRoot, "copy/en.json"));
checkPair(
  path.join(messageRoot, "slices/seo-issues.fa.json"),
  path.join(messageRoot, "slices/seo-issues.en.json"),
);

console.log(`catalog problems: ${catalogErrors.length}`);
for (const line of catalogErrors.slice(0, 40)) console.log(line);
if (catalogErrors.length > 40) console.log(`… ${catalogErrors.length - 40} more`);
process.exit(files.length === 0 && catalogErrors.length === 0 ? 0 : 1);
