import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const viewer = await readFile(path.join(projectRoot, 'src/MechanismViewer.jsx'), 'utf8');
const englishRoot = path.join(projectRoot, 'public/model-specs');
const chineseRoot = path.join(projectRoot, 'public/locales/zh-Hant/model-specs');
const requiredPartFields = ['id', 'label', 'geometry', 'scale', 'position', 'color', 'explodeOffset', 'function'];
const requiredMotionFields = ['partId', 'mode', 'axis', 'amplitude', 'rate'];

async function loadProfiles(root) {
  const { readdir } = await import('node:fs/promises');
  const files = (await readdir(root)).filter(name => name.endsWith('.json')).sort();
  return Promise.all(files.map(async name => ({ name, data: JSON.parse(await readFile(path.join(root, name), 'utf8')) })));
}

const [englishProfiles, chineseProfiles] = await Promise.all([
  loadProfiles(englishRoot),
  loadProfiles(chineseRoot),
]);

test('canvas meshes are tagged and raycast recursively to their owning part', () => {
  assert.match(viewer, /part\.group\.traverse\(child\s*=>\s*\{\s*if\s*\(child\.isMesh\)\s*child\.userData\.partName\s*=\s*part\.name/s);
  assert.match(viewer, /new THREE\.Raycaster\(\)/);
  assert.match(viewer, /raycaster\.intersectObject\(assembly,\s*true\)/);
  assert.match(viewer, /setSelectedPart\(hit\.object\.userData\.partName\)/);
});

test('pointer gesture threshold and pointer identity prevent drag-to-select errors', () => {
  assert.match(viewer, /pointerStart\.pointerId !== event\.pointerId/);
  assert.match(viewer, /Math\.hypot\(event\.clientX - pointerStart\.x, event\.clientY - pointerStart\.y\)/);
  assert.match(viewer, /if \(distance > 7\) return/);
});

test('component chips remain selectable and selected parts receive visible highlight', () => {
  assert.match(viewer, /onClick=\{\(\) => setSelectedPart\(selectedPart === name \? '' : name\)\}/);
  assert.match(viewer, /part\.name === selectedPart/);
  assert.match(viewer, /material\.emissive\.set\(active \? '#8acb4a' : '#000000'\)/);
  assert.match(viewer, /aria-live="polite"/);
});

test('specification card exposes engineering fields and both language disclaimers', () => {
  for (const token of ['selectedProfilePart?.function', 'selectedProfilePart?.scale', 'selectedProfilePart?.position', 'selectedProfilePart?.explodeOffset', 'selectedMotionPlans', 'selectedColor']) {
    assert.ok(viewer.includes(token), `missing specification field binding: ${token}`);
  }
  assert.match(viewer, /geometryLabels\[selectedProfilePart\.geometry\]/);
  assert.match(viewer, /Vectors, sizes and animation parameters use relative teaching-model units/);
  assert.match(viewer, /相對教學模型單位/);
  assert.match(viewer, /Amplitude/);
  assert.match(viewer, /Rate/);
});

test('steam locomotive custom parts map to real 1-1 profile component IDs', async () => {
  const profile = JSON.parse(await readFile(path.join(englishRoot, '1-1.json'), 'utf8'));
  const profileIds = new Set(profile.parts.map(part => part.id));
  const mapText = viewer.match(/const specIds = \{([\s\S]*?)\n  \};/)?.[1];
  assert.ok(mapText, 'steam custom-part ID map is missing');
  const mappedIds = [...mapText.matchAll(/:\s*'([^']+)'/g)].map(match => match[1]);
  assert.ok(mappedIds.length > 0);
  for (const id of mappedIds) assert.ok(profileIds.has(id), `unrecognized steam profile ID: ${id}`);
  assert.match(viewer, /part\.id === selectedRuntimePart\?\.id/);
});

test('viewer removes pointer handlers and disposes cloned and owned materials on teardown', () => {
  for (const eventName of ['pointerdown', 'pointerup', 'pointermove']) {
    assert.match(viewer, new RegExp(`removeEventListener\\('${eventName}'`));
  }
  assert.match(viewer, /mechanics\.current\?\.selectionOriginals\?\.forEach\(material => material\.dispose\(\)\)/);
  assert.match(viewer, /child\.material = Array\.isArray\(child\.material\) \? child\.material\.map\(m => m\.clone\(\)\)/);
});

test('English and Traditional Chinese model profiles cover all 151 lessons and match', () => {
  assert.equal(englishProfiles.length, 151);
  assert.equal(chineseProfiles.length, 151);
  assert.deepEqual(englishProfiles.map(profile => profile.name), chineseProfiles.map(profile => profile.name));
});

test('all bilingual profiles provide complete component and motion specifications', () => {
  for (const profileSet of [englishProfiles, chineseProfiles]) {
    for (const { name, data } of profileSet) {
      assert.ok(Array.isArray(data.parts) && data.parts.length > 0, `${name}: no parts`);
      const ids = new Set(data.parts.map(part => part.id));
      assert.equal(ids.size, data.parts.length, `${name}: duplicate part IDs`);
      for (const part of data.parts) {
        for (const key of requiredPartFields) assert.ok(Object.hasOwn(part, key), `${name}/${part.id}: missing ${key}`);
        for (const key of ['scale', 'position', 'explodeOffset']) {
          assert.ok(Array.isArray(part[key]) && part[key].length === 3 && part[key].every(Number.isFinite), `${name}/${part.id}: invalid ${key}`);
        }
      }
      for (const motion of data.motionPlans || []) {
        for (const key of requiredMotionFields) assert.ok(Object.hasOwn(motion, key), `${name}: motion missing ${key}`);
        assert.ok(ids.has(motion.partId), `${name}: motion references unknown part ${motion.partId}`);
        assert.ok(Array.isArray(motion.axis) && motion.axis.length === 3 && motion.axis.every(Number.isFinite), `${name}: invalid motion axis`);
        assert.ok(Number.isFinite(motion.amplitude) && Number.isFinite(motion.rate), `${name}: nonnumeric motion parameter`);
      }
    }
  }
});
