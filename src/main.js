import './style.css';

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// ============================================================================
// GAME: ROLLING BALL ADVENTURE - TAHAP 10 (FINAL POLISH & OPTIMIZATION)
// Ditulis secara rapi & terstruktur untuk bahan pembelajaran siswa SMK PPLG.
// ============================================================================

// ----------------------------------------------------------------------------
// MODUL 1: INISIALISASI SCENE & BACKGROUND LANGIT
// ----------------------------------------------------------------------------
const scene = new THREE.Scene();
const skyColor = 0x87ceeb; // Warna biru langit cerah (Sky Blue)
scene.background = new THREE.Color(skyColor);

// ----------------------------------------------------------------------------
// MODUL 2: KABUT GAME (FOG EXPONENTIAL)
// ----------------------------------------------------------------------------
scene.fog = new THREE.FogExp2(skyColor, 0.012);

// ----------------------------------------------------------------------------
// MODUL 3: KAMERA 3D (PERSPECTIVE CAMERA)
// ----------------------------------------------------------------------------
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, 8, 49);

// ----------------------------------------------------------------------------
// MODUL 4: RENDERER & BAYANGAN HALUS (SOFT SHADOWS)
// ----------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  antialias: true
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

document.body.appendChild(renderer.domElement);

// ----------------------------------------------------------------------------
// MODUL 5: KONTROL KAMERA (ORBIT CONTROLS)
// ----------------------------------------------------------------------------
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.target.set(0, 1, 35);

// ----------------------------------------------------------------------------
// MODUL 6: EFEK SUARA GAME (WEB AUDIO API SYNTHESIZER)
// ----------------------------------------------------------------------------
class SoundManager {
  constructor() {
    this.ctx = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playCoinSound() {
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.12);

    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.12);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.12);
  }

  playHazardSound() {
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + 0.2);

    gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.2);
  }

  playCheckpointSound() {
    this.init();
    if (!this.ctx) return;
    const notes = [440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startTime = this.ctx.currentTime + idx * 0.08;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.25, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.15);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.15);
    });
  }

  playShieldBreakSound() {
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(800, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.18);

    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.18);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.18);
  }

  playVictorySound() {
    this.init();
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startTime = this.ctx.currentTime + idx * 0.12;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.3, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.25);
    });
  }
}

const soundManager = new SoundManager();

// ----------------------------------------------------------------------------
// MODUL 7: HELPER OPTIMASI MEMORI THREE.JS (DISPOSABLE CLEANUP)
// ----------------------------------------------------------------------------
function disposeObject(obj) {
  if (!obj) return;
  if (obj.geometry) obj.geometry.dispose();
  if (obj.material) {
    if (Array.isArray(obj.material)) {
      obj.material.forEach(m => m.dispose());
    } else {
      obj.material.dispose();
    }
  }
  if (obj.children) {
    obj.children.forEach(child => disposeObject(child));
  }
}

// ----------------------------------------------------------------------------
// MODUL 8: SISTEM PARTIKEL EFEK (KOIN, BURST, & KONFETI KEMENANGAN)
// ----------------------------------------------------------------------------
const activeParticles = [];

function createParticleBurst(x, y, z, colorHex = 0xffd700, count = 16) {
  const particleGeo = new THREE.SphereGeometry(0.12, 8, 8);
  const particleMat = new THREE.MeshBasicMaterial({ color: colorHex });

  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(particleGeo, particleMat);
    mesh.position.set(x, y, z);

    const vx = (Math.random() - 0.5) * 0.25;
    const vy = (Math.random() * 0.2) + 0.1;
    const vz = (Math.random() - 0.5) * 0.25;

    scene.add(mesh);
    activeParticles.push({ mesh, vx, vy, vz, life: 1.0 });
  }
}

function createCoinPickupEffect(x, y, z) {
  createParticleBurst(x, y, z, 0xffd700, 18);
  createParticleBurst(x, y, z, 0xffea00, 12);
}

function createCheckpointEffect(x, y, z) {
  const ringGeo = new THREE.TorusGeometry(1.6, 0.08, 16, 32);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.9 });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.set(x, y - 0.9, z);
  scene.add(ringMesh);

  let scale = 1.0;
  let opacity = 0.9;
  const pulseAnim = () => {
    scale += 0.08;
    opacity -= 0.04;
    ringMesh.scale.set(scale, scale, scale);
    ringMat.opacity = opacity;
    if (opacity > 0) {
      requestAnimationFrame(pulseAnim);
    } else {
      scene.remove(ringMesh);
      disposeObject(ringMesh);
    }
  };
  pulseAnim();

  createParticleBurst(x, y + 1, z, 0x4ade80, 26);
}

// Efek Kembang Api Konfeti Kemenangan
function createConfettiBurst(x, y, z) {
  const colors = [0xff0055, 0x00e5ff, 0xffd700, 0x00ff66, 0xff9900, 0xaa00ff];
  for (let i = 0; i < 60; i++) {
    const color = colors[Math.floor(Math.random() * colors.length)];
    const geo = new THREE.BoxGeometry(0.2, 0.2, 0.05);
    const mat = new THREE.MeshBasicMaterial({ color: color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);

    const vx = (Math.random() - 0.5) * 0.4;
    const vy = (Math.random() * 0.4) + 0.2;
    const vz = (Math.random() - 0.5) * 0.4;

    scene.add(mesh);
    activeParticles.push({ mesh, vx, vy, vz, life: 1.5, rotSpeed: Math.random() * 0.2 });
  }
}

function updateParticles() {
  for (let i = activeParticles.length - 1; i >= 0; i--) {
    const p = activeParticles[i];
    p.mesh.position.x += p.vx;
    p.mesh.position.y += p.vy;
    p.mesh.position.z += p.vz;

    if (p.rotSpeed) {
      p.mesh.rotation.x += p.rotSpeed;
      p.mesh.rotation.y += p.rotSpeed;
    }

    p.vy -= 0.008; // Gravitasi partikel
    p.life -= 0.025;
    p.mesh.scale.multiplyScalar(0.95);

    if (p.life <= 0 || p.mesh.scale.x < 0.01) {
      scene.remove(p.mesh);
      disposeObject(p.mesh);
      activeParticles.splice(i, 1);
    }
  }
}

// ----------------------------------------------------------------------------
// MODUL 9: SISTEM HUJAN PARTIKEL (LIGHTWEIGHT POINTS)
// ----------------------------------------------------------------------------
let rainPoints = null;
let rainPositionsArray = null;
const rainCount = 350;

function createRainSystem() {
  const rainGeo = new THREE.BufferGeometry();
  rainPositionsArray = new Float32Array(rainCount * 3);

  for (let i = 0; i < rainCount; i++) {
    rainPositionsArray[i * 3] = (Math.random() - 0.5) * 100;
    rainPositionsArray[i * 3 + 1] = Math.random() * 30;
    rainPositionsArray[i * 3 + 2] = (Math.random() - 0.5) * 120;
  }

  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositionsArray, 3));

  const rainMat = new THREE.PointsMaterial({
    color: 0xa5f3fc,
    size: 0.25,
    transparent: true,
    opacity: 0.6
  });

  rainPoints = new THREE.Points(rainGeo, rainMat);
  scene.add(rainPoints);
}

function updateRainSystem() {
  if (!rainPositionsArray) return;
  for (let i = 0; i < rainCount; i++) {
    rainPositionsArray[i * 3 + 1] -= 0.6;
    if (rainPositionsArray[i * 3 + 1] < 0) {
      rainPositionsArray[i * 3 + 1] = 30;
    }
  }
  rainPoints.geometry.attributes.position.needsUpdate = true;
}

createRainSystem();

// ----------------------------------------------------------------------------
// MODUL 10: ARRAY STATE OBJEK GAME & STATUS POWER UP
// ----------------------------------------------------------------------------
const colliders = [];
const coins = [];
const movingObstacles = [];
const hazardZones = [];
const holes = [];
const checkpoints = [];
const terrainSurfaces = [];
const powerUps = [];
const movingPlatforms = [];
const rotatingBarriers = [];

