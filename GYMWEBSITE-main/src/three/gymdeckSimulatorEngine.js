import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const SIM_DURATION = 25;

export const ASSEMBLIES = [
  { id: 'HERO', label: 'HERO', t: 21.6, desc: 'Mobile-first stacked hardware view' },
  { id: 'MOBILE', label: 'MOBILE UI', t: 2.7, desc: 'Opens Member & Owner Mobile screen stack' },
  { id: 'OPTICS', label: 'AI OPTICS', t: 4.3, desc: 'Unscrews camera gear ring, iris & meal lens' },
  { id: 'CORE', label: 'SYNC CORE', t: 7.9, desc: 'Elevates spinning offline vault & piston core' },
  { id: 'SIGNALS', label: 'SIGNAL ARMS', t: 11.2, desc: 'Splits 8 modular link chains into inspection' },
  { id: 'DESKTOP', label: 'DESKTOP POS', t: 13.7, desc: 'Focuses docked Tauri v2 + SQLCipher bridge' },
];

export const SUBSYSTEM_SPEC = [
  { id: 'mobile', name: 'MEMBER MOBILE', meta: 'WORKOUT · 3D ATLAS · SHOP', idle: 'RUNNING', active: 'ISOLATED' },
  { id: 'ownerMob', name: 'OWNER MOBILE', meta: 'CHECK-INS · VOICE SEARCH · DUES', idle: 'READY', active: 'FLOOR OPS' },
  { id: 'optics', name: 'AI OPTIC ARRAY', meta: 'MEAL VISION · FORM · MACHINE ID', idle: 'STANDBY', active: 'OPEN' },
  { id: 'vault', name: 'OFFLINE VAULT', meta: 'MMKV + OP-SQLITE + SQLCIPHER', idle: 'ENCRYPTED', active: 'SPINNING' },
  { id: 'desktop', name: 'DESKTOP POS', meta: 'TAURI v2 · BILLING · PDF LEDGER', idle: 'LINKED', active: 'BRIDGE' },
  { id: 'comms', name: 'CLOUD & COMMS', meta: 'OPENWA · BREVO · POSTGRES 16', idle: 'PULSING', active: 'ACTIVE' },
];

const SECTORS = [
  { t: 0.0, mode: 'MOBILE LAUNCH', sub: 'MEMBER + OWNER MOBILE PRIORITY', badge: 'HERO', status: 'MOBILE ACTIVE', log: 'BOOT · MOBILE RUNTIME PRIORITY', iso: 'HERO', tag: 'STREAMING', hot: false, on: ['SYNC WAKE'] },
  { t: 2.6, mode: 'MOBILE SHELL', sub: 'DISPLAY LAYER · FRESNEL SHIELD OPEN', badge: 'MOBILE', status: 'SHELL OPEN', log: 'INSPECT · MOBILE INTERFACE', iso: 'MOBILE', tag: 'COILING', hot: true, subIdx: 0, lab: 'mobile' },
  { t: 4.2, mode: 'AI OPTICS', sub: 'SAPPHIRE LENS · 8 IRIS BLADES OPEN', badge: 'OPTICS', status: 'OPTICS OPEN', log: 'INSPECT · AI CAMERA ENGINE', iso: 'OPTICS', tag: 'SCANNING', hot: true, subIdx: 2, lab: 'optic' },
  { t: 7.4, mode: 'SYNC CORE', sub: 'OFFLINE VAULT + 7 SYNC PISTONS', badge: 'CORE', status: 'CORE ELEVATED', log: 'INSPECT · OFFLINE VAULT CORE', iso: 'CORE', tag: 'COILING', hot: true, subIdx: 3, lab: 'core' },
  { t: 10.9, mode: 'SIGNAL CHAINS', sub: '160 LINKS · REAL-TIME CONDUIT SPLIT', badge: 'SIGNALS', status: 'LINKS APART', log: 'INSPECT · 8 CLOUD CHANNELS', iso: 'SIGNALS', tag: 'INSPECT', hot: true, subIdx: 5, lab: 'signal' },
  { t: 13.5, mode: 'DESKTOP BRIDGE', sub: 'OWNER DESKTOP POS · SQLCIPHER SYNC', badge: 'DESKTOP', status: 'POS BRIDGE', log: 'INSPECT · OWNER DESKTOP POS', iso: 'DESKTOP', tag: 'SYNCING', hot: true, subIdx: 4, lab: 'desktop' },
  { t: 16.0, mode: 'FULL TEARDOWN', sub: '330° EXPLODED ECOSYSTEM ASSEMBLY', badge: null, status: 'TEARDOWN', log: 'MODE · EXPLODED VIEW', iso: 'ALL', tag: 'DETACHED', hot: true, det: true, lab: 'all', on: ['LABELS', 'EXPLODED', 'TURNTABLE'] },
  { t: 19.6, mode: 'REASSEMBLY', sub: 'HARDWARE LOCKING INTO UNIFIED SUITE', badge: null, status: 'REASSEMBLY', log: 'MODE · LOCKING SUITES', iso: 'ALL', tag: 'ALIGNING', hot: true, on: ['TURNTABLE'] },
  { t: 21.4, mode: 'ECOSYSTEM HOLD', sub: 'MOBILE FIRST · 7 APPS CONNECTED', badge: 'HERO', status: 'SYNCED', log: 'STATUS · ALL NODES ONLINE', iso: 'HERO', tag: 'COILING', hot: false },
  { t: 22.8, mode: 'CLOUD BURST', sub: 'REAL-TIME WSS · OPENWA + BREVO', badge: 'HERO', status: 'BURST SYNC', log: 'DISPATCH · CLOUD PACKET BURST', iso: 'HERO', tag: 'STREAMING', hot: false, on: ['SYNC WAKE'] },
];

export const SECTION_TICKS = SECTORS.filter((_, i) => i > 0 && i < SECTORS.length).map((s) => s.t / SIM_DURATION);

