import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";

const module = { exports: {} };
vm.runInNewContext(
  ts.transpile(readFileSync("src/components/biomeEcology.ts", "utf8"), {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.CommonJS,
  }),
  { module, exports: module.exports },
);
const { biomeEcology, ecologyVisible } = module.exports;

test("each biome has a distinct density profile", () => {
  assert.equal(biomeEcology.jungle.trees, 1);
  assert.ok(biomeEcology.jungle.ferns > biomeEcology.desert.ferns);
  assert.ok(biomeEcology.forest.trees > biomeEcology.garden.trees);
  assert.ok(biomeEcology.desert.trees < biomeEcology.forest.trees);
  assert.ok(biomeEcology.desert.stones > biomeEcology.desert.trees);
  assert.equal(biomeEcology.coast.ferns, 0);
  assert.ok(biomeEcology.alpine.stones > biomeEcology.alpine.ferns);
});

test("ecology visibility is deterministic and respects density extremes", () => {
  assert.equal(ecologyVisible("jungle", "trees", 42), true);
  assert.equal(ecologyVisible("desert", "ferns", 42), false);
  for (let i = 0; i < 1000; i++) {
    assert.equal(ecologyVisible("forest", "shrubs", i), ecologyVisible("forest", "shrubs", i));
  }
  const visible = Array.from({ length: 10000 }, (_, i) => ecologyVisible("desert", "trees", i)).filter(Boolean).length;
  assert.ok(visible > 900 && visible < 1900, `desert tree share was ${visible / 10000}`);
});