const activePowerUps = {
  speed: 0,
  magnet: 0,
  shield: false
};

const startPos = new THREE.Vector3(0, 1, 45);
const lastCheckpointPos = new THREE.Vector3().copy(startPos);

// ----------------------------------------------------------------------------
// MODUL 11: LANTAI ARENA & JALAN UTAMA (GROUND & PATH)
// ----------------------------------------------------------------------------
const floorGeometry = new THREE.PlaneGeometry(120, 240);
const floorMaterial = new THREE.MeshStandardMaterial({
  color: 0x4caf50,
  roughness: 0.8,
  metalness: 0.1
});

const floor = new THREE.Mesh(floorGeometry, floorMaterial);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0, -50);
floor.receiveShadow = true;
scene.add(floor);

const PATH_WIDTH = 12;

const pathGeometry = new THREE.PlaneGeometry(PATH_WIDTH, 200);
const pathMaterial = new THREE.MeshStandardMaterial({
  color: 0x8d6e63,
  roughness: 0.9
});

const path = new THREE.Mesh(pathGeometry, pathMaterial);
path.rotation.x = -Math.PI / 2;
path.position.set(0, 0.01, -50);
path.receiveShadow = true;
scene.add(path);

// ----------------------------------------------------------------------------
// MODUL 12: KONTUR TERRAIN (BUKIT, PLATFORM, & TANJAKAN)
// ----------------------------------------------------------------------------
function createHill(x, z, radius = 5, height = 3) {
  const hillGeo = new THREE.ConeGeometry(radius, height, 24);
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x388e3c, roughness: 0.9 });
  const hill = new THREE.Mesh(hillGeo, hillMat);
  hill.position.set(x, height / 2, z);
  hill.castShadow = true;
  hill.receiveShadow = true;
  scene.add(hill);

  colliders.push({ type: 'hill', x: x, z: z, radius: radius * 0.7 });
}

function createElevatedPlatform(x, yHeight, z, width, depth) {
  const platformGeo = new THREE.BoxGeometry(width, yHeight, depth);
  const platformMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 });
  const mesh = new THREE.Mesh(platformGeo, platformMat);
  mesh.position.set(x, yHeight / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  terrainSurfaces.push({
    minX: x - width / 2,
    maxX: x + width / 2,
    minZ: z - depth / 2,
    maxZ: z + depth / 2,
    height: yHeight,
    type: 'flat'
  });
}

function createRamp(x, yStart, yEnd, zStart, zEnd, width) {
  const depth = Math.abs(zEnd - zStart);
  const rampGeo = new THREE.BoxGeometry(width, 0.4, depth);
  const rampMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.8 });
  const mesh = new THREE.Mesh(rampGeo, rampMat);
  const midZ = (zStart + zEnd) / 2;
  const midY = (yStart + yEnd) / 2;
  const angle = Math.atan2(yEnd - yStart, zEnd - zStart);

  mesh.position.set(x, midY, midZ);
  mesh.rotation.x = -angle;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  terrainSurfaces.push({
    minX: x - width / 2,
    maxX: x + width / 2,
    minZ: Math.min(zStart, zEnd),
    maxZ: Math.max(zStart, zEnd),
    yStart: yStart,
    yEnd: yEnd,
    zStart: zStart,
    zEnd: zEnd,
    type: 'ramp'
  });
}

function getTerrainHeight(x, z) {
  let maxHeight = 0;
  for (let i = 0; i < terrainSurfaces.length; i++) {
    const s = terrainSurfaces[i];
    if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
      if (s.type === 'flat') {
        maxHeight = Math.max(maxHeight, s.height);
      } else if (s.type === 'ramp') {
        const progress = (z - s.zStart) / (s.zEnd - s.zStart);
        const rampY = s.yStart + progress * (s.yEnd - s.yStart);
        maxHeight = Math.max(maxHeight, rampY);
      }
    }
  }
  return maxHeight;
}

// ----------------------------------------------------------------------------
// MODUL 13: OBJEK DEKORASI DUNIA (POHON, BATU, RUMAH, & GARIS FINISH)
// ----------------------------------------------------------------------------
function createTree(x, z, scale = 1) {
  const treeGroup = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.3 * scale, 0.4 * scale, 2 * scale, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = (1 * scale);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  treeGroup.add(trunk);

  const leafColors = [0x2e7d32, 0x388e3c, 0x4caf50];
  const leafHeights = [2.2, 1.8, 1.4];
  const leafRadii = [1.4, 1.1, 0.8];
  const leafYPos = [2.2, 3.2, 4.0];

  for (let i = 0; i < 3; i++) {
    const leafGeo = new THREE.ConeGeometry(leafRadii[i] * scale, leafHeights[i] * scale, 8);
    const leafMat = new THREE.MeshStandardMaterial({ color: leafColors[i], roughness: 0.6 });
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.y = leafYPos[i] * scale;
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    treeGroup.add(leaf);
  }

  treeGroup.position.set(x, 0, z);
  scene.add(treeGroup);

  colliders.push({ type: 'tree', x: x, z: z, radius: 0.6 * scale });
}

function createRock(x, z, scale = 1) {
  const rockGeo = new THREE.DodecahedronGeometry(0.8 * scale, 1);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x757575, roughness: 0.9 });
  const rock = new THREE.Mesh(rockGeo, rockMat);

  rock.position.set(x, 0.4 * scale, z);
  rock.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
  rock.castShadow = true;
  rock.receiveShadow = true;

  scene.add(rock);

  colliders.push({ type: 'rock', x: x, z: z, radius: 0.7 * scale });
}

function createHouse(x, z, rotationY = 0) {
  const houseGroup = new THREE.Group();

  const wallGeo = new THREE.BoxGeometry(4, 3, 4);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xefebe9, roughness: 0.7 });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.y = 1.5;
  wall.castShadow = true;
  wall.receiveShadow = true;
  houseGroup.add(wall);

  const roofGeo = new THREE.ConeGeometry(3.5, 2.2, 4);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.5 });
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.1;
  roof.castShadow = true;
  roof.receiveShadow = true;
  houseGroup.add(roof);

  const doorGeo = new THREE.PlaneGeometry(1, 1.8);
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x4e342e });
  const door = new THREE.Mesh(doorGeo, doorMat);
  door.position.set(0, 0.9, 2.01);
  houseGroup.add(door);

  const winGeo = new THREE.PlaneGeometry(0.8, 0.8);
  const winMat = new THREE.MeshStandardMaterial({ color: 0x81d4fa });
  const win = new THREE.Mesh(winGeo, winMat);
  win.position.set(1.2, 1.8, 2.01);
  houseGroup.add(win);

  houseGroup.position.set(x, 0, z);
  houseGroup.rotation.y = rotationY;
  scene.add(houseGroup);

  colliders.push({ type: 'house', x: x, z: z, radius: 2.3 });
}

function createGrassPatch(x, z, count = 6, scale = 1) {
  const patchGroup = new THREE.Group();
  const bladeGeo = new THREE.ConeGeometry(0.12 * scale, 0.7 * scale, 3);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x4caf50, roughness: 0.8 });

  for (let i = 0; i < count; i++) {
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    const offsetX = (Math.random() - 0.5) * 0.8;
    const offsetZ = (Math.random() - 0.5) * 0.8;
    blade.position.set(offsetX, 0.35 * scale, offsetZ);
    blade.rotation.y = Math.random() * Math.PI;
    blade.rotation.x = (Math.random() - 0.5) * 0.2;
    patchGroup.add(blade);
  }

  const surfaceY = getTerrainHeight(x, z);
  patchGroup.position.set(x, surfaceY, z);
  scene.add(patchGroup);
}