const TR = {
  py: [[0, -0.75], [2.4, 0.52], [22.2, 0.52], [25, 1.35]],
  tilt: [[0, 0.16], [2.4, 0.03], [22.2, 0.03], [25, 0.14]],
  roll: [[0, -0.1], [2.4, 0.0], [22.2, 0.0], [25, 0.09]],
  curl: [[0, 0.25], [2.5, 0.96], [22.2, 0.96], [24, 0.25]],
  jet: [[0, 0.9], [2.0, 0.15], [22.2, 0.15], [23.2, 1.0], [25, 0.85]],
  shell: [[0, 0], [2.6, 0], [3.4, 0.92], [5.8, 0.92], [6.8, 0], [16.0, 0], [17.0, 0.88], [19.5, 0.88], [20.6, 0]],
  optic: [[0, 0], [4.2, 0], [5.0, 1.0], [6.5, 1.0], [7.3, 0], [16.0, 0], [17.2, 0.85], [19.4, 0.85], [20.6, 0]],
  core: [[0, 0], [7.4, 0], [8.4, 1.0], [10.1, 1.0], [10.9, 0], [16.0, 0], [17.1, 0.95], [19.4, 0.95], [20.6, 0]],
  apart: [[0, 0], [10.9, 0], [11.7, 1.0], [12.9, 1.0], [13.5, 0]],
  desk: [[0, 0], [13.5, 0], [14.3, 1.0], [15.4, 1.0], [16.0, 0], [16.0, 0], [17.2, 0.9], [19.4, 0.9], [20.6, 0]],
  expl: [[0, 0], [16.0, 0], [17.3, 1.0], [19.3, 1.0], [20.7, 0]],
  turn: [[0, 0], [16.0, 0], [20.5, 5.8], [21.5, 6.2832], [25, 6.2832]],
  dist: [[0, 12.8], [2.4, 13.4], [4.2, 13.0], [7.2, 13.2], [10.8, 13.4], [13.4, 14.2], [16.0, 16.4], [20.4, 16.4], [21.4, 13.4], [25, 13.0]],
  az: [[0, -0.3], [2.5, -0.18], [4.3, 0.28], [7.4, -0.36], [10.9, 0.4], [13.5, 0.56], [16.0, 0.0], [21.5, -0.18], [25, -0.3]],
  el: [[0, 0.12], [4.3, 0.07], [7.4, 0.24], [10.9, -0.16], [13.5, 0.14], [16.0, 0.18], [21.5, 0.1]],
  tx: [[0, 0.1], [4.3, 0.05], [13.5, 0.72], [16.0, 0.15], [21.5, 0.08]],
  ty: [[0, -0.35], [2.4, -0.22], [7.4, 0.05], [10.9, -0.42], [16.0, -0.1], [21.5, -0.22]],
};

const LABELS_BY_STAGE = {
  mobile: [
    ['glass', 'OLED DISPLAY', 'MEMBER WORKOUT · 60 FPS', 16, -6],
    ['opticLens', 'AI CAMERA', 'MEAL & FORM VISION', 18, 2],
    ['desktop', 'DESKTOP POS BRIDGE', 'LIVE CHECK-IN STREAM', -22, 6],
  ],
  optic: [
    ['opticRim', 'CORAL GEAR RING', '18-TOOTH MOTOR DRIVE', 18, -5],
    ['opticIris', '8-BLADE IRIS', 'POSE & MACHINE ML', 19, 2],
    ['opticLens', 'SAPPHIRE LENS', 'CALORIE DEPTH SCAN', 18, 9],
  ],
  core: [
    ['core', 'OFFLINE VAULT CORE', 'SQLITE + MMKV + 7 PISTONS', 18, -6],
    ['glass', 'CHASSIS RAILS', 'CHAMFERED CERAMIC BODY', -22, 3],
  ],
  signal: [
    ['signal', 'CONDUIT LINK 10', 'WSS + OPENWA + BREVO', -18, 4],
    ['core', 'SYNC REACTOR', '< 85 MS ROUNDTRIP', 17, -6],
  ],
  desktop: [
    ['desktop', 'OWNER DESKTOP POS', 'TAURI v2 · MS STORE', -22, -6],
    ['deskDrive', 'SQLCIPHER VAULT', 'OFFLINE FEE LEDGER', -20, 4],
    ['glass', 'MOBILE CLIENT', 'SYNCED ATTENDANCE', 18, 2],
  ],
  all: [
    ['glass', 'MOBILE PRIORITY UI', 'MEMBER + OWNER APPS', -24, -10],
    ['core', 'OFFLINE SYNC CORE', '22 CLOUD SERVICES', 20, -10],
    ['opticLens', 'AI VISION OPTICS', 'MEAL & FORM ML', 22, 1],
    ['desktop', 'DESKTOP POS TERMINAL', 'TAURI v2 + SQLCIPHER', -24, 9],
  ],
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function sample(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i += 1) {
    if (t <= keys[i][0]) {
      const a = keys[i - 1];
      const b = keys[i];
      if (b[0] === a[0]) return b[1];
      return mix(a[1], b[1], ease((t - a[0]) / (b[0] - a[0])));
    }
  }
  return keys[keys.length - 1][1];
}

function sectorAt(t) {
  let out = SECTORS[0];
  for (const s of SECTORS) {
    if (t >= s.t) out = s;
  }
  return out;
}

function safeMerge(list) {
  const prepared = list.map((geom) => {
    const g = geom.index ? geom.toNonIndexed() : geom.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (g.attributes.uv2) g.deleteAttribute('uv2');
    return g;
  });
  return mergeGeometries(prepared, false);
}

function placeGeom(g, pos, quat, scale) {
  const m = new THREE.Matrix4().compose(
    pos || new THREE.Vector3(),
    quat || new THREE.Quaternion(),
    scale || new THREE.Vector3(1, 1, 1)
  );
  return g.clone().applyMatrix4(m);
}

