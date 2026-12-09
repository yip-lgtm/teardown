import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Pause, Play, RotateCcw, Scan, ZoomIn, Sun, Layers } from 'lucide-react';

const mat = (color, metalness = .72, roughness = .3) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
const STEEL = mat('#97a4ad');
const DARK = mat('#27333b');
const LIME = mat('#c6fa65', .45, .3);
const COPPER = mat('#c4773d', .66, .3);
const BLUE = mat('#4376a5', .58, .3);
const GOLD = mat('#d7a952', .65, .24);
const SHARED_MATERIALS = new Set([STEEL, DARK, LIME, COPPER, BLUE, GOLD]);

function box(w, h, d, material, position = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function cylinder(radius, length, material, position = [0, 0, 0], axis = 'x') {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 48), material);
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function rodBetween(a, b, radius, material) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const delta = new THREE.Vector3().subVectors(end, start);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 20), material);
  mesh.position.copy(start).add(end).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  mesh.castShadow = true;
  return mesh;
}
function makeGear(radius, thickness, teeth, material) {
  const group = new THREE.Group();
  group.add(cylinder(radius * .78, thickness, material, [0, 0, 0], 'y'));
  for (let i = 0; i < teeth; i++) {
    const angle = (i / teeth) * Math.PI * 2;
    const tooth = box(radius * .3, thickness * .95, radius * .15, material);
    tooth.position.set(Math.cos(angle) * radius * .91, 0, Math.sin(angle) * radius * .91);
    tooth.rotation.y = -angle;
    group.add(tooth);
  }
  group.add(cylinder(radius * .15, thickness + .025, DARK, [0, 0, 0], 'y'));
  return group;
}
function classify(topic) {
  const t = `${topic.name} ${topic.detail} ${topic.chapterTitle}`;
  if (/engine|steam|turbine|generat|windmill|wind turbine|hydro|motor|fuel|electric|pump|propulsion|jet|propeller|rotor|aircraft|airship|flight|rocket/i.test(t)) return 'power';
  if (/ship|submarine|cable car|rail|shinkansen|vehicle|transport|conveyor|track/i.test(t)) return 'transport';
  if (/robot|robotic arm|weav|machin|machine tool|warehouse|production|harvest|bulldoz|nail|coding|staple|mahjong|pinsetter|autom/i.test(t)) return 'automation';
  if (/sensor|ranging|position|earthquake|pedometer|recorder|control|governor|brak|stabil/i.test(t)) return 'control';
  if (/laser|surg|organ|stone|medical|bomb|weapon|gun|cannon|projectile|mine|nuclear/i.test(t)) return 'energy';
  if (/gear|screw|bearing|linkage|cam|spring|press|crush|shred|pressure|spray|lighter|ballpoint|fold|equipment|pinball|boomerang/i.test(t)) return 'mechanism';
  return 'mechanism';
}

function longestAxis(size) {
  return size.indexOf(Math.max(...size));
}

function shortestAxis(size) {
  return size.indexOf(Math.min(...size));
}

function orientAlongAxis(object, axis) {
  if (axis === 0) object.rotation.z = Math.PI / 2;
  if (axis === 2) object.rotation.x = Math.PI / 2;
  return object;
}

function makeProfileObject(part, material) {
  const size = part.scale.map(value => Math.max(.04, Math.abs(value)));
  let object;
  if (part.geometry === 'sphere') {
    object = new THREE.Mesh(new THREE.SphereGeometry(.5, 32, 20), material);
    object.scale.set(...size);
  } else if (part.geometry === 'torus') {
    object = new THREE.Mesh(new THREE.TorusGeometry(.38, .12, 16, 64), material);
    object.scale.set(size[0], size[1], size[2] / .24);
  } else if (part.geometry === 'belt') {
    object = new THREE.Group();
    const loop = new THREE.Mesh(new THREE.TorusGeometry(.38, .105, 12, 64), material);
    loop.scale.set(size[0], size[1], size[2] / .21); object.add(loop);
    // Cleats make a belt or track read as a moving transmission surface.
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI * 2 / 20;
      const cleat = box(.075, .035, .19, i % 2 ? DARK : STEEL);
      cleat.position.set(Math.cos(a) * .38 * size[0], Math.sin(a) * .38 * size[1], 0);
      cleat.rotation.z = a; cleat.scale.set(size[0], size[1], size[2] / .21); object.add(cleat);
    }
  } else if (part.geometry === 'spring') {
    const points = [];
    for (let i = 0; i <= 120; i++) {
      const t = i / 120, angle = t * Math.PI * 16;
      points.push(new THREE.Vector3(.28 * Math.cos(angle), t - .5, .28 * Math.sin(angle)));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    object = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, .035, 8, false), material);
    object.scale.set(size[0] / .6, size[1], size[2] / .6);
  } else if (part.geometry === 'gear') {
    const axis = shortestAxis(size);
    const radial = size.filter((_, index) => index !== axis);
    object = makeGear(Math.max(...radial) * .48, size[axis], 14, material);
    orientAlongAxis(object, axis);
  } else if (part.geometry === 'wing') {
    const shape = new THREE.Shape();
    shape.moveTo(-.5, -.16); shape.lineTo(.5, -.5); shape.lineTo(.34, .5); shape.lineTo(-.2, .48); shape.closePath();
    object = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
    object.rotation.x = -Math.PI / 2;
    object.scale.set(size[0], size[2], size[1]);
  } else if (part.geometry === 'propeller') {
    object = new THREE.Group();
    const axis = shortestAxis(size), radius = Math.max(...size.filter((_, index) => index !== axis)) * .43;
    object.add(cylinder(Math.min(size[axis] * .55, .18), size[axis], material, [0, 0, 0], 'y'));
    for (let i = 0; i < 3; i++) {
      const shape = new THREE.Shape();
      shape.moveTo(-.055, .08); shape.quadraticCurveTo(.12, radius * .25, .13, radius * .58);
      shape.lineTo(.07, radius); shape.quadraticCurveTo(-.06, radius * .94, -.08, radius * .62);
      shape.quadraticCurveTo(-.18, radius * .32, -.055, .08);
      const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: Math.max(.035, size[axis] * .22), bevelEnabled: true, bevelSegments: 2, bevelSize: .018, bevelThickness: .012 }), material);
      blade.position.z = -Math.max(.035, size[axis] * .11);
      blade.rotation.x = Math.PI / 2;
      blade.rotation.y = i * Math.PI * 2 / 3;
      object.add(blade);
    }
    orientAlongAxis(object, axis);
    object.scale.set(size[0] / Math.max(...size), size[1] / Math.max(...size), size[2] / Math.max(...size));
  } else if (part.geometry === 'hull') {
    const axis = longestAxis(size);
    const mappedScale = axis === 0 ? [size[1], size[0], size[2]] : axis === 2 ? [size[0], size[2], size[1]] : size;
    const profile = [new THREE.Vector2(0, -.5), new THREE.Vector2(.18, -.46), new THREE.Vector2(.38, -.30), new THREE.Vector2(.48, -.12), new THREE.Vector2(.5, .12), new THREE.Vector2(.38, .32), new THREE.Vector2(.2, .46), new THREE.Vector2(0, .5)];
    object = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), material);
    object.scale.set(...mappedScale); orientAlongAxis(object, axis);
    const label = `${part.label || ''} ${part.id || ''}`.toLowerCase();
    if (/submarine|ship|boat|hull|fuselage|aircraft|airship|capsule|vehicle/.test(label)) {
      const deck = box(.72, .14, .56, BLUE, [0, .18, 0]);
      object.add(deck);
    }
  } else if (part.geometry === 'capsule') {
    const axis = longestAxis(size);
    const mappedScale = axis === 0 ? [size[1], size[0], size[2]] : axis === 2 ? [size[0], size[2], size[1]] : size;
    object = new THREE.Mesh(new THREE.CapsuleGeometry(.32, .36, 5, 16), material);
    object.scale.set(...mappedScale);
    orientAlongAxis(object, axis);
  } else if (part.geometry === 'cone') {
    const axis = longestAxis(size);
    const mappedScale = axis === 0 ? [size[1], size[0], size[2]] : axis === 2 ? [size[0], size[2], size[1]] : size;
    object = new THREE.Mesh(new THREE.ConeGeometry(.5, 1, 32), material);
    object.scale.set(...mappedScale);
    orientAlongAxis(object, axis);
  } else if (part.geometry === 'cylinder' || part.geometry === 'pipe' || part.geometry === 'rod' || part.geometry === 'disc') {
    const axis = part.geometry === 'disc' ? shortestAxis(size) : longestAxis(size);
    const mappedScale = axis === 0 ? [size[1], size[0], size[2]] : axis === 2 ? [size[0], size[2], size[1]] : size;
    if (part.geometry === 'pipe') {
      const group = new THREE.Group();
      const tubeMat = material.clone(); tubeMat.side = THREE.DoubleSide;
      group.add(new THREE.Mesh(new THREE.CylinderGeometry(.47, .47, 1, 32, 1, true), tubeMat));
      for (const y of [-.5, .5]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(.47, .04, 8, 32), material);
        rim.position.y = y; group.add(rim);
      }
      object = group;
    } else {
      object = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 1, 32), material);
    }
    object.scale.set(...mappedScale);
    orientAlongAxis(object, axis);
  } else {
    object = box(size[0], size[1], size[2], material);
  }
  object.traverse?.(child => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
  if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; }
  return object;
}