function createDistantBuilding(x, z, width = 6, height = 18, depth = 6, colorHex = 0x334155) {
  const group = new THREE.Group();

  const bldgGeo = new THREE.BoxGeometry(width, height, depth);
  const bldgMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.6, metalness: 0.2 });
  const bldg = new THREE.Mesh(bldgGeo, bldgMat);
  bldg.position.y = height / 2;
  bldg.castShadow = true;
  bldg.receiveShadow = true;
  group.add(bldg);

  const windowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const windowGeo = new THREE.PlaneGeometry(0.6, 0.8);

  for (let yPos = 3; yPos < height - 2; yPos += 3) {
    for (let xPos = -width / 2 + 1; xPos < width / 2; xPos += 1.8) {
      if (Math.random() > 0.3) {
        const win = new THREE.Mesh(windowGeo, windowMat);
        win.position.set(xPos, yPos, depth / 2 + 0.02);
        group.add(win);
      }
    }
  }

  group.position.set(x, 0, z);
  scene.add(group);
}

function createMountainPeak(x, z, radius = 12, height = 18) {
  const mtnGroup = new THREE.Group();

  const bodyGeo = new THREE.ConeGeometry(radius, height, 8);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = height / 2;
  mtnGroup.add(body);

  const snowGeo = new THREE.ConeGeometry(radius * 0.35, height * 0.35, 8);
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const snow = new THREE.Mesh(snowGeo, snowMat);
  snow.position.y = height - (height * 0.35) / 2;
  mtnGroup.add(snow);

  mtnGroup.position.set(x, 0, z);
  scene.add(mtnGroup);
}

function createStreetLamp(x, z) {
  const group = new THREE.Group();

  const poleGeo = new THREE.CylinderGeometry(0.12, 0.15, 4.5, 12);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.2 });
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.y = 2.25;
  pole.castShadow = true;
  group.add(pole);

  const armGeo = new THREE.BoxGeometry(1.2, 0.1, 0.1);
  const arm = new THREE.Mesh(armGeo, poleMat);
  arm.position.set(0.4, 4.3, 0);
  group.add(arm);

  const bulbGeo = new THREE.SphereGeometry(0.25, 12, 12);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0.8 });
  const bulb = new THREE.Mesh(bulbGeo, bulbMat);
  bulb.position.set(0.9, 4.15, 0);
  group.add(bulb);

  const surfaceY = getTerrainHeight(x, z);
  group.position.set(x, surfaceY, z);
  scene.add(group);

  colliders.push({ type: 'streetlamp', x: x, z: z, radius: 0.4 });
}

function createWaterSurface(x, z, width = 80, depth = 35) {
  const waterGeo = new THREE.PlaneGeometry(width, depth, 16, 16);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.1,
    metalness: 0.8,
    transparent: true,
    opacity: 0.75
  });

  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(x, -0.2, z);
  water.receiveShadow = true;
  scene.add(water);
}

function createBridge(x, z, width = PATH_WIDTH, depth = 25) {
  const bridgeGroup = new THREE.Group();

  const plankGeo = new THREE.BoxGeometry(width, 0.3, depth);
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const plank = new THREE.Mesh(plankGeo, plankMat);
  plank.position.y = 0.15;
  plank.receiveShadow = true;
  plank.castShadow = true;
  bridgeGroup.add(plank);

  const railGeo = new THREE.BoxGeometry(0.2, 1.0, depth);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 });
  const leftRail = new THREE.Mesh(railGeo, railMat);
  leftRail.position.set(-width / 2, 0.8, 0);
  leftRail.castShadow = true;
  bridgeGroup.add(leftRail);

  const rightRail = new THREE.Mesh(railGeo, railMat);
  rightRail.position.set(width / 2, 0.8, 0);
  rightRail.castShadow = true;
  bridgeGroup.add(rightRail);

  bridgeGroup.position.set(x, 0, z);
  scene.add(bridgeGroup);
}

function createMountainCliff(x, z, width = 10, height = 10, depth = 14) {
  const cliffGeo = new THREE.BoxGeometry(width, height, depth);
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
  const cliff = new THREE.Mesh(cliffGeo, cliffMat);
  cliff.position.set(x, height / 2, z);
  cliff.castShadow = true;
  cliff.receiveShadow = true;
  scene.add(cliff);

  colliders.push({ type: 'cliff', x: x, z: z, radius: Math.min(width, depth) / 2 });
}

function createFinishLine(x, z) {
  const finishGroup = new THREE.Group();

  const pillarGeo = new THREE.CylinderGeometry(0.25, 0.25, 5, 16);
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.3 });
  
  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(-6.2, 2.5, 0);
  leftPillar.castShadow = true;
  finishGroup.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
  rightPillar.position.set(6.2, 2.5, 0);
  rightPillar.castShadow = true;
  finishGroup.add(rightPillar);

  const bannerGeo = new THREE.BoxGeometry(12.8, 1.2, 0.2);
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0xffb300, roughness: 0.4 });
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 4.6, 0);
  banner.castShadow = true;
  finishGroup.add(banner);

  const stripeGeo = new THREE.BoxGeometry(12.4, 0.4, 0.22);
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd32f2f });
  const stripe = new THREE.Mesh(stripeGeo, stripeMat);
  stripe.position.set(0, 4.6, 0);
  finishGroup.add(stripe);

  finishGroup.position.set(x, 0, z);
  scene.add(finishGroup);
}

function createTrackBoundaries(width, zStart, zEnd) {
  const halfWidth = width / 2;
  const fenceGroup = new THREE.Group();

  const postGeo = new THREE.CylinderGeometry(0.2, 0.25, 1.2, 8);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 });
  const railGeo = new THREE.BoxGeometry(0.15, 0.25, 2.1);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.7 });

  const step = 2.0;
  for (let z = zStart; z >= zEnd; z -= step) {
    [-halfWidth - 0.2, halfWidth + 0.2].forEach(x => {
      const surfaceY = getTerrainHeight(x, z);

      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(x, surfaceY + 0.6, z);
      post.castShadow = true;
      fenceGroup.add(post);

      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(x, surfaceY + 0.8, z - step / 2);
      rail.castShadow = true;
      fenceGroup.add(rail);

      colliders.push({ type: 'boundary', x: x, z: z, radius: 0.5 });
    });
  }

  scene.add(fenceGroup);
}

// ----------------------------------------------------------------------------
// MODUL 14: CREATOR ITEM GAME (KOIN 3D, HAZARD, HOLE, CHECKPOINT, & POWERUP)
// ----------------------------------------------------------------------------
function createCoin(x, y, z) {
  const coinGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.15, 16);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    metalness: 0.8,
    roughness: 0.2
  });

  const coinMesh = new THREE.Mesh(coinGeo, coinMat);
  coinMesh.rotation.x = Math.PI / 2;
  coinMesh.position.set(x, y, z);
  coinMesh.castShadow = true;

  scene.add(coinMesh);

  coins.push({
    mesh: coinMesh,
    collected: false,
    initialX: x,
    initialY: y,
    initialZ: z
  });
}

function createMovingObstacle(x, z, rangeX = 3, speed = 0.06) {
  const geo = new THREE.BoxGeometry(2.5, 1.2, 1.2);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xd32f2f,
    roughness: 0.3,
    metalness: 0.2
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, 0.6, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  scene.add(mesh);

  movingObstacles.push({
    mesh: mesh,
    initialX: x,
    rangeX: rangeX,
    speed: speed,
    direction: 1
  });
}

function createHazardZone(x, z, width = 6, depth = 4) {
  const geo = new THREE.PlaneGeometry(width, depth);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xff3300,
    roughness: 0.5,
    emissive: 0x990000
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.02, z);
  mesh.receiveShadow = true;

  scene.add(mesh);

  hazardZones.push({
    mesh: mesh,
    x: x,
    z: z,
    halfWidth: width / 2,
    halfDepth: depth / 2
  });
}

function createHole(x, z, radius = 1.8) {
  const geo = new THREE.CylinderGeometry(radius, radius, 0.1, 32);
  const mat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, 0.015, z);
  scene.add(mesh);

  holes.push({ mesh: mesh, x: x, z: z, radius: radius });
}

