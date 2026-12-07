import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Pause, Play, RotateCcw, Scan, ZoomIn } from 'lucide-react';

const mat = (color, metalness = .72, roughness = .3) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
const STEEL = mat('#97a4ad');
const DARK = mat('#27333b');
const LIME = mat('#c6fa65', .45, .3);
const COPPER = mat('#c4773d', .66, .3);
const BLUE = mat('#4376a5', .58, .3);
const GOLD = mat('#d7a952', .65, .24);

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
  if (/引擎|蒸汽|渦輪|發電|風車|風機|水力|馬達|馬達|燃料|電動|泵|推進|噴射|螺旋槳|旋翼|飛機|飛船|飛行|火箭/.test(t)) return 'power';
  if (/船|潛水艇|纜車|鐵路|新幹線|車|運輸|輸送|輸送帶|軌道/.test(t)) return 'transport';
  if (/機器人|機械臂|工業機器人|織布|加工|機床|倉庫|生產|收割|推土|釘|印碼|裝釘|麻將|排瓶|自動化/.test(t)) return 'automation';
  if (/感測|測距|定位|地震|步器|記錄器|控制|調速器|煞車|穩定|防搖/.test(t)) return 'control';
  if (/雷射|手術|器官|結石|醫療|炸|武器|槍|砲|彈|地雷|核子/.test(t)) return 'energy';
  if (/齒輪|螺桿|軸承|連桿|凸輪|彈簧|擠壓|粉碎|碎紙|壓力|噴霧|打火機|原子筆|折疊|器材|彈珠|回力鏢/.test(t)) return 'mechanism';
  return 'mechanism';
}

function buildSteamLocomotive() {
  const assembly = new THREE.Group();
  const parts = [];
  const addPart = (name, group, axis, distance) => {
    assembly.add(group);
    parts.push({ name, group, axis: axis.clone().normalize(), distance });
  };

  const chassis = new THREE.Group();
  chassis.add(box(5.15, .2, 1.45, DARK, [.1, -.38, 0]));
  chassis.add(box(5.7, .12, .16, STEEL, [.15, -.89, -.92]));
  chassis.add(box(5.7, .12, .16, STEEL, [.15, -.89, .92]));
  for (const x of [-2.2, -1.45, -.7, .05, .8, 1.55, 2.3]) {
    chassis.add(box(.12, .11, 2.25, GOLD, [x, -1.0, 0]));
  }
  addPart('底盤與鐵軌', chassis, new THREE.Vector3(0, -1, 0), .45);

  const boiler = new THREE.Group();
  boiler.add(cylinder(.53, 2.65, BLUE, [-.28, .82, 0], 'x'));
  boiler.add(cylinder(.48, .28, STEEL, [-1.62, .82, 0], 'x'));
  for (const x of [-1.25, -.76, -.27, .22, .71]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(.535, .035, 10, 48), GOLD);
    band.position.set(x, .82, 0); band.rotation.y = Math.PI / 2; boiler.add(band);
  }
  boiler.add(cylinder(.21, .26, COPPER, [-.32, 1.43, 0], 'y'));
  boiler.add(cylinder(.08, .22, STEEL, [-.32, 1.66, 0], 'y'));
  addPart('鍋爐與蒸汽穹頂', boiler, new THREE.Vector3(0, 1, 0), .8);

  const stack = new THREE.Group();
  stack.add(cylinder(.15, .48, DARK, [-1.35, 1.32, 0], 'y'));
  stack.add(cylinder(.23, .13, COPPER, [-1.35, 1.62, 0], 'y'));
  stack.add(cylinder(.09, .32, STEEL, [-1.35, 1.16, 0], 'y'));
  addPart('煙室與煙囪', stack, new THREE.Vector3(0, 1, 0), .95);

  const firebox = new THREE.Group();
  firebox.add(box(.82, .77, 1.08, COPPER, [.75, .66, 0]));
  firebox.add(box(.5, .38, .08, DARK, [.76, .65, .56]));
  firebox.add(box(.5, .38, .08, DARK, [.76, .65, -.56]));
  firebox.add(box(.45, .12, .12, GOLD, [.75, .23, .6]));
  addPart('火箱與燃燒室', firebox, new THREE.Vector3(0, 1, 0), .68);

  const cab = new THREE.Group();
  cab.add(box(.95, .13, 1.36, DARK, [1.48, 1.47, 0]));
  cab.add(box(.13, .92, .13, STEEL, [1.05, .99, -.59]));
  cab.add(box(.13, .92, .13, STEEL, [1.88, .99, -.59]));
  cab.add(box(.13, .92, .13, STEEL, [1.05, .99, .59]));
  cab.add(box(.13, .92, .13, STEEL, [1.88, .99, .59]));
  cab.add(box(.18, .62, 1.12, BLUE, [1.95, .91, 0]));
  cab.add(box(.1, .2, .18, GOLD, [1.89, .52, .32]));
  addPart('駕駛室與車頂', cab, new THREE.Vector3(0, 1, 0), .72);

  const tender = new THREE.Group();
  tender.add(box(1.14, .82, 1.18, BLUE, [2.7, .24, 0]));
  tender.add(box(1.02, .12, 1.05, DARK, [2.7, .71, 0]));
  for (let i = 0; i < 9; i++) {
    const coal = new THREE.Mesh(new THREE.DodecahedronGeometry(.17 + (i % 3) * .03, 0), DARK);
    coal.position.set(2.35 + (i % 3) * .32, .84 + (i % 2) * .08, -.3 + Math.floor(i / 3) * .3);
    coal.castShadow = true; tender.add(coal);
  }
  addPart('煤水車', tender, new THREE.Vector3(1, 0, 0), .85);

  const cylinderPair = new THREE.Group();
  for (const z of [-.79, .79]) {
    cylinderPair.add(cylinder(.2, .72, STEEL, [-1.07, -.06, z], 'x'));
    cylinderPair.add(cylinder(.12, .12, COPPER, [-1.18, -.06, z], 'x'));
    cylinderPair.add(cylinder(.045, .52, GOLD, [-.72, -.06, z], 'x'));
  }
  addPart('蒸汽汽缸與活塞桿', cylinderPair, new THREE.Vector3(0, 0, 1), .72);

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
  addPart('動輪、輪軸與連桿', drive, new THREE.Vector3(0, 0, 1), .95);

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
  addPart('雙側活塞滑塊', pistons, new THREE.Vector3(-1, 0, 0), .75);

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