// Add readable engineering details to every lesson-specific primitive.  The source
// profiles remain the authority for dimensions, layout, color, labels and motion;
// this renderer turns their schematic primitives into recognizable assemblies.
function makeDetailedPart(part, material) {
  const size = part.scale.map(value => Math.max(.04, Math.abs(value)));
  const base = makeProfileObject(part, material);
  const root = new THREE.Group();
  root.add(base);
  const detail = new THREE.Group();
  root.add(detail);
  const geometry = part.geometry;
  const label = `${part.label || ''} ${part.id || ''} ${part.function || ''}`.toLowerCase();
  const max = Math.max(...size), axis = longestAxis(size);
  const boltRadius = Math.max(.018, Math.min(.055, max * .035));
  const boltMaterial = GOLD;
  const addBolt = (x, y, z) => {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(boltRadius, boltRadius, boltRadius * .55, 12), boltMaterial);
    bolt.position.set(x, y, z); bolt.castShadow = true; detail.add(bolt);
    const slot = box(boltRadius * 1.2, boltRadius * .12, boltRadius * .18, DARK, [x, y + boltRadius * .29, z]);
    detail.add(slot);
  };
  const addRib = (x, y, z, w, h, d, color = STEEL) => detail.add(box(w, h, d, color, [x, y, z]));

  if (geometry === 'box' || geometry === 'panel') {
    // Panel seams, fasteners and edge rails make enclosures and structural plates legible.
    const topY = size[1] / 2 + .004;
    for (const x of [-1, 1]) for (const z of [-1, 1]) addBolt(x * size[0] * .42, topY, z * size[2] * .42);
    if (size[0] > .38 && size[2] > .3) {
      addRib(0, topY, 0, size[0] * .52, .012, .014, DARK);
      if (/engine|motor|generator|pump|compressor|turbine|gearbox|transmission/.test(label)) {
        const count = Math.min(9, Math.max(3, Math.floor(size[0] * 4)));
        for (let i = 0; i < count; i++) {
          const x = -size[0] * .34 + i * (size[0] * .68 / Math.max(1, count - 1));
          addRib(x, 0, size[2] * .505, size[0] * .018, size[1] * .68, size[2] * .018, COPPER);
        }
      }
    }
  } else if (geometry === 'rod') {
    // Hinge eyes and pin caps distinguish a linkage from a plain cylinder.
    const start = [-size[0] / 2, 0, 0], end = [size[0] / 2, 0, 0];
    const points = axis === 0 ? [start, end] : axis === 1 ? [[0, -size[1] / 2, 0], [0, size[1] / 2, 0]] : [[0, 0, -size[2] / 2], [0, 0, size[2] / 2]];
    for (const p of points) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(Math.max(.05, boltRadius * 2.3), 16, 12), COPPER);
      eye.position.set(...p); detail.add(eye);
      const pin = cylinder(boltRadius * 1.2, Math.max(.04, size[(axis + 1) % 3] * .34), GOLD, p, axis === 0 ? 'x' : axis === 1 ? 'y' : 'z');
      detail.add(pin);
    }
  } else if (geometry === 'cylinder' || geometry === 'disc' || geometry === 'pipe') {
    // Machined shoulders, bolted flanges and cooling fins read as real subassemblies.
    const radius = Math.min(size[(axis + 1) % 3], size[(axis + 2) % 3]) * .48;
    for (const side of [-1, 1]) {
      const p = [0, 0, 0]; p[axis] = side * (size[axis] * .45);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(Math.max(.025, radius * .91), Math.max(.012, radius * .06), 8, 32), GOLD);
      ring.rotation[axis === 0 ? 'y' : axis === 1 ? 'x' : 'z'] = Math.PI / 2;
      ring.position.set(...p); detail.add(ring);
      if (geometry !== 'pipe') {
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3, q = [...p];
          q[(axis + 1) % 3] += Math.cos(a) * radius * .78;
          q[(axis + 2) % 3] += Math.sin(a) * radius * .78;
          addBolt(...q);
        }
      }
    }
    if (/motor|alternator|generator|compressor|pump|engine|turbine/.test(label) && radius > .12) {
      const count = Math.min(12, Math.max(5, Math.floor(size[axis] * 5)));
      for (let i = 0; i < count; i++) {
        const p = [0, 0, 0]; p[axis] = (i / (count - 1) - .5) * size[axis] * .7;
        const fin = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.03, Math.max(.012, radius * .035), 6, 24), DARK);
        fin.rotation[axis === 0 ? 'y' : axis === 1 ? 'x' : 'z'] = Math.PI / 2;
        fin.position.set(...p); detail.add(fin);
      }
    }
  } else if (geometry === 'wing') {
    // Spars and ribs reveal an airfoil as a load-bearing structure, not a flat plank.
    const span = axis === 0 ? size[0] : axis === 1 ? size[1] : size[2];
    const ribCount = Math.min(14, Math.max(4, Math.floor(span * 3)));
    for (let i = 0; i < ribCount; i++) {
      const p = (i / Math.max(1, ribCount - 1) - .5) * span * .88;
      const pos = axis === 0 ? [p, 0, 0] : axis === 1 ? [0, p, 0] : [0, 0, p];
      detail.add(cylinder(.018, Math.max(.08, size[axis === 2 ? 0 : 2] * .45), GOLD, pos, axis === 2 ? 'x' : 'z'));
    }
    const spar = rodBetween(axis === 0 ? [-span * .42, 0, 0] : [0, 0, -span * .42], axis === 0 ? [span * .42, 0, 0] : [0, 0, span * .42], .025, BLUE);
    detail.add(spar);
  } else if (geometry === 'sphere') {
    // Add a meridian band and attachment boss for bearings, weights and pressure vessels.
    const r = Math.max(...size) * .49;
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, Math.max(.012, r * .035), 8, 32), GOLD);
    band.rotation.x = Math.PI / 2; detail.add(band);
    detail.add(cylinder(Math.max(.035, r * .16), Math.max(.06, r * .3), DARK, [0, r * .88, 0], 'y'));
  }
  root.traverse(child => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
  return root;
}