function createCheckpoint(x, z, customY = null) {
  const group = new THREE.Group();

  const surfaceY = customY !== null ? customY : getTerrainHeight(x, z);

  const padGeo = new THREE.CylinderGeometry(1.6, 1.6, 0.1, 32);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = 0.05;
  pad.receiveShadow = true;
  group.add(pad);

  const poleGeo = new THREE.CylinderGeometry(0.12, 0.12, 4, 16);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.8, roughness: 0.2 });
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.set(-1, 2, 0);
  pole.castShadow = true;
  group.add(pole);

  const flagGeo = new THREE.BoxGeometry(1.4, 0.9, 0.06);
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(-0.3, 3.4, 0);
  flag.castShadow = true;
  group.add(flag);

  group.position.set(x, surfaceY, z);
  scene.add(group);

  const respawnY = surfaceY + 1.0;

  checkpoints.push({
    group: group,
    padMat: padMat,
    flagMat: flagMat,
    x: x,
    y: respawnY,
    z: z,
    active: false
  });
}

function createPowerUp(type, x, y, z) {
  const group = new THREE.Group();

  let colorHex = 0x0284c7;
  if (type === 'magnet') colorHex = 0xfbbf24;
  if (type === 'shield') colorHex = 0x2dd4bf;

  const orbGeo = new THREE.OctahedronGeometry(0.65, 0);
  const orbMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.2,
    metalness: 0.8,
    emissive: colorHex,
    emissiveIntensity: 0.4
  });
  const orbMesh = new THREE.Mesh(orbGeo, orbMat);
  orbMesh.castShadow = true;
  group.add(orbMesh);

  const ringGeo = new THREE.TorusGeometry(0.9, 0.05, 12, 24);
  const ringMat = new THREE.MeshBasicMaterial({ color: colorHex });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  group.add(ringMesh);

  group.position.set(x, y, z);
  scene.add(group);

  powerUps.push({
    group: group,
    mesh: orbMesh,
    ring: ringMesh,
    type: type,
    x: x,
    y: y,
    z: z,
    colorHex: colorHex,
    collected: false
  });
}

function createMovingPlatform(x, yHeight, z, width = 8, depth = 8, rangeX = 4, rangeZ = 0, speed = 0.04) {
  const platformGeo = new THREE.BoxGeometry(width, 0.6, depth);
  const platformMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.4,
    metalness: 0.3
  });
  const mesh = new THREE.Mesh(platformGeo, platformMat);
  mesh.position.set(x, yHeight, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  const surface = {
    minX: x - width / 2,
    maxX: x + width / 2,
    minZ: z - depth / 2,
    maxZ: z + depth / 2,
    height: yHeight + 0.3,
    type: 'flat'
  };
  terrainSurfaces.push(surface);

  movingPlatforms.push({
    mesh: mesh,
    surface: surface,
    initialX: x,
    initialZ: z,
    rangeX: rangeX,
    rangeZ: rangeZ,
    speed: speed,
    directionX: 1,
    directionZ: 1,
    width: width,
    depth: depth,
    yHeight: yHeight
  });
}

function createRotatingBarrier(x, yHeight, z, length = 7, speed = 0.03) {
  const group = new THREE.Group();

  const postGeo = new THREE.CylinderGeometry(0.3, 0.3, 2.2, 16);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 });
  const post = new THREE.Mesh(postGeo, postMat);
  post.position.y = 1.1;
  post.castShadow = true;
  group.add(post);

  const armGeo = new THREE.BoxGeometry(length, 0.4, 0.4);
  const armMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.3, roughness: 0.3 });
  const arm = new THREE.Mesh(armGeo, armMat);
  arm.position.y = 1.2;
  arm.castShadow = true;
  group.add(arm);

  group.position.set(x, yHeight, z);
  scene.add(group);

  rotatingBarriers.push({
    group: group,
    arm: arm,
    x: x,
    y: yHeight,
    z: z,
    length: length,
    speed: speed,
    angle: 0
  });
}

// Deploy Environment Statis
createFinishLine(0, -145);

// ============================================================================
// ZONE 1: 🌳 HUTAN (Z: +45 s/d Z: +5)
// Vegetasi lebat, rumput 3D, bukit hijau, dan pepohonan pinus
// ============================================================================
createHouse(-11, 35, Math.PI / 6);
createHouse(11, 25, -Math.PI / 4);
createHill(-16, 30, 6, 4);
createHill(17, 20, 7, 5);

const zone1Trees = [[-8.5, 42], [8.5, 38], [-9.5, 28], [9.5, 22], [-8.5, 12], [8.5, 6]];
zone1Trees.forEach(t => createTree(t[0], t[1], 1.2));

const zone1Rocks = [[-8, 36], [8, 26], [-7.5, 14], [7.5, 8]];
zone1Rocks.forEach(r => createRock(r[0], r[1], 1.0));

const zone1Grass = [[-7.5, 40], [7.5, 34], [-7.2, 24], [7.2, 18], [-7.5, 10]];
zone1Grass.forEach(g => createGrassPatch(g[0], g[1], 7, 1.1));

// ============================================================================
// ZONE 2: 🏙️ KOTA (Z: +5 s/d Z: -45)
// Gedung pencakar langit, rumah perkotaan, dan lampu jalan bersinar
// ============================================================================
createHouse(-12, -10, Math.PI / 3);
createHouse(13, -30, -Math.PI / 2);

const cityLamps = [[-7.2, 0], [7.2, -10], [-7.2, -22], [7.2, -34], [-7.2, -44]];
cityLamps.forEach(lamp => createStreetLamp(lamp[0], lamp[1]));

const buildingPositions = [
  [-42, 15, 8, 20, 8, 0x1e293b], [42, 5, 7, 24, 7, 0x334155],
  [-44, -15, 9, 22, 9, 0x334155], [44, -28, 8, 26, 8, 0x1e293b],
  [-42, -40, 7, 25, 7, 0x1e293b], [42, -45, 9, 20, 9, 0x334155]
];
buildingPositions.forEach(b => createDistantBuilding(b[0], b[1], b[2], b[3], b[4], b[5]));

// ============================================================================
// ZONE 3: 🌊 SUNGAI & JEMBATAN (Z: -45 s/d Z: -95)
// Air jernih beranimasi dan Jembatan Kayu menyeberangi sungai
// ============================================================================
createWaterSurface(0, -65, 90, 40);
createBridge(0, -65, PATH_WIDTH, 30);
createHill(-19, -55, 8, 5.5);
createHill(18, -80, 6, 4);

const zone3Trees = [[-9.5, -50], [9.5, -60], [-8.5, -75], [9.5, -90]];
zone3Trees.forEach(t => createTree(t[0], t[1], 1.3));

// ============================================================================
// ZONE 4: ⛰️ GUNUNG & TEBING KABUT (Z: -95 s/d Z: -145)
// Barisan pegunungan berpuncak salju & tebing bebatuan menuju Finish
// ============================================================================
createMountainCliff(-14, -100, 10, 12, 16);
createMountainCliff(14, -115, 10, 14, 16);
createMountainCliff(-15, -130, 12, 16, 18);
createMountainCliff(15, -140, 12, 16, 18);

createHill(-18, -105, 7, 5);
createHill(17, -135, 8, 6);

const mountainPositions = [
  [-55, 40, 16, 22], [55, 30, 18, 24], [-60, -10, 20, 26], [60, -20, 17, 22],
  [-58, -60, 22, 28], [58, -70, 19, 25], [-62, -110, 21, 27], [62, -120, 18, 24],
  [-50, -160, 24, 30], [0, -170, 26, 32], [50, -160, 24, 30]
];
mountainPositions.forEach(m => createMountainPeak(m[0], m[1], m[2], m[3]));

// AREA 1: Ramp 1 & Platform 1 (Z: 35 s/d Z: 5)
createRamp(0, 0, 2.5, 35, 25, PATH_WIDTH);
createElevatedPlatform(0, 2.5, 20, PATH_WIDTH, 10);
createRamp(0, 2.5, 0, 15, 5, PATH_WIDTH);

// AREA 2: Ramp 2 & Platform 2 & Area Eksplorasi Samping (Z: -15 s/d Z: -65)
createRamp(0, 0, 3.0, -15, -25, PATH_WIDTH);
createElevatedPlatform(0, 3.0, -35, PATH_WIDTH, 20);
createRamp(0, 3.0, 0, -45, -55, PATH_WIDTH);

