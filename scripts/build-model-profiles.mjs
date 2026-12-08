import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chapters } from '../src/catalog.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const specDir = resolve(root, 'model-specs');
const publicDir = resolve(root, 'public/model-specs');
const courseDir = resolve(root, 'math-courses');
const courseLevels = ['Elementary School', 'Middle School', 'High School', 'University', 'Graduate School', 'Doctoral Level'];
const expected = chapters.flatMap(chapter => chapter.items.map(([name], index) => ({
  id: `${chapter.id}-${index + 1}`,
  chapter: chapter.id,
  chapterTitle: chapter.title,
  name,
})));
const validGeometry = new Set(['box', 'cylinder', 'sphere', 'torus', 'gear', 'rod', 'disc', 'pipe', 'belt', 'spring', 'wing', 'hull', 'propeller', 'cone', 'capsule', 'panel']);
const validMotion = new Set(['rotate', 'oscillate', 'translate', 'flow', 'pulse', 'swing', 'inflate']);
const errors = [];
const profiles = {};

const isVector3 = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
for (const topic of expected) {
  const path = resolve(specDir, `${topic.id}.json`);
  let profile;
  try {
    profile = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    errors.push(`${topic.id} ${topic.name}: missing or invalid JSON (${error.message})`);
    continue;
  }
  if (profile.id !== topic.id || profile.chapter !== topic.chapter || !profile.name?.trim()) errors.push(`${topic.id}: topic identity mismatch`);
  if (!profile.modelFamily?.trim() || !profile.principle?.trim() || !profile.studyQuestion?.trim() || !profile.caveat?.trim()) errors.push(`${topic.id}: missing model family, principle, question or caveat`);
  if (!Array.isArray(profile.parts) || profile.parts.length !== 8) errors.push(`${topic.id}: expected exactly 8 parts`);
  const partIds = new Set((profile.parts || []).map(part => part.id));
  if (partIds.size !== 8 || (profile.parts || []).some(part => !part.id || !part.label || !part.function || !validGeometry.has(part.geometry))) errors.push(`${topic.id}: part IDs, labels, functions or geometry invalid`);
  for (const part of profile.parts || []) {
    if (!isVector3(part.position) || !isVector3(part.scale) || !isVector3(part.explodeOffset) || part.scale.some(value => value <= 0) || Math.hypot(...(part.explodeOffset || [0, 0, 0])) <= 0 || !/^#[0-9a-fA-F]{6}$/.test(part.color || '')) errors.push(`${topic.id}/${part.id}: invalid 3D transform or color`);
  }
  if (!Array.isArray(profile.energyPath) || profile.energyPath.length < 3 || profile.energyPath.some(step => !step?.trim())) errors.push(`${topic.id}: energyPath must contain at least 3 non-empty steps`);
  if (!Array.isArray(profile.animationStages) || profile.animationStages.length !== 4) errors.push(`${topic.id}: expected exactly 4 animation stages`);
  for (const stage of profile.animationStages || []) {
    if (!stage.title?.trim() || !stage.explanation?.trim() || !Array.isArray(stage.activeParts) || stage.activeParts.length < 1 || stage.activeParts.some(id => !partIds.has(id))) errors.push(`${topic.id}: invalid stage or unresolved active part`);
  }
  if (!Array.isArray(profile.motionPlans) || profile.motionPlans.length < 2 || profile.motionPlans.some(motion => !partIds.has(motion.partId) || !validMotion.has(motion.mode) || !isVector3(motion.axis) || Math.hypot(...(motion.axis || [0, 0, 0])) <= 0 || !Number.isFinite(motion.amplitude) || motion.amplitude < 0 || !Number.isFinite(motion.rate) || motion.rate <= 0)) errors.push(`${topic.id}: invalid motion plan`);
  if (!Array.isArray(profile.explodedSequence) || profile.explodedSequence.length !== 8 || new Set(profile.explodedSequence).size !== 8 || profile.explodedSequence.some(id => !partIds.has(id))) errors.push(`${topic.id}: explodedSequence must list each part ID once`);
  if (!Array.isArray(profile.learningObjectives) || profile.learningObjectives.length !== 3 || profile.learningObjectives.some(goal => !goal?.trim())) errors.push(`${topic.id}: expected 3 non-empty learning objectives`);
  if (profile.profilePath && profile.profilePath !== path) errors.push(`${topic.id}: profilePath does not match its source file`);
  const requiresSafetySchematic = topic.chapter === 6 || topic.id === '8-6';
  if (requiresSafetySchematic && profile.designStatus !== 'Safety Schematic Model') errors.push(`${topic.id}: sensitive topics require the safety schematic status`);
  if (!requiresSafetySchematic && !['Mechanical Principles Model', 'Conceptual Engineering Model'].includes(profile.designStatus)) errors.push(`${topic.id}: unexpected design status`);
  let course;
  try {
    course = JSON.parse(readFileSync(resolve(courseDir, `${topic.id}.json`), 'utf8'));
  } catch (error) {
    errors.push(`${topic.id}: missing or invalid math course (${error.message})`);
  }
  if (course) {
    if (course.id !== topic.id || !course.title?.trim()) errors.push(`${topic.id}: math course identity mismatch`);
    if (!Array.isArray(course.equations) || course.equations.length !== 3) errors.push(`${topic.id}: expected exactly 3 formulas`);
    for (const [index, formula] of (course.equations || []).entries()) {
      if (!formula.name?.trim() || !formula.equation?.trim() || !formula.assumptions?.trim() || !Array.isArray(formula.variables) || formula.variables.length < 2 || formula.variables.some(variable => !variable.symbol?.trim() || !variable.meaning?.trim() || !variable.unit?.trim()) || !formula.workedExample?.question?.trim() || !Array.isArray(formula.workedExample.steps) || formula.workedExample.steps.length < 2 || !formula.workedExample.answer?.trim()) errors.push(`${topic.id}: formula ${index + 1} is incomplete`);
    }
    if (!Array.isArray(course.levels) || course.levels.length !== 6) errors.push(`${topic.id}: expected six learning levels`);
    for (const [index, level] of (course.levels || []).entries()) {
      if (level.level !== courseLevels[index] || !level.objective?.trim() || !level.prerequisites?.trim() || !level.lesson?.trim() || !level.activity?.trim() || !level.challenge?.trim()) errors.push(`${topic.id}: learning level ${index + 1} is incomplete or out of order`);
    }
  }
  const { profilePath, ...publicProfile } = profile;
  if (course) publicProfile.mathCourse = course;
  publicProfile.name = topic.name;
  publicProfile.chapterTitle = topic.chapterTitle;
  profiles[topic.id] = publicProfile;
}
const files = readdirSync(specDir).filter(name => name.endsWith('.json'));
if (files.length !== expected.length) errors.push(`Expected 151 source profile files, found ${files.length}`);
if (errors.length) {
  console.error(`Profile validation failed (${errors.length} issues):\n- ${errors.join('\n- ')}`);
  process.exitCode = 1;
} else {
  mkdirSync(publicDir, { recursive: true });
  for (const [id, profile] of Object.entries(profiles)) {
    writeFileSync(resolve(publicDir, `${id}.json`), `${JSON.stringify(profile, null, 2)}\n`, 'utf8');
    writeFileSync(resolve(specDir, `${id}.json`), `${JSON.stringify(profile, null, 2)}\n`, 'utf8');
  }
  const distinctPartSets = new Set(Object.values(profiles).map(profile => profile.parts.map(part => part.label).sort().join('|'))).size;
  console.log(`Validated ${expected.length} profiles; ${distinctPartSets} distinct part sets. Wrote lazy-load files to ${publicDir}`);
}
