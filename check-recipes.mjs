import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Read the same classic script used by index.html, including when opened via file://.
const source = readFileSync(new URL('./recipes.js', import.meta.url), 'utf8');
const recipes = runInNewContext(source + '\nrecipes');
const ids = new Set();
const reels = new Set();
const media = new Set();

for (const recipe of recipes) {
  const {id, sourceUrl, steps, cover, highlights = []} = recipe;
  assert.match(id, /^[a-z0-9-]+$/);
  assert(!ids.has(id), `Duplicate recipe: ${id}`);
  ids.add(id);
  const reel = sourceUrl && new URL(sourceUrl).pathname.match(/\/reel\/([^/]+)/)?.[1];
  if (reel) {
    assert(!reels.has(reel), `Duplicate reel: ${reel}`);
    reels.add(reel);
  }

  function checkFile(path) {
    assert(path.startsWith(`./assets/${id}/`) && !path.includes('..'), `Invalid path: ${path}`);
    assert(statSync(new URL(path, import.meta.url)).isFile(), path);
    media.add(path);
  }

  function checkPhoto(photo) {
    assert(Array.isArray(photo) && photo.length === 2 && photo[1]?.trim(), `Invalid photo in ${id}`);
    checkFile(photo[0]);
  }

  if (cover) checkPhoto(cover);
  highlights.forEach(checkPhoto);
  for (const path of [recipe.video, recipe.poster, recipe.finishedPhoto]) {
    if (path) checkFile(path);
  }
  assert(steps.length, `Missing steps: ${id}`);
  for (const step of steps) {
    if (step.seconds !== undefined) {
      assert(Number.isInteger(step.seconds) && step.seconds > 0, `Invalid timer: ${id} / ${step.title}`);
    }
    step.photos?.forEach(checkPhoto);
    if (step.photo) checkPhoto([step.photo, step.photoAlt]);
  }
}
console.log(`Checked ${ids.size} recipes and ${media.size} media files.`);