// Platform eksplorasi samping di Area 2
createElevatedPlatform(5, 1.5, -35, 6, 8);
createElevatedPlatform(-5, 1.5, -50, 6, 8);

// AREA 3: Ramp 3 & Platform 3 (Z: -80 s/d Z: -145)
createRamp(0, 0, 3.5, -80, -90, PATH_WIDTH);
createElevatedPlatform(0, 3.5, -102.5, PATH_WIDTH, 25);
createRamp(0, 3.5, 0, -115, -125, PATH_WIDTH);

// Pembatas Jalur Full Track (Z: 45 s/d Z: -145)
createTrackBoundaries(PATH_WIDTH, 45, -145);

// ----------------------------------------------------------------------------
// MODUL 15: SISTEM MULTI-LEVEL DENGAN CLEANUP MEMORI
// ----------------------------------------------------------------------------
const LEVEL_CONFIGS = {
  1: {
    name: 'Level 1 - Pemula',
    coins: [
      [0, 1.2, 38], [0, 2.5, 20], [0, 1.2, 10], [0, 1.2, -10],
      [0, 3.0, -35], [0, 1.2, -55], [0, 3.5, -100], [0, 1.2, -135]
    ],
    movingObstacles: [
      { x: 0, z: 25, range: 2.5, speed: 0.04 },
      { x: 0, z: -35, range: 2.5, speed: 0.05 }
    ],
    hazards: [],
    holes: [],
    checkpoints: [[0, 5], [0, -65]],
    powerUps: [
      { type: 'speed', x: 0, y: 1.2, z: 30 },
      { type: 'magnet', x: 5, y: 2.0, z: -35 },
      { type: 'shield', x: 0, y: 1.2, z: -75 }
    ],
    movingPlatforms: [
      { x: 0, y: 1.5, z: -35, width: 8, depth: 8, rangeX: 3.5, rangeZ: 0, speed: 0.04 }
    ],
    rotatingBarriers: [
      { x: 0, y: 0.0, z: -10, length: 7, speed: 0.025 }
    ]
  },
  2: {
    name: 'Level 2 - Menengah',
    coins: [
      [0, 1.2, 38], [0, 2.5, 20], [0, 1.2, 10], [0, 1.2, -10],
      [0, 3.0, -35], [5, 2.0, -35], [-5, 2.0, -50], [0, 1.2, -55],
      [0, 3.5, -100], [0, 1.2, -135], [-3, 1.2, -120], [3, 1.2, -130]
    ],
    movingObstacles: [
      { x: 0, z: 25, range: 2.5, speed: 0.05 },
      { x: 0, z: -35, range: 2.8, speed: 0.07 },
      { x: 0, z: -100, range: 3.0, speed: 0.07 }
    ],
    hazards: [
      { x: 0, z: -20, width: 6, depth: 4 },
      { x: 0, z: -75, width: 7, depth: 4 }
    ],
    holes: [
      { x: 0, z: -10, radius: 1.8 },
      { x: 0, z: -115, radius: 1.8 }
    ],
    checkpoints: [[0, 5], [0, -65]],
    powerUps: [
      { type: 'speed', x: 0, y: 1.2, z: 30 },
      { type: 'magnet', x: 5, y: 2.0, z: -35 },
      { type: 'shield', x: 0, y: 1.2, z: -75 }
    ],
    movingPlatforms: [
      { x: 0, y: 1.5, z: -35, width: 8, depth: 8, rangeX: 4.0, rangeZ: 0, speed: 0.05 },
      { x: 0, y: 1.5, z: -100, width: 8, depth: 8, rangeX: 0, rangeZ: 6.0, speed: 0.04 }
    ],
    rotatingBarriers: [
      { x: 0, y: 0.0, z: -10, length: 7, speed: 0.03 },
      { x: 0, y: 3.0, z: -35, length: 7, speed: 0.035 }
    ]
  },
  3: {
    name: 'Level 3 - Tantangan',
    coins: [
      [0, 1.2, 38], [0, 2.5, 20], [0, 1.2, 10], [0, 1.2, -10],
      [0, 3.0, -35], [5, 2.0, -35], [-5, 2.0, -50], [0, 1.2, -55],
      [0, 3.5, -100], [0, 1.2, -135], [-3, 1.2, -120], [3, 1.2, -130],
      [-2, 1.2, -15], [2, 1.2, -90]
    ],
    movingObstacles: [
      { x: 0, z: 30, range: 3.0, speed: 0.07 },
      { x: 0, z: 12, range: 3.0, speed: 0.08 },
      { x: 0, z: -35, range: 3.0, speed: 0.09 },
      { x: 0, z: -100, range: 3.0, speed: 0.08 }
    ],
    hazards: [
      { x: 0, z: -20, width: 7, depth: 5 },
      { x: 0, z: -75, width: 7, depth: 5 },
      { x: 0, z: -120, width: 6, depth: 4 }
    ],
    holes: [
      { x: 0, z: -10, radius: 2.0 },
      { x: 0, z: -50, radius: 1.8 },
      { x: 0, z: -115, radius: 1.8 }
    ],
    checkpoints: [[0, 5], [0, -65]],
    powerUps: [
      { type: 'speed', x: -3, y: 1.2, z: 35 },
      { type: 'magnet', x: 5, y: 2.0, z: -35 },
      { type: 'shield', x: 0, y: 1.2, z: -75 }
    ],
    movingPlatforms: [
      { x: 0, y: 1.5, z: -35, width: 7, depth: 7, rangeX: 4.5, rangeZ: 0, speed: 0.06 },
      { x: 0, y: 1.5, z: -100, width: 7, depth: 7, rangeX: 0, rangeZ: 7.0, speed: 0.05 }
    ],
    rotatingBarriers: [
      { x: 0, y: 0.0, z: -10, length: 7.5, speed: 0.04 },
      { x: 0, y: 3.0, z: -35, length: 7.5, speed: 0.045 },
      { x: 0, y: 3.5, z: -100, length: 7.5, speed: 0.04 }
    ]
  }
};

let currentLevel = parseInt(localStorage.getItem('rba_current_level')) || 1;
if (currentLevel < 1 || currentLevel > 3) currentLevel = 1;

const activeCheckpointData = {
  level: currentLevel,
  x: startPos.x,
  y: startPos.y,
  z: startPos.z
};

function loadLevel(levelNum) {
  currentLevel = levelNum;
  localStorage.setItem('rba_current_level', currentLevel);

  activeCheckpointData.level = currentLevel;
  activeCheckpointData.x = startPos.x;
  activeCheckpointData.y = startPos.y;
  activeCheckpointData.z = startPos.z;
  lastCheckpointPos.copy(startPos);

  // Bersihkan Memori GPU Objek Lama
  coins.forEach(c => { scene.remove(c.mesh); disposeObject(c.mesh); });
  coins.length = 0;

  movingObstacles.forEach(o => { scene.remove(o.mesh); disposeObject(o.mesh); });
  movingObstacles.length = 0;

  hazardZones.forEach(h => { scene.remove(h.mesh); disposeObject(h.mesh); });
  hazardZones.length = 0;

  holes.forEach(hl => { scene.remove(hl.mesh); disposeObject(hl.mesh); });
  holes.length = 0;

  checkpoints.forEach(ck => { scene.remove(ck.group); disposeObject(ck.group); });
  checkpoints.length = 0;

  powerUps.forEach(pu => { scene.remove(pu.group); disposeObject(pu.group); });
  powerUps.length = 0;

  movingPlatforms.forEach(mp => { scene.remove(mp.mesh); disposeObject(mp.mesh); });
  movingPlatforms.length = 0;

  rotatingBarriers.forEach(rb => { scene.remove(rb.group); disposeObject(rb.group); });
  rotatingBarriers.length = 0;

  const cfg = LEVEL_CONFIGS[currentLevel] || LEVEL_CONFIGS[1];

  cfg.coins.forEach(pos => createCoin(pos[0], pos[1], pos[2]));
  cfg.movingObstacles.forEach(obs => createMovingObstacle(obs.x, obs.z, obs.range, obs.speed));
  cfg.hazards.forEach(hz => createHazardZone(hz.x, hz.z, hz.width, hz.depth));
  cfg.holes.forEach(hl => createHole(hl.x, hl.z, hl.radius));
  cfg.checkpoints.forEach(ck => createCheckpoint(ck[0], ck[1]));
  cfg.powerUps.forEach(pu => createPowerUp(pu.type, pu.x, pu.y, pu.z));

  if (cfg.movingPlatforms) {
    cfg.movingPlatforms.forEach(mp => createMovingPlatform(mp.x, mp.y, mp.z, mp.width, mp.depth, mp.rangeX, mp.rangeZ, mp.speed));
  }
  if (cfg.rotatingBarriers) {
    cfg.rotatingBarriers.forEach(rb => createRotatingBarrier(rb.x, rb.y, rb.z, rb.length, rb.speed));
  }

  const levelVal = document.getElementById('level-val');
  if (levelVal) levelVal.textContent = `${currentLevel}`;
}