function buildAssembly(topic) {
  if (topic.chapter === 1 && topic.name === '蒸汽機車') return buildSteamLocomotive();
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
  addPart('機座', base, new THREE.Vector3(0, -1, 0), .3);

  if (kind === 'power') {
    const housing = new THREE.Group();
    housing.add(cylinder(.86, 1.45, DARK, [0, 0, 0], 'x'));
    housing.add(cylinder(.7, .12, COPPER, [.58, 0, 0], 'x'));
    housing.add(cylinder(.66, .12, COPPER, [-.58, 0, 0], 'x'));
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      housing.add(box(.2, .16, .12, STEEL, [Math.cos(a) * .8, Math.sin(a) * .8, 0]));
    }
    addPart('外殼與定子', housing, new THREE.Vector3(0, 1, 0), .52);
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
    addPart('轉子與主軸', rotor, new THREE.Vector3(1, 0, 0), .9);
    const flywheel = cylinder(.63, .18, GOLD, [1.35, 0, 0], 'x');
    const wheelGroup = new THREE.Group(); wheelGroup.add(flywheel);
    moving.push(wheelGroup);
    addPart('飛輪／輸出盤', wheelGroup, new THREE.Vector3(1, 0, 0), 1.1);
  } else if (kind === 'transport') {
    const frame = new THREE.Group();
    frame.add(box(3.2, .28, 1.4, BLUE, [0, -.12, 0]));
    frame.add(box(1.72, .9, 1.24, DARK, [-.35, .43, 0]));
    frame.add(box(.55, .55, 1.12, LIME, [.72, .27, 0]));
    addPart('車體與承載框架', frame, new THREE.Vector3(0, 1, 0), .65);
    const wheels = new THREE.Group();
    for (const x of [-1.1, 1.1]) for (const z of [-.87, .87]) {
      const w = cylinder(.48, .22, DARK, [x, -.47, z], 'z');
      wheels.add(w);
      wheels.add(cylinder(.28, .24, STEEL, [x, -.47, z + Math.sign(z) * .03], 'z'));
    }
    moving.push(wheels);
    addPart('車輪與傳動軸', wheels, new THREE.Vector3(0, 0, 1), .9);
    const axles = new THREE.Group();
    axles.add(cylinder(.13, 2.2, GOLD, [-1.1, -.47, 0], 'z'));
    axles.add(cylinder(.13, 2.2, GOLD, [1.1, -.47, 0], 'z'));
    addPart('輪軸', axles, new THREE.Vector3(1, 0, 0), .6);
  } else if (kind === 'automation') {
    const frame = new THREE.Group();
    frame.add(box(2.8, .2, 1.15, DARK, [0, -.08, 0]));
    for (const x of [-1.25, 1.25]) frame.add(box(.17, 1.5, .17, STEEL, [x, .69, 0]));
    frame.add(box(2.74, .16, .85, BLUE, [0, 1.43, 0]));
    addPart('機架與導軌', frame, new THREE.Vector3(0, 1, 0), .45);
    const arm = new THREE.Group();
    const shoulder = cylinder(.4, .42, GOLD, [-.25, .04, 0], 'y');
    arm.add(shoulder);
    arm.add(rodBetween([-.25, .1, 0], [.55, .72, 0], .14, LIME));
    arm.add(cylinder(.24, .27, COPPER, [.55, .72, 0], 'y'));
    arm.add(rodBetween([.55, .82, 0], [.95, 1.22, .1], .1, STEEL));
    arm.add(box(.28, .12, .25, GOLD, [1, 1.27, .1]));
    moving.push(arm);
    addPart('連桿與執行臂', arm, new THREE.Vector3(1, 0, .2), .9);
    const gear = makeGear(.55, .24, 14, COPPER); gear.position.set(-.25, -.08, .35);
    const gears = new THREE.Group(); gears.add(gear); moving.push(gears);
    addPart('驅動齒輪', gears, new THREE.Vector3(0, 0, 1), .55);
  } else {
    const frame = new THREE.Group();
    frame.add(box(3.4, .24, 1.4, DARK, [0, -.08, 0]));
    frame.add(box(.22, 1.05, .2, STEEL, [-1.32, .5, 0]));
    frame.add(box(.22, 1.05, .2, STEEL, [1.32, .5, 0]));
    frame.add(box(2.8, .16, .2, STEEL, [0, .98, 0]));
    addPart('支架與底座', frame, new THREE.Vector3(0, -1, 0), .38);
    const gears = new THREE.Group();
    const g1 = makeGear(.67, .34, 18, GOLD); g1.position.set(-.6, .25, 0); gears.add(g1);
    const g2 = makeGear(.47, .34, 14, COPPER); g2.position.set(.46, .25, 0); gears.add(g2);
    const shaft = cylinder(.12, 2.45, STEEL, [0, .25, 0], 'x'); gears.add(shaft);
    moving.push(g1, g2);
    addPart('齒輪組與傳動軸', gears, new THREE.Vector3(0, 1, 0), .86);
    const linkage = new THREE.Group();
    linkage.add(cylinder(.25, .16, LIME, [-.6, .25, .3], 'y'));
    linkage.add(rodBetween([-.6, .3, .3], [.68, .82, .3], .07, LIME));
    linkage.add(cylinder(.2, .16, BLUE, [.68, .82, .3], 'y'));
    linkage.add(box(.24, .22, .2, BLUE, [.72, 1, .3]));
    moving.push(linkage);
    addPart('曲柄連桿／作動件', linkage, new THREE.Vector3(0, 1, 0), .94);
  }
  return { assembly, parts, moving, kind };
}