function makeGearShape(r0, r1, hole, teeth) {
  const shape = new THREE.Shape();
  const n = teeth * 4;
  for (let i = 0; i <= n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const r = i % 4 < 2 ? r1 : r0;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const holePath = new THREE.Path();
  holePath.absarc(0, 0, hole, 0, Math.PI * 2, true);
  shape.holes.push(holePath);
  return shape;
}

function makeMobileScreenTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');

  // Light instrument gradient canvas background matching website aesthetics
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#fafefd');
  grad.addColorStop(1, '#e3f4f3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);

  // Header strip
  ctx.fillStyle = '#0e3a3d';
  ctx.font = '700 28px Inter, sans-serif';
  ctx.fillText('GymDeck Member', 36, 92);
  ctx.fillStyle = '#ff5a3c';
  ctx.fillRect(36, 112, 72, 6);

  // Dynamic Island notch
  ctx.fillStyle = '#092527';
  ctx.beginPath();
  ctx.roundRect(186, 26, 140, 32, 16);
  ctx.fill();

  // Coral feature tile
  ctx.fillStyle = '#c73217';
  ctx.beginPath();
  ctx.roundRect(36, 146, 440, 224, 28);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '700 18px monospace';
  ctx.fillText('TODAY · PRIORITY MOBILE', 64, 192);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 38px Inter, sans-serif';
  ctx.fillText('Lower Body Split', 64, 246);
  ctx.font = '600 22px monospace';
  ctx.fillText('1,000+ Drills · 3D Atlas', 64, 294);
  ctx.fillStyle = '#fafefd';
  ctx.beginPath();
  ctx.roundRect(64, 318, 176, 32, 16);
  ctx.fill();
  ctx.fillStyle = '#0e3a3d';
  ctx.font = '700 16px monospace';
  ctx.fillText('OFFLINE SYNC ON', 80, 340);

  // Procedural Muscle Atlas schematic inside phone screen
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#cfe5e4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(36, 396, 440, 340, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0e3a3d';
  ctx.font = '700 20px monospace';
  ctx.fillText('3D ANATOMY · 13 MUSCLE GROUPS', 64, 440);

  // Clean vector silhouette + highlighted pectoral/quad targets
  ctx.strokeStyle = '#46c9bf';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 514, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(210, 550, 92, 108, 22);
  ctx.stroke();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.roundRect(218, 562, 34, 28, 8);
  ctx.roundRect(260, 562, 34, 28, 8);
  ctx.fill();
  ctx.fillStyle = '#0f9d8a';
  ctx.beginPath();
  ctx.roundRect(222, 602, 68, 42, 10);
  ctx.fill();

  // Bottom quick modules
  const items = ['AI Meal Camera  ·  Estimate Macros', 'QR Gate Pass    ·  < 85ms Verify', 'Gym Shop        ·  UPI + Courier'];
  items.forEach((label, idx) => {
    const y = 760 + idx * 72;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(36, y, 440, 56, 18);
    ctx.fill();
    ctx.strokeStyle = '#d3e8e7';
    ctx.stroke();
    ctx.fillStyle = '#0e3a3d';
    ctx.font = '600 18px Inter, sans-serif';
    ctx.fillText(label, 60, y + 35);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeDesktopScreenTexture() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#fafefd';
  ctx.fillRect(0, 0, 768, 512);
  ctx.fillStyle = '#0e3a3d';
  ctx.fillRect(0, 0, 768, 62);
  ctx.fillStyle = '#ff5a3c';
  ctx.fillRect(28, 22, 14, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px monospace';
  ctx.fillText('GYMDECK DESKTOP POS // TAURI v2 · SQLCIPHER', 56, 36);

  // Metric cards
  const cards = [
    ['DAILY RENEWALS', '42 SYNCED', '#0b7a6b'],
    ['FLOOR CHECK-INS', '128 LIVE', '#0e3a3d'],
    ['WHATSAPP + BREVO', 'QUEUE OK', '#c73217'],
  ];
  cards.forEach(([k, v, col], idx) => {
    const x = 32 + idx * 240;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cfe5e4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, 96, 224, 118, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3d6062';
    ctx.font = '700 14px monospace';
    ctx.fillText(k, x + 20, 134);
    ctx.fillStyle = col;
    ctx.font = '700 28px Inter, sans-serif';
    ctx.fillText(v, x + 20, 182);
  });

  // Ledger rows
  for (let i = 0; i < 4; i += 1) {
    const y = 242 + i * 58;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(32, y, 704, 46, 12);
    ctx.fill();
    ctx.strokeStyle = '#d3e8e7';
    ctx.stroke();
    ctx.fillStyle = '#0e3a3d';
    ctx.font = '600 17px Inter, sans-serif';
    ctx.fillText(`Ledger Event #0${i + 1} — Instant Sync to Member & Owner Mobile`, 52, y + 29);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createGymDeckFieldSimulator({ canvas, onHud, reducedMotion = false }) {
  const disposables = [];
  const track = (obj) => {
    disposables.push(obj);
    return obj;
  };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    return { error: err };
  }

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.62;
  track(envTarget);
  track(pmrem);

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 120);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.3);
  keyLight.position.set(5, 11, 8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  Object.assign(keyLight.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  keyLight.shadow.bias = -0.0006;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.radius = 4;
  scene.add(keyLight, keyLight.target);

  const fillLight = new THREE.DirectionalLight(0xbdeee9, 0.72);
  fillLight.position.set(-7, -2, 5);
  scene.add(fillLight);

  // Materials
  const ceramic = track(new THREE.MeshPhysicalMaterial({ color: 0xf6f8f7, roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.22 }));
  const darkMat = track(new THREE.MeshStandardMaterial({ color: 0x10211f, roughness: 0.34, metalness: 0.72 }));
  const steelMat = track(new THREE.MeshStandardMaterial({ color: 0x9db3b1, roughness: 0.28, metalness: 0.9 }));
  const coralMat = track(new THREE.MeshPhysicalMaterial({ color: 0xff5536, roughness: 0.32, clearcoat: 0.5, emissive: 0xff3a18, emissiveIntensity: 0.14 }));
  const aquaMat = track(new THREE.MeshPhysicalMaterial({ color: 0x37cdbf, roughness: 0.25, clearcoat: 0.7, emissive: 0x17b5a6, emissiveIntensity: 0.12 }));
  const rivetMat = track(new THREE.MeshStandardMaterial({ color: 0x1c2d2c, roughness: 0.45, metalness: 0.5 }));
  const tealGlass = track(new THREE.MeshPhysicalMaterial({ color: 0x0f6a68, roughness: 0.16, clearcoat: 1 }));

  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd6f5f1,
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 1.5,
      specularIntensity: 1,
    })
  );
  glassMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.2);diffuseColor.a=mix(.12,.72,fr);outgoingLight+=vec3(.25,.75,.72)*fr*.3;\n#include <opaque_fragment>'
    );
  };

  const mobileTex = track(makeMobileScreenTexture());
  const desktopTex = track(makeDesktopScreenTexture());
  const mobileScreenMat = track(new THREE.MeshStandardMaterial({ map: mobileTex, roughness: 0.18, metalness: 0.05 }));
  const desktopScreenMat = track(new THREE.MeshStandardMaterial({ map: desktopTex, roughness: 0.2, metalness: 0.05 }));

  const shadowed = (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Main Hierarchical Rig
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const anchors = {};
  const addAnchor = (name, parent, x, y, z) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    anchors[name] = o;
  };

  // 1. PRIMARY HERO ASSEMBLY: EXPLODED SMARTPHONE RIG (1.35x HERO PRIORITY SCALE)
  const phoneRig = new THREE.Group();
  phoneRig.scale.setScalar(1.16);
  phoneRig.position.set(-0.22, 0.15, 0.22);
  rootGroup.add(phoneRig);

  // Outer Ceramic & Dark Chassis Frame (backplate + chamfered edge rails)
  const phoneBack = new THREE.Group();
  phoneRig.add(phoneBack);
  {
    const backPlate = track(new THREE.BoxGeometry(1.56, 3.06, 0.12));
    phoneBack.add(shadowed(new THREE.Mesh(backPlate, ceramic)));

    const frameParts = [
      placeGeom(new THREE.BoxGeometry(1.66, 0.1, 0.26), new THREE.Vector3(0, 1.56, 0.06)),
      placeGeom(new THREE.BoxGeometry(1.66, 0.1, 0.26), new THREE.Vector3(0, -1.56, 0.06)),
      placeGeom(new THREE.BoxGeometry(0.1, 3.06, 0.26), new THREE.Vector3(-0.8, 0, 0.06)),
      placeGeom(new THREE.BoxGeometry(0.1, 3.06, 0.26), new THREE.Vector3(0.8, 0, 0.06)),
    ];
    phoneBack.add(shadowed(new THREE.Mesh(track(safeMerge(frameParts)), darkMat)));
    phoneBack.add(new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.018, 8, 44).translate(0, -0.82, 0.08)), coralMat));
  }

  // Front Screen & Articulated Hinged Fresnel Shield Panel
  const phoneScreenGroup = new THREE.Group();
  phoneRig.add(phoneScreenGroup);
  {
    const oled = track(new THREE.PlaneGeometry(1.44, 2.88));
    const oledMesh = new THREE.Mesh(oled, mobileScreenMat);
    oledMesh.position.set(0, 0, 0.22);
    phoneScreenGroup.add(shadowed(oledMesh));

    // Perimeter ceramic bezel surround & corner rivets
    const bezelParts = [
      placeGeom(new THREE.BoxGeometry(1.54, 0.07, 0.06), new THREE.Vector3(0, 1.48, 0.21)),
      placeGeom(new THREE.BoxGeometry(1.54, 0.07, 0.06), new THREE.Vector3(0, -1.48, 0.21)),
      placeGeom(new THREE.BoxGeometry(0.07, 2.94, 0.06), new THREE.Vector3(-0.74, 0, 0.21)),
      placeGeom(new THREE.BoxGeometry(0.07, 2.94, 0.06), new THREE.Vector3(0.74, 0, 0.21)),
    ];
    phoneScreenGroup.add(shadowed(new THREE.Mesh(track(safeMerge(bezelParts)), ceramic)));

    const shieldPane = new THREE.Mesh(track(new THREE.PlaneGeometry(1.48, 2.94)), glassMat);
    shieldPane.position.set(0, 0, 0.28);
    shieldPane.renderOrder = 5;
    phoneScreenGroup.add(shieldPane);
  }
  addAnchor('glass', phoneScreenGroup, -0.58, 0.72, 0.3);

  // Side Shell Wings (hinged ceramic + glass ribs opening cleanly in SHELL & TEARDOWN)
  const wingFlaps = [];
  for (let i = 0; i < 4; i += 1) {
    const isLeft = i < 2;
    const isTop = i % 2 === 0;
    const signX = isLeft ? -1 : 1;
    const piv = new THREE.Group();
    piv.position.set(signX * 0.85, isTop ? 0.68 : -0.68, 0.14);
    const wingMesh = shadowed(new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 1.24, 0.34)), ceramic));
    const accentTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.85, 0.04)), isTop ? aquaMat : coralMat);
    piv.add(wingMesh, accentTrim);
    phoneRig.add(piv);
    wingFlaps.push({ piv, signX });
  }

  // Internal Offline Vault & Piston Core (elevates upward out of top chassis edge like Pump Core)
  const coreGroup = new THREE.Group();
  const coreSpin = new THREE.Group();
  const pistons = [];
  coreGroup.position.set(0, 0.12, 0.1);
  coreGroup.add(coreSpin);
  phoneRig.add(coreGroup);
  {
    const lathePts = [
      [0.001, -0.28], [0.28, -0.28], [0.32, -0.2], [0.32, 0.2], [0.38, 0.26], [0.38, 0.34], [0.22, 0.44], [0.001, 0.46],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    coreGroup.add(shadowed(new THREE.Mesh(track(new THREE.LatheGeometry(lathePts, 36)), darkMat)));

    const coils = [];
    for (let i = 0; i < 5; i += 1) {
      coils.push(new THREE.TorusGeometry(0.325, 0.015, 8, 40).rotateX(Math.PI / 2).translate(0, -0.14 + i * 0.065, 0));
    }
    coreGroup.add(new THREE.Mesh(track(safeMerge(coils)), aquaMat));

    const coralGearG = track(new THREE.ExtrudeGeometry(makeGearShape(0.42, 0.5, 0.32, 20), { depth: 0.055, bevelEnabled: false }).rotateX(Math.PI / 2));
    coreSpin.add(shadowed(new THREE.Mesh(coralGearG, coralMat)));

    const cylG = track(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10));
    const headG = track(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10));
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const piston = new THREE.Group();
      piston.position.set(Math.cos(a) * 0.38, 0.14, Math.sin(a) * 0.38);
      piston.add(shadowed(new THREE.Mesh(cylG, steelMat)));
      const head = new THREE.Mesh(headG, ceramic);
      head.position.y = 0.14;
      piston.add(head);
      coreSpin.add(piston);
      pistons.push(piston);
    }

    const fins = [];
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      fins.push(placeGeom(new THREE.BoxGeometry(0.11, 0.18, 0.012), new THREE.Vector3(Math.cos(a) * 0.36, -0.18, Math.sin(a) * 0.36), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0))));
    }
    coreSpin.add(new THREE.Mesh(track(safeMerge(fins)), steelMat));
  }
  addAnchor('core', coreGroup, 0.38, 0.28, 0.08);

  // Motorized AI Optic Camera Array (housing + 8 iris blades + 18-tooth gear + sapphire lens)
  const opticGroup = new THREE.Group();
  const opHousing = new THREE.Group();
  const opRing = new THREE.Group();
  const opLens = new THREE.Group();
  const irisBlades = [];
  opticGroup.position.set(0.36, 1.06, 0.24);
  opticGroup.add(opHousing, opRing, opLens);
  phoneRig.add(opticGroup);
  {
    const hCyl = track(new THREE.CylinderGeometry(0.28, 0.33, 0.26, 36).rotateX(Math.PI / 2));
    opHousing.add(shadowed(new THREE.Mesh(hCyl, darkMat)));

    const gear = track(new THREE.ExtrudeGeometry(makeGearShape(0.32, 0.38, 0.23, 18), { depth: 0.055, bevelEnabled: false }));
    opRing.add(shadowed(new THREE.Mesh(gear, coralMat)));
    opRing.add(new THREE.Mesh(track(new THREE.TorusGeometry(0.23, 0.018, 8, 40).translate(0, 0, 0.06)), aquaMat));

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.lineTo(0.16, -0.04);
    bladeShape.quadraticCurveTo(0.24, 0.08, 0.1, 0.18);
    bladeShape.lineTo(0, 0);
    const bladeG = track(new THREE.ExtrudeGeometry(bladeShape, { depth: 0.007, bevelEnabled: false }));
    for (let i = 0; i < 8; i += 1) {
      const piv = new THREE.Group();
      const a = (i / 8) * Math.PI * 2;
      piv.position.set(Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.14);
      piv.rotation.z = a + 1.9;
      piv.add(new THREE.Mesh(bladeG, steelMat));
      opHousing.add(piv);
      irisBlades.push(piv);
    }

    opLens.add(new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.18, 0.12, 32).rotateX(Math.PI / 2)), darkMat));
    const sapphire = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.15, 28, 20, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.65).translate(0, 0, 0.04)),
      track(new THREE.MeshPhysicalMaterial({ color: 0x050e10, roughness: 0.05, metalness: 0.3, clearcoat: 1, envMapIntensity: 2 }))
    );
    opLens.add(sapphire);
    opLens.add(new THREE.Mesh(track(new THREE.TorusGeometry(0.16, 0.011, 8, 36).translate(0, 0, 0.06)), coralMat));
  }
  addAnchor('opticRim', opRing, 0.28, 0.15, 0.06);
  addAnchor('opticIris', opHousing, -0.05, -0.15, 0.15);
  addAnchor('opticLens', opLens, 0.1, -0.12, 0.12);

  // 2. ARTICULATED SIGNAL CHAINS (8 arms × 20 links = 160 instanced mechanical nodes)
  const ARMS = 8;
  const LINKS = 20;
  const sleevePts = [[0, -0.4], [0.86, -0.4], [0.96, -0.35], [1, -0.28], [1, 0.28], [0.96, 0.35], [0.86, 0.4], [0, 0.4]].map(([x, y]) => new THREE.Vector2(x, y));
  const linkG = {
    sleeve: track(new THREE.LatheGeometry(sleevePts, 20)),
    collar: track(new THREE.CylinderGeometry(0.74, 0.74, 0.92, 16, 1, true)),
    ring: track(new THREE.TorusGeometry(1.0, 0.022, 6, 24).rotateX(Math.PI / 2).translate(0, 0.24, 0)),
    window: track(new THREE.BoxGeometry(0.3, 0.24, 0.06).translate(0, 0, 0.985)),
    tag: track(new THREE.BoxGeometry(0.14, 0.46, 0.05).translate(0.55, 0, 0.84)),
    struts: track(safeMerge([0, 1, 2, 3].map((i) => {
      const a = (i * Math.PI) / 2 + 0.6;
      return new THREE.CylinderGeometry(0.05, 0.05, 1.05, 6).translate(Math.cos(a) * 0.48, 0, Math.sin(a) * 0.48);
    }))),
    bolts: track(safeMerge(Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return new THREE.SphereGeometry(0.048, 6, 5).translate(Math.sin(a), i % 2 ? -0.2 : 0.2, Math.cos(a));
    }))),
  };

  const makeInstanced = (g, m, cast = true) => {
    const mesh = new THREE.InstancedMesh(g, m, ARMS * LINKS);
    mesh.frustumCulled = false;
    mesh.castShadow = cast;
    mesh.receiveShadow = cast;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    rootGroup.add(mesh);
    return mesh;
  };

  const armParts = {
    sleeve: makeInstanced(linkG.sleeve, ceramic),
    collar: makeInstanced(linkG.collar, darkMat),
    ring: makeInstanced(linkG.ring, aquaMat, false),
    window: makeInstanced(linkG.window, tealGlass, false),
    tag: makeInstanced(linkG.tag, coralMat, false),
    struts: makeInstanced(linkG.struts, steelMat),
    bolts: makeInstanced(linkG.bolts, rivetMat, false),
  };

  const armMark = new THREE.Object3D();
  rootGroup.add(armMark);
  anchors.signal = armMark;

  // 3. SECONDARY DOCKED OWNER DESKTOP POS TERMINAL (rear-right complementary unit)
  const desktopGroup = new THREE.Group();
  desktopGroup.scale.setScalar(0.76);
  desktopGroup.position.set(2.1, -0.35, -1.05);
  desktopGroup.rotation.y = -0.38;
  rootGroup.add(desktopGroup);

  const desktopDisplay = new THREE.Group();
  const deskVault = new THREE.Group();
  desktopGroup.add(desktopDisplay, deskVault);
  {
    desktopDisplay.add(shadowed(new THREE.Mesh(track(new THREE.BoxGeometry(2.65, 1.75, 0.1)), darkMat)));
    const monitorScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(2.44, 1.54)), desktopScreenMat);
    monitorScreen.position.z = 0.056;
    desktopDisplay.add(monitorScreen);

    // Stand neck + foot
    const stand = safeMerge([
      placeGeom(new THREE.BoxGeometry(0.28, 0.6, 0.12), new THREE.Vector3(0, -1.12, -0.05)),
      placeGeom(new THREE.BoxGeometry(1.1, 0.07, 0.56), new THREE.Vector3(0, -1.42, 0.08)),
    ]);
    desktopDisplay.add(shadowed(new THREE.Mesh(track(stand), steelMat)));

    // Detachable SQLCipher Drive Cartridge mounted behind/beside POS
    deskVault.position.set(0.1, -0.95, 0.28);
    deskVault.add(shadowed(new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.34, 0.38)), ceramic)));
    deskVault.add(new THREE.Mesh(track(new THREE.TorusGeometry(0.11, 0.018, 8, 28).translate(-0.28, 0, 0.2)), coralMat));
    deskVault.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.08, 0.04).translate(0.14, 0, 0.2)), aquaMat));
  }
  addAnchor('desktop', desktopDisplay, -0.5, 0.65, 0.1);
  addAnchor('deskDrive', deskVault, 0.25, 0.12, 0.2);

  // 4. STAGE CALIBRATION RINGS + FLOOR SHADOW + SYNC BUBBLES
  const ringsGroup = new THREE.Group();
  scene.add(ringsGroup);
  const ringMat = track(new THREE.LineBasicMaterial({ color: 0x97bcbb, transparent: true, opacity: 0.52 }));
  const dashMat = track(new THREE.LineDashedMaterial({ color: 0x97bcbb, transparent: true, opacity: 0.42, dashSize: 0.16, gapSize: 0.1 }));
  const nodeGeo = track(new THREE.RingGeometry(0.048, 0.072, 20));
  const nodeMat = track(new THREE.MeshBasicMaterial({ color: 0x97bcbb, side: THREE.DoubleSide }));
  const ringSpec = [
    [4.2, 0.22, 0.28, false],
    [5.8, -0.45, 0.18, true],
    [4.9, 1.24, -0.18, false],
    [7.2, 0.52, -0.46, true],
    [2.9, 1.44, 0.02, false],
  ];
  const ringObjs = ringSpec.map(([rad, rx, rz, dash], idx) => {
    const pts = [];
    for (let k = 0; k <= 160; k += 1) {
      const a = (k / 160) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, 0));
    }
    const lineGeo = track(new THREE.BufferGeometry().setFromPoints(pts));
    const line = new THREE.Line(lineGeo, dash ? dashMat : ringMat);
    if (dash) line.computeLineDistances();
    const grp = new THREE.Group();
    grp.rotation.set(rx, 0, rz);
    grp.add(line);
    for (let n = 0; n < 3; n += 1) {
      const a = n * 2.1 + idx;
      const node = new THREE.Mesh(nodeGeo, nodeMat);
      node.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
      grp.add(node);
    }
    ringsGroup.add(grp);
    return grp;
  });

  // Soft floor radial shadow disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d');
  const radGrad = sCtx.createRadialGradient(128, 128, 8, 128, 128, 128);
  radGrad.addColorStop(0, 'rgba(40, 110, 110, 0.30)');
  radGrad.addColorStop(0.5, 'rgba(40, 110, 110, 0.10)');
  radGrad.addColorStop(1, 'rgba(40, 110, 110, 0)');
  sCtx.fillStyle = radGrad;
  sCtx.fillRect(0, 0, 256, 256);
  const shadowTex = track(new THREE.CanvasTexture(shadowCanvas));
  const floorDisc = new THREE.Mesh(
    track(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2)),
    track(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }))
  );
  floorDisc.position.y = -3.8;
  scene.add(floorDisc);

  // 90 Instanced Sync Pulse Bubbles
  const BUB_COUNT = 90;
  const bubbleMat = track(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.55, envMapIntensity: 1.5 }));
  const bubbles = new THREE.InstancedMesh(track(new THREE.SphereGeometry(1, 10, 8)), bubbleMat, BUB_COUNT);
  bubbles.frustumCulled = false;
  scene.add(bubbles);

  // Reusable math scratchpad (zero GC per frame)
  const _p = new THREE.Vector3();
  const _d = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _q0 = new THREE.Quaternion();
  const _qk = new THREE.Quaternion();
  const _s = new THREE.Vector3(1, 1, 1);
  const _o = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  const _b = new THREE.Matrix4();
  const _x = new THREE.Vector3();
  const _y = new THREE.Vector3();
  const _z = new THREE.Vector3();
  const _tmp = new THREE.Vector3();
  const AX_X = new THREE.Vector3(1, 0, 0);
  const AX_Y = new THREE.Vector3(0, 1, 0);
  const AX_Z = new THREE.Vector3(0, 0, 1);
  const armTipPos = new THREE.Vector3();
  const moduleLevels = new Float32Array(ARMS);

  const setInstPart = (mesh, idx, ox, oy, oz, sx, sy, sz, on = true) => {
    if (!on) {
      _m.makeScale(0, 0, 0);
      mesh.setMatrixAt(idx, _m);
      return;
    }
    _o.set(ox, oy, oz).applyQuaternion(_q).add(_p);
    _s.set(sx, sy, sz);
    _m.compose(_o, _q, _s);
    mesh.setMatrixAt(idx, _m);
  };

  function poseSignalArms(S, t) {
    for (let a = 0; a < ARMS; a += 1) {
      const phi = (a + 0.5) * (Math.PI / 4);
      const ev = a % 2 === 0;
      const sn = Math.sin(phi);
      const cs = Math.cos(phi);
      const ap = a === 2 ? S.apart : 0;
      const e = S.expl;

      const a0 = mix(1.42, ev ? 0.36 : 0.88, S.curl);
      const c = Math.cos(a0);
      const s = Math.sin(a0);
      _y.set(sn * c, -s, cs * c);
      _z.set(-cs, 0, sn);
      _x.crossVectors(_y, _z);
      _b.makeBasis(_x, _y, _z);
      _q.setFromRotationMatrix(_b);
      _p.set(sn * 0.72 - 0.22, -1.62, cs * 0.72 + 0.22);

      const sp = ev ? 1 : -1;
      let coil = 0;
      for (let i = 0; i < LINKS; i += 1) {
        const u = i / (LINKS - 1);
        const f = mix(1, 0.28, u ** 1.15) * (ev ? 1 : 0.9);
        const L = 0.26 * f;
        const r = 0.14 * f;
        const wave = 0.045 * Math.sin(5.2 * u - t * 1.6 + a * 1.7) * (0.35 + u);
        const kHold = (ev ? 0.07 : 0.04) + 0.65 * u ** 3.2 + wave;
        const kTrail = 0.08 * Math.sin(6 * u - t * 5 + a) * (0.3 + u) + (0.015 + 0.18 * u ** 4) * S.jet;
        let k = mix(kTrail, kHold, S.curl);
        coil += Math.max(0, k);
        if (ap) k = mix(k, 0.015 * Math.sin(u * 6), ap);

        if (i > 0) {
          _qk.setFromAxisAngle(AX_Z, k);
          _q.multiply(_qk);
          _qk.setFromAxisAngle(AX_X, 0.016 * sp * Math.sin(u * 5 + t * 0.7 + a));
          _q.multiply(_qk);
          _qk.setFromAxisAngle(AX_Y, 0.028 * u * sp);
          _q.multiply(_qk);
        }

        _d.set(0, 1, 0).applyQuaternion(_q);
        const gap = 1 + ap * 1.15 + e * (0.45 + hash(a * 31 + i) * 0.5);
        _p.addScaledVector(_d, L * 0.5 * gap);

        const hi = hash(a * 13 + i * 7);
        const idx = a * LINKS + i;
        const px = _p.x;
        const py = _p.y;
        const pz = _p.z;

        if (e) {
          _x.set(_p.x, _p.y + 0.3, _p.z);
          _p.addScaledVector(_x, e * (0.14 + hi * 0.22));
          _qk.setFromAxisAngle(AX_X, e * (hi - 0.5) * 1.3);
          _q0.copy(_q);
          _q.multiply(_qk);
        }

        const pa = ap * L * 0.22 + e * L * 0.45;
        const pb = e * r * 1.15;
        setInstPart(armParts.sleeve, idx, 0, pa * 0.2, 0, r, L, r);
        setInstPart(armParts.collar, idx, 0, -pa, 0, r, L, r);
        setInstPart(armParts.ring, idx, 0, pa * 0.75, 0, r, L, r);
        setInstPart(armParts.struts, idx, 0, -pa * 1.5, 0, r, L * (1 + e * 0.28), r);
        setInstPart(armParts.bolts, idx, 0, pa * 0.2, 0, r, L, r);
        setInstPart(armParts.window, idx, 0, 0, pb, r, L, r, i % 4 !== 1);
        setInstPart(armParts.tag, idx, pb * 0.5, 0, pb * 0.5, r, L, r, i % 5 === 2);

        if (e) _q.copy(_q0);
        _p.set(px, py, pz);
        _p.addScaledVector(_d, L * 0.5 * gap);

        if (a === 2 && i === 10) armTipPos.copy(_p);
      }
      moduleLevels[a] = clamp(mix(0.2 + hash(a) * 0.2, 0.88 + 0.1 * Math.sin(t * 0.9 + a * 1.5), S.curl));
    }
    for (const k in armParts) armParts[k].instanceMatrix.needsUpdate = true;
  }

  // Runtime state
  let W = 1;
  let H = 1;
  let playT = reducedMotion ? 21.6 : 0;
  let playing = !reducedMotion;
  let scrollRatio = 0;
  let orbitX = 0;
  let orbitY = 0;
  let orbitXs = 0;
  let orbitYs = 0;
  let orbitLocked = false;
  let dragStart = null;
  let lastSec = SECTORS[0];
  let manualSec = null;
  const manualFlags = {};

  const flag = (name) => {
    if (name in manualFlags) return manualFlags[name];
    if (name === 'LABELS') return !!lastSec.lab;
    return (lastSec.on || []).includes(name);
  };

  function beatAt(t) {
    const x = (t * 1.8) % 1;
    return x < 0.42 ? Math.sin((x / 0.42) * Math.PI) ** 2 : 0;
  }

  function pressureAt(t) {
    return 18 + 1.5 * Math.sin(t * 1.3) + sample(TR.jet, t) * beatAt(t) * 76;
  }

  function resize(width, height) {
    W = Math.max(1, width);
    H = Math.max(1, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }

  const onPointerDown = (e) => {
    if (e.pointerType !== 'mouse' && !orbitLocked) return;
    dragStart = [e.clientX, e.clientY];
    canvas.classList.add('is-dragging');
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
  };
  const onPointerMove = (e) => {
    if (!dragStart) return;
    orbitX -= (e.clientX - dragStart[0]) * 0.006;
    orbitY = clamp(orbitY + (e.clientY - dragStart[1]) * 0.004, -0.75, 0.75);
    dragStart = [e.clientX, e.clientY];
  };
  const onPointerUp = () => {
    dragStart = null;
    canvas.classList.remove('is-dragging');
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  const S = {};
  let rafId = 0;
  let lastNow = performance.now();
  let lastHudEmit = 0;

  function stepFrame(now) {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;

    if (playing && !reducedMotion) {
      playT = (playT + dt) % SIM_DURATION;
    }

    const wall = now / 1000;
    for (const key in TR) {
      S[key] = sample(TR[key], playT);
    }

    const sec = sectorAt(playT);
    if (sec !== lastSec) {
      lastSec = sec;
      if (manualSec && manualSec !== sec) {
        for (const k in manualFlags) delete manualFlags[k];
        manualSec = null;
      }
    }

    if ('EXPLODED' in manualFlags) {
      S.expl = manualFlags.EXPLODED ? 1 : (sec.det ? 0 : S.expl);
      if (manualFlags.EXPLODED) {
        S.shell = Math.max(S.shell, 0.8);
        S.optic = Math.max(S.optic, 0.75);
        S.core = Math.max(S.core, 0.85);
        S.desk = Math.max(S.desk, 0.85);
      }
    }

    S.pulse = beatAt(playT) * Math.max(S.jet, 0.12);

    // Subtle scroll-driven explosion boost as visitor starts scrolling below hero
    const scrollTeardown = clamp(scrollRatio, 0, 1);
    const activeExpl = Math.max(S.expl, scrollTeardown * 0.65);
    S.expl = activeExpl;

    // 1. Body floating pose
    rootGroup.position.set(0, S.py + (1 - S.jet) * 0.06 * Math.sin(playT * 1.1) - scrollTeardown * 0.35, 0);
    rootGroup.rotation.set(S.tilt + (1 - S.jet) * 0.018 * Math.sin(playT * 0.8), 0, S.roll);

    // 2. Smartphone screen lifts forward & shell wings open
    const shellOpen = Math.max(S.shell, activeExpl);
    phoneScreenGroup.position.set(0, 0, shellOpen * 0.92);
    phoneScreenGroup.rotation.y = shellOpen * -0.14;
    wingFlaps.forEach(({ piv, signX }) => {
      piv.position.x = signX * (0.85 + shellOpen * 0.48);
      piv.rotation.y = signX * shellOpen * 0.75;
    });

    // 3. Offline Vault Core elevates spinning cleanly out of chassis
    const coreOut = Math.max(S.core, activeExpl);
    coreGroup.position.set(0, 0.12 + coreOut * 1.48, 0.1 + coreOut * 0.25);
    coreSpin.rotation.y = playT * (1.2 + S.jet * 4.5) + coreOut * 8.0;
    pistons.forEach((p, idx) => {
      p.position.y = 0.14 + 0.036 * Math.sin(playT * 7 + idx * 0.9) * (0.4 + coreOut);
    });

    // 4. AI Optic Camera unscrews cleanly with 8-blade iris
    const opticOpen = Math.max(S.optic, activeExpl);
    opticGroup.position.set(0.36 + activeExpl * 0.32, 1.06 + activeExpl * 0.25, 0.24 + opticOpen * 0.62);
    opRing.position.z = 0.08 + opticOpen * 0.22;
    opRing.rotation.z = opticOpen * 3.2 + playT * 0.08;
    opLens.position.z = 0.14 + opticOpen * 0.42;
    opLens.rotation.z = -opticOpen * 1.8;
    irisBlades.forEach((b, idx) => {
      b.rotation.z = (idx / 8) * Math.PI * 2 + 1.9 + opticOpen * 0.92;
      b.position.z = 0.14 + opticOpen * 0.08;
    });

    // 5. Desktop POS secondary module focus & cartridge slide
    const deskSplit = Math.max(S.desk, activeExpl);
    desktopGroup.position.set(2.1 - deskSplit * 0.28, -0.35 + deskSplit * 0.25, -1.05 + deskSplit * 0.45);
    deskVault.position.z = 0.28 + deskSplit * 0.72;
    deskVault.position.y = -0.95 - activeExpl * 0.25;

    // 6. Signal Chain Arms
    poseSignalArms(S, playT);
    armMark.position.copy(armTipPos);

    // 7. Data Wake Bubbles between Phone, Cloud & Desktop
    const wakeOn = flag('SYNC WAKE') ? 1 : 0;
    for (let i = 0; i < BUB_COUNT; i += 1) {
      const h1 = hash(i + 5);
      const h2 = hash(i * 2 + 11);
      const life = ((playT * (0.48 + h1 * 0.36) + h2) % 1);
      const s = wakeOn * (1 - life) * (0.018 + h1 * 0.045);
      _p.set(
        mix(-0.22, 1.95, life) + Math.sin(life * 6 + i) * 0.25,
        -1.35 + Math.sin(life * Math.PI) * 0.55 - (1 - life) * 0.3,
        mix(0.25, -0.95, life) + Math.cos(i * 1.7 + life * 4) * 0.2
      );
      _m.compose(_p, _q0.identity(), _s.setScalar(Math.max(s, 0.00001)));
      bubbles.setMatrixAt(i, _m);
    }
    bubbles.instanceMatrix.needsUpdate = true;

    // 8. Stage calibration rings + camera orbit
    ringsGroup.position.y = -0.15 + S.py * 0.08;
    ringObjs.forEach((o, i) => {
      o.rotation.y = playT * 0.03 * (i % 2 ? 1 : -1) + activeExpl * 0.55 + i;
    });

    orbitXs += (orbitX - orbitXs) * 0.12;
    orbitYs += (orbitY - orbitYs) * 0.12;
    const turntable = 'TURNTABLE' in manualFlags ? (manualFlags.TURNTABLE ? wall * 0.45 : 0) : S.turn;
    const az = S.az + turntable + orbitXs + scrollTeardown * 0.38;
    const el = clamp(S.el + orbitYs, -1.1, 1.1);
    const aspectScale = clamp(1.32 / Math.max(camera.aspect, 0.48), 1, 1.95);
    const d = (S.dist - scrollTeardown * 1.2) * aspectScale;
    const target = _tmp.set(S.tx, S.ty, 0);

    camera.position.set(
      target.x + Math.sin(az) * Math.cos(el) * d,
      target.y + Math.sin(el) * d,
      target.z + Math.cos(az) * Math.cos(el) * d
    );
    camera.lookAt(target);
    keyLight.target.position.copy(rootGroup.position);

    renderer.render(scene, camera);

    // Emit HUD state at ~30fps max so React stays silky fast
    if (now - lastHudEmit >= 32 || !playing) {
      lastHudEmit = now;

      const labelList = flag('LABELS') ? (LABELS_BY_STAGE[sec.lab] || LABELS_BY_STAGE.all) : [];
      const projectedLabels = labelList.map(([anchorKey, title, sub, dxRem, dyRem]) => {
        const anchor = anchors[anchorKey];
        if (!anchor) return null;
        anchor.updateWorldMatrix(true, false);
        _tmp.setFromMatrixPosition(anchor.matrixWorld).project(camera);
        if (_tmp.z > 1) return null;
        return {
          title,
          sub,
          x: ((_tmp.x + 1) / 2) * W,
          y: ((1 - _tmp.y) / 2) * H,
          dxRem,
          dyRem,
        };
      }).filter(Boolean);

      const pressureSeries = [];
      const ghostSeries = [];
      for (let i = 0; i <= 48; i += 1) {
        const tt = Math.max(0, playT - (48 - i) / 48 * 2.4);
        pressureSeries.push(pressureAt(tt) / 100);
        ghostSeries.push(pressureAt(Math.max(0, tt - 0.16)) / 100);
      }

      const latencyMs = Math.round(mix(82, 34, S.jet * beatAt(playT) + 0.15));
      const throughput = Math.round(12 + S.jet * beatAt(playT) * 210);
      const load = clamp(0.18 + S.jet * (0.28 + beatAt(playT) * 0.68) + activeExpl * 0.08);
      const vaultPct = 98 + Math.round(Math.sin(playT * 0.5));

      onHud?.({
        t: playT,
        playing,
        sec,
        latencyMs,
        throughput,
        pressureKpa: Math.round(pressureAt(playT)),
        load,
        vaultPct,
        drawW: (9.2 + S.jet * beatAt(playT) * 14 + activeExpl * 6).toFixed(1),
        pitchDeg: (-S.tilt * 57.3 + 0.7 * Math.sin(playT * 0.8)),
        rollDeg: (S.roll * 57.3 + 1.0 * Math.sin(playT * 0.6)),
        moduleLevels: Array.from(moduleLevels),
        flags: {
          LABELS: flag('LABELS'),
          EXPLODED: flag('EXPLODED'),
          'SYNC WAKE': flag('SYNC WAKE'),
          TURNTABLE: flag('TURNTABLE'),
        },
        labels: projectedLabels,
        series: pressureSeries,
        ghostSeries,
      });
    }

    rafId = requestAnimationFrame(stepFrame);
  }

  rafId = requestAnimationFrame(stepFrame);

  return {
    resize,
    setPaused: (paused) => {
      playing = !paused;
      lastHudEmit = 0;
    },
    isPaused: () => !playing,
    seekTo: (nextT) => {
      playT = clamp(nextT, 0, SIM_DURATION - 0.01);
      for (const k in manualFlags) delete manualFlags[k];
      manualSec = null;
      lastHudEmit = 0;
    },
    toggleFlag: (key) => {
      manualFlags[key] = !flag(key);
      manualSec = lastSec;
      lastHudEmit = 0;
    },
    setOrbitLock: (locked) => {
      orbitLocked = !!locked;
      canvas.classList.toggle('is-orbit-enabled', orbitLocked);
    },
    setScrollProgress: (ratio) => {
      scrollRatio = clamp(ratio, 0, 1);
    },
    dispose: () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      renderer.dispose();
      for (const item of disposables) {
        if (item && typeof item.dispose === 'function') item.dispose();
      }
    },
  };
}
