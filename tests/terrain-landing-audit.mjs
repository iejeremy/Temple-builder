import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

// Guards the initial visitor flow separately from the full editing workspace.
const page=readFileSync('src/app/page.tsx','utf8');

test('new visitors see a dedicated terrain chooser before any builder chrome',()=>{
  assert.ok(page.includes('{!hostedView&&terrainChosen&&<>'));
  assert.ok(page.includes('{!hostedView&&!terrainChosen&&<section aria-label="Choose your terrain"'));
  assert.ok(page.includes('<h1 className="mt-3 font-serif text-4xl leading-tight text-white drop-shadow-lg sm:text-6xl">Choose your terrain</h1>'));
  assert.ok(page.includes('sceneryThemes.map((id)=>'));
  assert.ok(page.includes('onClick={()=>setScenery(id)}'));
  assert.ok(page.includes('onClick={()=>setTerrainChosen(true)}'));
});

test('hosted read-only visits do not get intercepted by the terrain chooser',()=>{
  assert.ok(page.includes('const hostedView=hosted?.mode==="view"'));
  assert.ok(page.includes('{!hostedView&&!terrainChosen&&<section aria-label="Choose your terrain"'));
});

test('existing builder tools remain in the post-selection experience',()=>{
  for(const control of ['data-builder-bottom-toolbar','Explore six designs','Start from a foundation','Clear site','site-columns','scenery']) {
    assert.ok(page.includes(control), 'Missing retained builder feature: '+control);
  }
});