export default function MechanismViewer({ topic }) {
  const host = useRef(null);
  const mechanics = useRef(null);
  const runningRef = useRef(true);
  const [explosion, setExplosion] = useState(0);
  const [running, setRunning] = useState(true);
  const [resetView, setResetView] = useState(0);
  const [selectedPart, setSelectedPart] = useState('');
  const [steamPhase, setSteamPhase] = useState(0);
  const [partNames, setPartNames] = useState([]);
  const isSteam = topic.chapter === 1 && topic.name === '蒸汽機車';
  const steamSteps = [
    ['燃燒加熱', '火箱燃燒燃料，熱量傳給鍋爐中的水。'],
    ['蒸汽建立壓力', '高溫蒸汽由鍋爐導入汽缸，作用在活塞上。'],
    ['活塞往復運動', '蒸汽推動活塞，活塞桿沿汽缸方向前後移動。'],
    ['連桿帶動動輪', '曲柄與連桿把往復位移轉成車輪旋轉，輪緣推動鋼軌上的機車。'],
  ];

  useEffect(() => { runningRef.current = running; }, [running]);
  useEffect(() => {
    setSteamPhase(0);
    if (!isSteam || !running) return undefined;
    const timer = window.setInterval(() => setSteamPhase(value => (value + 1) % 4), 3000);
    return () => window.clearInterval(timer);
  }, [topic.id, isSteam, running]);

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
    const grid = new THREE.GridHelper(20, 40, '#48513c', '#252a22'); grid.position.y = -1.08; scene.add(grid);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat('#151813', .18, .86));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -1.1; floor.receiveShadow = true; scene.add(floor);
    const { assembly, parts, moving, update } = buildAssembly(topic);
    setPartNames(parts.map(part => part.name));
    mechanics.current = { parts, moving, update };
    scene.add(assembly);
    let frame;
    const clock = new THREE.Clock();
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), .05);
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
    return () => { cancelAnimationFrame(frame); observer.disconnect(); controls.dispose(); renderer.dispose(); if (renderer.domElement.parentNode === root) root.removeChild(renderer.domElement); scene.traverse(obj => { if (obj.isMesh) { obj.geometry.dispose(); if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose()); else obj.material.dispose(); } }); mechanics.current = null; };
  }, [topic.id, resetView]);

  useEffect(() => {
    if (!mechanics.current) return;
    mechanics.current.parts.forEach((part, index) => {
      const amount = explosion / 100 * part.distance;
      part.group.position.copy(part.axis.clone().multiplyScalar(amount));
    });
  }, [explosion, topic.id]);

  return <div className="viewer-shell">
    <div className="viewer-topline"><span><i/> 3D 機構模擬器</span><span>章節 {String(topic.chapter).padStart(2, '0')} / {String(topic.number).padStart(2, '0')}</span></div>
    <div className="viewer-stage" ref={host}>
      <div className="viewer-hud top-left">機械概念模型 <b>·</b> 可旋轉／縮放</div>
      <div className="viewer-hud top-right">X&nbsp; {explosion.toString().padStart(3, '0')}% 拆解</div>
      <div className="viewer-hud bottom-left"><span className="hud-dot"/> {running ? '動畫播放中' : '動畫已暫停'}</div>
      <div className="viewer-tools"><button aria-label="切換動畫" onClick={() => setRunning(!running)}>{running ? <Pause size={15}/> : <Play size={15}/>}</button><button aria-label="重設視角" onClick={() => setResetView(value => value + 1)}><RotateCcw size={15}/></button><span><ZoomIn size={14}/> 滾輪縮放</span></div>
    </div>
    <div className="exploder-control"><div className="range-label"><label htmlFor="explosion">拆解程度</label><span>{explosion}%</span></div><input id="explosion" type="range" min="0" max="100" value={explosion} onChange={e => setExplosion(Number(e.target.value))}/><div className="range-ends"><span>組裝</span><span>逐件拆開</span></div></div>
    <div className="viewer-part-list"><div className="parts-title"><Scan size={14}/> 模型零件 <span>點選以選取</span></div><div className="part-chips">{partNames.map(name => <button key={name} className={selectedPart === name ? 'selected' : ''} onClick={() => setSelectedPart(selectedPart === name ? '' : name)}>{selectedPart === name && <i/>}{name}</button>)}</div></div>
    {isSteam && <div className="steam-cycle"><div className="steam-cycle-head"><span>蒸汽動力循環</span><span>動畫步驟 {steamPhase + 1} / 4</span></div><div className="steam-cycle-track">{steamSteps.map(([title], index) => <button key={title} className={steamPhase === index ? 'active' : ''} onClick={() => setSteamPhase(index)}><i>{String(index + 1).padStart(2, '0')}</i><span>{title}</span></button>)}</div><p><b>{steamSteps[steamPhase][0]}：</b>{steamSteps[steamPhase][1]}</p></div>}
    <p className="viewer-disclaimer">教學示意模型；不代表實物比例、製造尺寸或工程級物理分析。</p>
  </div>;
}