function buildProfileAssembly(profile) {
  const assembly = new THREE.Group();
  let explosionProgress = 0;
  const parts = profile.parts.map(part => {
    const group = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({ color: part.color || '#8c989f', metalness: .56, roughness: .35 });
    group.add(makeDetailedPart(part, material));
    const basePosition = new THREE.Vector3(...part.position);
    group.position.copy(basePosition);
    assembly.add(group);
    return {
      id: part.id,
      name: part.label,
      description: part.function || '',
      group,
      basePosition,
      explodeOffset: new THREE.Vector3(...part.explodeOffset),
      explodeIndex: profile.explodedSequence.indexOf(part.id),
      distance: 1,
      motions: profile.motionPlans.filter(motion => motion.partId === part.id),
      baseScale: group.scale.clone(),
    };
  });
  const update = time => {
    for (const part of parts) {
      const explodeAmount = Math.min(1, Math.max(0, explosionProgress * parts.length - Math.max(0, part.explodeIndex)));
      part.group.position.copy(part.basePosition).addScaledVector(part.explodeOffset, explodeAmount);
      part.group.scale.copy(part.baseScale);
      part.group.quaternion.identity();
      for (const motion of part.motions) {
        const axis = new THREE.Vector3(...motion.axis).normalize();
        const wave = Math.sin(time * motion.rate);
        if (motion.mode === 'rotate') {
          part.group.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, time * motion.rate * motion.amplitude));
        } else if (motion.mode === 'swing') {
          part.group.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, wave * motion.amplitude));
        } else if (motion.mode === 'flow') {
          part.group.position.addScaledVector(axis, ((time * motion.rate) % 1 - .5) * motion.amplitude);
        } else if (motion.mode === 'oscillate' || motion.mode === 'translate') {
          part.group.position.addScaledVector(axis, wave * motion.amplitude);
        } else if (motion.mode === 'pulse' || motion.mode === 'inflate') {
          const factor = Math.max(.2, 1 + wave * Math.min(.7, motion.amplitude));
          part.group.scale.multiplyScalar(factor);
        }
      }
    }
  };
  return { assembly, parts, moving: [], update, kind: 'profile', setExplosion: value => { explosionProgress = value / 100; } };
}