loadLevel(currentLevel);

// ----------------------------------------------------------------------------
// MODUL 16: KUSTOMISASI SKIN BOLA 3D
// ----------------------------------------------------------------------------
const SKINS = {
  normal: {
    name: 'Normal',
    color: 0xff4444,
    metalness: 0.3,
    roughness: 0.3,
    emissive: 0x000000,
    emissiveIntensity: 0
  },
  metal: {
    name: 'Chrome Metal',
    color: 0xe2e8f0,
    metalness: 0.95,
    roughness: 0.1,
    emissive: 0x000000,
    emissiveIntensity: 0
  },
  fire: {
    name: 'Fire Orb',
    color: 0xff4500,
    metalness: 0.2,
    roughness: 0.4,
    emissive: 0xff3300,
    emissiveIntensity: 0.6
  },
  neon: {
    name: 'Cyber Neon',
    color: 0x00ffcc,
    metalness: 0.5,
    roughness: 0.2,
    emissive: 0x00ffaa,
    emissiveIntensity: 0.6
  }
};

let currentSkinKey = localStorage.getItem('rba_player_skin') || 'normal';
if (!SKINS[currentSkinKey]) currentSkinKey = 'normal';

// ----------------------------------------------------------------------------
// MODUL 17: MESH PEMAIN & SHIELD BUBBLE
// ----------------------------------------------------------------------------
const ballRadius = 1;

const ballGeometry = new THREE.SphereGeometry(ballRadius, 32, 32);
const ballMaterial = new THREE.MeshStandardMaterial({
  color: 0xff4444,
  metalness: 0.3,
  roughness: 0.3
});

function setPlayerSkin(skinKey) {
  if (!SKINS[skinKey]) return;
  currentSkinKey = skinKey;
  localStorage.setItem('rba_player_skin', currentSkinKey);

  const skin = SKINS[skinKey];
  ballMaterial.color.setHex(skin.color);
  ballMaterial.metalness = skin.metalness;
  ballMaterial.roughness = skin.roughness;
  ballMaterial.emissive.setHex(skin.emissive);
  ballMaterial.emissiveIntensity = skin.emissiveIntensity;

  document.querySelectorAll('.skin-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.skin === skinKey);
  });
}

setPlayerSkin(currentSkinKey);

document.querySelectorAll('.skin-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    const skinKey = e.currentTarget.dataset.skin;
    setPlayerSkin(skinKey);
    soundManager.playCoinSound();
  });
});

const ball = new THREE.Mesh(ballGeometry, ballMaterial);
ball.position.copy(startPos);
ball.castShadow = true;
ball.receiveShadow = true;
scene.add(ball);

const shieldGeo = new THREE.SphereGeometry(1.35, 32, 32);
const shieldMat = new THREE.MeshStandardMaterial({
  color: 0x2dd4bf,
  transparent: true,
  opacity: 0.45,
  roughness: 0.1,
  metalness: 0.8
});
const shieldBubble = new THREE.Mesh(shieldGeo, shieldMat);
shieldBubble.visible = false;
scene.add(shieldBubble);

// ----------------------------------------------------------------------------
// MODUL 18: PENCAHAYAAN MATAHARI & HEMISPHERE
// ----------------------------------------------------------------------------
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(20, 35, 20);
sun.castShadow = true;

sun.shadow.mapSize.width = 2048;
sun.shadow.mapSize.height = 2048;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 150;
sun.shadow.camera.left = -40;
sun.shadow.camera.right = 40;
sun.shadow.camera.top = 70;
sun.shadow.camera.bottom = -70;
sun.shadow.bias = -0.0005;

scene.add(sun);

const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x388e3c, 0.6);
scene.add(hemiLight);

// ----------------------------------------------------------------------------
// MODUL 19: TRANSISI LAYAR FADE-IN / FADE-OUT
// ----------------------------------------------------------------------------
const levelTransitionEl = document.getElementById('level-transition');

function triggerLevelTransition(callback) {
  if (!levelTransitionEl) {
    if (callback) callback();
    return;
  }

  levelTransitionEl.classList.add('active');
  setTimeout(() => {
    if (callback) callback();
    setTimeout(() => {
      levelTransitionEl.classList.remove('active');
    }, 150);
  }, 400);
}

// ----------------------------------------------------------------------------
// MODUL 20: STATE MANAGEMENT & UI LAYAR (START, WIN, GAMEOVER)
// ----------------------------------------------------------------------------
let gameState = 'MENU';
let score = 0;
let collectedCoins = 0;
let startTime = Date.now();
let lastFrameTime = Date.now();
let finalTimeString = '00:00';

const uiOverlay = document.getElementById('ui-overlay');
const startScreen = document.getElementById('start-screen');
const winModal = document.getElementById('win-modal');
const gameoverModal = document.getElementById('gameover-modal');
const powerupStatusContainer = document.getElementById('powerup-status');

const scoreVal = document.getElementById('score-val');
const coinVal = document.getElementById('coin-val');
const timeVal = document.getElementById('time-val');

const winLevel = document.getElementById('win-level');
const winScore = document.getElementById('win-score');
const winCoins = document.getElementById('win-coins');
const winTime = document.getElementById('win-time');
const winRankBadge = document.getElementById('win-rank-badge');
const winRankDesc = document.getElementById('win-rank-desc');

const btnPlay = document.getElementById('btn-play');
const btnRestartWin = document.getElementById('btn-restart-win');
const btnRestartLose = document.getElementById('btn-restart-lose');

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const minsStr = mins < 10 ? `0${mins}` : `${mins}`;
  const secsStr = secs < 10 ? `0${secs}` : `${secs}`;
  return `${minsStr}:${secsStr}`;
}

// ----------------------------------------------------------------------------
// MODUL 21: KALKULATOR RANKING GAME
// ----------------------------------------------------------------------------
function calculatePlayerRank(elapsedSeconds, collected, total) {
  const coinPct = (collected / (total || 1)) * 100;

  if (elapsedSeconds < 30 && coinPct === 100) {
    return {
      rankClass: 'rank-s',
      text: 'PERFECT RUN! 🏆 (RANK S)',
      desc: 'Luar biasa! Kecepatan kilat & koin sempurna!'
    };
  } else if (elapsedSeconds < 45 && coinPct >= 80) {
    return {
      rankClass: 'rank-a',
      text: 'GREAT JOB! 🥇 (RANK A)',
      desc: 'Hebat! Waktu cepat & koleksi koin sangat baik!'
    };
  } else if (elapsedSeconds < 60) {
    return {
      rankClass: 'rank-b',
      text: 'GOOD RUN! 🥈 (RANK B)',
      desc: 'Bagus! Anda berhasil menamatkan lintasan!'
    };
  } else {
    return {
      rankClass: 'rank-c',
      text: 'COMPLETED! 🥉 (RANK C)',
      desc: 'Selamat! Coba tingkatkan kecepatan di kesempatan berikutnya!'
    };
  }
}

function handleHazardHit() {
  if (activePowerUps.shield) {
    activePowerUps.shield = false;
    shieldBubble.visible = false;

    soundManager.playShieldBreakSound();
    createParticleBurst(ball.position.x, ball.position.y, ball.position.z, 0x2dd4bf, 25);
    return;
  }

  respawnAtCheckpoint();
}

