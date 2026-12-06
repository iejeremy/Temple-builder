import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const page=readFileSync('src/app/page.tsx','utf8');

test('new visitors see a dedicated terrain chooser before any builder chrome',()=>{
  assert.match(page, /!hostedView&&terrainChosen&&<>\\s*<header data-builder-top-toolbar/);
  assert.match(page, /!hostedView&&!terrainChosen&&<section aria-label="Choose your terrain"/);
  assert.match(page, /<h1[^>]*>Choose your terrain<\\/h1>/);
  assert.match(page, /sceneryThemes\\.map\\(\\(id\\)=>/);
  assert.match(page, /onClick=\\{\\(\\)=>setScenery\\(id\\)\\}/);
  assert.match(page, /onClick=\\{\\(\\)=>setTerrainChosen\\(true\\)\\}/);
});

test('hosted read-only visits do not get intercepted by the terrain chooser',()=>{
  assert.match(page, /!hostedView&&!terrainChosen&&<section aria-label="Choose your terrain"/);
  assert.match(page, /const hostedView=hosted\\?\\.mode==="view"/);
});

test('existing builder tools remain in the post-selection experience',()=>{
  for(const control of ['data-builder-bottom-toolbar','Explore six designs','Start from a foundation','Clear site','site-columns','scenery']) {
    assert.ok(page.includes(control), 'Missing retained builder feature: '+control);
  }
});