function buildSteamLocomotive() {
  const assembly = new THREE.Group();
  const parts = [];
  const specIds = {
    'Chassis and Track': 'chassis',
    'Boiler and Steam Dome': 'boiler',
    'Smokebox and Chimney': 'smokestack',
    'Firebox and Combustion Chamber': 'firebox',
    'Steam Cylinders and Piston Rods': 'cylinder',
    'Driving Wheels, Axles, and Coupling Rods': 'driveWheel',
    'Dual-Sided Piston Sliders': 'pistonRod',
  };
  const addPart = (name, group, axis, distance) => {
    assembly.add(group);
    parts.push({ id: specIds[name], name, group, axis: axis.clone().normalize(), distance });
  };

  const chassis = new THREE.Group();
  chassis.add(box(5.15, .2, 1.45, DARK, [.1, -.38, 0]));
  chassis.add(box(5.7, .12, .16, STEEL, [.15, -.89, -.92]));
  chassis.add(box(5.7, .12, .16, STEEL, [.15, -.89, .92]));
  for (const x of [-2.2, -1.45, -.7, .05, .8, 1.55, 2.3]) {
    chassis.add(box(.12, .11, 2.25, GOLD, [x, -1.0, 0]));
  }
  addPart('Chassis and Track', chassis, new THREE.Vector3(0, -1, 0), .45);

  const boiler = new THREE.Group();
  boiler.add(cylinder(.53, 2.65, BLUE, [-.28, .82, 0], 'x'));
  boiler.add(cylinder(.48, .28, STEEL, [-1.62, .82, 0], 'x'));
  for (const x of [-1.25, -.76, -.27, .22, .71]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(.535, .035, 10, 48), GOLD);
    band.position.set(x, .82, 0); band.rotation.y = Math.PI / 2; boiler.add(band);
  }
  boiler.add(cylinder(.21, .26, COPPER, [-.32, 1.43, 0], 'y'));
  boiler.add(cylinder(.08, .22, STEEL, [-.32, 1.66, 0], 'y'));
  addPart('Boiler and Steam Dome', boiler, new THREE.Vector3(0, 1, 0), .8);

  const stack = new THREE.Group();
  stack.add(cylinder(.15, .48, DARK, [-1.35, 1.32, 0], 'y'));
  stack.add(cylinder(.23, .13, COPPER, [-1.35, 1.62, 0], 'y'));
  stack.add(cylinder(.09, .32, STEEL, [-1.35, 1.16, 0], 'y'));
  addPart('Smokebox and Chimney', stack, new THREE.Vector3(0, 1, 0), .95);

  const firebox = new THREE.Group();
  firebox.add(box(.82, .77, 1.08, COPPER, [.75, .66, 0]));
  firebox.add(box(.5, .38, .08, DARK, [.76, .65, .56]));
  firebox.add(box(.5, .38, .08, DARK, [.76, .65, -.56]));
  firebox.add(box(.45, .12, .12, GOLD, [.75, .23, .6]));
  addPart('Firebox and Combustion Chamber', firebox, new THREE.Vector3(0, 1, 0), .68);

  const cab = new THREE.Group();
  cab.add(box(.95, .13, 1.36, DARK, [1.48, 1.47, 0]));
  cab.add(box(.13, .92, .13, STEEL, [1.05, .99, -.59]));
  cab.add(box(.13, .92, .13, STEEL, [1.88, .99, -.59]));
  cab.add(box(.13, .92, .13, STEEL, [1.05, .99, .59]));
  cab.add(box(.13, .92, .13, STEEL, [1.88, .99, .59]));
  cab.add(box(.18, .62, 1.12, BLUE, [1.95, .91, 0]));
  cab.add(box(.1, .2, .18, GOLD, [1.89, .52, .32]));
  addPart('Cab and Roof', cab, new THREE.Vector3(0, 1, 0), .72);

  const tender = new THREE.Group();
  tender.add(box(1.14, .82, 1.18, BLUE, [2.7, .24, 0]));
  tender.add(box(1.02, .12, 1.05, DARK, [2.7, .71, 0]));
  for (let i = 0; i < 9; i++) {
    const coal = new THREE.Mesh(new THREE.DodecahedronGeometry(.17 + (i % 3) * .03, 0), DARK);
    coal.position.set(2.35 + (i % 3) * .32, .84 + (i % 2) * .08, -.3 + Math.floor(i / 3) * .3);
    coal.castShadow = true; tender.add(coal);
  }
  addPart('Tender', tender, new THREE.Vector3(1, 0, 0), .85);

  const cylinderPair = new THREE.Group();
  for (const z of [-.79, .79]) {
    cylinderPair.add(cylinder(.2, .72, STEEL, [-1.07, -.06, z], 'x'));
    cylinderPair.add(cylinder(.12, .12, COPPER, [-1.18, -.06, z], 'x'));
    cylinderPair.add(cylinder(.045, .52, GOLD, [-.72, -.06, z], 'x'));
  }
  addPart('Steam Cylinders and Piston Rods', cylinderPair, new THREE.Vector3(0, 0, 1), .72);

  const drive = new THREE.Group();
  const axles = [];
  for (const x of [-1.55, -.65, .45, 1.48, 2.72]) {
    const pair = new THREE.Group();
    const r = (x === -.65 || x === .45) ? .47 : .31;
    for (const z of [-.77, .77]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(r - .045, .075, 12, 40), STEEL);
      wheel.position.set(0, 0, z); pair.add(wheel);
      pair.add(cylinder(r * .72, .09, DARK, [0, 0, z], 'z'));
      pair.add(cylinder(.105, 1.6, GOLD, [0, 0, 0], 'z'));
    }
    pair.position.set(x, -.59, 0);
    drive.add(pair); axles.push({ pair, x });
  }
  const sideRods = [];
  for (const z of [-.91, .91]) {
    const rod = rodBetween([-.65, -.59, z], [.45, -.59, z], .055, LIME);
    drive.add(rod); sideRods.push({ rod, z });
    drive.add(cylinder(.11, .1, COPPER, [-.65, -.59, z], 'z'));
    drive.add(cylinder(.11, .1, COPPER, [.45, -.59, z], 'z'));
  }
  addPart('Driving Wheels, Axles, and Coupling Rods', drive, new THREE.Vector3(0, 0, 1), .95);

  const pistonSliders = [];
  const pistonLinks = [];
  const pistons = new THREE.Group();
  for (const z of [-.79, .79]) {
    const slider = new THREE.Group();
    slider.add(cylinder(.105, .18, GOLD, [0, 0, 0], 'x'));
    slider.add(cylinder(.045, .46, STEEL, [.28, 0, 0], 'x'));
    slider.position.set(-1.28, -.06, z);
    pistons.add(slider); pistonSliders.push(slider);
    const link = rodBetween([-1.0, -.06, z], [-.45, -.36, z], .035, COPPER);
    link.userData.baseLength = link.geometry.parameters.height;
    pistons.add(link); pistonLinks.push({ link, z });
  }
  addPart('Dual-Sided Piston Sliders', pistons, new THREE.Vector3(-1, 0, 0), .75);

  const update = time => {
    const theta = time * 1.6;
    axles.forEach(({ pair }) => { pair.rotation.z = theta; });
    for (const { rod, z } of sideRods) {
      const left = new THREE.Vector3(-.65 + .23 * Math.cos(theta), -.59 + .23 * Math.sin(theta), z);
      const right = new THREE.Vector3(.45 + .23 * Math.cos(theta), -.59 + .23 * Math.sin(theta), z);
      const delta = right.clone().sub(left);
      rod.position.copy(left).add(right).multiplyScalar(.5);
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    }
    pistonSliders.forEach((slider, i) => {
      const crankX = -.65 + .23 * Math.cos(theta);
      const crankY = -.59 + .23 * Math.sin(theta);
      const vertical = crankY - (-.06);
      const rodLength = .82;
      const horizontal = Math.sqrt(Math.max(.01, rodLength * rodLength - vertical * vertical));
      const pistonX = crankX - horizontal - .28;
      slider.position.x = pistonX;
      const { link, z } = pistonLinks[i];
      const start = new THREE.Vector3(pistonX + .28, -.06, z);
      const end = new THREE.Vector3(crankX, crankY, z);
      const delta = end.clone().sub(start);
      link.position.copy(start).add(end).multiplyScalar(.5);
      link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.clone().normalize());
      link.scale.y = delta.length() / link.userData.baseLength;
    });
  };
  update(0);
  return { assembly, parts, moving: [], kind: 'steam', update };
}

