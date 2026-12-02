import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";

function loadTypeScript(path, dependencies = {}) {
  const module = { exports: {} };
  vm.runInNewContext(
    ts.transpile(readFileSync(path, "utf8"), {
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.CommonJS,
    }),
    {
      module,
      exports: module.exports,
      require: (name) => {
        if (dependencies[name]) return dependencies[name];
        throw new Error(`Unexpected dependency: ${name}`);
      },
    },
  );
  return module.exports;
}

const progression = loadTypeScript("src/components/worldProgression.ts");
const storageModule = loadTypeScript("src/components/worldStorage.ts", {
  "./worldProgression": progression,
});

test("one world starts with one unlocked region in the selected biome", () => {
  const world = progression.createPersistentWorld("jungle", new Date("2026-12-02T12:00:00.000Z"));
  assert.equal(world.regions.length, 1);
  assert.equal(world.startingBiome, "jungle");
  assert.equal(world.regions[0].status, "unlocked");
  assert.equal(progression.isPersistentWorld(world), true);
});

test("plot lifecycle persists discovery, claim, clearing and one-time rewards", () => {
  let world = progression.createPersistentWorld("forest");
  let result = progression.discoverPlot(world, "region-start", "plot-1");
  assert.equal(result.ok, true);
  world = result.world;

  result = progression.claimPlot(world, "plot-1");
  assert.equal(result.ok, true);
  world = result.world;

  result = progression.startPlotClearing(world, "plot-1");
  assert.equal(result.ok, true);
  world = result.world;

  result = progression.setPlotClearingProgress(world, "plot-1", 0.6);
  assert.equal(result.ok, true);
  world = result.world;
  assert.equal(world.regions[0].plots[0].clearingProgress, 0.6);

  result = progression.setPlotClearingProgress(world, "plot-1", 1);
  assert.equal(result.ok, true);
  world = result.world;
  assert.equal(world.regions[0].plots[0].status, "cleared");

  result = progression.grantClearingReward(world, "plot-1", 25);
  assert.equal(result.ok, true);
  world = result.world;
  assert.equal(world.earnedRewards, 25);
  assert.equal(world.regions[0].plots[0].clearingRewardGranted, true);

  result = progression.grantClearingReward(world, "plot-1", 25);
  assert.equal(result.ok, false);
  assert.equal(world.earnedRewards, 25);
});

test("new biome regions expand the same world and locked regions cannot receive plots", () => {
  let world = progression.createPersistentWorld("jungle");
  const lockedWorld = {
    ...world,
    regions: [...world.regions, { id: "region-locked", biome: "desert", status: "locked", plots: [] }],
  };
  assert.equal(progression.discoverPlot(lockedWorld, "region-locked", "plot-x").reason, "region-locked");

  const result = progression.unlockRegion(world, "region-desert", "desert", ["plot-desert"]);
  assert.equal(result.ok, true);
  world = result.world;
  assert.equal(world.id, "world-home");
  assert.equal(world.regions.length, 2);
  assert.equal(world.regions[1].biome, "desert");
});

test("world save uses a separate key and refuses malformed data", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value),
  };
  const world = progression.createPersistentWorld("alpine");
  assert.equal(storageModule.savePersistentWorld(storage, world), true);
  assert.equal(values.has("echoes-temple-world-v1"), true);
  assert.equal(values.has("echoes-temple-builder-v1"), false);
  assert.equal(storageModule.loadPersistentWorld(storage).status, "valid");

  values.set("echoes-temple-world-v1", "{broken");
  assert.equal(storageModule.loadPersistentWorld(storage).status, "invalid");
  assert.equal(storageModule.savePersistentWorld(storage, { ...world, earnedRewards: -1 }), false);
  assert.equal(values.get("echoes-temple-world-v1"), "{broken");
});
