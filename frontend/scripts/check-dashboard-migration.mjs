import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import ts from "typescript";

const root = resolve(new URL("..", import.meta.url).pathname);
const files = new Set(), pending = [join(root, "app/dashboard/layout.tsx")];
for (const entry of readdirSync(join(root, "app/dashboard"), { withFileTypes: true })) {
  const page = join(root, "app/dashboard", entry.name, "page.tsx");
  if (entry.isDirectory() && existsSync(page)) pending.push(page);
}
pending.push(join(root, "app/dashboard/page.tsx"));
const issues = [];
while (pending.length) {
  const file = pending.pop();
  if (files.has(file)) continue;
  files.add(file);
  const source = readFileSync(file, "utf8");
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  for (const node of ast.statements) {
    if (!(ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) || !node.moduleSpecifier || !ts.isStringLiteral(node.moduleSpecifier)) continue;
    const name = node.moduleSpecifier.text;
    const base = name.startsWith("@/") ? resolve(root, name.slice(2)) : name.startsWith(".") ? resolve(dirname(file), name) : undefined;
    if (!base) continue;
    const imported = [base + ".tsx", base + ".ts", join(base, "index.tsx"), join(base, "index.ts")].find(existsSync);
    if (imported) pending.push(imported);
  }
  if (!file.endsWith(".tsx") || !file.includes("/components/") && !file.includes("/app/dashboard/")) continue;
  const forbidden = /(?:\b(?:bg|text|border|ring|accent|from|via|to)-teal-\d|\brounded-(?:xl|2xl|3xl)\b|\bbg-(?:gradient|linear)-|Times New Roman)/g;
  for (const match of source.matchAll(forbidden)) {
    const line = source.slice(0, match.index).split("\n").length;
    issues.push(`${file.slice(root.length + 1)}:${line}: ${match[0]}`);
  }
}
assert.deepEqual(issues, [], "Reachable dashboard components must not reintroduce the old visual system");
const css = readFileSync(join(root, "app/dashboard/nexlink.css"), "utf8");
assert(!css.includes("--color-teal-"), "Dashboard theme must not rely on remapping the old teal palette");
const components = readFileSync(join(root, "app/dashboard/nexlink-components.css"), "utf8");
for (const name of ["card", "panel", "field", "button", "badge", "alert", "empty", "modal", "disclosure", "tabs", "table", "code", "chart-toolbar", "switch", "farmer-nav-item"])
  assert(components.includes(`.dashboard-${name}`), "Shared dashboard component style: " + name);
console.log(`PASS dashboard migration audit across ${files.size} reachable modules and all dashboard routes`);