function buildAssembly(topic, profile) {
  if (topic.chapter === 1 && topic.id === '1-1') return buildSteamLocomotive();
  if (profile?.parts?.length) return buildProfileAssembly(profile);
  const kind = classify(topic);
  const assembly = new THREE.Group();
  const moving = [];
  const parts = [];
  const addPart = (name, group, axis = new THREE.Vector3(0, 0, 1), distance = .75) => {
    assembly.add(group);
    parts.push({ name, group, axis: axis.clone().normalize(), distance });
  };
  const base = new THREE.Group();
  base.add(box(3.8, .34, 2.25, DARK, [0, -.88, 0]));
  for (const x of [-1.52, 1.52]) for (const z of [-.78, .78]) base.add(cylinder(.12, .18, GOLD, [x, -.63, z], 'y'));
  addPart('Machine Base', base, new THREE.Vector3(0, -1, 0), .3);

  if (kind === 'power') {
    const housing = new THREE.Group();
    housing.add(cylinder(.86, 1.45, DARK, [0, 0, 0], 'x'));
    housing.add(cylinder(.7, .12, COPPER, [.58, 0, 0], 'x'));
    housing.add(cylinder(.66, .12, COPPER, [-.58, 0, 0], 'x'));
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      housing.add(box(.2, .16, .12, STEEL, [Math.cos(a) * .8, Math.sin(a) * .8, 0]));
    }
    addPart('Housing and Stator', housing, new THREE.Vector3(0, 1, 0), .52);
    const rotor = new THREE.Group();
    rotor.add(cylinder(.29, 2.65, GOLD, [0, 0, 0], 'x'));
    rotor.add(cylinder(.5, .42, BLUE, [0, 0, 0], 'x'));
    rotor.add(cylinder(.1, 3.3, STEEL, [0, 0, 0], 'x'));
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const vane = box(.24, .08, .06, COPPER, [Math.cos(a) * .42, Math.sin(a) * .42, 0]);
      vane.rotation.z = a;
      rotor.add(vane);
    }
    addPart('Rotor and Main Shaft', rotor, new THREE.Vector3(1, 0, 0), .9);
    const flywheel = cylinder(.63, .18, GOLD, [1.35, 0, 0], 'x');
    const wheelGroup = new THREE.Group(); wheelGroup.add(flywheel);
    moving.push(wheelGroup);
    addPart('Flywheel / Output Disc', wheelGroup, new THREE.Vector3(1, 0, 0), 1.1);
  } else if (kind === 'transport') {
    const frame = new THREE.Group();
    frame.add(box(3.2, .28, 1.4, BLUE, [0, -.12, 0]));
    frame.add(box(1.72, .9, 1.24, DARK, [-.35, .43, 0]));
    frame.add(box(.55, .55, 1.12, LIME, [.72, .27, 0]));
    addPart('Vehicle Body and Support Frame', frame, new THREE.Vector3(0, 1, 0), .65);
    const wheels = new THREE.Group();
    for (const x of [-1.1, 1.1]) for (const z of [-.87, .87]) {
      const w = cylinder(.48, .22, DARK, [x, -.47, z], 'z');
      wheels.add(w);
      wheels.add(cylinder(.28, .24, STEEL, [x, -.47, z + Math.sign(z) * .03], 'z'));
    }
    moving.push(wheels);
    addPart('Wheels and Drive Shafts', wheels, new THREE.Vector3(0, 0, 1), .9);
    const axles = new THREE.Group();
    axles.add(cylinder(.13, 2.2, GOLD, [-1.1, -.47, 0], 'z'));
    axles.add(cylinder(.13, 2.2, GOLD, [1.1, -.47, 0], 'z'));
    addPart('Axle', axles, new THREE.Vector3(1, 0, 0), .6);
  } else if (kind === 'automation') {
    const frame = new THREE.Group();
    frame.add(box(2.8, .2, 1.15, DARK, [0, -.08, 0]));
    for (const x of [-1.25, 1.25]) frame.add(box(.17, 1.5, .17, STEEL, [x, .69, 0]));
    frame.add(box(2.74, .16, .85, BLUE, [0, 1.43, 0]));
    addPart('Frame and Guide Rails', frame, new THREE.Vector3(0, 1, 0), .45);
    const arm = new THREE.Group();
    const shoulder = cylinder(.4, .42, GOLD, [-.25, .04, 0], 'y');
    arm.add(shoulder);
    arm.add(rodBetween([-.25, .1, 0], [.55, .72, 0], .14, LIME));
    arm.add(cylinder(.24, .27, COPPER, [.55, .72, 0], 'y'));
    arm.add(rodBetween([.55, .82, 0], [.95, 1.22, .1], .1, STEEL));
    arm.add(box(.28, .12, .25, GOLD, [1, 1.27, .1]));
    moving.push(arm);
    addPart('Linkage and Actuator Arm', arm, new THREE.Vector3(1, 0, .2), .9);
    const gear = makeGear(.55, .24, 14, COPPER); gear.position.set(-.25, -.08, .35);
    const gears = new THREE.Group(); gears.add(gear); moving.push(gears);
    addPart('Drive Gear', gears, new THREE.Vector3(0, 0, 1), .55);
  } else {
    const frame = new THREE.Group();
    frame.add(box(3.4, .24, 1.4, DARK, [0, -.08, 0]));
    frame.add(box(.22, 1.05, .2, STEEL, [-1.32, .5, 0]));
    frame.add(box(.22, 1.05, .2, STEEL, [1.32, .5, 0]));
    frame.add(box(2.8, .16, .2, STEEL, [0, .98, 0]));
    addPart('Bracket and Base', frame, new THREE.Vector3(0, -1, 0), .38);
    const gears = new THREE.Group();
    const g1 = makeGear(.67, .34, 18, GOLD); g1.position.set(-.6, .25, 0); gears.add(g1);
    const g2 = makeGear(.47, .34, 14, COPPER); g2.position.set(.46, .25, 0); gears.add(g2);
    const shaft = cylinder(.12, 2.45, STEEL, [0, .25, 0], 'x'); gears.add(shaft);
    moving.push(g1, g2);
    addPart('Gear Train and Drive Shaft', gears, new THREE.Vector3(0, 1, 0), .86);
    const linkage = new THREE.Group();
    linkage.add(cylinder(.25, .16, LIME, [-.6, .25, .3], 'y'));
    linkage.add(rodBetween([-.6, .3, .3], [.68, .82, .3], .07, LIME));
    linkage.add(cylinder(.2, .16, BLUE, [.68, .82, .3], 'y'));
    linkage.add(box(.24, .22, .2, BLUE, [.72, 1, .3]));
    moving.push(linkage);
    addPart('Crank Linkage / Actuating Element', linkage, new THREE.Vector3(0, 1, 0), .94);
  }
  return { assembly, parts, moving, kind };
}