function respawnAtCheckpoint() {
  ball.position.copy(lastCheckpointPos);
  velocityY = 0;

  // Kamera kembali mengikuti player secara instan tanpa delay
  camera.position.set(ball.position.x, ball.position.y + 7, ball.position.z + 14);
  controls.target.copy(ball.position);
  controls.update();

  soundManager.playHazardSound();
}

function startGame() {
  soundManager.init();

  score = 0;
  collectedCoins = 0;
  startTime = Date.now();
  lastFrameTime = Date.now();
  gameState = 'PLAYING';

  activePowerUps.speed = 0;
  activePowerUps.magnet = 0;
  activePowerUps.shield = false;
  shieldBubble.visible = false;

  lastCheckpointPos.copy(startPos);
  ball.position.copy(startPos);
  velocityY = 0;

  checkpoints.forEach(chk => {
    chk.active = false;
    chk.flagMat.color.setHex(0xef4444);
    chk.padMat.color.setHex(0x334155);
  });

  coins.forEach(coin => {
    coin.collected = false;
    coin.mesh.position.set(coin.initialX, coin.initialY, coin.initialZ);
    scene.add(coin.mesh);
  });

  powerUps.forEach(pu => {
    pu.collected = false;
    scene.add(pu.group);
  });

  if (scoreVal) scoreVal.textContent = '0';
  if (coinVal) coinVal.textContent = `0 / ${coins.length}`;
  if (timeVal) timeVal.textContent = '00:00';

  if (startScreen) startScreen.classList.add('hidden');
  if (winModal) winModal.classList.add('hidden');
  if (gameoverModal) gameoverModal.classList.add('hidden');
  if (uiOverlay) uiOverlay.classList.remove('hidden');
}

function triggerVictory() {
  gameState = 'WIN';

  const elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);
  const rankResult = calculatePlayerRank(elapsedSeconds, collectedCoins, coins.length);

  if (winRankBadge) {
    winRankBadge.className = `rank-badge ${rankResult.rankClass}`;
    winRankBadge.textContent = rankResult.text;
  }
  if (winRankDesc) {
    winRankDesc.textContent = rankResult.desc;
  }

  if (winLevel) winLevel.textContent = `Level ${currentLevel}`;
  if (winScore) winScore.textContent = `${score}`;
  if (winCoins) winCoins.textContent = `${collectedCoins} / ${coins.length}`;
  if (winTime) winTime.textContent = finalTimeString;

  if (btnRestartWin) {
    if (currentLevel < 3) {
      btnRestartWin.textContent = 'LEVEL SELANJUTNYA ➔';
    } else {
      btnRestartWin.textContent = 'MAIN LAGI (RESET LEVEL 1)';
    }
  }

  if (uiOverlay) uiOverlay.classList.add('hidden');
  if (winModal) winModal.classList.remove('hidden');

  // Pesta Konfeti Kemenangan Partikel
  createConfettiBurst(0, 4, -145);
  soundManager.playVictorySound();
}

function handleWinRestart() {
  triggerLevelTransition(() => {
    if (currentLevel < 3) {
      loadLevel(currentLevel + 1);
    } else {
      loadLevel(1);
    }
    startGame();
  });
}

if (btnPlay) btnPlay.addEventListener('click', () => triggerLevelTransition(startGame));
if (btnRestartWin) btnRestartWin.addEventListener('click', handleWinRestart);
if (btnRestartLose) btnRestartLose.addEventListener('click', () => triggerLevelTransition(startGame));

// ----------------------------------------------------------------------------
// MODUL 22: FISIKA & TABRAKAN ARENA
// ----------------------------------------------------------------------------
const keysPressed = {};
let velocityY = 0;
const gravity = -0.02;

window.addEventListener('keydown', (event) => {
  keysPressed[event.code] = true;
});

window.addEventListener('keyup', (event) => {
  keysPressed[event.code] = false;
});

function resolveObstacleCollisions() {
  for (let i = 0; i < colliders.length; i++) {
    const obstacle = colliders[i];
    const dx = ball.position.x - obstacle.x;
    const dz = ball.position.z - obstacle.z;
    const dist = Math.hypot(dx, dz);
    const minDist = ballRadius + obstacle.radius;

    if (dist < minDist) {
      const overlap = minDist - dist;
      let nx = dx / (dist || 1);
      let nz = dz / (dist || 1);

      if (dist === 0) {
        nx = 1;
        nz = 0;
      }

      ball.position.x += nx * overlap;
      ball.position.z += nz * overlap;
    }
  }
}

function updatePowerUpUI() {
  if (!powerupStatusContainer) return;
  let html = '';

  if (activePowerUps.speed > 0) {
    html += `<div class="powerup-badge badge-speed">⚡ SPEED BOOST <span>${Math.ceil(activePowerUps.speed)}s</span></div>`;
  }
  if (activePowerUps.magnet > 0) {
    html += `<div class="powerup-badge badge-magnet">🧲 COIN MAGNET <span>${Math.ceil(activePowerUps.magnet)}s</span></div>`;
  }
  if (activePowerUps.shield) {
    html += `<div class="powerup-badge badge-shield">🛡️ SHIELD <span>ACTIVE</span></div>`;
  }

  powerupStatusContainer.innerHTML = html;
}

// ----------------------------------------------------------------------------
// MODUL 23: SIKLUS SIANG-MALAM DINAMIS
// ----------------------------------------------------------------------------
let dayNightTime = 0;

function updateDayNightCycle() {
  dayNightTime += 0.0015;

  const sunAngle = dayNightTime;
  const sunY = Math.sin(sunAngle);
  const sunX = Math.cos(sunAngle) * 35;
  const sunZ = Math.sin(sunAngle * 0.5) * 20;

  sun.position.set(sunX, Math.max(5, sunY * 40 + 15), sunZ);

  const transitionFactor = Math.max(0, Math.min(1, (sunY + 0.2) / 1.2));

  const daySkyColor = new THREE.Color(0x87ceeb);
  const nightSkyColor = new THREE.Color(0x0f172a);
  const currentSky = daySkyColor.clone().lerp(nightSkyColor, 1 - transitionFactor);

  scene.background = currentSky;
  scene.fog.color = currentSky;

  sun.intensity = THREE.MathUtils.lerp(0.35, 1.8, transitionFactor);
  hemiLight.intensity = THREE.MathUtils.lerp(0.2, 0.6, transitionFactor);
}

