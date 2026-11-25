import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const compile = (name) => ts.transpileModule(readFileSync(new URL(name, import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText;
const load = (name) => import(`data:text/javascript;base64,${Buffer.from(compile(name)).toString("base64")}`);
const { GUIDE_PROFILES, GUIDE_PARAMETERS, GUIDE_SOURCES, TECHNICAL_GUIDE, guideBands, formatGuideBand } = await load("../lib/water-quality-guide.ts");
const { nitrogenValues } = await load("../lib/nitrogen.ts");
let checks = 0;
const check = (value, label) => { assert(value, label); checks++; };
const includes = (band, value) => (band.minInclusive ? value >= band.min : value > band.min) && (band.maxInclusive ? value <= band.max : value < band.max);
check(GUIDE_PROFILES.length === 4 && new Set(GUIDE_PROFILES.map(profile => profile.id)).size === 4, "Four distinct commodity profiles");
for (const profile of GUIDE_PROFILES) {
  assert.deepEqual(Object.keys(profile.rules).sort(), Object.keys(GUIDE_PARAMETERS).sort()); checks++;
  for (const [key, rule] of Object.entries(profile.rules)) {
    const domain = GUIDE_PARAMETERS[key].domain;
    check(domain[0] <= rule.warning[0] && rule.warning[0] <= rule.normal[0] && rule.normal[0] <= rule.ideal[0], `${profile.id}/${key} lower bounds are nested`);
    check(rule.ideal[1] <= rule.normal[1] && rule.normal[1] <= rule.warning[1] && rule.warning[1] <= domain[1], `${profile.id}/${key} upper bounds are nested`);
    check(rule.sources.length > 0 && rule.sources.every(id => GUIDE_SOURCES[id]?.url.startsWith("https://")), `${profile.id}/${key} has primary references`);
    const categories = guideBands(rule, domain);
    check(categories.length === 4 && categories.every(bands => bands.length > 0), `${profile.id}/${key} defines all four categories`);
    const edges = [...domain, ...rule.ideal, ...rule.normal, ...rule.warning].filter(Number.isFinite);
    const samples = new Set(edges.flatMap(value => [value - 1e-7, value, value + 1e-7]).filter(value => value >= domain[0] && value <= domain[1]));
    for (const value of samples)
      check(categories.flat().filter(band => includes(band, value)).length === 1, `${profile.id}/${key} has no category gaps or overlaps at ${value}`);
    for (const band of categories.flat())
      check(!/NaN|Infinity/.test(formatGuideBand(band)), `${profile.id}/${key} renders open limits readably`);
  }
  for (const ph of profile.exampleSalinity >= 5 ? [7.8, 8, 8.3] : [7, 7.5, 8]) {
    const result = nitrogenValues({ values: { ammonia: 1, temperature: 28, ph, salinity: profile.exampleSalinity }, nitrogen: { ammoniaForm: "nh3" } });
    check(Number.isFinite(result.tan) && result.tan > 0, `${profile.id} TAN examples stay in the equilibrium method domain`);
    const last = guideBands(profile.rules.ammonia, [0, Infinity]).at(-1)[0];
    check(formatGuideBand(last, result.tan).startsWith(">"), "TAN danger remains an upper limit after unit conversion");
  }
}
const nitrite = guideBands(GUIDE_PROFILES[0].rules.nitrite, [0, Infinity])[0][0];
check(formatGuideBand(nitrite) === "≤ 0,05", "Nitrite nitrogen keeps its N basis");
check(formatGuideBand(nitrite, 46 / 14) === "≤ 0,16428571", "NO2 conversion uses 46/14");
const nitrate = guideBands(GUIDE_PROFILES[0].rules.nitrate, [0, Infinity])[0][0];
check(formatGuideBand(nitrate, 62 / 14) === "≤ 110,71428571", "NO3 conversion uses 62/14");
check(TECHNICAL_GUIDE.length === 7 && TECHNICAL_GUIDE.every(row => row.categories.length === 4), "Seven device/electricity parameters each have four categories");
console.log(`PASS ${checks} water quality guide assertions`);
