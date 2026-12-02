import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";
import * as THREE from "three";

const module = { exports: {} };
vm.runInNewContext(
  ts.transpile(readFileSync("src/components/environmentDetails.ts", "utf8"), {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.CommonJS,
  }),
  { module, exports: module.exports, require: (name) => name === "three" ? THREE : {} },
);
const { createEnvironmentDetails } = module.exports;

test("natural understory includes shrubs, stones, pebbles, flowers and ferns", () => {
  const details = createEnvironmentDetails();
  const expected = {
    "environment-stones": 260,
    "environment-pebbles": 1500,
    "environment-flowers": 1800,
    "environment-ferns": 900,
  };
  const shrubs = details.root.children.filter(mesh => mesh.name.startsWith("environment-shrubs-"));
  assert.equal(shrubs.reduce((sum, mesh) => sum + mesh.count, 0), 1200);
  assert.equal(shrubs.length, 4);
  for (const [name, count] of Object.entries(expected)) {
    const mesh = details.root.getObjectByName(name);
    assert.ok(mesh?.isInstancedMesh, name);
    assert.equal(mesh.count, count);
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
  }
  details.dispose();
});

test("all details stay outside the editable clearing and are deterministic", () => {
  const bounds = new THREE.Box3(new THREE.Vector3(-12, 0, -8), new THREE.Vector3(12, 10, 8));
  const a = createEnvironmentDetails();
  const b = createEnvironmentDetails();
  a.setBounds(bounds);
  b.setBounds(bounds);
  for (const name of ["environment-shrubs-1", "environment-shrubs-2", "environment-shrubs-3", "environment-shrubs-4", "environment-stones", "environment-pebbles", "environment-flowers", "environment-ferns"]) {
    const first = a.root.getObjectByName(name);
    const second = b.root.getObjectByName(name);
    assert.deepEqual(first.instanceMatrix.array, second.instanceMatrix.array);
    const matrix = new THREE.Matrix4();
    const quadrants = new Set();
    let farthest = 0;
    for (let i = 0; i < first.count; i++) {
      first.getMatrixAt(i, matrix);
      if (Math.abs(matrix.determinant()) < 1e-10) continue;
      const x = matrix.elements[12];
      const z = matrix.elements[14];
      assert.ok(Math.abs(x) > 16.8 || Math.abs(z) > 12.8);
      quadrants.add(`${x < 0 ? "W" : "E"}${z < 0 ? "N" : "S"}`);
      farthest = Math.max(farthest, Math.hypot(x, z));
    }
    assert.equal(quadrants.size, 4, `${name} should populate all landscape directions`);
    assert.ok(farthest > 35, `${name} should extend beyond the near-site perimeter`);
  }
  a.dispose();
  b.dispose();
});

test("biome changes recolor the understory and keep coastal details on land", () => {
  const details = createEnvironmentDetails();
  const bounds = new THREE.Box3(new THREE.Vector3(-12, 0, -8), new THREE.Vector3(12, 10, 8));
  details.setBounds(bounds);
  const shrubs = details.root.children.filter(mesh => mesh.name.startsWith("environment-shrubs-"));
  const gardenColors = shrubs.map(shrub => Array.from(shrub.instanceColor.array));
  for (const theme of ["jungle", "forest", "desert", "twilight", "autumn", "alpine", "coast", "garden"]) {
    details.setTheme(theme);
    assert.ok(shrubs.every(shrub => shrub.count === 300 && shrub.instanceMatrix.array.every(Number.isFinite)));
  }
  details.setTheme("coast");
  const shore = 10 + 7;
  for (const name of ["environment-shrubs-1", "environment-shrubs-2", "environment-shrubs-3", "environment-shrubs-4", "environment-stones", "environment-pebbles", "environment-flowers", "environment-ferns"]) {
    const mesh = details.root.getObjectByName(name);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      if (Math.abs(matrix.determinant()) < 1e-10) continue;
      assert.ok(matrix.elements[14] < shore - 1);
    }
  }
  details.setTheme("garden");
  shrubs.forEach((shrub, i) => assert.deepEqual(Array.from(shrub.instanceColor.array), gardenColors[i]));
  details.dispose();
});