// ----------------------------------------------------------------------------
// MODUL 24: LOOP ANIMASI GAME (RENDER LOOP)
// ----------------------------------------------------------------------------
function animate() {
  requestAnimationFrame(animate);

  const now = Date.now();
  const dt = Math.min((now - lastFrameTime) / 1000, 0.1); // Delta time clamped untuk kelancaran
  lastFrameTime = now;

  updateDayNightCycle();
  updateRainSystem();

  if (gameState === 'PLAYING') {

    if (activePowerUps.speed > 0) activePowerUps.speed -= dt;
    if (activePowerUps.magnet > 0) activePowerUps.magnet -= dt;

    updatePowerUpUI();

    const effectiveMoveSpeed = (activePowerUps.speed > 0) ? 0.45 : 0.25;

    if (activePowerUps.shield) {
      shieldBubble.visible = true;
      shieldBubble.position.copy(ball.position);
      shieldBubble.rotation.y += 0.02;
    } else {
      shieldBubble.visible = false;
    }

    movingObstacles.forEach(obs => {
      obs.mesh.position.x += obs.speed * obs.direction;
      if (Math.abs(obs.mesh.position.x - obs.initialX) > obs.rangeX) {
        obs.direction *= -1;
      }

      const dx = ball.position.x - obs.mesh.position.x;
      const dz = ball.position.z - obs.mesh.position.z;
      const obsY = obs.mesh.position.y;
      if (Math.hypot(dx, dz) < 1.8 && Math.abs(ball.position.y - obsY) < 1.4) {
        handleHazardHit();
      }
    });

    movingPlatforms.forEach(mp => {
      let dx = 0;
      let dz = 0;
      if (mp.rangeX > 0) {
        dx = mp.speed * mp.directionX;
        mp.mesh.position.x += dx;
        if (Math.abs(mp.mesh.position.x - mp.initialX) > mp.rangeX) {
          mp.directionX *= -1;
        }
      }
      if (mp.rangeZ > 0) {
        dz = mp.speed * mp.directionZ;
        mp.mesh.position.z += dz;
        if (Math.abs(mp.mesh.position.z - mp.initialZ) > mp.rangeZ) {
          mp.directionZ *= -1;
        }
      }

      mp.surface.minX = mp.mesh.position.x - mp.width / 2;
      mp.surface.maxX = mp.mesh.position.x + mp.width / 2;
      mp.surface.minZ = mp.mesh.position.z - mp.depth / 2;
      mp.surface.maxZ = mp.mesh.position.z + mp.depth / 2;

      // Bola terbawa jika berada di atas moving platform
      if (
        ball.position.x >= mp.surface.minX && ball.position.x <= mp.surface.maxX &&
        ball.position.z >= mp.surface.minZ && ball.position.z <= mp.surface.maxZ &&
        Math.abs(ball.position.y - (mp.yHeight + 1.0)) < 0.4
      ) {
        ball.position.x += dx;
        ball.position.z += dz;
      }
    });

    rotatingBarriers.forEach(rb => {
      rb.angle += rb.speed;
      rb.arm.rotation.y = rb.angle;

      const ballDX = ball.position.x - rb.x;
      const ballDZ = ball.position.z - rb.z;
      const ballDist = Math.hypot(ballDX, ballDZ);
      const ballYDiff = Math.abs(ball.position.y - (rb.y + 1.2));

      if (ballDist < rb.length / 2 + 0.8 && ballYDiff < 1.4) {
        const dirX = Math.cos(rb.angle);
        const dirZ = -Math.sin(rb.angle);
        const proj = ballDX * dirX + ballDZ * dirZ;
        if (Math.abs(proj) <= rb.length / 2) {
          const perpDist = Math.abs(ballDX * (-dirZ) + ballDZ * dirX);
          if (perpDist < 1.1) {
            handleHazardHit();
          }
        }
      }
    });

    hazardZones.forEach(zone => {
      if (
        Math.abs(ball.position.x - zone.x) < zone.halfWidth &&
        Math.abs(ball.position.z - zone.z) < zone.halfDepth &&
        ball.position.y <= 1.2
      ) {
        handleHazardHit();
      }
    });

    let isInHole = false;
    holes.forEach(hole => {
      if (Math.hypot(ball.position.x - hole.x, ball.position.z - hole.z) < hole.radius) {
        isInHole = true;
      }
    });

    const isOnPlatform = (
      !isInHole &&
      ball.position.x >= -50 && ball.position.x <= 50 &&
      ball.position.z >= -160 && ball.position.z <= 60
    );

    const currentTerrainHeight = getTerrainHeight(ball.position.x, ball.position.z);
    const targetY = currentTerrainHeight + 1;

    if (isOnPlatform && ball.position.y >= targetY - 0.1) {
      if (keysPressed['KeyW'] || keysPressed['ArrowUp']) {
        ball.position.z -= effectiveMoveSpeed;
        ball.rotation.x -= effectiveMoveSpeed / 1;
      }
      if (keysPressed['KeyS'] || keysPressed['ArrowDown']) {
        ball.position.z += effectiveMoveSpeed;
        ball.rotation.x += effectiveMoveSpeed / 1;
      }
      if (keysPressed['KeyA'] || keysPressed['ArrowLeft']) {
        ball.position.x -= effectiveMoveSpeed;
        ball.rotation.z += effectiveMoveSpeed / 1;
      }
      if (keysPressed['KeyD'] || keysPressed['ArrowRight']) {
        ball.position.x += effectiveMoveSpeed;
        ball.rotation.z -= effectiveMoveSpeed / 1;
      }
    }

    if (isOnPlatform) {
      if (ball.position.y <= targetY + 0.1) {
        ball.position.y = targetY;
        velocityY = 0;
      } else {
        velocityY += gravity;
        ball.position.y += velocityY;
      }
    } else {
      velocityY += gravity;
      ball.position.y += velocityY;

      if (ball.position.y < -15 || Math.abs(ball.position.x) > 60 || Math.abs(ball.position.z) > 120) {
        respawnAtCheckpoint();
      }
    }

    checkpoints.forEach(chk => {
      const dist2D = Math.hypot(ball.position.x - chk.x, ball.position.z - chk.z);
      const dy = Math.abs(ball.position.y - chk.y);
      if (dist2D < 2.2 && dy < 2.0 && !chk.active) {
        chk.active = true;
        chk.flagMat.color.setHex(0x4ade80);
        chk.padMat.color.setHex(0x22c55e);

        activeCheckpointData.level = currentLevel;
        activeCheckpointData.x = chk.x;
        activeCheckpointData.y = chk.y;
        activeCheckpointData.z = chk.z;

        lastCheckpointPos.set(chk.x, chk.y, chk.z);

        soundManager.playCheckpointSound();
        createCheckpointEffect(chk.x, chk.y, chk.z);
      }
    });

    powerUps.forEach(pu => {
      if (!pu.collected) {
        pu.mesh.rotation.y += 0.04;
        pu.ring.rotation.x += 0.03;
        pu.ring.rotation.y += 0.03;

        const dist = Math.hypot(ball.position.x - pu.x, ball.position.z - pu.z);
        if (dist < 1.6 && Math.abs(ball.position.y - pu.y) < 1.8) {
          pu.collected = true;
          scene.remove(pu.group);

          soundManager.playCheckpointSound();
          createParticleBurst(pu.x, pu.y, pu.z, pu.colorHex, 25);

          if (pu.type === 'speed') activePowerUps.speed = 6.0;
          if (pu.type === 'magnet') activePowerUps.magnet = 7.0;
          if (pu.type === 'shield') activePowerUps.shield = true;
        }
      }
    });

    resolveObstacleCollisions();

    coins.forEach(coin => {
      if (!coin.collected) {
        coin.mesh.rotation.z += 0.04;

        if (activePowerUps.magnet > 0) {
          const mDist = Math.hypot(
            ball.position.x - coin.mesh.position.x,
            ball.position.z - coin.mesh.position.z
          );
          if (mDist < 14.0) {
            coin.mesh.position.x += (ball.position.x - coin.mesh.position.x) * 0.15;
            coin.mesh.position.y += (ball.position.y - coin.mesh.position.y) * 0.15;
            coin.mesh.position.z += (ball.position.z - coin.mesh.position.z) * 0.15;
          }
        }

        const dist = Math.hypot(
          ball.position.x - coin.mesh.position.x,
          ball.position.z - coin.mesh.position.z
        );

        if (dist < 1.4 && Math.abs(ball.position.y - coin.mesh.position.y) < 1.5) {
          coin.collected = true;
          scene.remove(coin.mesh);

          createCoinPickupEffect(coin.mesh.position.x, coin.mesh.position.y, coin.mesh.position.z);
          soundManager.playCoinSound();

          collectedCoins++;
          score += 100;

          if (scoreVal) scoreVal.textContent = `${score}`;
          if (coinVal) coinVal.textContent = `${collectedCoins} / ${coins.length}`;
        }
      }
    });

    if (ball.position.z <= -145) {
      triggerVictory();
    }

    const elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);
    finalTimeString = formatTime(elapsedSeconds);
    if (timeVal) {
      timeVal.textContent = finalTimeString;
    }
  }

  if (gameState === 'MENU') {
    coins.forEach(coin => {
      if (!coin.collected) coin.mesh.rotation.z += 0.02;
    });
  }

  updateParticles();

  const targetCamPos = new THREE.Vector3(
    ball.position.x,
    ball.position.y + 7,
    ball.position.z + 14
  );

  camera.position.lerp(targetCamPos, 0.08);
  controls.target.lerp(ball.position, 0.08);
  controls.update();

  renderer.render(scene, camera);
}

animate();

// ----------------------------------------------------------------------------
// MODUL 25: RESPONSIF UKURAN JENDELA BROWSER
// ----------------------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});