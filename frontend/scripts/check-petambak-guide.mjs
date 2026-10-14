import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const load = async (file) => {
  const code = ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
};
const { PETAMBAK_STEPS, readGuideProgress } = await load("../lib/petambak-guide.ts");
const { canAccess } = await load("../lib/roleAccess.ts");
const { ENGLISH } = await load("../lib/translations.ts");
let checks = 0;
const equal = (a, b, label) => { assert.deepEqual(a, b, label); checks++; };
for (const raw of [null, "", "broken", "null", "[]", "true", "42", '{}', '{"step":-1,"completed":false}', '{"step":10,"completed":false}', '{"step":1.5,"completed":false}', '{"step":"1","completed":false}', '{"step":1,"completed":"false"}']) equal(readGuideProgress(raw), { step: 0, completed: false }, "Invalid stored progress resets safely: " + raw);
for (let step = 0; step < PETAMBAK_STEPS.length; step++) for (const completed of [false, true]) equal(readGuideProgress(JSON.stringify({ step, completed })), { step, completed }, "Valid stored progress is preserved");
equal(PETAMBAK_STEPS.length, 10, "All ten documentation steps exist");
for (const step of PETAMBAK_STEPS) {
  equal(canAccess("petambak", step.path), true, "Every guide destination is accessible to farmers");
  equal(/^[a-z-]+$/.test(step.target), true, "Guide anchors are fixed CSS-safe identifiers");
  for (const field of ["title", "action", "result"]) equal(typeof ENGLISH[step[field]], "string", "Guide documentation has an English translation");
}
equal(canAccess("petambak", "/dashboard/guide"), true, "Farmer can access their guide");
equal(canAccess("tamu", "/dashboard/guide"), false, "Guest cannot access the protected guide");
equal(canAccess("admin", "/dashboard/guide"), false, "Guide route is limited to the farmer experience");
console.log(JSON.stringify({ checks, result: "passed" }));