export default function MechanismViewer({ topic, profile, language = 'en' }) {
  const zh = language === 'zh';
  const host = useRef(null);
  const mechanics = useRef(null);
  const runningRef = useRef(true);
  const [explosion, setExplosion] = useState(0);
  const [running, setRunning] = useState(true);
  const [resetView, setResetView] = useState(0);
  const [selectedPart, setSelectedPart] = useState('');
  const [materialMode, setMaterialMode] = useState('factory');
  const [lightIntensity, setLightIntensity] = useState(82);
  const [steamPhase, setSteamPhase] = useState(0);
  const [partNames, setPartNames] = useState([]);
  const lightIntensityRef = useRef(lightIntensity);
  const isSteam = topic.chapter === 1 && topic.id === '1-1';
  const steamSteps = [
    ['Combustion and Heating', 'Fuel burns in the firebox, transferring heat to the water in the boiler.'],
    ['Steam Builds Pressure', 'High-temperature steam flows from the boiler into the cylinder and acts on the piston.'],
    ['Piston Reciprocation', 'Steam drives the piston, moving the piston rod back and forth along the cylinder.'],
    ['Connecting Rod Drives the Wheels', 'The crank and connecting rod convert reciprocating displacement into wheel rotation, propelling the locomotive along the rails.'],
  ];

  useEffect(() => { runningRef.current = running; }, [running]);
  useEffect(() => { lightIntensityRef.current = lightIntensity / 100; }, [lightIntensity]);
  const animationSteps = isSteam && !zh
    ? steamSteps.map(([title, explanation]) => ({ title, explanation, activeParts: [] }))
    : (profile?.animationStages || []);
  useEffect(() => {
    setSteamPhase(0);
    if (!animationSteps.length || !running) return undefined;
    const timer = window.setInterval(() => setSteamPhase(value => (value + 1) % animationSteps.length), 3000);
    return () => window.clearInterval(timer);
  }, [topic.id, isSteam, running, profile]);

  useEffect(() => {
    if (!host.current) return undefined;
    setExplosion(0); setSelectedPart(''); setRunning(true); setPartNames([]);
    const root = host.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#111410');
    scene.fog = new THREE.Fog('#111410', 12, 27);
    const camera = new THREE.PerspectiveCamera(36, root.clientWidth / root.clientHeight, .1, 80);
    camera.position.set(5.8, 4.6, 7.6);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(root.clientWidth, root.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    root.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = .06; controls.target.set(0, .05, 0);
    controls.minDistance = 4; controls.maxDistance = 15;
    scene.add(new THREE.HemisphereLight('#c6d4de', '#32332b', 2.1));
    const key = new THREE.DirectionalLight('#fff5df', 3.1); key.position.set(4, 8, 5); key.castShadow = true; scene.add(key);
    const rim = new THREE.PointLight('#b9fa62', 45, 15); rim.position.set(-4, 2.4, -2.5); scene.add(rim);
    const sweepLight = new THREE.PointLight('#b9fa62', 18, 13, 1.7); sweepLight.position.set(4, 2.5, 0); scene.add(sweepLight);
    const coolLight = new THREE.PointLight('#61c9f2', 12, 11, 1.8); coolLight.position.set(-3, 1.8, 0); scene.add(coolLight);
    const grid = new THREE.GridHelper(20, 40, '#48513c', '#252a22'); grid.position.y = -1.08; scene.add(grid);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat('#151813', .18, .86));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -1.1; floor.receiveShadow = true; scene.add(floor);
    const built = buildAssembly(topic, profile);
    const { assembly, parts, moving, update } = built;
    setPartNames(parts.map(part => part.name));
    mechanics.current = { parts, moving, update, selectionOriginals: new Set(), setExplosion: built.setExplosion };
    scene.add(assembly);
    parts.forEach(part => part.group.traverse(child => {
      if (child.isMesh) child.userData.partName = part.name;
    }));
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerStart = null;
    const updatePointer = event => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
    };
    const onPointerDown = event => {
      if (event.button !== 0) return;
      pointerStart = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    };
    const onPointerUp = event => {
      if (!pointerStart || pointerStart.pointerId !== event.pointerId) return;
      const distance = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
      pointerStart = null;
      if (distance > 7) return;
      updatePointer(event);
      const hit = raycaster.intersectObject(assembly, true).find(item => item.object.userData.partName);
      if (hit) setSelectedPart(hit.object.userData.partName);
    };
    const onPointerMove = event => {
      if (pointerStart) return;
      updatePointer(event);
      const hit = raycaster.intersectObject(assembly, true).some(item => item.object.userData.partName);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    };
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    let frame;
    const clock = new THREE.Clock();
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), .05);
      const lightTime = clock.elapsedTime, intensity = lightIntensityRef.current;
      sweepLight.position.set(Math.cos(lightTime * .55) * 4.2, 1.7 + Math.sin(lightTime * .8) * .65, Math.sin(lightTime * .55) * 3.6);
      sweepLight.intensity = 18 * intensity * (.72 + .28 * Math.sin(lightTime * 1.4));
      coolLight.position.set(Math.cos(-lightTime * .34 + 2) * 3.8, 2.8 + Math.cos(lightTime * .6) * .45, Math.sin(-lightTime * .34 + 2) * 3.4);
      coolLight.intensity = 12 * intensity * (.78 + .22 * Math.cos(lightTime * 1.1));
      if (runningRef.current) {
        moving.forEach((piece, i) => { piece.rotation.y += delta * (i % 2 ? -1 : 1) * .68; });
        if (update) update(clock.elapsedTime);
        else assembly.rotation.y += delta * .08;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();
    const resize = () => { if (!root.clientWidth || !root.clientHeight) return; camera.aspect = root.clientWidth / root.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(root.clientWidth, root.clientHeight); };
    const observer = new ResizeObserver(resize); observer.observe(root);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); renderer.domElement.removeEventListener('pointerdown', onPointerDown); renderer.domElement.removeEventListener('pointerup', onPointerUp); renderer.domElement.removeEventListener('pointermove', onPointerMove); controls.dispose(); renderer.dispose(); if (renderer.domElement.parentNode === root) root.removeChild(renderer.domElement); scene.traverse(obj => { if (obj.isMesh) { obj.geometry.dispose(); if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose()); else obj.material.dispose(); } }); mechanics.current?.selectionOriginals?.forEach(material => material.dispose()); mechanics.current = null; };
  }, [topic.id, resetView, profile]);

  useEffect(() => {
    if (!mechanics.current) return;
    mechanics.current.setExplosion?.(explosion);
    mechanics.current.parts.forEach((part, index) => {
      const progress = explosion / 100;
      const amount = progress * part.distance;
      if (part.explodeOffset && part.basePosition) {
        const staged = part.explodeIndex == null ? progress : Math.min(1, Math.max(0, progress * mechanics.current.parts.length - Math.max(0, part.explodeIndex)));
        part.group.position.copy(part.basePosition).addScaledVector(part.explodeOffset, staged);
      } else {
        part.group.position.copy(part.axis.clone().multiplyScalar(amount));
      }
    });
  }, [explosion, topic.id]);

  useEffect(() => {
    if (!mechanics.current) return;
    for (const part of mechanics.current.parts) {
      const active = part.name === selectedPart;
      part.group.traverse(child => {
        if (!child.isMesh) return;
        if (!child.userData.selectionMaterial) {
          const originalMaterials = Array.isArray(child.material) ? child.material : [child.material];
          originalMaterials.forEach(material => { if (!SHARED_MATERIALS.has(material)) mechanics.current.selectionOriginals.add(material); });
          child.material = Array.isArray(child.material) ? child.material.map(m => m.clone()) : child.material.clone();
          child.userData.selectionMaterial = true;
        }
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) {
          if (material.emissive) material.emissive.set(active ? '#8acb4a' : '#000000');
          if (material.emissiveIntensity !== undefined) material.emissiveIntensity = active ? .42 : 0;
        }
      });
    }
  }, [selectedPart, topic.id]);

  useEffect(() => {
    if (!mechanics.current) return;
    const accent = new THREE.Color('#62bfe8');
    for (const part of mechanics.current.parts) part.group.traverse(child => {
      if (!child.isMesh) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        if (!material.userData.baseSurface) material.userData.baseSurface = {
          color: material.color?.clone(), metalness: material.metalness, roughness: material.roughness,
          opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite,
          clearcoat: material.clearcoat, side: material.side,
        };
        const base = material.userData.baseSurface;
        if (material.color && base.color) material.color.copy(base.color);
        if (material.isMeshStandardMaterial || material.isMeshPhysicalMaterial) {
          if (materialMode === 'alloy') { material.metalness = .96; material.roughness = .2; if ('clearcoat' in material) material.clearcoat = .45; }
          else if (materialMode === 'xray') { material.color?.lerp(accent, .52); material.metalness = .32; material.roughness = .24; material.opacity = .26; material.transparent = true; material.depthWrite = false; material.side = THREE.DoubleSide; }
          else { material.metalness = base.metalness; material.roughness = base.roughness; material.opacity = base.opacity; material.transparent = base.transparent; material.depthWrite = base.depthWrite; material.side = base.side; if ('clearcoat' in material) material.clearcoat = base.clearcoat; }
          material.needsUpdate = true;
        }
      }
    });
  }, [materialMode, topic.id, profile]);

  const activeStage = animationSteps[steamPhase];
  const activePartLabels = new Set((profile?.parts || []).filter(part => activeStage?.activeParts?.includes(part.id)).map(part => part.label));
  const selectedRuntimePart = mechanics.current?.parts.find(part => part.name === selectedPart);
  const selectedProfilePart = (profile?.parts || []).find(part => part.label === selectedPart || part.id === selectedRuntimePart?.id);
  const selectedMotionPlans = selectedProfilePart ? (profile?.motionPlans || []).filter(motion => motion.partId === selectedProfilePart.id) : [];
  let renderedBounds = null;
  if (selectedRuntimePart?.group && !selectedProfilePart) {
    selectedRuntimePart.group.updateWorldMatrix(true, true);
    const bounds = new THREE.Box3().setFromObject(selectedRuntimePart.group);
    renderedBounds = { size: bounds.getSize(new THREE.Vector3()).toArray(), center: bounds.getCenter(new THREE.Vector3()).toArray() };
  }
  const vectorText = values => Array.isArray(values) ? values.map(value => Number(value).toFixed(2)).join(' / ') : '—';
  const geometryLabels = {
    box: zh ? '箱體' : 'Box', panel: zh ? '板件' : 'Panel', cylinder: zh ? '圓柱' : 'Cylinder', rod: zh ? '桿件' : 'Rod',
    pipe: zh ? '管件' : 'Pipe', sphere: zh ? '球體' : 'Sphere', disc: zh ? '圓盤' : 'Disc', gear: zh ? '齒輪' : 'Gear',
    spring: zh ? '彈簧' : 'Spring', belt: zh ? '皮帶／履帶' : 'Belt / Track', wing: zh ? '翼面' : 'Wing', propeller: zh ? '螺旋槳' : 'Propeller',
    hull: zh ? '船體／外殼' : 'Hull / Shell', capsule: zh ? '膠囊體' : 'Capsule', torus: zh ? '環形體' : 'Torus', cone: zh ? '圓錐' : 'Cone',
  };
  const motionLabels = { rotate: zh ? '旋轉' : 'Rotate', swing: zh ? '擺動' : 'Swing', flow: zh ? '流動' : 'Flow', oscillate: zh ? '往復振盪' : 'Oscillate', translate: zh ? '平移' : 'Translate', pulse: zh ? '脈動' : 'Pulse', inflate: zh ? '膨脹' : 'Inflate' };
  const selectedColor = selectedProfilePart?.color;

  return <div className="viewer-shell">
    <div className="viewer-topline"><span><i/> {zh ? '3D 機構模擬器' : '3D Mechanism Simulator'}</span><span>{zh ? '第' : 'Chapter '}{String(topic.chapter).padStart(2, '0')} / {String(topic.number).padStart(2, '0')}{zh ? ' 題' : ''}</span></div>
    <div className="viewer-stage" ref={host}>
      <div className="viewer-hud top-left">{zh ? '點擊零件查看規格 · 拖曳旋轉／縮放' : 'Click a part for specs · Drag to rotate / zoom'}</div>
      <div className="viewer-hud top-right">X&nbsp; {explosion.toString().padStart(3, '0')}% {zh ? '已拆解' : 'Disassembled'}</div>
      <div className="viewer-hud bottom-left"><span className="hud-dot"/> {running ? (zh ? '動畫播放中' : 'Animation Playing') : (zh ? '動畫已暫停' : 'Animation Paused')}</div>
      <div className="viewer-tools"><button aria-label={zh ? '切換動畫' : 'Toggle Animation'} onClick={() => setRunning(!running)}>{running ? <Pause size={15}/> : <Play size={15}/>}</button><button aria-label={zh ? '重設視角' : 'Reset View'} onClick={() => setResetView(value => value + 1)}><RotateCcw size={15}/></button><span><ZoomIn size={14}/> {zh ? '捲動縮放' : 'Scroll to Zoom'}</span></div>
    </div>
    <div className="exploder-control"><div className="range-label"><label htmlFor="explosion">{zh ? '拆解程度' : 'Disassembly'}</label><span>{explosion}%</span></div><input id="explosion" type="range" min="0" max="100" value={explosion} onChange={e => setExplosion(Number(e.target.value))}/><div className="range-ends"><span>{zh ? '組裝' : 'Assembled'}</span><span>{zh ? '爆炸分解' : 'Exploded'}</span></div></div>
    <div className="viewer-material-controls"><div className="material-picker"><span className="visual-control-label"><Layers size={14}/>{zh ? '表面材質' : 'Surface Finish'}</span><div className="material-options"><button className={materialMode === 'factory' ? 'active' : ''} onClick={() => setMaterialMode('factory')}>{zh ? '原色' : 'Factory'}</button><button className={materialMode === 'alloy' ? 'active' : ''} onClick={() => setMaterialMode('alloy')}>{zh ? '金屬' : 'Alloy'}</button><button className={materialMode === 'xray' ? 'active' : ''} onClick={() => setMaterialMode('xray')}>{zh ? '透視' : 'X-Ray'}</button></div></div><label className="light-control"><span className="visual-control-label"><Sun size={14}/>{zh ? '動態光照' : 'Light Sweep'} <b>{lightIntensity}%</b></span><input aria-label={zh ? '動態光照強度' : 'Dynamic light intensity'} type="range" min="0" max="140" value={lightIntensity} onChange={e => setLightIntensity(Number(e.target.value))}/></label></div>
    <div className="viewer-part-list"><div className="parts-title"><Scan size={14}/> {zh ? '模型零件' : 'Model Components'} <span>{zh ? '點選零件' : 'Click to Select'}</span></div><div className="part-chips">{partNames.map(name => <button key={name} className={`${selectedPart === name ? 'selected ' : ''}${activePartLabels.has(name) ? 'stage-active' : ''}`} onClick={() => setSelectedPart(selectedPart === name ? '' : name)}>{selectedPart === name && <i/>}{name}</button>)}</div></div>
    {selectedPart && <section className="selected-part-note" aria-live="polite">
      <div className="selected-part-heading"><strong>{selectedPart}</strong><span>{zh ? '零件規格' : 'PART SPECIFICATION'}</span></div>
      <p>{selectedProfilePart?.function || (zh ? '自訂教學組件；其畫面量測值為模型示意資訊。' : 'Custom teaching assembly component; rendered measurements are illustrative model data.')}</p>
      <div className="part-spec-grid">
        <div><span>{zh ? '幾何' : 'Geometry'}</span><b>{selectedProfilePart ? (geometryLabels[selectedProfilePart.geometry] || selectedProfilePart.geometry) : (zh ? '自訂組件' : 'Custom assembly')}</b></div>
        <div><span>{zh ? '相對尺寸 X / Y / Z' : 'Relative size X / Y / Z'}</span><b>{vectorText(selectedProfilePart?.scale || renderedBounds?.size)}</b></div>
        <div><span>{zh ? '模型位置 X / Y / Z' : 'Model position X / Y / Z'}</span><b>{vectorText(selectedProfilePart?.position || renderedBounds?.center)}</b></div>
        <div><span>{zh ? '拆解位移 X / Y / Z' : 'Exploded offset X / Y / Z'}</span><b>{vectorText(selectedProfilePart?.explodeOffset || (selectedRuntimePart?.axis ? selectedRuntimePart.axis.clone().multiplyScalar(selectedRuntimePart.distance).toArray() : null))}</b></div>
        <div className="part-spec-color"><span>{zh ? '規格色碼' : 'Profile color'}</span><b>{selectedColor ? <><i style={{ backgroundColor: selectedColor }}/> {selectedColor.toUpperCase()}</> : '—'}</b></div>
      </div>
      {selectedMotionPlans.length > 0 && <div className="part-motion-specs"><b>{zh ? '運動參數（教學動畫）' : 'Motion parameters (teaching animation)'}</b>{selectedMotionPlans.map((motion, index) => <p key={`${motion.partId}-${index}`}><span>{motionLabels[motion.mode] || motion.mode}</span><span>{zh ? '軸' : 'Axis'} {vectorText(motion.axis)}</span><span>{zh ? '振幅係數' : 'Amplitude'} {Number(motion.amplitude).toFixed(2)}</span><span>{zh ? '速率係數' : 'Rate'} {Number(motion.rate).toFixed(2)}</span></p>)}</div>}
      <small>{zh ? '所有向量、尺寸及動畫參數皆為相對教學模型單位，不是實物尺寸、材料規格或製造公差。' : 'Vectors, sizes and animation parameters use relative teaching-model units; they are not real-world dimensions, material specifications or manufacturing tolerances.'}</small>
    </section>}
    {activeStage && <div className="steam-cycle"><div className="steam-cycle-head"><span>{isSteam ? (zh ? '蒸汽動力循環' : 'Steam Power Cycle') : (zh ? '機構運動循環' : 'Mechanism Cycle')}</span><span>{zh ? '動畫步驟' : 'Animation Step'} {steamPhase + 1} / {animationSteps.length}</span></div><div className="steam-cycle-track">{animationSteps.map((step, index) => <button key={step.title} className={steamPhase === index ? 'active' : ''} onClick={() => setSteamPhase(index)}><i>{String(index + 1).padStart(2, '0')}</i><span>{step.title}</span></button>)}</div><p><b>{activeStage.title}:</b> {activeStage.explanation}</p></div>}
    <p className="viewer-disclaimer">{zh ? '教學示意模型；非實際比例，亦非製造用途或工程級物理分析資料。' : 'Illustrative teaching model; not to scale and not intended for manufacturing or engineering-grade physical analysis.'}</p>
  </div>;
}
