import * as THREE from "three";
import {
  C,
  mat,
  basic,
  toonMat,
  outlineGroup,
  box,
  cyl,
  sphere,
  plane,
  makeTokar,
  makeVera,
  makeHumanoid,
  makeRabbit,
  makeCrab,
  makeBird,
  makeFuse,
  makeMedkit,
} from "./models.js?v=38";

// ---------------------------------------------------------------------------
// Small deterministic helpers
// ---------------------------------------------------------------------------

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
function noise2(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

let _glowTexture = null;
function glowTexture() {
  if (_glowTexture) return _glowTexture;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,255,255,0.78)");
  g.addColorStop(0.45, "rgba(255,255,255,0.22)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _glowTexture = new THREE.CanvasTexture(canvas);
  _glowTexture.colorSpace = THREE.SRGBColorSpace;
  return _glowTexture;
}

function glowSprite(color = 0xffb066, scale = 2, opacity = 0.55) {
  const m = new THREE.SpriteMaterial({
    map: glowTexture(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(scale);
  return s;
}

// Painted stencil signs for the bunker. Cheap, readable, and period-correct.
function signTexture(text, sub = "") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#2b312c";
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "#c9c2ac";
  ctx.lineWidth = 7;
  ctx.strokeRect(16, 16, 480, 224);
  ctx.fillStyle = "#d8d2c0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 68px Trebuchet MS, sans-serif";
  ctx.fillText(text, 256, sub ? 106 : 128);
  if (sub) {
    ctx.fillStyle = "#a9a48f";
    ctx.font = "600 24px Trebuchet MS, sans-serif";
    ctx.fillText(sub, 256, 176);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const LANDMARK_DEFS = {
  shore: { x: 0, z: 260, name: "South Beach", icon: "wreck" },
  wreck: { x: -150, z: 230, name: "Plane Wreck", icon: "wreck" },
  camp: { x: 10, z: 6, name: "The Bunker", icon: "bunker" },
  pond: { x: -24, z: 24, name: "Freshwater Pond", icon: "water" },
  bunker: { x: -150, z: -120, name: "Collapsed Outpost", icon: "bunker" },
  ruins: { x: 44, z: -30, name: "Stone Ruins", icon: "ruins" },
  lighthouse: { x: 60, z: -245, name: "Old Lighthouse", icon: "light" },
  cave: { x: 180, z: -150, name: "The Sinkhole", icon: "ruins" },
  camp1: { x: 160, z: 120, name: "Abandoned Camp", icon: "camp" },
  camp2: { x: -190, z: 140, name: "Abandoned Camp", icon: "camp" },
  camp3: { x: -230, z: -50, name: "Abandoned Camp", icon: "camp" },
  camp4: { x: 120, z: -220, name: "Abandoned Camp", icon: "camp" },
  camp5: { x: 255, z: 20, name: "Abandoned Camp", icon: "camp" },
};

const CLEARINGS = [
  { id: "shore", r: 12, blend: 8 },
  { id: "wreck", r: 13, blend: 8 },
  { id: "camp", r: 15, blend: 10 },
  { id: "vera", r: 10, blend: 7 },
  { id: "pond", r: 19, blend: 8 },
  { id: "bunker", r: 12, blend: 8 },
  { id: "ruins", r: 12, blend: 8 },
  { id: "lighthouse", r: 13, blend: 8 },
];

const SKY_STOPS = [
  { h: 0, top: 0x010203, horizon: 0x04090c, fog: 0x010304, light: 0x9fb6cc, hemi: 0.055, sun: 0.045, night: 1, density: 0.022 },
  { h: 4.6, top: 0x020408, horizon: 0x070d10, fog: 0x020507, light: 0x9fb6cc, hemi: 0.06, sun: 0.045, night: 1, density: 0.022 },
  { h: 6.1, top: 0x1c292f, horizon: 0x6e4632, fog: 0x17201f, light: 0xffb27a, hemi: 0.45, sun: 0.62, night: 0.38, density: 0.009 },
  { h: 8.2, top: 0x31464c, horizon: 0x788b86, fog: 0x586862, light: 0xffe0b0, hemi: 0.78, sun: 1.0, night: 0, density: 0.0048 },
  { h: 12, top: 0x42575c, horizon: 0x909c94, fog: 0x73827c, light: 0xfff0d8, hemi: 0.9, sun: 1.15, night: 0, density: 0.0042 },
  { h: 16.4, top: 0x314247, horizon: 0x83867a, fog: 0x66746f, light: 0xffd8a8, hemi: 0.78, sun: 1.0, night: 0, density: 0.0048 },
  { h: 18.3, top: 0x3b353b, horizon: 0xa26338, fog: 0x634a3d, light: 0xffa05a, hemi: 0.5, sun: 0.7, night: 0.12, density: 0.007 },
  { h: 19.5, top: 0x181923, horizon: 0x5c3324, fog: 0x2a1e1b, light: 0xd98d5a, hemi: 0.22, sun: 0.24, night: 0.55, density: 0.012 },
  { h: 21, top: 0x05080d, horizon: 0x0c1416, fog: 0x040809, light: 0x8da8bb, hemi: 0.055, sun: 0.045, night: 1, density: 0.022 },
  { h: 24, top: 0x010203, horizon: 0x04090c, fog: 0x010304, light: 0x9fb6cc, hemi: 0.055, sun: 0.045, night: 1, density: 0.022 },
];

function skyAt(hour) {
  let a = SKY_STOPS[0];
  let b = SKY_STOPS[SKY_STOPS.length - 1];
  for (let i = 0; i < SKY_STOPS.length - 1; i++) {
    if (hour >= SKY_STOPS[i].h && hour <= SKY_STOPS[i + 1].h) {
      a = SKY_STOPS[i];
      b = SKY_STOPS[i + 1];
      break;
    }
  }
  const t = smoothstep(a.h, b.h, hour);
  return {
    top: new THREE.Color(a.top).lerp(new THREE.Color(b.top), t),
    horizon: new THREE.Color(a.horizon).lerp(new THREE.Color(b.horizon), t),
    fog: new THREE.Color(a.fog).lerp(new THREE.Color(b.fog), t),
    light: new THREE.Color(a.light).lerp(new THREE.Color(b.light), t),
    hemi: lerp(a.hemi, b.hemi, t),
    sun: lerp(a.sun, b.sun, t),
    night: lerp(a.night, b.night, t),
    density: lerp(a.density, b.density, t),
  };
}

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------

export function createWorld(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const rng = mulberry32(0x51a7f00d);
  const state = {
    clock: 0,
    hour: 8,
    storm: false,
    beaconLit: false,
    beaconFuses: 0,
    underground: false,
  };
  const landmarks = {};
  for (const [id, d] of Object.entries(LANDMARK_DEFS)) landmarks[id] = { ...d, id };
  const SPAWN = new THREE.Vector3(10, 0, 6);

  // -------------------------------------------------------------------------
  // Heightfield (about ten times the old land area)
  // -------------------------------------------------------------------------

  const shoreRadius = (a) =>
    300 + Math.sin(a * 3 + 1.1) * 32 + Math.sin(a * 5 + 4.0) * 16 + Math.sin(a * 8 + 2.2) * 10;

  function baseHeight(x, z) {
    const r = Math.hypot(x, z);
    const a = Math.atan2(z, x);
    const R = shoreRadius(a);
    const land = 1 - smoothstep(R - 20, R + 10, r);
    let h = land * 4.5 + (1 - land) * -33;
    const inland = smoothstep(20, 220, r);
    const hills =
      (noise2(x * 0.006 + 11, z * 0.006 - 3) - 0.5) * 2 * 9 +
      (noise2(x * 0.018 - 4, z * 0.018 + 8) - 0.5) * 2 * 3.2 +
      (noise2(x * 0.06, z * 0.06) - 0.5) * 2 * 0.9;
    h += hills * land * (0.45 + inland * 0.55);
    // Broad highlands and the south rise.
    h += 9 * Math.exp(-(((x + 110) * (x + 110)) / 15000 + ((z - 60) * (z - 60)) / 11000));
    h += 3 * Math.exp(-(((x - 30) * (x - 30)) / 5000 + ((z - 150) * (z - 150)) / 7000));
    // Broad, walkable beach.
    const shoreMask = smoothstep(R - 70, R - 25, r);
    h = lerp(h, 1.6, shoreMask * 0.92);
    h -= smoothstep(R - 12, R + 80, r) * 38;
    // The cave ridge and lighthouse headland stand above the beach.
    h += 11 * Math.exp(-(((x - 180) * (x - 180)) / 11000 + ((z + 150) * (z + 150)) / 9000)) * land;
    h += 24 * Math.exp(-(((x - 60) * (x - 60)) / 2600 + ((z + 245) * (z + 245)) / 1800)) * land;
    return h;
  }

  const POND = landmarks.pond;
  const POND_BASE = baseHeight(POND.x, POND.z);
  const POND_LEVEL = POND_BASE - 1.2;
  const POND_RADIUS = 20;

  function rawHeight(x, z) {
    let h = baseHeight(x, z);
    const pd = Math.hypot(x - POND.x, z - POND.z);
    h -= 5.2 * (1 - smoothstep(6, 23, pd));
    return h;
  }

  // Flatten pads under the structures. No paths are cut through the island.
  const pads = [];
  const padSpecs = [
    { id: "camp", r: 32, blend: 14 },
    { id: "bunker", r: 12, blend: 8 },
    { id: "wreck", r: 17, blend: 10 },
    { id: "ruins", r: 12, blend: 8 },
    { id: "lighthouse", r: 17, blend: 10 },
    { id: "cave", r: 34, blend: 14 },
    { id: "camp1", r: 9, blend: 6 },
    { id: "camp2", r: 9, blend: 6 },
    { id: "camp3", r: 9, blend: 6 },
    { id: "camp4", r: 9, blend: 6 },
    { id: "camp5", r: 9, blend: 6 },
  ];
  for (const spec of padSpecs) {
    const d = landmarks[spec.id];
    pads.push({ ...spec, x: d.x, z: d.z, y: rawHeight(d.x, d.z) + 0.12 });
  }

  function heightAt(x, z) {
    let h = rawHeight(x, z);
    for (const p of pads) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d >= p.r + p.blend) continue;
      const t = 1 - smoothstep(p.r * 0.55, p.r + p.blend, d);
      h = lerp(h, p.y, t);
    }
    return h;
  }
  function slopeAt(x, z) {
    const e = 1.2;
    const hx = (heightAt(x + e, z) - heightAt(x - e, z)) / (e * 2);
    const hz = (heightAt(x, z + e) - heightAt(x, z - e)) / (e * 2);
    return Math.hypot(hx, hz);
  }
  function surfaceAt(x, z) {
    const h = heightAt(x, z);
    if (h < 2.4) return "sand";
    if (slopeAt(x, z) > 1.05 || h > 32) return "rock";
    return "grass";
  }

  SPAWN.y = heightAt(SPAWN.x, SPAWN.z) + 0.05;
  for (const id of Object.keys(landmarks)) {
    if (id === "shore" || id === "pond") continue;
    landmarks[id].y = heightAt(landmarks[id].x, landmarks[id].z);
  }
  landmarks.shore.y = heightAt(landmarks.shore.x, landmarks.shore.z);
  landmarks.pond.y = POND_LEVEL;

  // -------------------------------------------------------------------------
  // Terrain
  // -------------------------------------------------------------------------

  const TERRAIN_SIZE = 1000;
  const TERRAIN_SEGMENTS = 280;
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
  terrainGeo.rotateX(-Math.PI / 2);
  const tp = terrainGeo.attributes.position;
  const colors = new Float32Array(tp.count * 3);
  const sand = new THREE.Color(0x8f8468);
  const wetSand = new THREE.Color(0x5f5848);
  const grassA = new THREE.Color(0x3d5236);
  const grassB = new THREE.Color(0x4c6140);
  const grassC = new THREE.Color(0x334631);
  const rock = new THREE.Color(0x4c5149);
  const rock2 = new THREE.Color(0x5b6055);
  const mud = new THREE.Color(0x3b3529);
  const c = new THREE.Color();
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i);
    const z = tp.getZ(i);
    const h = heightAt(x, z);
    tp.setY(i, h);
    const slope = Math.max(
      Math.abs(heightAt(x + 1.2, z) - h),
      Math.abs(heightAt(x, z + 1.2) - h)
    );
    const n = noise2(x * 0.11 + 4, z * 0.11 - 2);
    if (h < 0.15) c.copy(wetSand).lerp(mud, clamp(-h * 0.08, 0, 0.55));
    else if (h < 2.4) c.copy(sand).lerp(wetSand, smoothstep(2.4, 0.12, h) * 0.7);
    else if (slope > 1.15 || h > 32) c.copy(rock).lerp(rock2, n);
    else {
      c.copy(grassA).lerp(grassB, n);
      if (noise2(x * 0.045 - 7, z * 0.045 + 3) > 0.62) c.lerp(grassC, 0.55);
      if (slope > 0.65) c.lerp(rock, smoothstep(0.65, 1.2, slope) * 0.5);
    }
    const pondD = Math.hypot(x - POND.x, z - POND.z);
    if (pondD < 23 && h < POND_LEVEL + 0.6) c.copy(mud).lerp(wetSand, 0.35);
    for (const pad of pads) {
      const pd = Math.hypot(x - pad.x, z - pad.z);
      if (pd < pad.r + 1.5) c.lerp(new THREE.Color(0x352e23), 0.34 * (1 - smoothstep(pad.r * 0.7, pad.r + 1.5, pd)));
    }
    const v = 0.92 + hash2(x * 3.1, z * 2.7) * 0.16;
    colors[i * 3] = c.r * v;
    colors[i * 3 + 1] = c.g * v;
    colors[i * 3 + 2] = c.b * v;
  }
  terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshToonMaterial({ vertexColors: true });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  root.add(terrain);

  // -------------------------------------------------------------------------
  // Water
  // -------------------------------------------------------------------------

  function makeWaterMaterial(deep, shallow, opacity = 0.92) {
    return new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uDeep: { value: new THREE.Color(deep) },
          uShallow: { value: new THREE.Color(shallow) },
          uOpacity: { value: opacity },
        },
      ]),
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorld;
        #include <fog_pars_vertex>
        void main() {
          vec3 p = position;
          p.z += sin(position.x * 0.17 + uTime * 0.8) * 0.12;
          p.z += cos(position.y * 0.13 - uTime * 0.63) * 0.08;
          vec4 worldPosition = modelMatrix * vec4(p, 1.0);
          vWorld = worldPosition.xyz;
          vec4 mvPosition = viewMatrix * worldPosition;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: `
        uniform vec3 uDeep;
        uniform vec3 uShallow;
        uniform float uOpacity;
        uniform float uTime;
        varying vec3 vWorld;
        #include <fog_pars_fragment>
        void main() {
          float ripple = sin(vWorld.x * 0.34 + uTime * 1.1) * sin(vWorld.z * 0.28 - uTime * 0.83);
          float glint = smoothstep(0.1, 0.95, ripple * 0.5 + 0.5);
          float shoreMix = smoothstep(0.0, 7.0, 3.0);
          vec3 col = mix(uDeep, uShallow, glint * 0.38 + 0.1);
          gl_FragColor = vec4(col, uOpacity);
          #include <fog_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      fog: true,
      side: THREE.DoubleSide,
    });
  }

  const oceanGeo = new THREE.PlaneGeometry(3000, 3000, 110, 110);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = makeWaterMaterial(0x0a1c20, 0x24484a, 0.94);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = 0.02;
  ocean.renderOrder = -1;
  root.add(ocean);

  const pondGeo = new THREE.CircleGeometry(20, 48);
  pondGeo.rotateX(-Math.PI / 2);
  const pondMat = makeWaterMaterial(0x11231e, 0x2d4c3b, 0.9);
  pondMat.uniforms.uTime.value = 2;
  const pond = new THREE.Mesh(pondGeo, pondMat);
  pond.position.set(POND.x, POND_LEVEL, POND.z);
  pond.renderOrder = -1;
  root.add(pond);

  // Foam ring along the waterline.
  const foamPositions = [];
  const FOAM_SEGMENTS = 160;
  for (let i = 0; i < FOAM_SEGMENTS; i++) {
    const a0 = (i / FOAM_SEGMENTS) * Math.PI * 2;
    const a1 = ((i + 1) / FOAM_SEGMENTS) * Math.PI * 2;
    const find = (a) => {
      let lo = 100;
      let hi = 500;
      for (let k = 0; k < 24; k++) {
        const mid = (lo + hi) / 2;
        if (heightAt(Math.cos(a) * mid, Math.sin(a) * mid) > 0.12) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    };
    const r0 = find(a0);
    const r1 = find(a1);
    const y = 0.06;
    foamPositions.push(
      Math.cos(a0) * (r0 - 2.5), y, Math.sin(a0) * (r0 - 2.5),
      Math.cos(a1) * (r1 - 2.5), y, Math.sin(a1) * (r1 - 2.5),
      Math.cos(a0) * (r0 + 1.4), y, Math.sin(a0) * (r0 + 1.4),
      Math.cos(a1) * (r1 + 1.4), y, Math.sin(a1) * (r1 + 1.4)
    );
  }
  const foamGeo = new THREE.BufferGeometry();
  foamGeo.setAttribute("position", new THREE.Float32BufferAttribute(foamPositions, 3));
  foamGeo.setIndex([]);
  const idx = [];
  for (let i = 0; i < FOAM_SEGMENTS; i++) {
    const b = i * 4;
    idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  foamGeo.setIndex(idx);
  foamGeo.computeVertexNormals();
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xc9d6cc,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const foam = new THREE.Mesh(foamGeo, foamMat);
  foam.renderOrder = 1;
  root.add(foam);

  // -------------------------------------------------------------------------
  // Sky, stars, sun/moon, clouds, birds
  // -------------------------------------------------------------------------

  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(0x50666c) },
      uHorizon: { value: new THREE.Color(0xa9b5ac) },
      uSunDir: { value: new THREE.Vector3(0, 0.7, 0.2) },
      uSunColor: { value: new THREE.Color(0xfff0d8) },
      uGlow: { value: 1 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uGlow;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.1, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(max(h, 0.0), 0.58));
        float sun = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sun, 6.0) * 0.22 * uGlow;
        col += uSunColor * pow(sun, 190.0) * 0.9 * uGlow;
        col = mix(col, uHorizon * 0.72, smoothstep(0.0, -0.12, vDir.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(950, 32, 20), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);

  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  for (let i = 0; i < 900; i++) {
    const a = rng() * Math.PI * 2;
    const y = Math.pow(rng(), 0.7);
    const rr = Math.sqrt(Math.max(0, 1 - y * y));
    starPos.push(Math.cos(a) * rr * 820, y * 820, Math.sin(a) * rr * 820);
  }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xc8d7e2,
    size: 1.5,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.renderOrder = -9;
  scene.add(stars);

  const sunSprite = glowSprite(0xffd7a3, 150, 0.65);
  const moonSprite = glowSprite(0xbcd4e2, 96, 0.55);
  scene.add(sunSprite, moonSprite);

  const cloudMat = new THREE.MeshBasicMaterial({ color: 0x5f6d6a, transparent: true, opacity: 0.5 });
  const clouds = [];
  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group();
    const parts = 2 + Math.floor(rng() * 3);
    for (let j = 0; j < parts; j++) {
      const s = sphere(
        10 + rng() * 14,
        6,
        4,
        0x5f6d6a,
        (j - parts / 2) * 16 + rng() * 6,
        rng() * 4,
        rng() * 12,
        g,
        { material: cloudMat, sx: 1.8, sy: 0.4, sz: 1.2 }
      );
      s.castShadow = false;
    }
    g.position.set((rng() - 0.5) * 1000, 110 + rng() * 60, (rng() - 0.5) * 1000);
    root.add(g);
    clouds.push(g);
  }

  const birds = [];
  for (let i = 0; i < 18; i++) {
    const b = makeBird();
    b.scale.setScalar(1.8 + rng() * 1.2);
    const angle = rng() * Math.PI * 2;
    const radius = 80 + rng() * 150;
    b.position.set(Math.cos(angle) * radius, 45 + rng() * 30, Math.sin(angle) * radius);
    root.add(b);
    birds.push({ mesh: b, angle, radius, speed: 0.04 + rng() * 0.04, flap: rng() * 6 });
  }

  // -------------------------------------------------------------------------
  // Lighting
  // -------------------------------------------------------------------------

  const hemi = new THREE.HemisphereLight(0x9fb4ae, 0x151b16, 0.8);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(0xffe4b8, 1.1);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 320;
  sunLight.shadow.camera.left = -85;
  sunLight.shadow.camera.right = 85;
  sunLight.shadow.camera.top = 85;
  sunLight.shadow.camera.bottom = -85;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const flashlight = new THREE.SpotLight(0xffe3b5, 0, 38, 0.43, 0.55, 1.3);
  flashlight.castShadow = false;
  flashlight.visible = false;
  scene.add(flashlight);
  scene.add(flashlight.target);

  // -------------------------------------------------------------------------
  // Clearings (no trails — the island is not signposted)
  // -------------------------------------------------------------------------

  const dummy = new THREE.Object3D();
  // Kept as a no-op for the scattering code: there are deliberately no paths.
  const distanceToPath = () => Infinity;

  const inClearing = (x, z, extra = 0) => {
    for (const pad of pads) {
      if (Math.hypot(x - pad.x, z - pad.z) < pad.r + extra) return true;
    }
    return false;
  };

  // -------------------------------------------------------------------------
  // Solids + collision
  // -------------------------------------------------------------------------

  const solids = [];
  function addCircleSolid(x, z, r, tag = "", y0 = null, y1 = null) {
    const s = { type: "circle", x, z, r, tag, disabled: false, y0, y1 };
    solids.push(s);
    return s;
  }
  function addBoxSolid(x, z, hw, hd, rot = 0, tag = "", y0 = null, y1 = null) {
    const s = { type: "box", x, z, hw, hd, rot, tag, disabled: false, y0, y1 };
    solids.push(s);
    return s;
  }

  function resolveCollisions(pos, radius = 0.42) {
    for (let pass = 0; pass < 2; pass++) {
      for (const s of solids) {
        if (s.disabled) continue;
        // The Deep uses only its own height-limited geometry; surface solids do
        // not exist down here, and the maze must not block the surface above it.
        if (state.underground && s.y0 == null) continue;
        if (s.y0 != null && (pos.y < s.y0 || pos.y > s.y1)) continue;
        if (s.type === "circle") {
          const dx = pos.x - s.x;
          const dz = pos.z - s.z;
          const d = Math.hypot(dx, dz);
          const min = radius + s.r;
          if (d < min && d > 0.0001) {
            pos.x = s.x + (dx / d) * min;
            pos.z = s.z + (dz / d) * min;
          }
        } else {
          const cos = Math.cos(-s.rot);
          const sin = Math.sin(-s.rot);
          const dx = pos.x - s.x;
          const dz = pos.z - s.z;
          let lx = dx * cos - dz * sin;
          let lz = dx * sin + dz * cos;
          const hw = s.hw + radius;
          const hd = s.hd + radius;
          if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
            const px = hw - Math.abs(lx);
            const pz = hd - Math.abs(lz);
            if (px < pz) lx = Math.sign(lx || 1) * hw;
            else lz = Math.sign(lz || 1) * hd;
            const c2 = Math.cos(s.rot);
            const s2 = Math.sin(s.rot);
            pos.x = s.x + lx * c2 - lz * s2;
            pos.z = s.z + lx * s2 + lz * c2;
          }
        }
      }
    }
    return pos;
  }

  // -------------------------------------------------------------------------
  // Trees and vegetation
  // -------------------------------------------------------------------------

  const treeData = [];
  const maxTrees = 1000;
  let attempts = 0;
  while (treeData.length < maxTrees && attempts < 26000) {
    attempts++;
    const x = (rng() - 0.5) * 700;
    const z = (rng() - 0.5) * 700;
    const r = Math.hypot(x, z);
    if (r > 330) continue;
    const h = heightAt(x, z);
    if (h < 2.1 || h > 31) continue;
    if (slopeAt(x, z) > 1.35) continue;
    if (inClearing(x, z, 1.5)) continue;
    if (distanceToPath(x, z) < 2.7) continue;
    if (Math.hypot(x - POND.x, z - POND.z) < 25) continue;
    if (treeData.some((t) => Math.hypot(t.x - x, t.z - z) < 3.4)) continue;
    const scale = 0.75 + rng() * 0.9;
    const tint = 0.72 + rng() * 0.35;
    const tree = {
      id: treeData.length,
      x,
      z,
      y: h,
      scale,
      rot: rng() * Math.PI * 2,
      tint,
      hp: 3,
      maxHp: 3,
      alive: true,
      solid: null,
    };
    tree.solid = addCircleSolid(x, z, 0.36 * scale, "tree");
    treeData.push(tree);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.5, 7, 6);
  const trunkMat = toonMat(0x563f2c);
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treeData.length);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;

  const coneGeo = new THREE.ConeGeometry(2.3, 3.9, 7);
  const leafMat = toonMat(0xffffff);
  const leafLayers = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.InstancedMesh(coneGeo, leafMat, treeData.length);
    m.castShadow = true;
    m.receiveShadow = false;
    leafLayers.push(m);
  }

  const layerDefs = [
    { y: 4.8, s: 1.08, shade: 0.74 },
    { y: 6.25, s: 0.84, shade: 0.9 },
    { y: 7.55, s: 0.58, shade: 1.02 },
  ];
  const tintColor = new THREE.Color();
  const baseLeaf = new THREE.Color(0x35513a);

  function writeTreeMatrices(tree, growth = 1) {
    const s = tree.scale;
    const canopy = tree.alive ? growth : 0;
    dummy.position.set(tree.x, tree.y + (3.5 * s * (tree.alive ? growth : 0.08) + 0.05), tree.z);
    dummy.rotation.set(0, tree.rot, 0);
    dummy.scale.set(s * (tree.alive ? growth : 1), s * (tree.alive ? growth : 0.09), s * (tree.alive ? growth : 1));
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(tree.id, dummy.matrix);
    for (let i = 0; i < 3; i++) {
      const ld = layerDefs[i];
      dummy.position.set(tree.x, tree.y + ld.y * s + 0.2, tree.z);
      dummy.rotation.set(0, tree.rot + i * 0.42, 0);
      dummy.scale.set(s * ld.s * canopy, s * ld.s * canopy, s * ld.s * canopy);
      dummy.updateMatrix();
      leafLayers[i].setMatrixAt(tree.id, dummy.matrix);
    }
    tintColor.copy(baseLeaf).multiplyScalar(tree.tint);
    for (let i = 0; i < 3; i++) {
      tintColor.multiplyScalar(1).lerp(baseLeaf, 0);
      const shade = new THREE.Color(baseLeaf).multiplyScalar(tree.tint * layerDefs[i].shade);
      leafLayers[i].setColorAt(tree.id, shade);
    }
  }
  for (const tree of treeData) writeTreeMatrices(tree);
  trunkMesh.instanceMatrix.needsUpdate = true;
  root.add(trunkMesh);
  for (const m of leafLayers) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    root.add(m);
  }

  // Palms along the shoreline.
  const palmData = [];
  for (let i = 0; i < 110; i++) {
    const a = rng() * Math.PI * 2;
    let lo = 100;
    let hi = 500;
    for (let k = 0; k < 26; k++) {
      const mid = (lo + hi) / 2;
      if (heightAt(Math.cos(a) * mid, Math.sin(a) * mid) > 0.15) lo = mid;
      else hi = mid;
    }
    const rr = lo - 10 - rng() * 38;
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr;
    const h = heightAt(x, z);
    if (h < 0.35 || h > 3.4) continue;
    if (inClearing(x, z, 2.5)) continue;
    if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 18) continue;
    if (distanceToPath(x, z) < 2.2) continue;
    palmData.push({ x, z, y: h, rot: rng() * Math.PI * 2, lean: (rng() - 0.5) * 0.4, scale: 0.8 + rng() * 0.5 });
  }

  const palmTrunkMat = toonMat(0x5b4630);
  const palmLeafMat = toonMat(0x2c4630, { side: THREE.DoubleSide });
  for (const p of palmData) {
    const g = new THREE.Group();
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.rot;
    let px = 0;
    let py = 0;
    let pz = 0;
    for (let i = 0; i < 4; i++) {
      const seg = cyl(0.16, 0.22, 1.45, 6, 0x5b4630, px, py + 0.7, pz, g, {
        material: palmTrunkMat,
        rotZ: p.lean * (i + 1) * 0.28,
        shadow: true,
      });
      px += Math.sin(p.lean * (i + 1) * 0.28) * 0.7;
      py += 1.35;
      seg.rotation.z = p.lean * (i + 1) * 0.28;
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const holder = new THREE.Group();
      holder.position.set(px, py + 0.05, pz);
      holder.rotation.y = a;
      holder.rotation.z = -0.18 - (i % 2) * 0.1;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.9, 4), palmLeafMat);
      frond.rotation.z = -Math.PI / 2;
      frond.position.x = 1.45;
      holder.add(frond);
      g.add(holder);
    }
    for (let i = 0; i < 3; i++) {
      sphere(0.1, 5, 4, 0x4a3a24, px + (i - 1) * 0.16, py - 0.08, pz + 0.08, g);
    }
    g.scale.setScalar(p.scale);
    root.add(g);
    p.mesh = g;
    addCircleSolid(p.x, p.z, 0.3 * p.scale, "palm");
  }

  // Small rocks and boulders.
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = toonMat(0xffffff);
  const rockCount = 280;
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;
  let rockIndex = 0;
  for (let i = 0; i < 1500 && rockIndex < rockCount; i++) {
    const x = (rng() - 0.5) * 650;
    const z = (rng() - 0.5) * 650;
    const h = heightAt(x, z);
    if (h < 0.4 || h > 38) continue;
    if (inClearing(x, z, -2)) continue;
    if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 18) continue;
    if (distanceToPath(x, z) < 2.8) continue;
    const s = 0.35 + rng() * 1.7;
    dummy.position.set(x, h + s * 0.25, z);
    dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    dummy.scale.set(s * (0.8 + rng() * 0.6), s * (0.55 + rng() * 0.5), s * (0.8 + rng() * 0.6));
    dummy.updateMatrix();
    rockMesh.setMatrixAt(rockIndex, dummy.matrix);
    rockMesh.setColorAt(rockIndex, new THREE.Color(0x4e554d).multiplyScalar(0.8 + rng() * 0.35));
    if (s > 0.8) addCircleSolid(x, z, s * 0.65, "rock");
    rockIndex++;
  }
  rockMesh.count = rockIndex;
  rockMesh.instanceMatrix.needsUpdate = true;
  if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
  root.add(rockMesh);

  // Grass tufts and wildflowers.
  const bladeGeo = new THREE.ConeGeometry(0.09, 0.62, 3);
  const bladeMat = toonMat(0xffffff);
  const bladeCount = 3400;
  const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
  let bladeIndex = 0;
  for (let i = 0; i < 16000 && bladeIndex < bladeCount; i++) {
    const x = (rng() - 0.5) * 650;
    const z = (rng() - 0.5) * 650;
    const h = heightAt(x, z);
    if (h < 2.2 || h > 31) continue;
    if (slopeAt(x, z) > 1.1) continue;
    const s = 0.5 + rng() * 1.1;
    dummy.position.set(x, h + 0.2, z);
    dummy.rotation.set(0, rng() * 6.28, 0);
    dummy.scale.set(s, s * (0.7 + rng() * 0.8), s);
    dummy.updateMatrix();
    blades.setMatrixAt(bladeIndex, dummy.matrix);
    blades.setColorAt(bladeIndex, new THREE.Color(0x3b5133).multiplyScalar(0.7 + rng() * 0.5));
    bladeIndex++;
  }
  blades.count = bladeIndex;
  blades.instanceMatrix.needsUpdate = true;
  if (blades.instanceColor) blades.instanceColor.needsUpdate = true;
  root.add(blades);

  const flowerGeo = new THREE.SphereGeometry(0.05, 4, 4);
  const flowerMat = toonMat(0xd8c68a);
  const flowerCount = 420;
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  let fi = 0;
  for (let i = 0; i < 4000 && fi < flowerCount; i++) {
    const x = (rng() - 0.5) * 600;
    const z = (rng() - 0.5) * 600;
    const h = heightAt(x, z);
    if (h < 2.4 || h > 28) continue;
    dummy.position.set(x, h + 0.45, z);
    dummy.scale.setScalar(0.8 + rng() * 1.2);
    dummy.updateMatrix();
    flowers.setMatrixAt(fi++, dummy.matrix);
  }
  flowers.count = fi;
  flowers.instanceMatrix.needsUpdate = true;
  root.add(flowers);

  // -------------------------------------------------------------------------
  // Interactables, resource nodes, animals
  // -------------------------------------------------------------------------

  const interactables = [];
  const nodes = [];
  const animals = [];
  const campfires = [];
  const partPickups = [];

  const nodeGeo = {
    stick: new THREE.CylinderGeometry(0.035, 0.045, 1.1, 5),
    stone: new THREE.DodecahedronGeometry(0.15, 0),
    leaf: new THREE.ConeGeometry(0.16, 0.85, 4),
    berry: new THREE.SphereGeometry(0.055, 5, 4),
    scrap: new THREE.BoxGeometry(0.42, 0.1, 0.26),
  };
  const nodeMats = {
    stick: toonMat(0x5a4026),
    stone: toonMat(0x555b54),
    fiber: toonMat(0x56663c),
    berryBush: toonMat(0x2e4630),
    berry: toonMat(0x8f3026),
    scrap: toonMat(0x5b6058),
    mushroom: toonMat(0x8b7050),
  };

  function buildNodeMesh(type) {
    const g = new THREE.Group();
    if (type === "sticks") {
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(nodeGeo.stick, nodeMats.stick);
        m.position.set((i - 1) * 0.16, 0.1 + i * 0.03, (i % 2) * 0.1);
        m.rotation.set(Math.PI / 2 + (i - 1) * 0.13, i * 0.7, 0);
        g.add(m);
      }
    } else if (type === "stones") {
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(nodeGeo.stone, nodeMats.stone);
        m.position.set((i - 1) * 0.17, 0.09 + i * 0.02, (i % 2) * 0.12);
        m.rotation.set(i * 1.2, i * 0.9, i * 0.4);
        g.add(m);
      }
    } else if (type === "fiber") {
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(nodeGeo.leaf, nodeMats.fiber);
        m.position.set((i - 1.5) * 0.11, 0.35, (i % 2) * 0.1);
        m.rotation.set((i - 1.5) * 0.12, i * 0.8, 0.08);
        g.add(m);
      }
    } else if (type === "berries") {
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.36, 7, 5), nodeMats.berryBush);
      bush.scale.set(1.15, 0.7, 1);
      bush.position.y = 0.32;
      g.add(bush);
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(nodeGeo.berry, nodeMats.berry);
        b.position.set(Math.cos(i * 1.7) * 0.28, 0.42 + (i % 2) * 0.11, Math.sin(i * 1.7) * 0.24);
        g.add(b);
      }
    } else if (type === "scrap") {
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(nodeGeo.scrap, nodeMats.scrap);
        m.position.set((i - 1) * 0.22, 0.06 + i * 0.07, (i % 2) * 0.16);
        m.rotation.set(i * 0.4, i * 1.1, i * 0.2);
        g.add(m);
      }
    }
    return g;
  }

  const NODE_DEFS = {
    sticks: { item: "wood", label: "Gather driftwood", amount: [1, 2], respawn: 150, radius: 2.6 },
    stones: { item: "stone", label: "Gather stones", amount: [1, 2], respawn: 170, radius: 2.6 },
    fiber: { item: "fiber", label: "Cut dry grass", amount: [1, 2], respawn: 130, radius: 2.6 },
    berries: { item: "berries", label: "Pick berries", amount: [2, 3], respawn: 150, radius: 2.8 },
    scrap: { item: "scrap", label: "Salvage scrap", amount: [2, 4], respawn: 260, radius: 2.8 },
  };

  function addNode(type, x, z, opts = {}) {
    const def = NODE_DEFS[type];
    const y = opts.y ?? heightAt(x, z);
    const mesh = buildNodeMesh(type);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rng() * 6.28;
    root.add(mesh);
    const node = {
      type,
      x,
      y,
      z,
      mesh,
      amount: opts.amount ?? Math.floor(def.amount[0] + rng() * (def.amount[1] - def.amount[0] + 1)),
      item: opts.item ?? def.item,
      label: opts.label ?? def.label,
      active: true,
      respawnAt: 0,
      respawn: opts.respawn ?? def.respawn,
    };
    nodes.push(node);
    interactables.push({
      kind: "node",
      label: node.label,
      pos: new THREE.Vector3(x, y, z),
      radius: opts.radius ?? Math.max(3.0, def.radius),
      node,
      active: true,
    });
    // A low glint makes small ground items readable in the dark.
    const glint = glowSprite(0xd7a864, 0.9, 0);
    glint.position.set(0, 0.35, 0);
    mesh.add(glint);
    node.glint = glint;
    return node;
  }

  // A little wild growth around the bunker, then a much wider scatter.
  const homeCluster = [
    ["sticks", -22, 15], ["sticks", 24, 12], ["sticks", -17, -20], ["sticks", 30, -8],
    ["stones", -25, 9], ["stones", 20, 18], ["stones", -12, -26], ["stones", 27, 4],
    ["fiber", -20, 22], ["fiber", 16, 22], ["fiber", -30, -6], ["fiber", 22, -16],
    ["berries", -14, 28], ["berries", 28, 22], ["berries", -28, -16], ["berries", 14, -28],
  ];
  for (const [type, dx, dz] of homeCluster) addNode(type, SPAWN.x + dx, SPAWN.z + dz);

  const scatterTypes = [
    { type: "sticks", count: 90, minH: 0.6, maxH: 32 },
    { type: "stones", count: 70, minH: 0.6, maxH: 36 },
    { type: "fiber", count: 90, minH: 1.8, maxH: 30 },
    { type: "berries", count: 65, minH: 1.8, maxH: 30 },
    { type: "scrap", count: 28, minH: 0.6, maxH: 30 },
  ];
  for (const spec of scatterTypes) {
    let placed = 0;
    let guard = 0;
    while (placed < spec.count && guard < 30000) {
      guard++;
      const x = (rng() - 0.5) * 620;
      const z = (rng() - 0.5) * 620;
      const h = heightAt(x, z);
      if (h < spec.minH || h > spec.maxH) continue;
      if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 34) continue;
      if (inClearing(x, z, -3)) continue;
      if (Math.hypot(x - POND.x, z - POND.z) < 26) continue;
      if (slopeAt(x, z) > 1.2) continue;
      addNode(spec.type, x, z);
      placed++;
    }
  }

  // -------------------------------------------------------------------------
  // Landmarks
  // -------------------------------------------------------------------------

  const landmarkGroups = {};

  function landmarkRoot(id) {
    const d = landmarks[id];
    const g = new THREE.Group();
    const y = d.y ?? heightAt(d.x, d.z);
    g.position.set(d.x, y, d.z);
    landmarkGroups[id] = g;
    root.add(g);
    return g;
  }

  function makeTent(parent, x, z, rot, color = 0x2e3a32) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    const canvas = toonMat(color, { side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const panel = plane(3.2, 2.5, color, 0, 1.05, side * 0.68, g, {
        material: canvas,
        rotX: side * -1.03,
      });
      panel.receiveShadow = true;
    }
    box(0.08, 0.08, 2.6, 0x3c2d20, 0, 2.18, 0, g);
    for (const side of [-1, 1]) {
      cyl(0.04, 0.04, 2.4, 5, 0x473322, side * 1.55, 1.1, 0, g, { rotZ: side * 0.17 });
    }
    box(1.9, 0.03, 2.0, 0x252c27, 0, 0.13, 0, g);
    parent.add(g);
    return g;
  }

  function makeCrate(parent, x, y, z, s = 1, rot = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rot;
    box(0.8 * s, 0.7 * s, 0.8 * s, 0x5a432b, 0, 0.35 * s, 0, g, { shadow: true });
    box(0.84 * s, 0.08 * s, 0.84 * s, 0x33261a, 0, 0.68 * s, 0, g);
    box(0.06 * s, 0.72 * s, 0.06 * s, 0x2c2118, 0.38 * s, 0.36 * s, 0.38 * s, g);
    parent.add(g);
    return g;
  }

  function makeBarrel(parent, x, y, z, s = 1) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    cyl(0.3 * s, 0.34 * s, 0.85 * s, 8, 0x4b3826, 0, 0.42 * s, 0, g, { shadow: true });
    cyl(0.36 * s, 0.36 * s, 0.06 * s, 8, 0x2b2720, 0, 0.16 * s, 0, g);
    cyl(0.36 * s, 0.36 * s, 0.06 * s, 8, 0x2b2720, 0, 0.7 * s, 0, g);
    parent.add(g);
    return g;
  }

  // Shared campfire builder.
  function makeFireMesh(parent, x, y, z, scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17 * scale, 0), nodeMats.stone);
      s.position.set(Math.cos(a) * 0.58 * scale, 0.08 * scale, Math.sin(a) * 0.58 * scale);
      s.rotation.set(a, a * 0.7, 0);
      g.add(s);
    }
    for (let i = 0; i < 3; i++) {
      const log = cyl(0.07 * scale, 0.09 * scale, 0.9 * scale, 6, 0x3a2719, 0, 0.16 * scale, 0, g);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i / 3) * Math.PI;
    }
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const flames = [];
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry((0.24 - i * 0.05) * scale, (0.8 - i * 0.12) * scale, 5), i === 1 ? flameCoreMat : flameMat);
      f.position.y = 0.55 * scale + i * 0.08 * scale;
      g.add(f);
      flames.push(f);
    }
    const glow = glowSprite(0xff8a3a, 3.2 * scale, 0.45);
    glow.position.y = 0.65 * scale;
    g.add(glow);
    const light = new THREE.PointLight(0xff8a48, 16 * scale, 18 * scale, 1.55);
    light.position.y = 0.8 * scale;
    g.add(light);
    parent.add(g);
    return { group: g, flames, light, glow };
  }

  function createCampfire(x, z, opts = {}) {
    const y = heightAt(x, z);
    const rootFire = new THREE.Group();
    rootFire.position.set(0, 0, 0);
    root.add(rootFire);
    const scale = opts.scale ?? 1;
    const fx = makeFireMesh(rootFire, x, y, z, scale);
    const fire = {
      x,
      z,
      y,
      group: fx.group,
      flames: fx.flames,
      light: fx.light,
      glow: fx.glow,
      scale,
      permanent: !!opts.permanent,
      fuel: opts.permanent ? Infinity : (opts.fuel ?? 240),
      maxFuel: opts.fuel ?? 240,
      lit: true,
      safeRadius: opts.safeRadius ?? 6.5 * scale,
      interactable: null,
    };
    const interaction = {
      kind: "campfire",
      label: "Use the fire",
      pos: new THREE.Vector3(x, y, z),
      radius: 3.2,
      fire,
      active: true,
    };
    fire.interactable = interaction;
    interactables.push(interaction);
    campfires.push(fire);
    return fire;
  }

  const bunkerInfo = {
    x: landmarks.camp.x,
    z: landmarks.camp.z,
    y: landmarks.camp.y,
    floorY: landmarks.camp.y + 0.12,
    spawn: new THREE.Vector3(landmarks.camp.x, landmarks.camp.y + 0.2, landmarks.camp.z + 7),
    doorOutside: new THREE.Vector3(landmarks.camp.x, landmarks.camp.y + 0.2, landmarks.camp.z + 21),
    doorPos: new THREE.Vector3(landmarks.camp.x + 4.2, landmarks.camp.y + 1.1, landmarks.camp.z + 9.1),
    ventPos: new THREE.Vector3(landmarks.camp.x, landmarks.camp.y + 1.5, landmarks.camp.z - 8.7),
    ventOutside: new THREE.Vector3(landmarks.camp.x, landmarks.camp.y + 1.2, landmarks.camp.z - 11.0),
    hatchPos: new THREE.Vector3(landmarks.camp.x + 4.2, landmarks.camp.y + 0.9, landmarks.camp.z + 22.6),
    workbenchPos: new THREE.Vector3(landmarks.camp.x + 6.8, landmarks.camp.y + 1.1, landmarks.camp.z - 1.1),
    supplyPos: new THREE.Vector3(landmarks.camp.x - 9.8, landmarks.camp.y + 1.0, landmarks.camp.z + 6.8),
    bounds: {
      minX: landmarks.camp.x - 13,
      maxX: landmarks.camp.x + 13,
      minZ: landmarks.camp.z - 10.5,
      maxZ: landmarks.camp.z + 19.5,
    },
    interiorBounds: {
      minX: landmarks.camp.x - 12.7,
      maxX: landmarks.camp.x + 12.7,
      minZ: landmarks.camp.z - 9.7,
      maxZ: landmarks.camp.z + 9.7,
    },
    residentSpots: [],
    workbenchLight: null,
    lights: [],
  };

  function isInsideBunker(x, z) {
    return (
      x > bunkerInfo.interiorBounds.minX &&
      x < bunkerInfo.interiorBounds.maxX &&
      z > bunkerInfo.interiorBounds.minZ &&
      z < bunkerInfo.bounds.maxZ
    );
  }

  function buildCommunityBunker() {
    const d = landmarks.camp;
    const g = landmarkRoot("camp");
    const concrete = toonMat(0x5b6158);
    const concreteDark = toonMat(0x3f443d);
    const steel = toonMat(0x3d4642);
    const steelDark = toonMat(0x252c29);
    const floorMat = toonMat(0x3a3f39);
    const warmLight = 0xffe3c8;

    // Floor and shell.
    box(27.4, 0.12, 21.4, 0x343833, 0, 0.03, 0, g, { material: floorMat, shadow: true });
    box(6.2, 0.12, 9.4, 0x343833, 0, 0.03, 14.3, g, { material: floorMat, shadow: true });

    const wallHeight = 4.7;
    function wall(lx, lz, w, dep, h = wallHeight) {
      box(w, h, dep, 0x555a51, lx, h / 2, lz, g, { material: concrete, shadow: true });
      addBoxSolid(d.x + lx, d.z + lz, w / 2, dep / 2, 0, "bunkerWall");
    }
    wall(0, -10.6, 27.4, 0.7);
    wall(-13.6, 0, 0.7, 22.0);
    wall(13.6, 0, 0.7, 22.0);
    wall(-8.25, 10.6, 10.9, 0.7);
    wall(8.25, 10.6, 10.9, 0.7);
    wall(-3.0, 14.9, 0.55, 9.4, 4.3);
    wall(3.0, 14.9, 0.55, 9.4, 4.3);

    // Roof and corridor canopy.
    box(28.0, 0.55, 22.0, 0x3f443d, 0, 4.95, 0, g, { material: concreteDark, shadow: true });
    box(6.6, 0.45, 9.8, 0x3f443d, 0, 4.5, 14.9, g, { material: concreteDark, shadow: true });
    // Roof pipes.
    for (let i = 0; i < 5; i++) {
      cyl(0.09, 0.09, 24.5, 5, 0x363c37, 0, 4.6, -7 + i * 3.4, g, { rotZ: Math.PI / 2, material: steelDark });
    }
    // Support columns and beams.
    for (const [lx, lz] of [[-6.2, -4.8], [6.2, -4.8], [-6.2, 4.2], [6.2, 4.2]]) {
      box(0.55, 4.7, 0.55, 0x454b45, lx, 2.35, lz, g, { material: steel, shadow: true });
      addBoxSolid(d.x + lx, d.z + lz, 0.32, 0.32, 0, "bunkerColumn");
    }
    box(25.8, 0.25, 0.3, 0x454b45, 0, 4.35, -4.8, g, { material: steel });
    box(25.8, 0.25, 0.3, 0x454b45, 0, 4.35, 4.2, g, { material: steel });

    // Outer blast door: a real opening with a heavy lintel, plus blast panels
    // retracted into the side walls.
    box(1.35, 5.0, 0.9, 0x3f443d, -3.75, 2.5, 19.4, g, { material: concreteDark, shadow: true });
    box(1.35, 5.0, 0.9, 0x3f443d, 3.75, 2.5, 19.4, g, { material: concreteDark, shadow: true });
    box(8.8, 1.0, 0.9, 0x3f443d, 0, 4.66, 19.4, g, { material: concreteDark, shadow: true });
    addBoxSolid(d.x - 3.75, d.z + 19.4, 0.68, 0.45, 0, "doorPillar");
    addBoxSolid(d.x + 3.75, d.z + 19.4, 0.68, 0.45, 0, "doorPillar");
    // Real sliding blast panels: retracted into the side walls by day, sealed
    // across the opening at night.
    function blastPanel(side) {
      const group = new THREE.Group();
      group.position.set(side * 5.15, 0, 19.82);
      box(3.05, 4.15, 0.2, 0x4a534c, 0, 2.12, 0, group, { material: steel, shadow: true });
      // Bracing and hazard bands on both faces: the player sees the inside,
      // the island sees the outside.
      for (const face of [1, -1]) {
        for (let i = 0; i < 2; i++) {
          box(2.9, 0.14, 0.05, 0xb8863b, 0, 1.15 + i * 1.85, face * 0.12, group, { material: basic(0xb8863b) });
          const brace = box(2.75, 0.13, 0.07, 0x5d665e, 0, 2.08, face * 0.12, group, { material: steel });
          brace.rotation.z = (i ? 1 : -1) * 0.44;
        }
        box(0.12, 1.3, 0.24, 0x262c29, side * 0.95, 2.1, face * 0.16, group, { material: steelDark });
      }
      g.add(group);
      return group;
    }
    bunkerInfo.doorPanels = {
      left: blastPanel(-1),
      right: blastPanel(1),
      closed: false,
      breached: false,
    };
    bunkerInfo.doorSolid = addBoxSolid(d.x, d.z + 19.4, 3.1, 0.36, 0, "bunkerDoor");
    bunkerInfo.doorSolid.disabled = true;
    const doorLampMat = new THREE.MeshBasicMaterial({ color: 0x6da36a });
    sphere(0.1, 6, 5, 0x6da36a, 0, 4.05, 19.35, g, { material: doorLampMat });
    bunkerInfo.doorLampMat = doorLampMat;
    const doorLampGlow = glowSprite(0x6da36a, 1.4, 0.4);
    doorLampGlow.position.set(0, 4.05, 19.3);
    g.add(doorLampGlow);
    bunkerInfo.doorLampGlow = doorLampGlow;
    // A five-segment integrity gauge on each face of the door frame.
    bunkerInfo.doorGauge = [];
    bunkerInfo.doorGaugeOutside = [];
    for (const [gauge, zFace] of [[bunkerInfo.doorGauge, 18.86], [bunkerInfo.doorGaugeOutside, 19.96]]) {
      for (let i = 0; i < 5; i++) {
        const material = new THREE.MeshBasicMaterial({ color: 0x6da36a, fog: false });
        const lamp = sphere(0.075, 6, 5, 0x6da36a, -1.15 + i * 0.575, 4.78, zFace, g, { material });
        gauge.push(lamp);
      }
    }
    bunkerInfo.doorHealth = 1;
    bunkerInfo.doorWarning = false;
    // Eyes in the gap when the door finally gives way.
    const breachEyes = new THREE.Group();
    breachEyes.position.set(0, 2.25, 19.5);
    for (const side of [-1, 1]) {
      sphere(0.055, 6, 4, 0xff5a2a, side * 0.18, 0, 0, breachEyes, { material: basic(0xff5a2a, { fog: false }) });
    }
    const breachGlow = glowSprite(0xff4a1c, 1.1, 0.75);
    breachGlow.position.set(0, 2.25, 19.58);
    g.add(breachGlow);
    breachGlow.visible = false;
    g.add(breachEyes);
    breachEyes.visible = false;
    bunkerInfo.breachEyes = breachEyes;
    bunkerInfo.breachGlow = breachGlow;
    // Door console, hazard chevrons on the lintel, and a small icon sign.
    box(1.0, 1.3, 0.35, 0x3c423d, 4.2, 1.3, 9.1, g, { material: steelDark, shadow: true });
    box(0.7, 0.8, 0.06, 0x161e1b, 4.2, 1.35, 9.29, g, { material: basic(0x111917) });
    for (let i = 0; i < 8; i++) {
      box(0.55, 0.09, 0.04, 0xb8863b, -3.6 + i * 1.03, 4.35, 19.87, g, { material: basic(0xb8863b), rotZ: -0.45 });
    }
    box(2.4, 0.65, 0.18, 0x333a35, 0, 5.55, 19.6, g, { material: steel });
    sphere(0.22, 6, 5, 0xd6a14a, 0, 5.55, 19.7, g, { material: basic(0xd6a14a) });

    // Exterior mass and lamps.
    for (const side of [-1, 1]) {
      box(7.5, 1.2, 4.2, 0x4a5049, side * 10.5, 0.6, 12.5, g, { material: concreteDark, shadow: true });
      box(3.2, 0.9, 2.2, 0x4a5049, side * 5.9, 0.45, 17.3, g, { material: concreteDark, shadow: true });
    }
    const floodGlow = glowSprite(0xffb45e, 5.5, 0.55);
    floodGlow.position.set(0, 5.6, 20.3);
    g.add(floodGlow);
    const flood = new THREE.PointLight(warmLight, 26, 55, 1.5);
    flood.position.set(0, 5.3, 20.0);
    g.add(flood);
    cyl(0.07, 0.1, 5.5, 5, 0x343a36, 4.8, 2.75, 20.0, g);
    box(0.85, 0.3, 0.5, 0x2c332f, 4.8, 5.55, 20.1, g, { material: steelDark });
    // Antenna mast.
    cyl(0.06, 0.08, 9, 5, 0x343a36, -6.5, 4.5, 13.5, g);
    for (let i = 0; i < 4; i++) {
      const bar = box(1.4 - i * 0.2, 0.06, 0.06, 0x2e3531, -6.5, 3.2 + i * 1.2, 13.5, g, { material: steelDark });
      bar.rotation.y = i * 0.35;
    }
    const antennaGlow = glowSprite(0xd23b2a, 0.85, 0.65);
    antennaGlow.position.set(-6.5, 9.1, 13.5);
    g.add(antennaGlow);

    // Interior lights and lamps.
    function ceilingLight(lx, lz, intensity = 24) {
      box(1.4, 0.12, 0.22, 0xd6b16a, lx, 4.55, lz, g, { material: basic(0xd6b16a) });
      const light = new THREE.PointLight(warmLight, intensity, 32, 1.4);
      light.position.set(lx, 4.2, lz);
      g.add(light);
      bunkerInfo.lights.push({ light, base: intensity });
      const glow = glowSprite(warmLight, 2.0, 0.24);
      glow.position.set(lx, 4.45, lz);
      g.add(glow);
    }
    ceilingLight(-5, 3.5, 24);
    ceilingLight(5, 3.5, 22);
    ceilingLight(0, -4.5, 24);
    ceilingLight(0, 8.0, 20);
    // A breath of daylight spilling down the entry corridor.
    const entryLight = new THREE.PointLight(0x9fb6cc, 5, 11, 1.6);
    entryLight.position.set(0, 3.2, 9.4);
    g.add(entryLight);
    bunkerInfo.lights.push({ light: entryLight, base: 5 });
    // Corridor lamp, so the sealed door is readable at night.
    box(1.2, 0.1, 0.18, 0xd6b16a, 0, 4.2, 15.0, g, { material: basic(0xd6b16a) });
    const corridorLight = new THREE.PointLight(warmLight, 9, 14, 1.5);
    corridorLight.position.set(0, 3.9, 15.0);
    g.add(corridorLight);
    bunkerInfo.lights.push({ light: corridorLight, base: 9 });
    const corridorGlow = glowSprite(warmLight, 1.6, 0.22);
    corridorGlow.position.set(0, 4.1, 15.0);
    g.add(corridorGlow);
    bunkerInfo.workbenchLight = new THREE.PointLight(warmLight, 11, 12, 1.45);
    bunkerInfo.workbenchLight.position.set(7.2, 2.1, -2.5);
    g.add(bunkerInfo.workbenchLight);
    bunkerInfo.lights.push({ light: bunkerInfo.workbenchLight, base: 11 });

    // Market counter / Vera, close enough to see from the entry.
    box(0.55, 1.08, 5.6, 0x5a432b, -6.0, 0.54, 0.4, g, { material: steel, shadow: true });
    box(0.7, 0.08, 5.9, 0x3b2c1f, -6.0, 1.12, 0.4, g);
    for (let i = 0; i < 4; i++) makeCrate(g, -7.2, 0, -5.9 + i * 1.5, 0.55, i * 0.2);
    const lantern = glowSprite(0xffb766, 1.7, 0.45);
    lantern.position.set(-5.8, 2.7, 2.2);
    g.add(lantern);
    addBoxSolid(d.x - 6.0, d.z + 0.4, 0.32, 2.9, 0, "veraCounter");

    const vera = makeVera();
    const vx = d.x - 7.2;
    const vz = d.z + 0.2;
    vera.position.set(vx, bunkerInfo.floorY, vz);
    vera.rotation.y = Math.PI / 2;
    vera.scale.setScalar(0.98);
    vera.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    root.add(vera);
    interactables.push({
      kind: "vera",
      label: "Trade with Vera",
      pos: new THREE.Vector3(d.x - 4.9, bunkerInfo.floorY + 0.8, d.z + 0.4),
      radius: 3.0,
      npc: vera,
      active: true,
    });
    landmarkGroups.veraPos = { x: vx, z: vz };
    // Shelving and a painted sign behind the stall.
    plane(3.2, 0.8, 0xffffff, -13.22, 3.15, 0.4, g, {
      material: new THREE.MeshBasicMaterial({ map: signTexture("MARKET", "SCRAP FOR SUPPLIES") }),
      rotY: Math.PI / 2,
    });
    for (let i = 0; i < 3; i++) {
      box(0.7, 0.08, 4.6, 0x4a3a2a, -13.0, 1.1 + i * 0.85, 0.2, g, { material: steel });
      for (let j = 0; j < 6; j++) {
        box(0.32, 0.32, 0.32, j % 2 ? 0x5d5946 : 0x4a5347, -12.98, 1.32 + i * 0.85, -1.6 + j * 0.62, g, { shadow: true });
      }
    }

    // Central table and Tokar.
    box(2.8, 0.16, 1.4, 0x5a432b, 0, 1.0, 0, g, { material: steel, shadow: true });
    for (const [x, z] of [[-1.3, -0.5], [1.3, -0.5], [-1.3, 0.5], [1.3, 0.5]]) {
      cyl(0.07, 0.08, 1.0, 5, 0x3b2c1f, x, 0.5, z, g);
    }
    const tokar = makeTokar();
    const tx = d.x + 2.4;
    const tz = d.z + 0.8;
    tokar.position.set(tx, bunkerInfo.floorY, tz);
    tokar.rotation.y = 0;
    tokar.scale.setScalar(1.02);
    tokar.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    root.add(tokar);
    addCircleSolid(tx, tz, 0.35, "tokar");
    interactables.push({
      kind: "tokar",
      label: "Talk to Tokar",
      pos: new THREE.Vector3(tx, bunkerInfo.floorY + 0.8, tz),
      radius: 3.0,
      npc: tokar,
      active: true,
    });
    landmarkGroups.tokarPos = { x: tx, z: tz, y: bunkerInfo.floorY };

    // Workshop / mechanic.
    box(4.2, 0.14, 1.5, 0x454b45, 7.2, 1.02, -2.5, g, { material: steel, shadow: true });
    for (const [x, z] of [[5.4, -3.1], [9.0, -3.1], [5.4, -1.9], [9.0, -1.9]]) {
      cyl(0.07, 0.08, 1.0, 5, 0x2c332f, x, 0.5, z, g);
    }
    box(0.7, 0.35, 0.5, 0x2c332f, 5.8, 1.28, -2.4, g, { material: steelDark });
    box(0.35, 0.18, 0.5, 0x6a6f64, 8.3, 1.25, -2.4, g, { material: steel });
    addBoxSolid(d.x + 7.2, d.z - 2.5, 2.1, 0.8, 0, "workbench");
    const mechanic = makeHumanoid({ coat: 0x3d4b43, pants: 0x202722, hair: 0x2a2119 });
    mechanic.position.set(d.x + 7.8, bunkerInfo.floorY, d.z - 4.3);
    mechanic.rotation.y = 0;
    mechanic.scale.setScalar(0.98);
    mechanic.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    root.add(mechanic);
    addCircleSolid(d.x + 7.8, d.z - 4.3, 0.28, "mechanic");
    const workbenchInteraction = {
      kind: "workbench",
      label: "Use the bunker workbench",
      pos: new THREE.Vector3(d.x + 7.2, bunkerInfo.floorY + 1.0, d.z - 1.4),
      radius: 3.0,
      active: true,
    };
    interactables.push(workbenchInteraction);
    bunkerInfo.workbenchInteraction = workbenchInteraction;
    plane(3.0, 0.75, 0xffffff, 13.22, 3.15, -2.5, g, {
      material: new THREE.MeshBasicMaterial({ map: signTexture("WORKSHOP", "REPAIRS · PARTS · FUEL") }),
      rotY: -Math.PI / 2,
    });
    box(2.2, 1.4, 0.08, 0x37403a, 13.0, 2.15, -5.4, g, { material: steelDark, rotY: -Math.PI / 2 });
    for (let i = 0; i < 4; i++) {
      box(0.06, 0.45 + (i % 2) * 0.2, 0.06, 0x7b8072, 12.94, 2.1, -6.1 + i * 0.45, g, { material: steel, rotZ: 0.2 - (i % 2) * 0.4 });
    }

    // Bunks along the north wall.
    for (const bx of [-10, -6, 6, 10]) {
      box(3.2, 0.45, 1.25, 0x3f3a2e, bx, 0.25, -8.6, g, { material: steelDark, shadow: true });
      box(2.9, 0.18, 1.0, 0x6a624d, bx, 0.55, -8.6, g, { material: toonMat(0x6a624d) });
      box(2.5, 0.16, 0.5, 0x8a8169, bx, 0.68, -8.9, g);
      addBoxSolid(d.x + bx, d.z - 8.6, 1.7, 0.7, 0, "bunk");
    }
    const medic = makeHumanoid({ coat: 0x51635b, pants: 0x242a25, hair: 0x3a2c21 });
    medic.position.set(d.x - 4.8, bunkerInfo.floorY, d.z - 6.7);
    medic.rotation.y = 0;
    medic.scale.setScalar(0.97);
    medic.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    root.add(medic);
    addCircleSolid(d.x - 4.8, d.z - 6.7, 0.28, "medic");
    interactables.push({
      kind: "medic",
      label: "Ask the medic for treatment",
      pos: new THREE.Vector3(d.x - 4.8, bunkerInfo.floorY + 0.8, d.z - 6.7),
      radius: 2.8,
      npc: medic,
      active: true,
    });
    plane(2.0, 0.6, 0xffffff, -4.8, 3.0, -10.22, g, {
      material: new THREE.MeshBasicMaterial({ map: signTexture("CLINIC") }),
    });

    // Stove and warm light.
    box(1.2, 0.8, 1.0, 0x343a35, -4.6, 0.45, 4.2, g, { material: steelDark, shadow: true });
    box(0.7, 0.15, 0.6, 0x8c4c2b, -4.6, 0.88, 4.2, g, { material: basic(0x8c4c2b) });
    const stoveGlow = glowSprite(0xff8a3a, 1.7, 0.35);
    stoveGlow.position.set(-4.6, 1.2, 4.2);
    g.add(stoveGlow);
    const stoveLight = new THREE.PointLight(0xff8a48, 9, 12, 1.55);
    stoveLight.position.set(-4.6, 1.3, 4.2);
    g.add(stoveLight);
    addBoxSolid(d.x - 4.6, d.z + 4.2, 0.7, 0.55, 0, "stove");

    // Vent on the north wall.
    box(2.2, 2.0, 0.3, 0x303630, 0, 2.4, -10.2, g, { material: steelDark, shadow: true });
    for (let i = 0; i < 6; i++) {
      box(1.8, 0.08, 0.05, 0x596057, 0, 1.6 + i * 0.28, -10.02, g, { material: steel });
    }
    bunkerInfo.ventBlades = [];
    for (let i = 0; i < 4; i++) {
      const blade = box(0.9, 0.08, 0.05, 0x4a5149, 0, 2.35, -9.98, g, { material: steel });
      blade.rotation.z = (i / 4) * Math.PI;
      blade.userData.baseZ = blade.rotation.z;
      bunkerInfo.ventBlades.push(blade);
    }
    bunkerInfo.ventJolt = 0;
    plane(2.4, 1.2, 0xffffff, 0, 4.02, -10.22, g, {
      material: new THREE.MeshBasicMaterial({ map: signTexture("SHELTER 7", "HOLD THE LINE") }),
    });
    interactables.push({
      kind: "airvent",
      label: "Inspect the air vent",
      pos: new THREE.Vector3(d.x, bunkerInfo.floorY + 1.1, d.z - 9.2),
      radius: 3.2,
      active: true,
    });

    // Supply larder, generator, and caches.
    for (let i = 0; i < 3; i++) makeCrate(g, -10.6, 0, 6.0 + i * 0.9, 0.8, i * 0.25);
    makeBarrel(g, -11.3, 0, 4.7, 0.9);
    addBoxSolid(d.x - 10.2, d.z + 6.8, 1.2, 1.4, 0, "supplyCrates");
    interactables.push({
      kind: "supplies",
      label: "Stock the community larder",
      pos: new THREE.Vector3(d.x - 10.2, bunkerInfo.floorY + 0.8, d.z + 6.8),
      radius: 2.8,
      active: true,
    });
    box(1.8, 1.5, 1.2, 0x3a423b, 10.4, 0.78, 6.2, g, { material: steelDark, shadow: true });
    for (let i = 0; i < 3; i++) cyl(0.16, 0.16, 0.9, 6, 0x5b6358, 9.8 + i * 0.55, 1.45, 6.2, g, { material: steel });
    addBoxSolid(d.x + 10.4, d.z + 6.2, 0.9, 0.6, 0, "generator");
    const generatorGlow = glowSprite(0x7fa36b, 1.0, 0.3);
    generatorGlow.position.set(10.4, 1.7, 6.2);
    g.add(generatorGlow);
    interactables.push({
      kind: "generator",
      label: "Inspect the generator",
      pos: new THREE.Vector3(d.x + 10.4, bunkerInfo.floorY + 0.8, d.z + 5.2),
      radius: 3.0,
      active: true,
    });
    addCache(d.x + 10.4, d.z - 6.8, { medkit: 1, bandage: 2, battery: 1 }, "bunkerCache", "Open the clinic locker");

    // Spare cot and personal kit at the start point.
    box(1.8, 0.35, 0.8, 0x3f3a2e, -2.2, 0.2, 7.9, g, { material: steelDark });
    box(1.6, 0.14, 0.65, 0x756b52, -2.2, 0.45, 7.9, g);
    makeCrate(g, 2.4, 0, 8.3, 0.65, 0.2);

    // Residents: visual community life.
    const residentDefs = [
      [d.x - 5.2, d.z + 4.8, 0x4a3a2e, 0.2],
      [d.x + 5.4, d.z + 4.0, 0x3d4a44, 2.1],
      [d.x + 3.0, d.z + 1.6, 0x544234, 4.0],
    ];
    for (const [x, z, coat, phase] of residentDefs) {
      const person = makeHumanoid({ coat, pants: 0x24231e, hair: 0x2a2119 });
      person.position.set(x, bunkerInfo.floorY, z);
      person.rotation.y = Math.PI + (phase - 2) * 0.2;
      person.scale.setScalar(0.94 + (phase % 1) * 0.08);
      person.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      root.add(person);
      addCircleSolid(x, z, 0.25, "resident");
      bunkerInfo.residentSpots.push({ x, z, mesh: person, phase });
    }
    landmarkGroups.residents = bunkerInfo.residentSpots;

    // Door console interaction.
    interactables.push({
      kind: "bunkerDoor",
      label: "Inspect the blast door",
      pos: new THREE.Vector3(d.x + 4.2, bunkerInfo.floorY + 0.9, d.z + 8.2),
      radius: 3.0,
      active: true,
    });
    // Outside cycle hatch. Used when the blast door has already sealed.
    box(1.05, 1.35, 0.36, 0x3c423d, 4.2, 1.0, 22.6, g, { material: steelDark, shadow: true });
    box(0.22, 0.62, 0.08, 0xb8863b, 4.2, 1.18, 22.8, g, { material: basic(0xb8863b) });
    box(0.5, 0.16, 0.06, 0x161e1b, 4.2, 0.72, 22.8, g, { material: basic(0x111917) });
    const hatchLamp = glowSprite(0xd23b2a, 0.7, 0.45);
    hatchLamp.position.set(4.2, 1.55, 22.8);
    g.add(hatchLamp);
    interactables.push({
      kind: "bunkerHatch",
      label: "Cycle the blast door",
      pos: new THREE.Vector3(d.x + 4.2, bunkerInfo.y + 1.0, d.z + 22.6),
      radius: 3.6,
      active: true,
    });

    // Wall detail and bunks clutter.
    for (let i = 0; i < 6; i++) {
      box(0.08, 0.5, 0.08, 0x2b312d, -0.1 + i * 0.02, 3.5, 10.1, g, { material: steelDark });
    }
    for (let i = 0; i < 8; i++) {
      const pipe = cyl(0.07, 0.07, 1.2, 5, 0x3a423c, -9 + i * 2.3, 3.8, -9.9, g, { rotZ: Math.PI / 2, material: steelDark });
      pipe.position.y = 3.6 + (i % 2) * 0.12;
    }
    box(3.6, 0.16, 0.7, 0x5a432b, 6.8, 1.6, 8.8, g, { material: steel });
    for (let i = 0; i < 3; i++) makeCrate(g, 7.2, 0, 7.4 + i * 0.8, 0.62, i * 0.2);

    // Small exterior debris and sandbags.
    for (let i = 0; i < 7; i++) {
      const a = -0.7 + i * 0.24;
      sphere(0.35, 6, 4, 0x514e3b, Math.cos(a) * 5.1, 0.25, 12.5 + Math.sin(i) * 1.1, g, { sx: 1.3, sy: 0.55, sz: 0.7 });
    }

    return g;
  }

  function addPartPickup(x, y, z, id, label) {
    const mesh = makeFuse();
    const glow = glowSprite(0xffc45e, 1.8, 0.5);
    mesh.position.set(x, y, z);
    mesh.rotation.y = id.length * 0.7;
    glow.position.set(x, y, z);
    root.add(mesh, glow);
    const part = { id, mesh, glow, pos: new THREE.Vector3(x, y, z), taken: false };
    partPickups.push(part);
    interactables.push({
      kind: "part",
      label,
      pos: new THREE.Vector3(x, y, z),
      radius: 3.2,
      part,
      active: true,
    });
    return part;
  }

  function buildWreck() {
    const d = landmarks.wreck;
    const g = landmarkRoot("wreck");
    g.rotation.y = 0.6;
    g.rotation.z = 0.04;
    const metal = toonMat(0x4b514d);
    const metalDark = toonMat(0x343a37);
    // Half-buried fuselage, lying along local X.
    const fuselage = cyl(2.1, 2.45, 10.5, 12, 0x4b514d, 0, 1.55, 0, g, { material: metal, rotZ: Math.PI / 2 });
    fuselage.openEnded = false;
    // Ribs and windows.
    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.06, 4, 12), metalDark);
      ring.position.set(-4.3 + i * 1.7, 1.55, 0);
      ring.rotation.y = Math.PI / 2;
      g.add(ring);
      for (const side of [-1, 1]) {
        const win = box(0.62, 0.34, 0.04, 0x18211f, -3.6 + i * 1.45, 2.05, side * 2.18, g, { material: basic(0x17211f) });
        if (i === 2) win.visible = false;
      }
    }
    // Broken tail and wing.
    const tail = box(2.2, 2.7, 0.3, 0x3d4440, -6.6, 2.5, 0, g, { rotZ: 0.5, material: metalDark });
    box(12.5, 0.2, 3.2, 0x434a46, 2.5, 2.3, -2.8, g, { rotZ: 0.05, rotY: -0.12, material: metal });
    box(3.0, 0.16, 0.8, 0x2e3532, 2.5, 2.25, -4.15, g, { material: metalDark });
    for (let i = 0; i < 3; i++) {
      cyl(0.55, 0.65, 1.4, 8, 0x4d534e, 3.9 + i * 1.6, 1.9, -2.9, g, { rotZ: Math.PI / 2, material: metalDark });
    }
    // Torn cockpit and cargo. A broken canopy well holds a machine part.
    box(1.35, 0.12, 1.1, 0x0b100f, 3.8, 3.58, 0.2, g, { material: basic(0x080d0c) });
    box(1.55, 0.1, 0.1, 0x3d4440, 3.8, 3.66, 0.78, g, { material: metalDark });
    box(1.55, 0.1, 0.1, 0x3d4440, 3.8, 3.66, -0.38, g, { material: metalDark });
    box(2.1, 1.6, 0.12, 0x1b2220, 5.2, 1.8, 0.45, g, { material: basic(0x141c1a) });
    box(1.7, 0.9, 0.4, 0x46382a, 1.3, 0.45, 2.3, g, { shadow: true });
    makeCrate(g, -1.8, 0, 2.9, 1.0, 0.4);
    makeCrate(g, -2.9, 0, 2.0, 0.75, -0.2);
    makeBarrel(g, 4.6, 0, 2.6, 0.8);
    // Debris trail.
    for (let i = 0; i < 9; i++) {
      const a = i * 1.2;
      box(0.4 + (i % 3) * 0.4, 0.06, 0.2 + (i % 2) * 0.3, 0x4f5550, Math.cos(a) * (5 + i), 0.08, Math.sin(a) * (4 + i), g, {
        rotY: a,
        material: metalDark,
      });
    }
    // Smoke from the engine (animate in update).
    const smoke = [];
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(),
        color: 0x202725,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }));
      s.scale.setScalar(2.5 + i * 1.3);
      s.position.set(5.2, 2.4 + i * 1.6, -2.9);
      g.add(s);
      smoke.push(s);
    }
    landmarkGroups.wreckSmoke = smoke;
    // Fuselage solid.
    addBoxSolid(d.x, d.z, 5.4, 2.3, 0.6, "wreck");
    addCircleSolid(d.x + Math.cos(0.6) * 2.5, d.z - Math.sin(0.6) * 2.5, 2.5, "wing");
    // A machine part sits in the open cockpit well, visible from outside.
    const localX = 3.8;
    const localZ = 0.2;
    const fx = d.x + Math.cos(0.6) * localX + Math.sin(0.6) * localZ;
    const fz = d.z - Math.sin(0.6) * localX + Math.cos(0.6) * localZ;
    const fy = d.y + 3.9;
    addPartPickup(fx, fy, fz, "wreckPart", "Recover the cockpit part");
    // Supplies.
    addCache(d.x + 3.2, d.z + 4.4, { medkit: 1, parts: 1, scrap: 2 }, "wreckCache", "Open the flight case");
    addNode("scrap", d.x - 4.2, d.z + 4.0, { amount: 3, respawn: 9999 });
    addNode("scrap", d.x + 5.8, d.z - 1.0, { amount: 2, respawn: 9999 });
    return g;
  }

  function addCache(x, z, items, id, label, yOverride = null) {
    const y = yOverride ?? heightAt(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rng() * 6.28;
    if (items.medkit) {
      const mk = makeMedkit();
      mk.position.y = 0.02;
      g.add(mk);
    }
    box(0.6, 0.35, 0.5, 0x4d3b28, 0, 0.18, 0.55, g, { shadow: true });
    root.add(g);
    const glint = glowSprite(0xffc45e, 1.0, 0.18);
    glint.position.set(0, 0.45, 0);
    g.add(glint);
    const cache = { id, items, taken: false, mesh: g };
    interactables.push({
      kind: "cache",
      label,
      pos: new THREE.Vector3(x, y, z),
      radius: 2.8,
      cache,
      active: true,
    });
    return cache;
  }

  function buildBunker() {
    const d = landmarks.bunker;
    const g = landmarkRoot("bunker");
    g.rotation.y = 0.24;
    const concrete = toonMat(0x555a51);
    const concrete2 = toonMat(0x454a43);
    // A sunken open room: floor, walls, and a heavy blast frame.
    box(9.2, 0.2, 7.2, 0x3b3f39, 0, 0.05, 0, g, { material: concrete2, shadow: true });
    const walls = [
      [0, -3.5, 9.2, 0.5],
      [-4.5, 0, 0.5, 7.2],
      [4.5, 0, 0.5, 7.2],
      [-2.9, 3.5, 3.4, 0.5],
      [2.9, 3.5, 3.4, 0.5],
    ];
    for (const [x, z, w, dep] of walls) {
      box(w, 2.7, dep, 0x555a51, x, 1.35, z, g, { material: concrete, shadow: true, receiveShadow: true });
      box(w + 0.15, 0.18, dep + 0.12, 0x3a3e39, x, 2.72, z, g, { material: concrete2 });
    }
    // Interior details and rebar.
    box(6.0, 0.15, 0.2, 0x333731, 0, 2.6, -1.5, g, { material: concrete2 });
    for (let i = 0; i < 5; i++) {
      cyl(0.03, 0.03, 1.2, 4, 0x6b3b28, -1.8 + i * 0.9, 2.1, -3.22, g, { rotX: 0.2 });
    }
    const stripeMat = basic(0xb8863b);
    for (let i = 0; i < 6; i++) {
      box(0.55, 0.05, 0.02, 0xb8863b, -2.3 + i * 0.92, 1.3, 3.72, g, { material: stripeMat, rotZ: -0.5 });
    }
    // Old distribution box.
    box(0.9, 1.1, 0.22, 0x3d413b, 0, 1.45, -3.2, g, { material: concrete2, shadow: true });
    box(0.62, 0.78, 0.05, 0x292d29, 0, 1.46, -3.08, g, { material: basic(0x0d1210) });
    const lamp = glowSprite(0xff4b30, 1.2, 0.6);
    lamp.position.set(1.1, 2.2, -3.1);
    g.add(lamp);
    const lampLight = new THREE.PointLight(0xff4b30, 4, 8, 1.6);
    lampLight.position.set(1.1, 2.2, -3.1);
    g.add(lampLight);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xff4b30 });
    sphere(0.07, 5, 4, 0xff4b30, 1.1, 2.2, -3.1, g, { material: lampMat });
    // The outpost's last useful part.
    const fx = d.x - Math.sin(0.24) * 3.1;
    const fz = d.z - Math.cos(0.24) * 3.1;
    const fy = heightAt(fx, fz) + 1.35;
    addPartPickup(fx, fy, fz, "outpostPart", "Recover the outpost part");
    // Scattered supplies.
    makeCrate(g, 3.2, 0, 1.2, 0.8, 0.4);
    addNode("scrap", d.x + 3.1, d.z - 0.3, { amount: 4, respawn: 9999 });
    addNode("scrap", d.x - 3.0, d.z - 2.4, { amount: 3, respawn: 9999 });
    // Walls as collision boxes, derived from the same local transforms as the geometry.
    const brot = 0.24;
    const bc = Math.cos(brot);
    const bs = Math.sin(brot);
    const wallSolids = [
      [0, -3.5, 4.6, 0.25],
      [-4.5, 0, 0.25, 3.6],
      [4.5, 0, 0.25, 3.6],
      [-2.9, 3.5, 1.7, 0.25],
      [2.9, 3.5, 1.7, 0.25],
    ];
    for (const [lx, lz, hw, hd] of wallSolids) {
      addBoxSolid(d.x + lx * bc + lz * bs, d.z - lx * bs + lz * bc, hw, hd, brot, "bunkerWall");
    }
    addCache(d.x - 3.5, d.z + 1.8, { medkit: 1, parts: 1, bandage: 1 }, "outpostCache", "Open the med crate");
    landmarkGroups.bunkerLamp = lampMat;
    return g;
  }

  function buildRuins() {
    const d = landmarks.ruins;
    const g = landmarkRoot("ruins");
    const stone = toonMat(0x565b52);
    const stoneDark = toonMat(0x424740);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = 4.6;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const h = 2.5 + (i % 3) * 0.8;
      const st = box(1.0, h, 0.7, 0x565b52, x, h / 2, z, g, { material: i % 2 ? stone : stoneDark, rotY: -a, shadow: true });
      st.rotation.z = (i % 2 ? -1 : 1) * 0.06;
      addCircleSolid(d.x + x, d.z + z, 0.6, "ruinStone");
      if (i === 2) {
        const lintel = box(3.2, 0.45, 0.8, 0x424740, x * 0.95, h + 0.25, z * 0.95, g, { material: stone, rotY: -a, rotZ: 0.08 });
        lintel.castShadow = true;
      }
    }
    // Altar and old fire bowl.
    cyl(1.1, 1.3, 0.5, 8, 0x4e534b, 0, 0.25, 0, g, { material: stone, shadow: true });
    cyl(0.55, 0.7, 0.22, 8, 0x2f332d, 0, 0.58, 0, g, { material: stoneDark });
    addCircleSolid(d.x, d.z, 1.1, "altar");
    addCache(d.x + 1.5, d.z + 1.7, { medkit: 1, scrap: 5, bandage: 2 }, "ruinsCache", "Search the old offering stone");
    addNode("scrap", d.x - 2.2, d.z - 1.7, { amount: 4, respawn: 9999 });
    // Drift of dead leaves and roots.
    for (let i = 0; i < 8; i++) {
      const a = rng() * 6.28;
      const r = 2 + rng() * 7;
      box(0.6 + rng(), 0.05, 0.2, 0x3f4031, Math.cos(a) * r, 0.08, Math.sin(a) * r, g, { rotY: rng() * 6.28 });
    }
    return g;
  }

  // Lighthouse beam and lantern.
  let beamPivot = null;
  let beamInner = null;
  let beaconSpot = null;
  let beaconLamp = null;
  let beaconRoomLight = null;
  const beaconSockets = [];

  function buildLighthouse() {
    const d = landmarks.lighthouse;
    const g = landmarkRoot("lighthouse");
    const stone = toonMat(0x5b5d51);
    const white = toonMat(0x9a9989);
    const dark = toonMat(0x424640);
    const rust = toonMat(0x6e4a35);
    cyl(4.6, 5.5, 1.1, 12, 0x5b5d51, 0, 0.55, 0, g, { material: stone, shadow: true });
    // Tapered tower with painted bands.
    cyl(2.2, 3.3, 12.5, 12, 0x9a9989, 0, 7.2, 0, g, { material: white, shadow: true });
    for (const y of [3.2, 3.55, 7.0, 7.35, 10.8, 11.15]) {
      cyl(2.42, 2.42, 0.22, 12, 0x424640, 0, y, 0, g, { material: dark });
    }
    // Door.
    box(1.1, 2.1, 0.16, 0x302a21, 0, 1.15, 2.9, g, { material: dark });
    box(0.18, 0.18, 0.05, 0xd6a14a, 0, 1.15, 3.0, g, { material: basic(0xd6a14a) });
    // A few slit windows.
    for (const y of [4.6, 6.0, 8.0, 9.4]) {
      box(0.16, 0.7, 0.22, 0x1a2322, 0, y, 2.75 - (y - 4.6) * 0.08, g, { material: basic(0x18211f) });
    }
    // Gallery, lantern room, roof.
    cyl(3.0, 3.0, 0.35, 12, 0x424640, 0, 13.55, 0, g, { material: dark });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      cyl(0.04, 0.04, 0.9, 4, 0x2b2f2b, Math.cos(a) * 2.75, 14.0, Math.sin(a) * 2.75, g);
    }
    const glassMat = new THREE.MeshBasicMaterial({ color: 0xbfc7a8, transparent: true, opacity: 0.35 });
    cyl(1.65, 1.65, 2.1, 10, 0xbfc7a8, 0, 14.7, 0, g, { material: glassMat });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      cyl(0.05, 0.05, 2.15, 4, 0x30342f, Math.cos(a) * 1.66, 14.7, Math.sin(a) * 1.66, g);
    }
    cyl(2.35, 2.35, 0.25, 10, 0x3d413b, 0, 15.8, 0, g, { material: dark });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.5, 10), dark);
    roof.position.y = 16.65;
    g.add(roof);
    sphere(0.22, 6, 5, 0x2e332e, 0, 17.55, 0, g, { material: dark });
    beaconLamp = glowSprite(0xff9c4e, 5.2, 0.65);
    beaconLamp.position.y = 14.8;
    g.add(beaconLamp);
    beaconRoomLight = new THREE.PointLight(0xff9c4e, 8, 30, 1.5);
    beaconRoomLight.position.y = 14.8;
    g.add(beaconRoomLight);
    // The beam (off until the beacon is lit).
    beamPivot = new THREE.Group();
    beamPivot.position.y = 14.8;
    g.add(beamPivot);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe0a0,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.ConeGeometry(8, 75, 20, 1, true);
    beamInner = new THREE.Mesh(beamGeo, beamMat);
    beamInner.rotation.z = Math.PI / 2;
    beamInner.position.x = 37.5;
    beamInner.visible = false;
    beamPivot.add(beamInner);
    const beamOuter = new THREE.Mesh(new THREE.ConeGeometry(14, 75, 20, 1, true), new THREE.MeshBasicMaterial({
      color: 0xffc266,
      transparent: true,
      opacity: 0.045,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    beamOuter.rotation.z = Math.PI / 2;
    beamOuter.position.x = 37.5;
    beamOuter.visible = false;
    beamPivot.add(beamOuter);
    beamPivot.userData.outer = beamOuter;
    beaconSpot = new THREE.SpotLight(0xffdda0, 0, 150, 0.11, 0.4, 1.0);
    beaconSpot.position.set(0, 14.8, 0);
    beaconSpot.target.position.set(60, 8, 0);
    g.add(beaconSpot);
    g.add(beaconSpot.target);
    // Keeper's cottage.
    const cottageX = -5.6;
    box(4.8, 2.5, 3.8, 0x4f5349, cottageX, 1.25, 1.2, g, { material: stone, shadow: true });
    const cottageRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.3, 4), dark);
    cottageRoof.position.set(cottageX, 3.1, 1.2);
    cottageRoof.rotation.y = Math.PI / 4;
    g.add(cottageRoof);
    box(0.95, 1.9, 0.08, 0x2b2a21, cottageX, 0.98, 3.12, g, { material: dark });
    box(1.0, 0.7, 0.08, 0x1b2321, cottageX + 1.5, 1.55, 3.12, g, { material: basic(0x1a2321) });
    addBoxSolid(d.x + cottageX * Math.cos(0) - 1.2 * Math.sin(0), d.z + 1.2, 2.5, 2.0, 0, "cottage");
    // Beacon console at the tower door.
    box(0.9, 1.15, 0.3, 0x3c423d, 0, 1.1, 3.45, g, { material: dark, shadow: true });
    box(0.62, 0.72, 0.06, 0x202724, 0, 1.18, 3.62, g, { material: basic(0x111917) });
    for (let i = 0; i < 2; i++) {
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), basic(0x5d221b));
      socket.rotation.x = Math.PI / 2;
      socket.position.set(-0.16 + i * 0.32, 1.2, 3.67);
      g.add(socket);
      beaconSockets.push(socket);
    }
    const beaconGlow = glowSprite(0xff4b30, 1.0, 0.55);
    beaconGlow.position.set(0, 1.62, 3.66);
    g.add(beaconGlow);
    landmarkGroups.beaconGlow = beaconGlow;
    // The old beacon is dead; the cache is the only thing worth taking.
    addCache(d.x + 4.3, d.z + 2.0, { medkit: 1, parts: 1, bandage: 1, scrap: 2 }, "lighthouseCache", "Open the supply locker");
    const brazier = createCampfire(d.x + 3.3, d.z + 4.3, { permanent: true, scale: 0.8, safeRadius: 4.5 });
    landmarkGroups.lighthouseFire = brazier;
    addCircleSolid(d.x, d.z, 3.4, "lighthouseTower");
    // Rocks around the headland, set back so the southern approach stays open.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.5;
      if (Math.sin(a) > 0.3) continue; // keep the south side clear
      const rr = 10.5 + (i % 2) * 2.5;
      const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65 + (i % 3) * 0.35, 0), stone);
      rk.position.set(Math.cos(a) * rr, 0.5, Math.sin(a) * rr);
      rk.rotation.set(a, a * 2, 0);
      rk.scale.y = 0.7;
      rk.castShadow = true;
      rk.receiveShadow = true;
      g.add(rk);
    }
    return g;
  }

  function buildPond() {
    const d = landmarks.pond;
    // Reeds and bank rocks. The water disc itself is already built.
    for (let i = 0; i < 46; i++) {
      const a = rng() * Math.PI * 2;
      const r = 9 + rng() * 6;
      const x = d.x + Math.cos(a) * r;
      const z = d.z + Math.sin(a) * r;
      const y = heightAt(x, z);
      if (y < POND_LEVEL - 0.2) continue;
      const g = new THREE.Group();
      g.position.set(x, y, z);
      for (let j = 0; j < 3; j++) {
        cyl(0.018, 0.03, 1.0 + rng() * 0.6, 4, 0x4c5a36, (j - 1) * 0.12, 0.5, rng() * 0.1, g, { rotZ: (j - 1) * 0.12 });
        const tip = sphere(0.06, 5, 4, 0x6b5a37, (j - 1) * 0.12 + (j - 1) * 0.04, 1.05, rng() * 0.1, g, { sy: 1.8 });
      }
      root.add(g);
    }
    for (let i = 0; i < 14; i++) {
      const a = rng() * Math.PI * 2;
      const r = 10 + rng() * 5;
      const x = d.x + Math.cos(a) * r;
      const z = d.z + Math.sin(a) * r;
      const pad = cyl(0.35 + rng() * 0.25, 0.35 + rng() * 0.25, 0.03, 7, 0x3c5937, x, POND_LEVEL + 0.08, z, root);
      pad.receiveShadow = false;
    }
    // A short jetty into the water.
    const jetty = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      box(1.4, 0.12, 0.5, 0x58432c, 0, 0.9, -i * 0.52, jetty, { shadow: true });
      if (i % 2 === 0) {
        cyl(0.06, 0.08, 1.6, 5, 0x3e2d1e, -0.58, 0.8, -i * 0.52, jetty);
        cyl(0.06, 0.08, 1.6, 5, 0x3e2d1e, 0.58, 0.8, -i * 0.52, jetty);
      }
    }
    jetty.position.set(d.x, POND_LEVEL - 0.4, d.z + 9.5);
    jetty.rotation.y = 0.2;
    root.add(jetty);
    interactables.push({
      kind: "fishing",
      label: "Fish the pond",
      pos: new THREE.Vector3(d.x, POND_LEVEL + 0.3, d.z + 8.0),
      radius: 3.8,
      active: true,
    });
    // Drink points around the bank.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const x = d.x + Math.cos(a) * 12.5;
      const z = d.z + Math.sin(a) * 12.5;
      const y = heightAt(x, z);
      interactables.push({
        kind: "water",
        label: "Drink from the pond",
        pos: new THREE.Vector3(x, y, z),
        radius: 3.6,
        active: true,
      });
    }
    // Lily-pad rings and a few fish shadows.
    const fish = [];
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.28, 12), new THREE.MeshBasicMaterial({ color: 0x8aa694, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(d.x + (rng() - 0.5) * 12, POND_LEVEL + 0.12, d.z + (rng() - 0.5) * 12);
      root.add(mesh);
      fish.push({ mesh, phase: rng() * 6 });
    }
    landmarkGroups.fishRings = fish;
    return null;
  }

  // -------------------------------------------------------------------------
  // The Sinkhole: a long, dark cave complex full of ambush points.
  // -------------------------------------------------------------------------

  const caveInfo = {
    x: landmarks.cave.x,
    z: landmarks.cave.z,
    y: landmarks.cave.y,
    entrance: new THREE.Vector3(landmarks.cave.x, landmarks.cave.y + 0.2, landmarks.cave.z + 25),
    triggers: [],
    spawnSpots: [],
    lootSpots: [],
  };

  // The Deep: a huge, fully enclosed underground maze below the Sinkhole.
  // It lives at a real negative altitude under the island, with its own floor,
  // ceiling, lights, water, entrances, and scare zones.
  const caveMaze = {
    centerX: landmarks.cave.x,
    centerZ: landmarks.cave.z,
    floorY: -42,
    ceilingY: -35.4,
    wallHeight: 6.4,
    bounds: null,
    entrances: [],
    exits: [],
    scares: [],
    lights: [],
    warmSpots: [],
    pools: [],
    root: null,
  };

  function buildCave() {
    const d = landmarks.cave;
    const g = landmarkRoot("cave");
    const rock = toonMat(0x373c36);
    const rock2 = toonMat(0x444a42);
    const rock3 = toonMat(0x2a2f2a);
    const floorMat = toonMat(0x2d322d);
    const H1 = 6.3;
    const H0 = 4.6;

    function caveWall(lx, lz, w, dep, h = H1, mat = rock) {
      box(w, h, dep, 0x373c36, lx, h / 2, lz, g, { material: mat, shadow: true, receiveShadow: true });
      addBoxSolid(d.x + lx, d.z + lz, w / 2, dep / 2, 0, "caveWall");
    }
    function caveFloor(lx, lz, w, dep) {
      box(w, 0.12, dep, 0x2d322d, lx, 0.04, lz, g, { material: floorMat, receiveShadow: true });
    }
    function caveRoof(lx, lz, w, dep, y) {
      box(w, 0.65, dep, 0x373c36, lx, y, lz, g, { material: rock3, shadow: true });
    }

    // Entry corridor.
    caveFloor(0, 18, 7.6, 13);
    caveWall(-4.1, 18, 0.9, 13, H0, rock2);
    caveWall(4.1, 18, 0.9, 13, H0, rock2);
    caveRoof(0, 18, 8.4, 13.2, 4.7);
    // Entrance mouth and rocks.
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const rockMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + rng() * 1.5, 0), i % 3 ? rock : rock2);
      rockMesh.position.set(side * (4.5 + rng() * 4), 0.6 + rng() * 1.8, 24.5 + rng() * 2.5);
      rockMesh.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      rockMesh.scale.y = 0.75;
      rockMesh.castShadow = true;
      rockMesh.receiveShadow = true;
      g.add(rockMesh);
    }
    box(9.5, 1.0, 1.8, 0x373c36, 0, 4.5, 24.6, g, { material: rock2, shadow: true });
    // A lantern and bone stakes mark the mouth without pointing at it.
    const mouthLight = new THREE.PointLight(0xffb36a, 16, 20, 1.6);
    mouthLight.position.set(0, 3.3, 23.4);
    g.add(mouthLight);
    const mouthGlow = glowSprite(0xffb36a, 2.2, 0.45);
    mouthGlow.position.set(0, 3.3, 23.7);
    g.add(mouthGlow);
    for (const side of [-1, 1]) {
      cyl(0.05, 0.07, 2.3, 5, 0x3b2d20, side * 4.9, 1.15, 23.2, g, { shadow: true });
      sphere(0.17, 5, 4, 0xb9b29a, side * 4.9, 2.25, 23.2, g, { sy: 0.85 });
      box(0.16, 0.07, 0.12, 0x8e8874, side * 4.9, 2.12, 23.28, g);
    }

    // First chamber.
    caveFloor(0, 4, 24, 16);
    caveWall(-12.4, 4, 0.9, 16.4);
    caveWall(12.4, -1.7, 0.9, 5.4);
    caveWall(12.4, 9.7, 0.9, 5.4);
    caveWall(-7.8, -4.4, 9.0, 0.9);
    caveWall(7.8, -4.4, 9.0, 0.9);
    caveWall(-7.8, 12.4, 9.0, 0.9);
    caveWall(7.8, 12.4, 9.0, 0.9);
    caveRoof(0, 4, 25.2, 17.2, 6.4);

    // East side passage and room.
    caveFloor(16.5, 4, 8, 6);
    caveWall(16.5, 1.0, 8.0, 0.8, H0, rock2);
    caveWall(16.5, 7.0, 8.0, 0.8, H0, rock2);
    caveRoof(16.5, 4, 9, 7, 4.8);
    caveFloor(25.0, 4, 10, 12);
    caveWall(20.5, -0.5, 0.8, 3.0, H1);
    caveWall(20.5, 8.5, 0.8, 3.0, H1);
    caveWall(30.0, 4, 0.8, 12, H1);
    caveWall(25.0, -2.0, 10, 0.8, H1);
    caveWall(25.0, 10.0, 10, 0.8, H1);
    caveRoof(25.0, 4, 11, 13, 6.4);
    // West side passage and room from the second chamber.
    caveFloor(-18.5, -28, 8, 5);
    caveWall(-18.5, -30.5, 8, 0.8, H0, rock2);
    caveWall(-18.5, -25.5, 8, 0.8, H0, rock2);
    caveRoof(-18.5, -28, 9, 6, 4.8);
    caveFloor(-28.5, -28, 11, 10);
    caveWall(-23.0, -31.75, 0.8, 2.5, H1);
    caveWall(-23.0, -24.25, 0.8, 2.5, H1);
    caveWall(-34.0, -28, 0.8, 10, H1);
    caveWall(-28.5, -33.5, 11, 0.8, H1);
    caveWall(-28.5, -22.5, 11, 0.8, H1);
    caveRoof(-28.5, -28, 12, 11, 6.4);

    // Main tunnel.
    caveFloor(0, -12, 7.6, 16);
    caveWall(-4.1, -12, 0.9, 16, H0, rock2);
    caveWall(4.1, -12, 0.9, 16, H0, rock2);
    caveRoof(0, -12, 8.4, 16.4, 4.7);

    // Final chamber.
    caveFloor(0, -27, 30, 14);
    caveWall(-15.4, -32.35, 0.9, 3.7);
    caveWall(-15.4, -22.65, 0.9, 5.7);
    caveWall(15.4, -27, 0.9, 14.4);
    caveWall(0, -34.4, 31, 0.9);
    caveWall(-9.5, -20.4, 10.0, 0.9);
    caveWall(9.5, -20.4, 10.0, 0.9);
    caveRoof(0, -27, 31.2, 15.0, 6.4);

    // Rock noise along the walls.
    for (let i = 0; i < 26; i++) {
      const a = rng() * Math.PI * 2;
      const rr = 7 + rng() * 24;
      const x = Math.cos(a) * rr;
      const z = -26 + Math.sin(a) * 9;
      const sz = 0.5 + rng() * 1.3;
      const rockMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), i % 2 ? rock : rock2);
      rockMesh.position.set(x, sz * 0.6, z);
      rockMesh.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      rockMesh.castShadow = true;
      rockMesh.receiveShadow = true;
      g.add(rockMesh);
    }
    // Stalagmites.
    for (let i = 0; i < 18; i++) {
      const x = (rng() - 0.5) * 25;
      const z = -34 + rng() * 14;
      if (Math.abs(x) < 3.2 && z < -19) continue;
      const h = 0.5 + rng() * 2.0;
      cyl(0.12 + rng() * 0.1, 0.35 + rng() * 0.15, h, 5, 0x3b403a, x, h / 2, z, g, { shadow: true });
      addCircleSolid(d.x + x, d.z + z, 0.3, "stalagmite");
    }
    // Bones and puddles.
    for (let i = 0; i < 12; i++) {
      const x = (rng() - 0.5) * 34;
      const z = -33 + rng() * 15;
      box(0.25 + rng() * 0.4, 0.06, 0.06, 0xb9b29a, x, 0.08, z, g, { rotY: rng() * 6 });
    }
    for (let i = 0; i < 4; i++) {
      const x = (rng() - 0.5) * 24;
      const z = -31 + rng() * 10;
      const water = new THREE.Mesh(new THREE.CircleGeometry(1.5 + rng() * 1.5, 12), new THREE.MeshBasicMaterial({ color: 0x10201d, transparent: true, opacity: 0.8 }));
      water.rotation.x = -Math.PI / 2;
      water.position.set(x, 0.08, z);
      g.add(water);
    }

    // Timber supports in the entry tunnel.
    for (let z = 14; z <= 23; z += 4.5) {
      for (const side of [-1, 1]) {
        cyl(0.16, 0.2, 4.2, 6, 0x4a3524, side * 3.45, 2.1, z, g, { shadow: true });
      }
      box(7.2, 0.3, 0.35, 0x4a3524, 0, 4.15, z, g, { shadow: true });
    }
    // Dim cave lights.
    for (const [x, z, color, intensity, dist] of [
      [-7, 5, 0xff6b3a, 16, 22],
      [10, -30, 0xff5430, 15, 22],
      [25, 4, 0x619c92, 10, 15],
      [0, 17, 0xffb36a, 13, 17],
      [0, -2, 0x619c92, 8, 15],
    ]) {
      const glow = glowSprite(color, 1.7, 0.32);
      glow.position.set(x, 2.2, z);
      g.add(glow);
      const light = new THREE.PointLight(color, intensity, dist, 1.8);
      light.position.set(x, 2.2, z);
      g.add(light);
    }
    // Crystals and glowing cave growth.
    const crystalMats = [new THREE.MeshBasicMaterial({ color: 0x5f9f92 }), new THREE.MeshBasicMaterial({ color: 0x8ac7b0 })];
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (4.8 + rng() * 7);
      const z = 20 - rng() * 48;
      const h = 0.5 + rng() * 1.5;
      for (let j = 0; j < 3; j++) {
        const crystal = cyl(0.05 + rng() * 0.06, 0.14 + rng() * 0.1, h, 4, 0x5f9f92, x + (j - 1) * 0.22, h / 2, z + (j % 2) * 0.18, g, { material: crystalMats[j % 2] });
        crystal.rotation.z = (j - 1) * 0.15;
      }
      const glow = glowSprite(0x5f9f92, 1.0, 0.22);
      glow.position.set(x, h * 0.7, z);
      g.add(glow);
    }
    for (let i = 0; i < 18; i++) {
      const x = (rng() - 0.5) * 22;
      const z = -34 + rng() * 14;
      const cap = sphere(0.12 + rng() * 0.08, 5, 4, i % 3 ? 0x7e5b36 : 0x668c75, x, 0.2, z, g, { sy: 0.5, material: i % 3 ? undefined : new THREE.MeshBasicMaterial({ color: 0x668c75 }) });
      cyl(0.03, 0.04, 0.2, 4, 0xb9b29a, x, 0.1, z, g);
    }
    // Bone nest in the deepest chamber.
    for (let i = 0; i < 15; i++) {
      const a = rng() * Math.PI * 2;
      const r = 1 + rng() * 4;
      box(0.3 + rng() * 0.5, 0.06, 0.06, 0xb9b29a, Math.cos(a) * r, 0.1, -30 + Math.sin(a) * r, g, { rotY: rng() * 6 });
    }
    for (let i = 0; i < 7; i++) {
      sphere(0.35 + rng() * 0.5, 6, 4, 0x2b2119, (rng() - 0.5) * 6, 0.25, -30 + (rng() - 0.5) * 5, g, { sy: 0.55 });
    }
    // Dead equipment at the cave mouth.
    makeCrate(g, 3.3, 0.05, 21.2, 0.8, 0.3);
    makeBarrel(g, -3.2, 0.05, 20.6, 0.8);
    box(1.2, 0.08, 0.13, 0xb9b29a, 2.2, 0.1, 18.8, g, { rotY: 0.4 });

    // Loot deep in the complex.
    addCache(d.x - 4.2, d.z - 29, { parts: 2, medkit: 1, bandage: 2, scrap: 4 }, "caveCache", "Open the raider cache");
    addPartPickup(d.x + 24.5, d.y + 1.1, d.z + 4.0, "cavePartEast", "Take the cave machine part");
    addNode("scrap", d.x + 9.0, d.z - 31.5, { amount: 5, respawn: 9999 });
    addNode("scrap", d.x - 20.0, d.z - 27.5, { amount: 4, respawn: 9999 });

    caveInfo.triggers = [
      { id: "caveEntry", x: d.x, z: d.z + 9, r: 6.5 },
      { id: "caveTunnel", x: d.x, z: d.z - 12, r: 5.0 },
      { id: "caveDeep", x: d.x, z: d.z - 27, r: 8.0 },
      { id: "caveSide", x: d.x + 25, z: d.z + 4, r: 4.5 },
    ];
    caveInfo.spawnSpots = [
      { x: d.x - 8, z: d.z - 1 },
      { x: d.x + 8, z: d.z + 5 },
      { x: d.x, z: d.z - 29 },
      { x: d.x + 24, z: d.z + 3 },
      { x: d.x - 27, z: d.z - 28 },
      { x: d.x, z: d.z - 12 },
    ];
    caveInfo.lootSpots = [
      { x: d.x - 4.2, z: d.z - 29 },
      { x: d.x + 24.5, z: d.z + 4.0 },
    ];
    return g;
  }

  // -------------------------------------------------------------------------
  // The Deep: a huge underground maze with four surface entrances.
  // -------------------------------------------------------------------------

  function buildCaveMaze() {
    const d = landmarks.cave;
    const COLS = 13;
    const ROWS = 13;
    const CELL = 7.2;
    const FLOOR = caveMaze.floorY;
    const H = caveMaze.wallHeight;
    const halfW = (COLS * CELL) / 2;
    const halfD = (ROWS * CELL) / 2;
    const g = new THREE.Group();
    g.position.set(d.x, FLOOR, d.z);
    root.add(g);
    caveMaze.root = g;
    caveMaze.bounds = { minX: d.x - halfW, maxX: d.x + halfW, minZ: d.z - halfD, maxZ: d.z + halfD };

    const rockMat = toonMat(0x2c312c);
    const rockDarkMat = toonMat(0x1c211e);
    const floorMat = toonMat(0x242923);
    const boneMat = toonMat(0xa89f86);
    const boneDimMat = toonMat(0x837b67);
    const meatMat = toonMat(0x5a2520);
    const clothMat = toonMat(0x2c302b);
    const metalMat = toonMat(0x404945);
    const glowGreen = new THREE.MeshBasicMaterial({ color: 0x72b59a });
    const glowRed = new THREE.MeshBasicMaterial({ color: 0x9d2f1f });

    const xAt = (c) => (c - (COLS - 1) / 2) * CELL;
    const zAt = (r) => (r - (ROWS - 1) / 2) * CELL;

    const wallE = Array.from({ length: ROWS }, () => Array(COLS).fill(true));
    const wallS = Array.from({ length: ROWS }, () => Array(COLS).fill(true));
    const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const stack = [[Math.floor(COLS / 2), 0]];
    visited[0][Math.floor(COLS / 2)] = true;
    while (stack.length) {
      const [c, r] = stack[stack.length - 1];
      const dirs = [];
      if (r > 0 && !visited[r - 1][c]) dirs.push([0, -1]);
      if (r < ROWS - 1 && !visited[r + 1][c]) dirs.push([0, 1]);
      if (c > 0 && !visited[r][c - 1]) dirs.push([-1, 0]);
      if (c < COLS - 1 && !visited[r][c + 1]) dirs.push([1, 0]);
      if (!dirs.length) {
        stack.pop();
        continue;
      }
      const [dc, dr] = dirs[Math.floor(rng() * dirs.length)];
      const nc = c + dc;
      const nr = r + dr;
      if (dc === 1) wallE[r][c] = false;
      if (dc === -1) wallE[r][c - 1] = false;
      if (dr === 1) wallS[r][c] = false;
      if (dr === -1) wallS[r - 1][c] = false;
      visited[nr][nc] = true;
      stack.push([nc, nr]);
    }
    // Loops keep the maze from becoming a single dead-end crawl.
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (c < COLS - 1 && wallE[r][c] && rng() < 0.16) wallE[r][c] = false;
        if (r < ROWS - 1 && wallS[r][c] && rng() < 0.16) wallS[r][c] = false;
      }
    }

    function openRoom(c0, r0, c1, r1) {
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          if (c < c1) wallE[r][c] = false;
          if (r < r1) wallS[r][c] = false;
        }
      }
    }
    openRoom(5, 5, 7, 7);       // central shrine
    openRoom(1, 1, 2, 2);       // bone feast
    openRoom(10, 1, 11, 2);     // hanging room
    openRoom(1, 10, 2, 11);     // meat room
    openRoom(10, 10, 11, 11);   // hatchery
    openRoom(9, 4, 10, 5);      // flooded room

    // Four entrances at the cardinal edges.
    const entrySpecs = [
      { id: "sinkhole", name: "THE SINKHOLE", col: 6, row: 0, yaw: Math.PI, inward: [0, 1], surface: { x: d.x, z: d.z + 27.5, yaw: Math.PI } },
      { id: "outpost", name: "THE COLLAPSED OUTPOST", col: 0, row: 6, yaw: -Math.PI / 2, inward: [1, 0], surface: { x: landmarks.bunker.x + 12, z: landmarks.bunker.z + 10, yaw: Math.PI / 2 } },
      { id: "lighthouse", name: "THE OLD LIGHTHOUSE", col: 12, row: 6, yaw: Math.PI / 2, inward: [-1, 0], surface: { x: landmarks.lighthouse.x + 9, z: landmarks.lighthouse.z + 9, yaw: 0 } },
      { id: "ruins", name: "THE STONE RUINS", col: 6, row: 12, yaw: 0, inward: [0, -1], surface: { x: landmarks.ruins.x - 7, z: landmarks.ruins.z + 8, yaw: Math.PI } },
    ];
    // Every entrance must open into the maze, regardless of the generated layout.
    for (const spec of entrySpecs) {
      if (spec.inward[0] === 1) wallE[spec.row][spec.col] = false;
      if (spec.inward[0] === -1) wallE[spec.row][spec.col - 1] = false;
      if (spec.inward[1] === 1) wallS[spec.row][spec.col] = false;
      if (spec.inward[1] === -1) wallS[spec.row - 1][spec.col] = false;
    }

    // Floors, with a real hole for the flooded chamber.
    const poolC0 = 9;
    const poolC1 = 10;
    const poolR0 = 4;
    const poolR1 = 5;
    const poolLeft = xAt(poolC0) - CELL / 2 + 0.55;
    const poolRight = xAt(poolC1) + CELL / 2 - 0.55;
    const poolTop = zAt(poolR0) - CELL / 2 + 0.55;
    const poolBottom = zAt(poolR1) + CELL / 2 - 0.55;
    const floorTop = -0.1;
    function floorSlab(x0, x1, z0, z1) {
      if (x1 - x0 < 0.1 || z1 - z0 < 0.1) return;
      box(x1 - x0, 0.2, z1 - z0, 0x242923, (x0 + x1) / 2, floorTop, (z0 + z1) / 2, g, { material: floorMat });
    }
    floorSlab(-halfW, poolLeft, -halfD, halfD);
    floorSlab(poolRight, halfW, -halfD, halfD);
    floorSlab(poolLeft, poolRight, -halfD, poolTop);
    floorSlab(poolLeft, poolRight, poolBottom, halfD);

    // Ceiling and outer shell.
    box(COLS * CELL + 2.4, 0.9, ROWS * CELL + 2.4, 0x1c211e, 0, H + 0.45, 0, g, { material: rockDarkMat });
    box(COLS * CELL + 3.2, 0.8, ROWS * CELL + 3.2, 0x171b18, 0, H + 1.2, 0, g, { material: rockDarkMat });

    // Interior walls and their height-limited collision.
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = xAt(c);
        const z = zAt(r);
        if (c < COLS - 1 && wallE[r][c]) {
          const wx = x + CELL / 2;
          box(0.6, H, CELL, 0x2c312c, wx, H / 2, z, g, { material: rockMat });
          addBoxSolid(d.x + wx, d.z + z, 0.3, CELL / 2, 0, "caveMazeWall", FLOOR - 3.2, FLOOR + H + 1);
        }
        if (r < ROWS - 1 && wallS[r][c]) {
          const wz = z + CELL / 2;
          box(CELL, H, 0.6, 0x2c312c, x, H / 2, wz, g, { material: rockMat });
          addBoxSolid(d.x + x, d.z + wz, CELL / 2, 0.3, 0, "caveMazeWall", FLOOR - 3.2, FLOOR + H + 1);
        }
      }
    }
    // Outer boundary.
    for (const [wx, wz, ww, dd] of [
      [0, -halfD - 0.55, COLS * CELL + 1.6, 1.1],
      [0, halfD + 0.55, COLS * CELL + 1.6, 1.1],
      [-halfW - 0.55, 0, 1.1, ROWS * CELL + 1.6],
      [halfW + 0.55, 0, 1.1, ROWS * CELL + 1.6],
    ]) {
      box(ww, H + 1.2, dd, 0x222722, wx, (H + 1.2) / 2, wz, g, { material: rockDarkMat });
      addBoxSolid(d.x + wx, d.z + wz, ww / 2, dd / 2, 0, "caveMazeWall", FLOOR - 3.2, FLOOR + H + 1);
    }

    // Flooded chamber.
    const poolCx = (poolLeft + poolRight) / 2;
    const poolCz = (poolTop + poolBottom) / 2;
    const poolW = poolRight - poolLeft;
    const poolD = poolBottom - poolTop;
    const poolLevel = -0.7;
    const poolBottomY = -2.75;
    box(poolW + 0.8, 0.3, poolD + 0.8, 0x1a2725, 0, poolBottomY, 0, g, { material: rockDarkMat });
    // Basin walls are visual; the water itself is handled by floorAt/waterLevelAt.
    for (const [bx, bz, bw, bd] of [
      [0, -poolD / 2 - 0.15, poolW + 0.7, 0.3],
      [0, poolD / 2 + 0.15, poolW + 0.7, 0.3],
      [-poolW / 2 - 0.15, 0, 0.3, poolD + 0.7],
      [poolW / 2 + 0.15, 0, 0.3, poolD + 0.7],
    ]) {
      box(bw, 2.65, bd, 0x1f2a27, poolCx + bx, poolBottomY + 1.32, poolCz + bz, g, {});
    }
    const poolWater = new THREE.Mesh(
      new THREE.PlaneGeometry(poolW, poolD),
      new THREE.MeshBasicMaterial({ color: 0x061513, transparent: true, opacity: 0.9 })
    );
    poolWater.rotation.x = -Math.PI / 2;
    poolWater.position.set(poolCx, poolLevel, poolCz);
    g.add(poolWater);
    const poolGlow = glowSprite(0x3d8f82, 3.2, 0.16);
    poolGlow.position.set(poolCx, 0.25, poolCz);
    g.add(poolGlow);
    for (let i = 0; i < 5; i++) {
      box(0.25 + rng() * 0.45, 0.06, 0.07, 0xb9b29a, poolCx + (rng() - 0.5) * poolW * 0.8, poolLevel + 0.03, poolCz + (rng() - 0.5) * poolD * 0.8, g, { rotY: rng() * 6 });
    }
    // Wet stone steps into the water.
    for (let i = 0; i < 3; i++) {
      box(3.4 - i * 0.4, 0.16, 0.55, 0x313832, poolCx, -0.25 - i * 0.7, poolTop - 0.15 - i * 0.45, g, { material: floorMat });
    }
    caveMaze.pools.push({
      x0: d.x + poolLeft,
      x1: d.x + poolRight,
      z0: d.z + poolTop,
      z1: d.z + poolBottom,
      level: FLOOR + poolLevel,
      bottom: FLOOR + poolBottomY,
      cx: d.x + poolCx,
      cz: d.z + poolCz,
    });

    // Ambient light helper.
    function addMazeLight(lx, lz, color, intensity, distance, y = 2.4, glowSize = 1.6, glowOpacity = 0.3) {
      const light = new THREE.PointLight(color, intensity, distance, 1.8);
      light.position.set(lx, y, lz);
      g.add(light);
      const glow = glowSprite(color, glowSize, glowOpacity);
      glow.position.set(lx, y, lz);
      g.add(glow);
      caveMaze.lights.push({ light, glow, base: intensity, baseGlow: glowOpacity });
    }

    function addBrazier(lx, lz) {
      cyl(0.42, 0.58, 0.7, 6, 0x2e2a24, lx, 0.35, lz, g, { material: metalMat });
      sphere(0.46, 7, 5, 0x4d2d1f, lx, 0.78, lz, g, { sy: 0.35, material: glowRed });
      const ember = glowSprite(0xff7a30, 2.4, 0.55);
      ember.position.set(lx, 1.15, lz);
      g.add(ember);
      const light = new THREE.PointLight(0xff8a40, 15, 16, 1.8);
      light.position.set(lx, 1.4, lz);
      g.add(light);
      caveMaze.lights.push({ light, glow: ember, base: 15, baseGlow: 0.55 });
      caveMaze.warmSpots.push({ x: d.x + lx, z: d.z + lz, r: 6.5 });
      addCircleSolid(d.x + lx, d.z + lz, 0.55, "caveBrazier", FLOOR - 1, FLOOR + 3);
    }

    // Entrance ladders and exits.
    for (const spec of entrySpecs) {
      const lx = xAt(spec.col);
      const lz = zAt(spec.row);
      for (const side of [-1, 1]) {
        cyl(0.045, 0.055, H - 0.2, 5, 0x4a4030, lx + side * 0.4, (H - 0.2) / 2, lz, g);
      }
      for (let y = 0.4; y < H - 0.4; y += 0.55) {
        box(0.95, 0.06, 0.09, 0x6a5a42, lx, y, lz, g);
      }
      box(2.0, 0.08, 2.0, 0x3c4641, lx, H - 0.12, lz, g, { material: metalMat });
      const exitGlow = glowSprite(0x9cc8b8, 1.3, 0.28);
      exitGlow.position.set(lx, 2.2, lz);
      g.add(exitGlow);
      const exitX = d.x + lx;
      const exitZ = d.z + lz;
      const surfaceY = spec.surface.y ?? heightAt(spec.surface.x, spec.surface.z);
      const surface = { ...spec.surface, y: surfaceY };
      caveMaze.exits.push({ id: spec.id, name: spec.name, x: exitX, z: exitZ, surface });
      caveMaze.entrances.push({
        id: spec.id,
        name: spec.name,
        maze: {
          x: exitX + spec.inward[0] * 1.3,
          z: exitZ + spec.inward[1] * 1.3,
          yaw: spec.yaw,
        },
        surface,
      });
      interactables.push({
        kind: "caveExit",
        label: `CLIMB OUT · ${spec.name}`,
        pos: new THREE.Vector3(exitX, FLOOR + 1.1, exitZ),
        radius: 2.8,
        exitId: spec.id,
        active: true,
      });
      addMazeLight(lx, lz, 0xffa766, 10, 14, 2.6, 2.0, 0.35);
    }

    // Surface holes for the three entrances outside the Sinkhole.
    function buildSurfaceHole(spec) {
      const sx = spec.surface.x;
      const sz = spec.surface.z;
      const sy = spec.surface.y ?? heightAt(sx, sz);
      const hg = new THREE.Group();
      hg.position.set(sx, sy, sz);
      hg.rotation.y = spec.surface.yaw || 0;
      root.add(hg);
      const pit = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9), new THREE.MeshBasicMaterial({ color: 0x010202 }));
      pit.rotation.x = -Math.PI / 2;
      pit.position.y = 0.04;
      hg.add(pit);
      for (const [ox, oz, w, d] of [
        [0, -1.65, 3.4, 0.5],
        [0, 1.65, 3.4, 0.5],
        [-1.65, 0, 0.5, 3.3],
        [1.65, 0, 0.5, 3.3],
      ]) {
        box(w, 0.45, d, 0x3d443d, ox, 0.18, oz, hg, { material: rockMat });
      }
      for (let i = 0; i < 9; i++) {
        const a = rng() * Math.PI * 2;
        const r = 1.9 + rng() * 1.2;
        box(0.18 + rng() * 0.3, 0.1, 0.1, 0xb9b29a, Math.cos(a) * r, 0.1, Math.sin(a) * r, hg, { rotY: rng() * 6, material: boneMat });
      }
      for (let i = 0; i < 3; i++) {
        box(2.1 - i * 0.35, 0.16, 0.5, 0x313832, 0, -0.02 - i * 0.24, 1.0 + i * 0.4, hg, { material: floorMat });
      }
      const glow = glowSprite(0x76a89c, 1.9, 0.22);
      glow.position.set(0, 0.55, 0);
      hg.add(glow);
      interactables.push({
        kind: "caveEntrance",
        label: `DESCEND · ${spec.name}`,
        pos: new THREE.Vector3(sx, sy + 1.0, sz),
        radius: 3.4,
        entranceId: spec.id,
        active: true,
      });
    }
    for (const spec of entrySpecs) {
      if (spec.id === "sinkhole") {
        // The Deep's main entrance sits beside the Sinkhole mouth.
        const hg = new THREE.Group();
        const sx = spec.surface.x;
        const sz = spec.surface.z;
        const sy = spec.surface.y ?? heightAt(sx, sz);
        hg.position.set(sx, sy, sz);
        root.add(hg);
        const pit = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9), new THREE.MeshBasicMaterial({ color: 0x010202 }));
        pit.rotation.x = -Math.PI / 2;
        pit.position.y = 0.04;
        hg.add(pit);
        for (const [ox, oz, w, d] of [
          [0, -1.65, 3.4, 0.5],
          [0, 1.65, 3.4, 0.5],
          [-1.65, 0, 0.5, 3.3],
          [1.65, 0, 0.5, 3.3],
        ]) box(w, 0.45, d, 0x3d443d, ox, 0.18, oz, hg, { material: rockMat });
        for (let i = 0; i < 3; i++) {
          box(2.1 - i * 0.35, 0.16, 0.5, 0x313832, 0, -0.02 - i * 0.24, 1.0 + i * 0.4, hg, { material: floorMat });
        }
        const glow = glowSprite(0x76a89c, 1.9, 0.22);
        glow.position.set(0, 0.55, 0);
        hg.add(glow);
        interactables.push({
          kind: "caveEntrance",
          label: "DESCEND · THE SINKHOLE",
          pos: new THREE.Vector3(sx, sy + 1.0, sz),
          radius: 3.4,
          entranceId: spec.id,
          active: true,
        });
      } else {
        buildSurfaceHole(spec);
      }
    }

    // Small prop helpers.
    function addSkull(lx, lz, ly = 0.18) {
      sphere(0.13, 7, 5, 0xb9b29a, lx, ly, lz, g, { material: boneMat, sy: 0.9 });
      sphere(0.035, 5, 4, 0x090807, lx - 0.045, ly + 0.02, lz + 0.1, g, { material: basic(0x090807) });
      sphere(0.035, 5, 4, 0x090807, lx + 0.045, ly + 0.02, lz + 0.1, g, { material: basic(0x090807) });
    }
    function addBonePile(lx, lz, count = 9) {
      for (let i = 0; i < count; i++) {
        box(0.2 + rng() * 0.5, 0.06, 0.06, 0xb9b29a, lx + (rng() - 0.5) * 2.0, 0.08 + rng() * 0.1, lz + (rng() - 0.5) * 2.0, g, { rotY: rng() * 6, material: i % 3 ? boneMat : boneDimMat });
      }
      addSkull(lx + (rng() - 0.5) * 0.7, lz + (rng() - 0.5) * 0.7, 0.2);
    }
    function addHangingBody(lx, lz) {
      const dropY = 2.2 + rng() * 0.8;
      cyl(0.025, 0.025, H - dropY, 4, 0x3b2d20, lx, (H + dropY) / 2, lz, g);
      sphere(0.32, 7, 5, 0x40322a, lx, dropY, lz, g, { material: clothMat, sy: 1.4 });
      sphere(0.15, 6, 5, 0x9a8c74, lx, dropY + 0.52, lz, g, { material: boneDimMat, sy: 1.1 });
      for (const side of [-1, 1]) {
        cyl(0.055, 0.045, 0.85, 4, 0x3a2d26, lx + side * 0.28, dropY - 0.25, lz, g, { rotZ: side * 0.5 });
      }
    }
    function addCage(lx, lz) {
      const r = 0.75;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        cyl(0.025, 0.025, 2.2, 4, 0x4c5550, lx + Math.cos(a) * r, 3.4, lz + Math.sin(a) * r, g, { material: metalMat });
      }
      for (const y of [2.3, 4.5]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 4, 8), metalMat);
        ring.position.set(lx, y, lz);
        ring.rotation.x = Math.PI / 2;
        g.add(ring);
      }
      cyl(0.02, 0.02, 1.6, 4, 0x4c5550, lx, 5.3, lz, g, { material: metalMat });
    }
    function addEggCluster(lx, lz) {
      for (let i = 0; i < 4; i++) {
        const ex = lx + (rng() - 0.5) * 1.6;
        const ez = lz + (rng() - 0.5) * 1.6;
        sphere(0.18 + rng() * 0.16, 7, 5, 0x708b6a, ex, 0.25, ez, g, { material: glowGreen, sy: 1.2 });
        const gl = glowSprite(0x8fd08a, 0.8, 0.16);
        gl.position.set(ex, 0.3, ez);
        g.add(gl);
      }
    }
    function addBlood(lx, lz, r = 1.2) {
      const patch = new THREE.Mesh(new THREE.CircleGeometry(r, 10), new THREE.MeshBasicMaterial({ color: 0x3a100d, transparent: true, opacity: 0.72 }));
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(lx, 0.03, lz);
      g.add(patch);
    }
    function addClawMarks(lx, lz) {
      for (let i = 0; i < 3; i++) {
        box(0.05, 0.6 + rng() * 0.4, 0.04, 0x8f8672, lx + i * 0.13, 1.2, lz, g, { rotZ: -0.2, material: boneDimMat });
      }
    }
    function addMushrooms(lx, lz, n = 5) {
      for (let i = 0; i < n; i++) {
        const x = lx + (rng() - 0.5) * 2.4;
        const z = lz + (rng() - 0.5) * 2.4;
        const h = 0.12 + rng() * 0.2;
        cyl(0.025, 0.035, h, 4, 0xb9b29a, x, h / 2, z, g);
        sphere(0.09 + rng() * 0.06, 5, 4, 0x6f9e82, x, h + 0.04, z, g, { sy: 0.45, material: glowGreen });
      }
    }

    // Central shrine.
    const center = { x: xAt(6), z: zAt(6) };
    box(2.4, 0.8, 1.4, 0x3a3f37, center.x, 0.4, center.z, g, { material: rockDarkMat });
    box(2.6, 0.12, 1.6, 0x5b5749, center.x, 0.86, center.z, g, { material: boneDimMat });
    addSkull(center.x, center.z, 1.05);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const cx = center.x + Math.cos(a) * 2.4;
      const cz = center.z + Math.sin(a) * 2.4;
      cyl(0.045, 0.06, 0.5, 5, 0xd6c9a8, cx, 0.25, cz, g, { material: boneMat });
      const flame = glowSprite(0xffa85a, 0.55, 0.4);
      flame.position.set(cx, 0.62, cz);
      g.add(flame);
    }
    addBonePile(center.x + 3.4, center.z - 2.6, 12);
    addBlood(center.x - 2.8, center.z + 2.8, 1.7);
    addClawMarks(center.x + 4.4, center.z - 3.8);
    addBrazier(center.x - 4.2, center.z + 3.6);
    addCache(d.x + center.x, d.z + center.z + 3.1, { parts: 2, medkit: 1, bandage: 2, scrap: 6 }, "mazeCache", "Open the deep cache", FLOOR + 0.02);

    // Bone feast room (NW).
    const nw = { x: (xAt(1) + xAt(2)) / 2, z: (zAt(1) + zAt(2)) / 2 };
    box(3.6, 0.2, 1.5, 0x3b3024, nw.x, 0.75, nw.z, g, { material: clothMat });
    for (const side of [-1, 1]) {
      box(0.18, 0.75, 0.18, 0x3b3024, nw.x + side * 1.45, 0.38, nw.z - 0.5, g, { material: clothMat });
      box(0.18, 0.75, 0.18, 0x3b3024, nw.x + side * 1.45, 0.38, nw.z + 0.5, g, { material: clothMat });
    }
    addBonePile(nw.x, nw.z, 14);
    addSkull(nw.x - 1.2, nw.z + 0.2, 0.88);
    addSkull(nw.x + 1.0, nw.z - 0.3, 0.88);
    addBlood(nw.x, nw.z, 2.1);
    addCache(d.x + nw.x, d.z + nw.z - 2.9, { cookedMeat: 1, bandage: 1, scrap: 3 }, "mazeFeastCache", "Search the bone table", FLOOR + 0.02);

    // Hanging room (NE).
    const ne = { x: (xAt(10) + xAt(11)) / 2, z: (zAt(1) + zAt(2)) / 2 };
    for (let i = 0; i < 3; i++) addHangingBody(ne.x + (i - 1) * 1.5, ne.z + (i % 2 ? 0.8 : -0.6));
    addCage(ne.x - 2.0, ne.z + 1.4);
    addBlood(ne.x, ne.z, 2.4);
    addBonePile(ne.x + 2.2, ne.z - 1.6, 9);

    // Meat room (SW).
    const sw = { x: (xAt(1) + xAt(2)) / 2, z: (zAt(10) + zAt(11)) / 2 };
    for (let i = 0; i < 5; i++) {
      const hx = sw.x - 1.8 + (i % 3) * 1.7;
      const hz = sw.z - 1.3 + Math.floor(i / 3) * 2.2;
      cyl(0.02, 0.02, 2.8, 4, 0x4a3524, hx, 4.6, hz, g);
      box(0.55, 1.3, 0.3, 0x5a2520, hx, 2.9, hz, g, { material: meatMat });
    }
    addBlood(sw.x, sw.z, 2.7);
    addBonePile(sw.x + 2.2, sw.z + 1.0, 11);
    addMushrooms(sw.x - 2.2, sw.z - 1.8, 6);

    // Hatchery (SE).
    const se = { x: (xAt(10) + xAt(11)) / 2, z: (zAt(10) + zAt(11)) / 2 };
    addEggCluster(se.x - 1.5, se.z - 0.8);
    addEggCluster(se.x + 1.4, se.z + 0.6);
    addEggCluster(se.x, se.z + 2.0);
    addBonePile(se.x + 2.2, se.z - 2.0, 12);
    addPartPickup(d.x + se.x, FLOOR + 1.0, d.z + se.z, "mazePart", "Take the buried machine part");
    addMushrooms(se.x - 2.4, se.z + 2.2, 7);

    // Flooded room props.
    addHangingBody(poolCx + 3.2, poolCz - 2.0);
    addBonePile(poolCx - 3.4, poolCz + 2.4, 7);

    // Dead-end dressing and scrap.
    const deadEnds = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        let openings = 0;
        if (c > 0 && !wallE[r][c - 1]) openings++;
        if (c < COLS - 1 && !wallE[r][c]) openings++;
        if (r > 0 && !wallS[r - 1][c]) openings++;
        if (r < ROWS - 1 && !wallS[r][c]) openings++;
        if (openings === 1) deadEnds.push({ c, r });
      }
    }
    for (let i = 0; i < Math.min(6, deadEnds.length); i++) {
      const de = deadEnds[Math.floor(rng() * deadEnds.length)];
      const p = { x: xAt(de.c), z: zAt(de.r) };
      addBonePile(p.x, p.z, 8 + Math.floor(rng() * 6));
      if (i % 2 === 0) addClawMarks(p.x + 1.2, p.z - 1.0);
    }
    addNode("scrap", d.x + xAt(2), d.z + zAt(7), { amount: 4, respawn: 9999, y: FLOOR + 0.05 });
    addNode("scrap", d.x + xAt(8), d.z + zAt(11), { amount: 5, respawn: 9999, y: FLOOR + 0.05 });
    addNode("scrap", d.x + xAt(11), d.z + zAt(3), { amount: 3, respawn: 9999, y: FLOOR + 0.05 });

    // Corridor dressing and navigation lights. Most of the maze is lit only
    // by the flashlight, crystals, and the light that leaks from the rooms.
    addMazeLight(xAt(6), zAt(8), 0x8c6a4c, 8, 13, 2.4, 1.5, 0.24);
    addMazeLight(poolCx, poolCz, 0x3d8f82, 8, 15, 2.0, 1.8, 0.3);
    for (let i = 0; i < 16; i++) {
      const c = 1 + Math.floor(rng() * (COLS - 2));
      const r = 1 + Math.floor(rng() * (ROWS - 2));
      addMushrooms(xAt(c) + (rng() - 0.5) * 3.0, zAt(r) + (rng() - 0.5) * 3.0, 3);
    }
    for (let i = 0; i < 20; i++) {
      const c = 1 + Math.floor(rng() * (COLS - 2));
      const r = 1 + Math.floor(rng() * (ROWS - 2));
      const x = xAt(c) + (rng() - 0.5) * 4.0;
      const z = zAt(r) + (rng() - 0.5) * 4.0;
      const h = 0.6 + rng() * 1.2;
      cyl(0.05, 0.16, h, 4, 0x5f9f92, x, h / 2, z, g, { material: i % 2 ? glowGreen : boneDimMat });
      const gl = glowSprite(0x5f9f92, 0.7, 0.15);
      gl.position.set(x, h * 0.6, z);
      g.add(gl);
    }
    for (let i = 0; i < 28; i++) {
      const c = 1 + Math.floor(rng() * (COLS - 2));
      const r = 1 + Math.floor(rng() * (ROWS - 2));
      const x = xAt(c) + (rng() - 0.5) * 4.5;
      const z = zAt(r) + (rng() - 0.5) * 4.5;
      const h = 0.5 + rng() * 2.1;
      cyl(0.08 + rng() * 0.1, 0.3 + rng() * 0.14, h, 5, 0x3b403a, x, H - h / 2, z, g, { rotZ: Math.PI });
    }

    // Warm spot near the sinkhole entrance.
    addBrazier(xAt(5) + 2.3, zAt(1) + 0.6);

    // Scare zones.
    caveMaze.scares.push(
      { id: "deepEntry", type: "whisper", x: d.x + xAt(6), z: d.z + zAt(2), r: 5.2, text: "The dark down here has weight." },
      { id: "deepLightsOut", type: "lights", x: d.x + xAt(6), z: d.z + zAt(8), r: 4.8, text: "Every torch goes out at once." },
      { id: "deepFeast", type: "jumpscare", x: d.x + nw.x, z: d.z + nw.z, r: 5.2, text: "The bones on the table are still warm." },
      { id: "deepHanging", type: "whisper", x: d.x + ne.x, z: d.z + ne.z, r: 5.0, text: "Something turns slowly above you." },
      { id: "deepMeat", type: "crawlers", x: d.x + sw.x, z: d.z + sw.z, r: 5.4, count: 3 },
      { id: "deepHatchery", type: "jumpscare", x: d.x + se.x, z: d.z + se.z, r: 5.4, text: "The eggs are breathing." },
      { id: "deepPool", type: "pool", x: d.x + poolCx, z: d.z + poolCz, r: 6.2 },
      { id: "deepTremor", type: "tremor", x: d.x + center.x, z: d.z + center.z, r: 6.0 },
      { id: "deepCrawl", type: "crawlers", x: d.x + xAt(3), z: d.z + zAt(6), r: 4.6, count: 2 }
    );

    return g;
  }

  // -------------------------------------------------------------------------
  // Abandoned camps
  // -------------------------------------------------------------------------

  const campSites = [];

  function buildAbandonedCamp(id) {
    const d = landmarks[id];
    const g = landmarkRoot(id);
    const rot = (hash2(d.x, d.z) - 0.5) * 1.2;
    makeTent(g, -3.4, -1.4, rot, 0x2a332c);
    if (hash2(d.z, d.x) > 0.35) makeTent(g, 3.0, 1.8, rot + 0.7, 0x34382e);
    // Cold fire ring and charred logs.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      sphere(0.16, 5, 4, 0x4d5148, Math.cos(a) * 0.7, 0.1, Math.sin(a) * 0.7, g, { sy: 0.6 });
    }
    for (let i = 0; i < 3; i++) {
      const log = cyl(0.06, 0.08, 1.0, 5, 0x2b2119, 0, 0.14, 0, g);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = i * 0.9;
    }
    makeCrate(g, 2.2, 0, -2.0, 0.8, 0.4);
    makeBarrel(g, -2.2, 0, 2.2, 0.8);
    addCircleSolid(d.x - 3.4, d.z - 1.4, 1.4, "abandonedTent");
    addCircleSolid(d.x + 3.0, d.z + 1.8, 1.2, "abandonedTent");
    addCache(d.x + 2.4, d.z + 2.5, { parts: 1, scrap: 3, bandage: 1, berries: 2 }, `${id}Cache`, "Search the abandoned camp");
    addNode("scrap", d.x - 3.8, d.z + 2.8, { amount: 3, respawn: 9999 });
    campSites.push({
      id,
      x: d.x,
      z: d.z,
      triggered: false,
      ambush: { x: d.x - 2.5, z: d.z - 3.2 },
    });
    return g;
  }

  // Build all landmarks.
  buildCommunityBunker();
  buildWreck();
  buildBunker();
  buildRuins();
  buildLighthouse();
  buildCave();
  buildCaveMaze();
  buildPond();
  for (const id of ["camp1", "camp2", "camp3", "camp4", "camp5"]) buildAbandonedCamp(id);

  // Ambient rabbits and crabs.
  for (let i = 0; i < 28; i++) {
    let x = 0;
    let z = 0;
    let ok = false;
    for (let k = 0; k < 80 && !ok; k++) {
      x = (rng() - 0.5) * 540;
      z = (rng() - 0.5) * 540;
      const h = heightAt(x, z);
      ok = h > 2.5 && h < 28 && !inClearing(x, z, -4);
    }
    if (!ok) continue;
    const mesh = makeRabbit();
    const y = heightAt(x, z);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.9 + rng() * 0.35);
    mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    root.add(mesh);
    animals.push({
      kind: "rabbit",
      mesh,
      x,
      y,
      z,
      hx: x,
      hz: z,
      angle: rng() * 6.28,
      phase: rng() * 6.28,
      alive: true,
      flee: 0,
      meat: 2,
    });
  }
  for (let i = 0; i < 22; i++) {
    const a = rng() * Math.PI * 2;
    let lo = 220;
    let hi = 500;
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (heightAt(Math.cos(a) * mid, Math.sin(a) * mid) > 0.15) lo = mid;
      else hi = mid;
    }
    const r = lo - 8 - rng() * 28;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = heightAt(x, z);
    if (h < 0.1 || h > 2.2) continue;
    const mesh = makeCrab();
    mesh.position.set(x, h, z);
    mesh.scale.setScalar(0.8 + rng() * 0.4);
    root.add(mesh);
    animals.push({
      kind: "crab",
      mesh,
      x,
      y: h,
      z,
      hx: x,
      hz: z,
      angle: rng() * 6.28,
      phase: rng() * 6.28,
      alive: true,
      flee: 0,
      meat: 1,
    });
  }

  // Fireflies around the pond.
  const fireflyGeo = new THREE.BufferGeometry();
  const fireflyPos = [];
  for (let i = 0; i < 90; i++) {
    const a = rng() * 6.28;
    const r = 4 + rng() * 20;
    fireflyPos.push(POND.x + Math.cos(a) * r, POND_LEVEL + 0.4 + rng() * 2.2, POND.z + Math.sin(a) * r);
  }
  fireflyGeo.setAttribute("position", new THREE.Float32BufferAttribute(fireflyPos, 3));
  const fireflyMat = new THREE.PointsMaterial({
    map: glowTexture(),
    color: 0xffdc8a,
    size: 1.0,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  fireflies.visible = false;
  root.add(fireflies);

  // Rain for the final stand.
  const rainCount = 850;
  const rainGeo = new THREE.BufferGeometry();
  const rainPositions = new Float32Array(rainCount * 6);
  const rainDrops = [];
  for (let i = 0; i < rainCount; i++) {
    rainDrops.push({ x: (rng() - 0.5) * 44, z: (rng() - 0.5) * 44, y: rng() * 38, len: 0.5 + rng() * 0.9 });
  }
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0x9fb6b3, transparent: true, opacity: 0.22, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.visible = false;
  root.add(rain);

  // -------------------------------------------------------------------------
  // Map outline
  // -------------------------------------------------------------------------

  const mapOutline = [];
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2;
    let lo = 60;
    let hi = 500;
    for (let k = 0; k < 26; k++) {
      const mid = (lo + hi) / 2;
      if (heightAt(Math.cos(a) * mid, Math.sin(a) * mid) > 0.1) lo = mid;
      else hi = mid;
    }
    const r = (lo + hi) / 2;
    mapOutline.push({ x: Math.cos(a) * r, z: Math.sin(a) * r });
  }
  const mapData = {
    outline: mapOutline,
    landmarks: Object.values(landmarks).map((d) => ({ id: d.id, name: d.name, x: d.x, z: d.z, icon: d.icon })),
    pond: { x: POND.x, z: POND.z, r: 20, level: POND_LEVEL },
    shore: { x: landmarks.shore.x, z: landmarks.shore.z },
  };

  // -------------------------------------------------------------------------
  // Atmosphere update
  // -------------------------------------------------------------------------

  scene.fog = new THREE.FogExp2(0x6d817b, 0.0036);
  scene.background = new THREE.Color(0x6d817b);

  const sunDir = new THREE.Vector3();
  const activeDir = new THREE.Vector3();
  const lightColor = new THREE.Color();
  let lastPlayerPos = new THREE.Vector3();

  function setHour(h) {
    state.hour = ((h % 24) + 24) % 24;
  }
  function setStorm(on) {
    state.storm = !!on;
    rain.visible = state.storm;
    rainMat.opacity = state.storm ? 0.22 : 0;
  }

  // Player-facing floor and water queries. Outside, these are just the
  // heightfield. Inside the Deep they use the maze floor and flooded basin.
  function floorAt(x, z) {
    if (state.underground) {
      for (const pool of caveMaze.pools) {
        if (x > pool.x0 && x < pool.x1 && z > pool.z0 && z < pool.z1) return pool.bottom;
      }
      return caveMaze.floorY;
    }
    return heightAt(x, z);
  }

  function waterLevelAt(x, z) {
    if (state.underground) {
      for (const pool of caveMaze.pools) {
        if (x > pool.x0 && x < pool.x1 && z > pool.z0 && z < pool.z1) return pool.level;
      }
      return null;
    }
    if (Math.hypot(x - POND.x, z - POND.z) <= POND_RADIUS + 1.5) return POND_LEVEL;
    if (heightAt(x, z) < 0.18) return 0.02;
    return null;
  }

  function setUnderground(on) {
    state.underground = !!on;
  }

  function setCaveLights(on) {
    for (const entry of caveMaze.lights) {
      entry.light.intensity = on ? entry.base * 0.58 : 0;
      if (entry.glow) entry.glow.material.opacity = on ? entry.baseGlow * 0.8 : 0.015;
    }
  }
  function setBeaconFuses(n) {
    state.beaconFuses = n;
    for (let i = 0; i < beaconSockets.length; i++) {
      beaconSockets[i].material = basic(i < n ? 0x8fd27a : 0x5d221b);
    }
    if (landmarkGroups.beaconGlow) {
      landmarkGroups.beaconGlow.material.color.setHex(n >= 2 ? 0x9edc7c : 0xff4b30);
    }
  }
  function setBeacon(on) {
    state.beaconLit = !!on;
    if (beamInner) {
      beamInner.visible = state.beaconLit;
      beamPivot.userData.outer.visible = state.beaconLit;
    }
    if (beaconLamp) beaconLamp.material.color.setHex(state.beaconLit ? 0xfff1b0 : 0xff9c4e);
    if (beaconLamp) beaconLamp.material.opacity = state.beaconLit ? 0.95 : 0.65;
    if (beaconLamp) beaconLamp.scale.setScalar(state.beaconLit ? 10 : 5.2);
    if (beaconRoomLight) {
      beaconRoomLight.color.setHex(state.beaconLit ? 0xfff0c0 : 0xff9c4e);
      beaconRoomLight.intensity = state.beaconLit ? 4.4 : 0.5;
    }
    if (beaconSpot) beaconSpot.intensity = state.beaconLit ? 5 : 0;
    if (landmarkGroups.beaconGlow) landmarkGroups.beaconGlow.material.color.setHex(state.beaconLit ? 0x9edc7c : 0xff4b30);
  }

  function activeLight(hour) {
    const dayT = (hour - 6) / 12;
    const nightT = ((hour + 24) % 24 - 18) / 12;
    if (hour >= 6 && hour < 18) {
      const t = clamp(dayT, 0, 1);
      sunDir.set(Math.cos(t * Math.PI), Math.sin(t * Math.PI) * 0.92, 0.32 + Math.sin(t * Math.PI) * 0.08).normalize();
      return true;
    }
    const t = clamp(nightT, 0, 1);
    const nt = t < 0 ? t + 1 : t;
    sunDir.set(Math.cos(nt * Math.PI + Math.PI), Math.sin(nt * Math.PI) * 0.9, 0.3).normalize();
    return false;
  }

  function applyAtmosphere(playerPos) {
    const q = skyAt(state.hour);
    let hemiInt = q.hemi;
    let sunInt = q.sun;
    let fogDensity = q.density;
    let top = q.top;
    let horizon = q.horizon;
    let fogCol = q.fog;
    if (state.storm) {
      top = top.clone().lerp(new THREE.Color(0x101a1c), 0.5);
      horizon = horizon.clone().lerp(new THREE.Color(0x26302e), 0.5);
      fogCol = fogCol.clone().lerp(new THREE.Color(0x18221f), 0.45);
      hemiInt *= 0.72;
      sunInt *= 0.55;
      fogDensity *= 1.55;
    }
    scene.fog.color.copy(fogCol);
    scene.fog.density = fogDensity;
    scene.background.copy(fogCol);
    skyMat.uniforms.uTop.value.copy(top);
    skyMat.uniforms.uHorizon.value.copy(horizon);
    skyMat.uniforms.uGlow.value = state.storm ? 0.25 : 1;
    sunLight.color.copy(q.light);
    sunLight.intensity = sunInt;
    hemi.intensity = hemiInt;
    starMat.opacity = clamp(q.night - (state.storm ? 0.2 : 0), 0, 1) * 0.9;
    fireflyMat.opacity = q.night > 0.45 ? 0.7 : 0;
    fireflies.visible = q.night > 0.45;
    moonSprite.material.opacity = q.night * 0.6;
    sunSprite.material.opacity = q.night < 0.7 ? 0.8 : 0.05;
    cloudMat.color.copy(horizon).multiplyScalar(0.75);
    foamMat.opacity = 0.1 + Math.sin(state.clock * 0.8) * 0.03;
    oceanMat.uniforms.uDeep.value.copy(new THREE.Color(0x0a1c20)).lerp(new THREE.Color(0x18252a), q.night * 0.4);
    pondMat.uniforms.uDeep.value.copy(new THREE.Color(0x11231e)).lerp(new THREE.Color(0x0d1715), q.night * 0.4);
    const isDay = activeLight(state.hour);
    activeDir.copy(sunDir);
    skyMat.uniforms.uSunDir.value.copy(activeDir);
    skyMat.uniforms.uSunColor.value.copy(q.light);
    // Sun/moon visuals follow the camera so the sky does not parallax.
    const focus = playerPos || lastPlayerPos;
    if (focus) lastPlayerPos.copy(focus);
    sky.position.copy(lastPlayerPos);
    sky.position.y = 0;
    stars.position.copy(lastPlayerPos);
    stars.position.y = 0;
    // sunDir points at whichever body is up; the other one sits opposite.
    sunSprite.position.copy(lastPlayerPos).addScaledVector(activeDir, isDay ? 820 : -820);
    moonSprite.position.copy(lastPlayerPos).addScaledVector(activeDir, isDay ? -820 : 820);
    sunSprite.visible = isDay;
    moonSprite.visible = !isDay;
    // Directional light follows the player and the active body.
    sunLight.position.copy(lastPlayerPos).addScaledVector(activeDir, 95);
    sunLight.position.y += 30;
    sunLight.target.position.copy(lastPlayerPos);
    sunLight.target.position.y = lastPlayerPos.y || 0;
    sunLight.target.updateMatrixWorld();
    flashlight.position.copy(lastPlayerPos);
    flashlight.position.y += 1.4;
    // Clouds drift and pick up the current haze.
    for (const cl of clouds) {
      cl.position.x += 0.02;
      if (cl.position.x > 650) cl.position.x = -650;
    }
    // Birds at day, hidden at night.
    for (const b of birds) {
      b.mesh.visible = q.night < 0.55;
    }
    if (state.underground) {
      scene.fog.color.setHex(0x020303);
      scene.fog.density = 0.04;
      scene.background.setHex(0x020303);
      hemi.intensity = 0.035;
      sunLight.intensity = 0;
      starMat.opacity = 0;
      fireflyMat.opacity = 0;
      fireflies.visible = false;
      moonSprite.visible = false;
      sunSprite.visible = false;
      skyMat.uniforms.uTop.value.setHex(0x010101);
      skyMat.uniforms.uHorizon.value.setHex(0x020202);
      skyMat.uniforms.uGlow.value = 0;
    }
  }

  // -------------------------------------------------------------------------
  // Updaters
  // -------------------------------------------------------------------------

  const _tmp = new THREE.Vector3();
  function updateAnimals(dt, playerPos) {
    for (const a of animals) {
      if (!a.alive) continue;
      const dx = playerPos.x - a.x;
      const dz = playerPos.z - a.z;
      const d = Math.hypot(dx, dz);
      const scared = d < (a.kind === "crab" ? 6 : 8);
      if (scared) a.flee = 2.2;
      if (a.flee > 0) a.flee -= dt;
      const wantFlee = a.flee > 0 && d < 14;
      if (wantFlee) {
        a.angle = Math.atan2(a.x - playerPos.x, a.z - playerPos.z);
      } else if (rng() < dt * 0.25) {
        a.angle += (rng() - 0.5) * 2.2;
      }
      const homeDist = Math.hypot(a.x - a.hx, a.z - a.hz);
      if (homeDist > 14 && !wantFlee) a.angle = Math.atan2(a.hx - a.x, a.hz - a.z);
      const speed = a.kind === "crab" ? 1.4 : 1.85;
      const nx = a.x + Math.sin(a.angle) * speed * dt * (wantFlee ? 2.4 : 1);
      const nz = a.z + Math.cos(a.angle) * speed * dt * (wantFlee ? 2.4 : 1);
      const nh = heightAt(nx, nz);
      if (nh > 1.2 && nh < 14 && slopeAt(nx, nz) < 1.2) {
        a.x = nx;
        a.z = nz;
      } else {
        a.angle += Math.PI * 0.7;
      }
      a.y = heightAt(a.x, a.z);
      a.phase += dt * (wantFlee ? 13 : 5.2);
      const hop = a.kind === "rabbit" ? Math.abs(Math.sin(a.phase)) * (wantFlee ? 0.22 : 0.08) : 0;
      a.mesh.position.set(a.x, a.y + hop, a.z);
      a.mesh.rotation.y = a.angle;
      if (a.kind === "crab") {
        a.mesh.rotation.z = Math.sin(a.phase * 2.1) * 0.08;
      }
    }
  }

  function updateFireflies(dt) {
    if (!fireflies.visible) return;
    const pos = fireflyGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      pos.setY(i, POND_LEVEL + 0.4 + ((y - POND_LEVEL + 0.4 + Math.sin(state.clock * 0.8 + i) * 0.002) % 2.2 + 2.2) % 2.2);
    }
    pos.needsUpdate = true;
    fireflies.position.x = Math.sin(state.clock * 0.07) * 1.4;
    fireflies.position.z = Math.cos(state.clock * 0.05) * 1.2;
  }

  function updateRain(dt, playerPos) {
    if (!rain.visible) return;
    rain.position.set(playerPos.x, 0, playerPos.z);
    const arr = rainGeo.attributes.position.array;
    for (let i = 0; i < rainDrops.length; i++) {
      const d = rainDrops[i];
      d.y -= dt * 22;
      d.x += dt * 2.4;
      if (d.y < -2) {
        d.y = 34 + rng() * 6;
        d.x = (rng() - 0.5) * 44;
        d.z = (rng() - 0.5) * 44;
      }
      const k = i * 6;
      arr[k] = d.x;
      arr[k + 1] = d.y;
      arr[k + 2] = d.z;
      arr[k + 3] = d.x - 0.04;
      arr[k + 4] = d.y - d.len;
      arr[k + 5] = d.z;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }

  function update(dt, playerPos) {
    state.clock += dt;
    lastPlayerPos.copy(playerPos);
    applyAtmosphere(playerPos);
    // Slide the blast door panels toward their target.
    if (bunkerInfo.doorPanels) {
      const p = bunkerInfo.doorPanels;
      const target = p.breached ? 3.35 : p.closed ? 1.55 : 5.15;
      const k = Math.min(1, dt * 6);
      p.left.position.x += (-target - p.left.position.x) * k;
      p.right.position.x += (target - p.right.position.x) * k;
      if (bunkerInfo.doorJolt > 0) {
        bunkerInfo.doorJolt = Math.max(0, bunkerInfo.doorJolt - dt * 4.5);
        const j = (Math.random() - 0.5) * 0.09 * bunkerInfo.doorJolt;
        p.left.position.z = 19.82 + j;
        p.right.position.z = 19.82 - j;
      } else {
        p.left.position.z += (19.82 - p.left.position.z) * k;
        p.right.position.z += (19.82 - p.right.position.z) * k;
      }
    }
    if (bunkerInfo.ventBlades) {
      if (bunkerInfo.ventJolt > 0) bunkerInfo.ventJolt = Math.max(0, bunkerInfo.ventJolt - dt * 5);
      const jolt = bunkerInfo.ventJolt || 0;
      for (const blade of bunkerInfo.ventBlades) {
        const base = blade.userData.baseZ || 0;
        blade.rotation.z = base + (jolt > 0 ? (Math.random() - 0.5) * 0.5 * jolt : 0);
      }
    }
    // Water and weather.
    oceanMat.uniforms.uTime.value = state.clock;
    pondMat.uniforms.uTime.value = state.clock * 0.8;
    starMat.opacity *= 1;
    updateRain(dt, playerPos);
    updateFireflies(dt);
    // Campfires.
    for (const fire of campfires) {
      if (!fire.permanent) {
        fire.fuel -= dt;
        if (fire.fuel <= 0 && fire.lit) {
          fire.lit = false;
          fire.light.visible = false;
          fire.flames.forEach((f) => { f.visible = false; });
          fire.glow.visible = false;
        }
      }
      if (fire.lit) {
        const t = state.clock * 9 + fire.x;
        const flicker = 0.82 + Math.sin(t) * 0.12 + Math.sin(t * 2.3) * 0.06;
        fire.light.intensity = 16 * fire.scale * flicker;
        fire.flames.forEach((f, i) => {
          f.scale.y = 0.86 + Math.sin(t * 1.7 + i * 1.4) * 0.18;
          f.rotation.y = t * 0.3 + i;
        });
        fire.glow.material.opacity = 0.35 + flicker * 0.16;
      }
    }
    // Lighthouse beam.
    if (beamPivot && state.beaconLit) {
      beamPivot.rotation.y += dt * 0.24;
      if (beaconSpot) {
        // The beam and its target both live in the lighthouse group's local space.
        beaconSpot.target.position.set(
          Math.cos(beamPivot.rotation.y) * 80,
          14.8,
          -Math.sin(beamPivot.rotation.y) * 80
        );
        beaconSpot.target.updateMatrixWorld();
      }
    } else if (beamPivot) {
      beamPivot.rotation.y += dt * 0.035;
    }
    if (beaconLamp) {
      const pulse = 0.52 + Math.sin(state.clock * 2.2) * 0.1;
      if (!state.beaconLit) beaconLamp.material.opacity = pulse;
    }
    if (beaconRoomLight && !state.beaconLit) {
      beaconRoomLight.intensity = 0.48 + Math.sin(state.clock * 2.2) * 0.12;
    }
    // Quest-like machine parts.
    for (const f of partPickups) {
      if (f.taken) continue;
      f.mesh.position.y = f.pos.y + Math.sin(state.clock * 2 + f.pos.x) * 0.06;
      f.mesh.rotation.y += dt * 0.7;
      f.glow.position.y = f.mesh.position.y;
      f.glow.material.opacity = 0.38 + Math.sin(state.clock * 2.5 + 1) * 0.1;
    }
    // Node respawns.
    for (const n of nodes) {
      if (!n.active && n.respawnAt && state.clock >= n.respawnAt) {
        n.active = true;
        n.mesh.visible = true;
        n.respawnAt = 0;
        if (n.interactable) n.interactable.active = true;
      }
      if (n.glint) {
        const d = Math.hypot(n.x - lastPlayerPos.x, n.z - lastPlayerPos.z);
        const visible = n.active && d < 11;
        n.glint.visible = visible;
        if (visible) {
          n.glint.material.opacity = 0.13 + Math.min(0.16, (11 - d) * 0.02) + Math.sin(state.clock * 2.2 + n.x) * 0.03;
        }
      }
    }
    // Animals.
    updateAnimals(dt, playerPos);
    // Birds.
    for (const b of birds) {
      if (!b.mesh.visible) break;
      b.angle += dt * b.speed;
      b.flap += dt * 7;
      const x = Math.cos(b.angle) * b.radius;
      const z = Math.sin(b.angle) * b.radius;
      b.mesh.position.set(x, 58 + Math.sin(b.angle * 3) * 8, z);
      b.mesh.rotation.y = -b.angle + Math.PI / 2;
      const w = b.mesh.userData.wings;
      if (w) {
        w[0].rotation.x = Math.sin(b.flap) * 0.6;
        w[1].rotation.x = -Math.sin(b.flap) * 0.6;
      }
    }
    // Smoke from the wreck.
    if (landmarkGroups.wreckSmoke) {
      landmarkGroups.wreckSmoke.forEach((s, i) => {
        s.position.y += dt * (0.35 + i * 0.06);
        s.position.x += dt * 0.12;
        s.material.opacity = 0.18 * (1 - (s.position.y - 2.4) / 10);
        if (s.position.y > 10) s.position.y = 2.4 + i * 0.2;
      });
    }
    // Pond rings.
    if (landmarkGroups.fishRings) {
      for (const f of landmarkGroups.fishRings) {
        f.phase += dt * 0.7;
        const s = 1 + ((f.phase % 4) / 4) * 4;
        f.mesh.scale.setScalar(s);
        f.mesh.material.opacity = 0.22 * (1 - (f.phase % 4) / 4);
      }
    }
    // NPC idle motion. They turn toward the player when spoken to.
    if (landmarkGroups.tokarPos) {
      const t = landmarkGroups.tokarPos;
      const tokar = interactables.find((i) => i.kind === "tokar")?.npc;
      if (tokar) {
        tokar.rotation.z = Math.sin(state.clock * 0.7) * 0.015;
        tokar.position.y = t.y + Math.sin(state.clock * 1.1 + 0.4) * 0.015;
        const dx = lastPlayerPos.x - t.x;
        const dz = lastPlayerPos.z - t.z;
        if (Math.hypot(dx, dz) < 7.5) {
          const target = Math.atan2(dx, dz);
          const diff = Math.atan2(Math.sin(target - tokar.rotation.y), Math.cos(target - tokar.rotation.y));
          tokar.rotation.y += diff * Math.min(1, dt * 4);
        }
      }
    }
    if (landmarkGroups.veraPos) {
      const v = interactables.find((i) => i.kind === "vera")?.npc;
      if (v) {
        v.rotation.z = Math.sin(state.clock * 0.6 + 2) * 0.012;
        v.position.y = bunkerInfo.floorY + Math.sin(state.clock * 0.9 + 2) * 0.012;
        const dx = lastPlayerPos.x - landmarkGroups.veraPos.x;
        const dz = lastPlayerPos.z - landmarkGroups.veraPos.z;
        if (Math.hypot(dx, dz) < 6.5) {
          const target = Math.atan2(dx, dz);
          const diff = Math.atan2(Math.sin(target - v.rotation.y), Math.cos(target - v.rotation.y));
          v.rotation.y += diff * Math.min(1, dt * 4);
        }
      }
    }
    if (landmarkGroups.residents) {
      for (const r of landmarkGroups.residents) {
        if (!r.mesh) continue;
        r.mesh.rotation.z = Math.sin(state.clock * 0.4 + r.phase) * 0.012;
      }
    }
    // Palm sway.
    for (const p of palmData) {
      if (!p.mesh) continue;
      p.mesh.rotation.z = Math.sin(state.clock * 0.45 + p.rot) * 0.012;
    }
    // Flashlight beam follows the camera each frame in main.
  }

  function gatherNode(node) {
    if (!node.active) return null;
    node.active = false;
    node.mesh.visible = false;
    node.respawnAt = state.clock + node.respawn;
    if (node.interactable) node.interactable.active = false;
    return { item: node.item, amount: node.amount };
  }

  function findTreeInFront(origin, dir, maxDist = 3.4) {
    let best = null;
    for (const tree of treeData) {
      if (!tree.alive) continue;
      const dx = tree.x - origin.x;
      const dz = tree.z - origin.z;
      const d = Math.hypot(dx, dz);
      if (d > maxDist || d < 0.01) continue;
      const dot = (dx * dir.x + dz * dir.z) / d;
      if (dot < 0.35) continue;
      if (!best || d < best.d) best = { tree, d, dot };
    }
    return best;
  }

  function chopTree(tree, damage = 1) {
    if (!tree.alive) return { felled: false };
    tree.hp -= damage;
    if (tree.hp <= 0) {
      tree.alive = false;
      if (tree.solid) tree.solid.disabled = true;
      writeTreeMatrices(tree);
      trunkMesh.instanceMatrix.needsUpdate = true;
      for (const m of leafLayers) m.instanceMatrix.needsUpdate = true;
      return { felled: true, wood: 3 };
    }
    return { felled: false, hp: tree.hp };
  }

  function findAnimalInFront(origin, dir, maxDist = 2.8) {
    let best = null;
    for (const a of animals) {
      if (!a.alive) continue;
      const dx = a.x - origin.x;
      const dz = a.z - origin.z;
      const d = Math.hypot(dx, dz);
      if (d > maxDist || d < 0.01) continue;
      const dot = (dx * dir.x + dz * dir.z) / d;
      if (dot < 0.15) continue;
      if (!best || d < best.d) best = { animal: a, d, dot };
    }
    return best;
  }

  function killAnimal(animal) {
    if (!animal.alive) return null;
    animal.alive = false;
    animal.mesh.visible = false;
    return { item: "rawMeat", amount: animal.meat };
  }

  function fireNear(x, z, radius = 0) {
    let best = null;
    for (const f of campfires) {
      if (!f.lit) continue;
      const d = Math.hypot(x - f.x, z - f.z);
      if (d <= (radius || f.safeRadius)) {
        if (!best || d < best.d) best = { fire: f, d };
      }
    }
    return best;
  }

  function addCampfire(x, z, opts = {}) {
    return createCampfire(x, z, opts);
  }

  function getSpawn() {
    return bunkerInfo.spawn.clone();
  }

  function teleportPoint(id) {
    const d = landmarks[id];
    if (!d) return null;
    const pos = new THREE.Vector3(d.x, heightAt(d.x, d.z), d.z);
    if (id === "shore") pos.set(d.x, heightAt(d.x, d.z), d.z);
    return pos;
  }

  // Interactable lookup for the HUD prompt. Quest items win ties so a scrap
  // pile can never bury the machine part the player came here to find.
  function nearestInteractable(pos, maxRadius = 4) {
    let best = null;
    let bestScore = Infinity;
    for (const item of interactables) {
      if (item.active === false) continue;
      const dx = pos.x - item.pos.x;
      const dz = pos.z - item.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > (item.radius || maxRadius)) continue;
      const priority = item.kind === "part" || item.kind === "fuse" ? 1.6 : item.kind === "cache" ? 0.8 : item.kind === "tokar" || item.kind === "vera" ? 0.5 : 0;
      const score = d - priority;
      if (score < bestScore) {
        bestScore = score;
        best = { item, d, dist3: item.pos.distanceTo(pos) };
      }
    }
    return best;
  }

  // Keep a reference to the interactable on each node, for prompts after respawn.
  for (const item of interactables) {
    if (item.node) item.node.interactable = item;
  }

  function setBunkerDoorHealth(ratio) {
    const r = Math.max(0, Math.min(1, Number(ratio) || 0));
    bunkerInfo.doorHealth = r;
    const closed = bunkerInfo.doorPanels?.closed;
    const color = !closed
      ? (bunkerInfo.doorWarning ? 0xd23b2a : 0x6da36a)
      : r > 0.65 ? 0x6da36a : r > 0.3 ? 0xd6a14a : 0xd23b2a;
    if (bunkerInfo.doorLampMat) bunkerInfo.doorLampMat.color.setHex(color);
    if (bunkerInfo.doorLampGlow) bunkerInfo.doorLampGlow.material.color.setHex(color);
    const lit = Math.ceil(r * 5);
    for (const gauge of [bunkerInfo.doorGauge, bunkerInfo.doorGaugeOutside]) {
      if (!gauge) continue;
      for (let i = 0; i < gauge.length; i++) {
        const on = i < lit;
        const segColor = !on ? 0x161b17 : r > 0.65 ? 0x6da36a : r > 0.3 ? 0xd6a14a : 0xd23b2a;
        gauge[i].material.color.setHex(segColor);
      }
    }
  }

  function setBunkerDoorClosed(closed) {
    if (!bunkerInfo.doorPanels) return;
    bunkerInfo.doorPanels.closed = !!closed;
    bunkerInfo.doorPanels.breached = false;
    bunkerInfo.doorWarning = false;
    if (bunkerInfo.breachEyes) bunkerInfo.breachEyes.visible = false;
    if (bunkerInfo.breachGlow) bunkerInfo.breachGlow.visible = false;
    if (bunkerInfo.doorSolid) bunkerInfo.doorSolid.disabled = !closed;
    setBunkerDoorHealth(bunkerInfo.doorHealth ?? 1);
  }

  function setBunkerBreach() {
    if (!bunkerInfo.doorPanels) return;
    bunkerInfo.doorPanels.breached = true;
    bunkerInfo.doorPanels.closed = true;
    if (bunkerInfo.doorSolid) bunkerInfo.doorSolid.disabled = true;
    if (bunkerInfo.breachEyes) bunkerInfo.breachEyes.visible = true;
    if (bunkerInfo.breachGlow) bunkerInfo.breachGlow.visible = true;
    setBunkerDoorHealth(0);
    joltBunkerDoor(2.8);
  }

  function setBunkerDoorWarning(on) {
    const next = !!on;
    if (bunkerInfo.doorWarning === next) return;
    bunkerInfo.doorWarning = next;
    setBunkerDoorHealth(bunkerInfo.doorHealth ?? 1);
  }

  function joltBunkerDoor(strength = 1) {
    bunkerInfo.doorJolt = Math.max(bunkerInfo.doorJolt || 0, strength);
  }

  function rattleVent(strength = 1) {
    bunkerInfo.ventJolt = Math.max(bunkerInfo.ventJolt || 0, strength);
  }

  function bunkerDoorClosed() {
    return !!(bunkerInfo.doorPanels && bunkerInfo.doorPanels.closed);
  }

  applyAtmosphere(SPAWN);

  return {
    root,
    landmarks,
    mapData,
    interactables,
    nodes,
    trees: treeData,
    animals,
    solids,
    campfires,
    tokarPos: landmarkGroups.tokarPos,
    veraPos: landmarkGroups.veraPos,
    pond: { x: POND.x, z: POND.z, level: POND_LEVEL, r: POND_RADIUS },
    caveMaze,
    spawn: bunkerInfo.spawn,
    bunker: bunkerInfo,
    cave: caveInfo,
    campSites,
    isInsideBunker,
    setBunkerDoorClosed,
    setBunkerDoorHealth,
    setBunkerDoorWarning,
    setBunkerBreach,
    joltBunkerDoor,
    rattleVent,
    bunkerDoorClosed,
    flashlight,
    sunLight,
    hemi,
    sky,
    ocean,
    terrain,
    state,
    heightAt,
    floorAt,
    waterLevelAt,
    slopeAt,
    surfaceAt,
    resolveCollisions,
    nearestInteractable,
    gatherNode,
    findTreeInFront,
    chopTree,
    findAnimalInFront,
    killAnimal,
    fireNear,
    addCampfire,
    createCampfire,
    getSpawn,
    teleportPoint,
    setHour,
    setStorm,
    setUnderground,
    setCaveLights,
    setBeacon,
    setBeaconFuses,
    update,
    distanceToPath,
    get beaconLit() { return state.beaconLit; },
    get storm() { return state.storm; },
    get hour() { return state.hour; },
    get clock() { return state.clock; },
    get underground() { return state.underground; },
  };
}
