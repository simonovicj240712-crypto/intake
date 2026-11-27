import * as THREE from "three";

// The INTAKE palette. Kept deliberately desaturated so firelight and the
// lighthouse beam are the only warm things that read at night.
export const C = {
  black: 0x050606,
  ink: 0x090d0d,
  deep: 0x0d1514,
  teal: 0x17302d,
  teal2: 0x21443d,
  rust: 0x6e3522,
  rust2: 0x9e4a2a,
  orange: 0xc57a35,
  sodium: 0xd6a14a,
  metal: 0x3a4644,
  metal2: 0x55615b,
  pale: 0xb9b6a6,
  paper: 0xd8d2c0,
  wood: 0x3a2618,
  wood2: 0x533522,
  flesh: 0x8a5c42,
  cloth: 0x2a3532,
  green: 0x85a66a,
  red: 0x7d1f16,
};

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + "|" + JSON.stringify(opts);
  if (matCache.has(key)) return matCache.get(key);
  const m = toonMat(color, opts);
  matCache.set(key, m);
  return m;
}

export function basic(color, opts = {}) {
  return new THREE.MeshBasicMaterial({ color, ...opts });
}

let _toonGradient = null;
export function toonGradient() {
  if (_toonGradient) return _toonGradient;
  const data = new Uint8Array([60, 150, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _toonGradient = tex;
  return tex;
}

export function toonMat(color, opts = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: toonGradient(),
    ...opts,
  });
}

const _outlineMat = new THREE.MeshBasicMaterial({
  color: 0x070b09,
  side: THREE.BackSide,
});

export function outlineGroup(group, thickness = 1.035) {
  if (!group) return group;
  const outline = group.clone(true);
  outline.scale.multiplyScalar(thickness);
  outline.traverse((obj) => {
    if (obj.isMesh) {
      obj.material = _outlineMat;
      obj.userData.outline = true;
      obj.castShadow = false;
    }
  });
  group.add(outline);
  return group;
}

export function box(w, h, d, color, x, y, z, parent, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opts.material || mat(color, opts.mat || {}));
  m.position.set(x, y, z);
  if (opts.rotX) m.rotation.x = opts.rotX;
  if (opts.rotY) m.rotation.y = opts.rotY;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  if (opts.name) m.name = opts.name;
  if (opts.shadow) m.castShadow = m.receiveShadow = true;
  (parent || null)?.add(m);
  return m;
}

export function cyl(rt, rb, h, seg, color, x, y, z, parent, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), opts.material || mat(color, opts.mat || {}));
  m.position.set(x, y, z);
  if (opts.rotX) m.rotation.x = opts.rotX;
  if (opts.rotY) m.rotation.y = opts.rotY;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  if (opts.shadow) m.castShadow = m.receiveShadow = true;
  (parent || null)?.add(m);
  return m;
}

export function sphere(r, ws, hs, color, x, y, z, parent, opts = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), opts.material || mat(color, opts.mat || {}));
  m.position.set(x, y, z);
  if (opts.sx) m.scale.x = opts.sx;
  if (opts.sy) m.scale.y = opts.sy;
  if (opts.sz) m.scale.z = opts.sz;
  if (opts.shadow) m.castShadow = m.receiveShadow = true;
  (parent || null)?.add(m);
  return m;
}

export function plane(w, h, color, x, y, z, parent, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), opts.material || mat(color, opts.mat || {}));
  m.position.set(x, y, z);
  if (opts.rotX) m.rotation.x = opts.rotX;
  if (opts.rotY) m.rotation.y = opts.rotY;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  (parent || null)?.add(m);
  return m;
}

// ---------------------------------------------------------------------------
// Characters. Geometry and proportions are carried over from INTAKE so the
// cast reads as the same people.
// ---------------------------------------------------------------------------

export function makeHumanoid({ skin = C.flesh, coat = C.cloth, pants = 0x1a211f, hair = 0x241a13, child = false, shoes = 0x14100c, outline = true } = {}) {
  const g = new THREE.Group();
  const s = child ? 0.66 : 1;
  const skinMat = mat(skin);
  const coatMat = mat(coat);
  const pantsMat = mat(pants);
  const hairMat = mat(hair);
  const shoeMat = mat(shoes);
  sphere(0.3 * s, 10, 8, coat, 0, 1.04 * s, 0, g, { material: coatMat, sx: 0.76, sy: 1.02, sz: 0.6 });
  cyl(0.19 * s, 0.24 * s, 0.34 * s, 10, coat, 0, 0.78 * s, 0, g, { material: coatMat });
  cyl(0.205 * s, 0.205 * s, 0.07 * s, 10, 0x171b17, 0, 0.62 * s, 0, g);
  box(0.09 * s, 0.07 * s, 0.04 * s, 0xc9a04a, 0, 0.62 * s, 0.17 * s, g);
  cyl(0.11 * s, 0.2 * s, 0.11 * s, 10, 0x1a2420, 0, 1.3 * s, 0, g);
  cyl(0.06 * s, 0.07 * s, 0.12 * s, 8, skin, 0, 1.37 * s, 0, g, { material: skinMat });
  sphere(0.17 * s, 12, 10, skin, 0, 1.49 * s, 0.01 * s, g, { material: skinMat, sx: 0.95, sy: 1.05, sz: 0.95 });
  sphere(0.1 * s, 8, 6, skin, 0, 1.39 * s, 0.075 * s, g, { material: skinMat, sx: 1.05, sy: 0.65, sz: 0.8 });
  sphere(0.175 * s, 10, 6, hair, 0, 1.58 * s, -0.01 * s, g, { material: hairMat, sx: 1.02, sy: 0.55, sz: 1.0 });
  sphere(0.12 * s, 8, 5, hair, 0, 1.55 * s, 0.1 * s, g, { material: hairMat, sx: 1.1, sy: 0.4, sz: 0.5 });
  for (const side of [-1, 1]) {
    sphere(0.035 * s, 6, 5, skin, side * 0.16 * s, 1.49 * s, 0.01 * s, g, { material: skinMat });
    sphere(0.032 * s, 8, 6, 0xe9e1cd, side * 0.065 * s, 1.5 * s, 0.155 * s, g);
    sphere(0.014 * s, 6, 4, 0x101412, side * 0.065 * s, 1.5 * s, 0.185 * s, g);
    box(0.075 * s, 0.02 * s, 0.02 * s, hair, side * 0.066 * s, 1.56 * s, 0.155 * s, g, { material: hairMat, rotZ: side * 0.12 });
  }
  sphere(0.04 * s, 7, 5, skin, 0, 1.44 * s, 0.17 * s, g, { material: skinMat, sx: 1.0, sy: 0.85, sz: 1.2 });
  box(0.08 * s, 0.02 * s, 0.02 * s, 0x5c3a32, 0, 1.39 * s, 0.16 * s, g);
  for (const side of [-1, 1]) {
    const sideX = side * 0.29 * s;
    sphere(0.085 * s, 7, 5, coat, sideX, 1.25 * s, 0, g, { material: coatMat });
    cyl(0.06 * s, 0.055 * s, 0.34 * s, 6, coat, sideX, 1.06 * s, 0, g, { material: coatMat, rotZ: side * 0.08 });
    cyl(0.052 * s, 0.05 * s, 0.3 * s, 6, coat, sideX + side * 0.025 * s, 0.79 * s, 0.01 * s, g, { material: coatMat, rotZ: side * 0.12 });
    sphere(0.062 * s, 6, 5, skin, sideX + side * 0.04 * s, 0.62 * s, 0.03 * s, g, { material: skinMat });
  }
  for (const side of [-1, 1]) {
    const sideX = side * 0.12 * s;
    cyl(0.075 * s, 0.07 * s, 0.34 * s, 8, pants, sideX, 0.48 * s, 0, g, { material: pantsMat });
    cyl(0.065 * s, 0.06 * s, 0.3 * s, 8, pants, sideX, 0.24 * s, 0, g, { material: pantsMat });
    cyl(0.07 * s, 0.08 * s, 0.18 * s, 8, shoes, sideX, 0.12 * s, 0.01 * s, g, { material: shoeMat });
    sphere(0.075 * s, 8, 5, shoes, sideX, 0.07 * s, 0.14 * s, g, { material: shoeMat, sx: 1.0, sy: 0.7, sz: 1.3 });
  }
  if (outline) outlineGroup(g);
  return g;
}

export function makeTokar() {
  // Exact coat/hair palette used for Tokar in INTAKE.
  const g = makeHumanoid({ coat: 0x4b3a2b, pants: 0x20231f, hair: 0x2a2119 });
  // A patched canvas satchel and shoulder strap.
  box(0.26, 0.3, 0.12, 0x3e3324, 0.3, 0.82, -0.05, g, { rotZ: 0.12 });
  box(0.32, 0.035, 0.04, 0x241d15, 0.16, 1.16, 0.13, g, { rotZ: -0.55 });
  g.userData.character = { name: "Tokar", baseY: 0, phase: 0.4 };
  return g;
}

export function makeVera() {
  // Exact coat/hair palette and green glasses used for Vera in INTAKE.
  const g = makeHumanoid({ coat: 0x5a3b2a, pants: 0x1d211e, hair: 0x2a1d14 });
  box(0.17, 0.045, 0.035, 0x1b1c18, 0, 1.44, 0.11, g);
  box(0.05, 0.05, 0.02, 0x8caa76, -0.05, 1.44, 0.13, g, { material: basic(0x8caa76) });
  box(0.05, 0.05, 0.02, 0x8caa76, 0.05, 1.44, 0.13, g, { material: basic(0x8caa76) });
  // A trader's long coat tail.
  box(0.32, 0.42, 0.12, 0x4a3022, 0, 0.55, -0.1, g);
  g.userData.character = { name: "Vera", baseY: 0, phase: 2.1 };
  return g;
}

export function makeTenant(height = 2.45) {
  const g = new THREE.Group();
  const blackMat = mat(0x020202);
  const torso = cyl(0.17, 0.24, height * 0.55, 8, 0x020202, 0, height * 0.52, 0, g, { material: blackMat });
  const neck = cyl(0.055, 0.07, height * 0.12, 6, 0x020202, 0, height * 0.76, 0, g, { material: blackMat });
  const head = sphere(0.19, 10, 8, 0x020202, 0, height * 0.86, 0, g, { material: blackMat, sy: 1.28 });
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.235, height * 0.69, 0);
    cyl(0.055, 0.043, height * 0.46, 6, 0x020202, 0, -height * 0.23, 0, arm, { material: blackMat });
    cyl(0.04, 0.035, height * 0.28, 6, 0x020202, side * 0.012, -height * 0.5, 0.035, arm, { material: blackMat, rotX: -0.12 });
    sphere(0.052, 7, 5, 0x020202, side * 0.015, -height * 0.65, 0.07, arm, { material: blackMat, sy: 1.1 });
    for (let i = 0; i < 3; i++) {
      cyl(0.006, 0.014, height * 0.09, 4, 0x020202, side * 0.015 - 0.03 + i * 0.03, -height * 0.72, 0.09, arm, { material: blackMat, rotX: 0.25 + i * 0.08 });
    }
    g.add(arm);
    arms.push(arm);
  }
  for (const side of [-1, 1]) {
    cyl(0.075, 0.06, height * 0.46, 6, 0x020202, side * 0.1, height * 0.23, 0, g, { material: blackMat, rotZ: side * 0.02 });
    sphere(0.08, 7, 5, 0x020202, side * 0.1, 0.03, 0.02, g, { material: blackMat, sx: 0.8, sy: 0.5, sz: 1.3 });
  }
  // Two pinprick eyes. They are the only part of a Tenant that catches light.
  for (const side of [-1, 1]) {
    sphere(0.019, 6, 4, 0xd8d2c0, side * 0.072, height * 0.865, 0.198, g, { material: basic(0xd8d2c0, { fog: false }) });
  }
  g.userData.tenant = {
    head,
    neck,
    torso,
    arms,
    baseY: null,
    phase: Math.random() * Math.PI * 2,
  };
  return g;
}

export function makeCrawler() {
  const g = new THREE.Group();
  const pale = 0xb8b39d;
  const pale2 = 0x9c9782;
  sphere(0.32, 10, 7, pale2, 0, 0.64, 0, g, { sx: 0.9, sy: 0.62, sz: 1.7 });
  sphere(0.26, 8, 6, 0x8a8574, 0, 0.52, 0.05, g, { sx: 1.0, sy: 0.45, sz: 1.4 });
  for (let i = 0; i < 5; i++) {
    cyl(0.015, 0.055, 0.15, 5, pale, 0, 0.83, -0.35 + i * 0.17, g, { rotX: -0.25 });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      cyl(0.016, 0.016, 0.26, 5, 0x8c8774, side * 0.23, 0.6, -0.25 + i * 0.22, g, { rotZ: side * 0.7, rotX: 0.15 });
    }
  }
  sphere(0.26, 10, 7, pale, 0, 0.78, 0.55, g, { sx: 1.1, sy: 0.85, sz: 1.15 });
  sphere(0.14, 8, 6, pale2, 0, 0.7, 0.8, g, { sx: 1.0, sy: 0.72, sz: 1.2 });
  box(0.2, 0.07, 0.12, 0x0a0807, 0, 0.66, 0.87, g);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      cyl(0.008, 0.022, 0.09, 5, 0xd9d0b0, side * (0.025 + i * 0.03), 0.62, 0.9, g, { rotX: Math.PI });
    }
  }
  // Pale, wet eyes with a fixed pupil. They shine before the body does.
  for (const side of [-1, 1]) {
    sphere(0.043, 7, 5, 0xd8cda8, side * 0.09, 0.82, 0.818, g, { material: basic(0xd8cda8, { fog: false }), sx: 1.05, sy: 0.85 });
    sphere(0.019, 6, 4, 0x050403, side * 0.09, 0.82, 0.852, g, { material: basic(0x050403, { fog: false }) });
  }
  for (const side of [-1, 1]) {
    sphere(0.095, 7, 5, pale, side * 0.27, 0.7, 0.3, g);
    cyl(0.055, 0.045, 0.5, 6, pale, side * 0.33, 0.42, 0.4, g, { rotX: -0.55, rotZ: side * 0.15 });
    cyl(0.045, 0.035, 0.42, 6, pale2, side * 0.38, 0.1, 0.68, g, { rotX: -0.25, rotZ: side * 0.1 });
    for (let i = 0; i < 3; i++) {
      cyl(0.005, 0.016, 0.18, 5, 0x6b6556, side * (0.32 + i * 0.04), 0.02, 0.82, g, { rotX: 0.25 });
    }
  }
  for (const side of [-1, 1]) {
    sphere(0.09, 7, 5, pale2, side * 0.2, 0.5, -0.35, g);
    cyl(0.06, 0.05, 0.55, 6, pale2, side * 0.2, 0.32, -0.42, g, { rotX: 0.78 });
    cyl(0.05, 0.04, 0.4, 6, pale2, side * 0.2, 0.08, -0.68, g, { rotX: 0.25 });
    for (let i = 0; i < 3; i++) {
      cyl(0.005, 0.014, 0.14, 5, 0x6b6556, side * (0.13 + i * 0.04), 0.01, -0.82, g, { rotX: -0.2 });
    }
  }
  g.rotation.x = -0.08;
  outlineGroup(g, 1.045);
  g.userData.crawler = { phase: Math.random() * Math.PI * 2 };
  return g;
}

export function makeRat({ scale = 1, brood = false } = {}) {
  const g = new THREE.Group();
  const bodyColor = brood ? 0x4a3524 : 0x6b4a2c;
  const body = sphere(0.38, 8, 6, bodyColor, 0, 0.42, 0, g, { sx: 1.5, sy: 0.85, sz: 0.85 });
  body.name = "body";
  const head = sphere(0.24, 8, 6, brood ? 0x563e2a : 0x7a5638, 0.52, 0.46, 0, g, { sx: 1.15, sy: 0.9, sz: 0.9 });
  head.name = "head";
  for (const side of [-1, 1]) {
    cyl(0.1, 0.12, 0.03, 6, 0x3a2818, 0.56, 0.67, side * 0.14, g, { rotX: Math.PI / 2 });
  }
  box(0.18, 0.12, 0.14, 0x2f2116, 0.73, 0.43, 0, g);
  for (const side of [-1, 1]) {
    cyl(0.01, 0.025, 0.09, 5, 0xd9d0b0, 0.8, 0.36, side * 0.045, g, { rotX: Math.PI });
  }
  sphere(0.025, 6, 4, 0x120d0a, 0.68, 0.5, 0.11, g);
  sphere(0.025, 6, 4, 0x120d0a, 0.68, 0.5, -0.11, g);
  sphere(0.012, 5, 4, 0xd06a3a, 0.7, 0.51, 0.12, g, { material: basic(0xd06a3a) });
  sphere(0.012, 5, 4, 0xd06a3a, 0.7, 0.51, -0.12, g, { material: basic(0xd06a3a) });
  for (let i = 0; i < 4; i++) {
    box(0.05, 0.08, 0.08, 0x8a6a45, -0.18 + i * 0.14, 0.72, 0, g);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      box(0.03, 0.12, 0.03, 0x9a7a52, -0.06 + i * 0.16, 0.5, side * 0.3, g, { rotZ: side * 0.5 });
    }
  }
  cyl(0.025, 0.01, 0.9, 5, 0x3a2818, -0.7, 0.33, 0, g, { rotZ: -0.3, rotX: 0.1 });
  for (const side of [-1, 1]) {
    for (const front of [-0.2, 0.28]) {
      box(0.09, 0.3, 0.09, 0x3a2818, front, 0.15, side * 0.18, g);
    }
  }
  g.scale.setScalar(scale);
  outlineGroup(g, 1.05);
  return g;
}

// ---------------------------------------------------------------------------
// The Broodmother. Not a big rat. A wrong thing wearing a rat's shape:
// six limbs, a cage of ribs, antlers of old bone, too many eyes, and a jaw
// that opens wider than the skull should allow. Built as a rig so main.js can
// walk, stalk, rear, slam, and bite with her.
// ---------------------------------------------------------------------------

let _broodGlowTex = null;
function broodGlowTexture() {
  if (_broodGlowTex) return _broodGlowTex;
  const size = 96;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,225,180,1)");
  grad.addColorStop(0.16, "rgba(255,143,74,0.95)");
  grad.addColorStop(0.44, "rgba(196,52,24,0.38)");
  grad.addColorStop(1, "rgba(120,16,8,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  _broodGlowTex = new THREE.CanvasTexture(canvas);
  _broodGlowTex.colorSpace = THREE.SRGBColorSpace;
  return _broodGlowTex;
}

function broodGlow(size, color, opacity = 0.8) {
  const material = new THREE.SpriteMaterial({
    map: broodGlowTexture(),
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(size);
  return sprite;
}

export function makeBroodmother({ scale = 1 } = {}) {
  const g = new THREE.Group();
  const hide = toonMat(0x2b1d16, { emissive: 0x0a0503, emissiveIntensity: 0.65 });
  const hideDark = toonMat(0x1a1210, { emissive: 0x060303, emissiveIntensity: 0.6 });
  const hidePale = toonMat(0x4a3526, { emissive: 0x0e0804, emissiveIntensity: 0.5 });
  const mawMat = toonMat(0x200a09, { emissive: 0x120302, emissiveIntensity: 0.7 });
  const bone = toonMat(0xb9ad92, { emissive: 0x2a241a, emissiveIntensity: 0.55 });
  const boneDim = toonMat(0x85795f, { emissive: 0x191309, emissiveIntensity: 0.5 });
  const tooth = toonMat(0xd7ccae, { emissive: 0x2b2518, emissiveIntensity: 0.65 });
  const claw = toonMat(0x17110d);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff8a42, fog: false });

  // Torso. Deep chest forward, starved hips behind, all of it slung low.
  const body = new THREE.Group();
  body.position.set(0, 2.12, 0);
  g.add(body);

  const ribcage = sphere(0.82, 10, 8, 0x2b1d16, 0.34, 0.12, 0, body, { material: hide, sx: 1.28, sy: 0.98, sz: 0.9 });
  ribcage.name = "ribcage";
  const hips = sphere(0.68, 9, 7, 0x241812, -0.86, 0.02, 0, body, { material: hideDark, sx: 1.14, sy: 0.86, sz: 0.82 });
  hips.name = "hips";
  // The belly hangs. Wet, pale, and wrong.
  sphere(0.62, 9, 7, 0x5a4030, -0.2, -0.42, 0, body, { material: hidePale, sx: 1.45, sy: 0.62, sz: 0.84 });
  // Shoulder slabs.
  for (const side of [-1, 1]) {
    sphere(0.44, 8, 6, 0x2b1d16, 0.72, 0.26, side * 0.52, body, { material: hide, sx: 1.0, sy: 0.9, sz: 0.72 });
  }
  // Spine ridge.
  for (let i = 0; i < 8; i++) {
    const x = -1.18 + i * 0.29;
    cyl(0.012, 0.055, 0.34 + Math.sin(i * 1.7) * 0.12, 4, 0xb9ad92, x, 0.86, 0, body, {
      material: bone, rotZ: -0.18, rotX: (i % 2 ? 0.08 : -0.08),
    });
  }
  // Ribs pushing through the hide.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = -0.2 + i * 0.25;
      cyl(0.012, 0.045, 0.46, 4, 0xb9ad92, x, -0.12, side * 0.63, body, {
        material: boneDim, rotX: side * 0.95, rotZ: 0.4,
      });
    }
  }
  // Hanging strips of old hide.
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    box(0.16, 0.52 + (i % 3) * 0.16, 0.025, 0x2b1d16, -1.0 + (i >> 1) * 0.3, -0.76, side * 0.54, body, {
      material: hideDark, rotX: side * 0.12, rotZ: -0.08 + (i % 3) * 0.05,
    });
  }

  // Neck + skull.
  const neck = new THREE.Group();
  neck.position.set(0.94, 0.42, 0);
  body.add(neck);
  cyl(0.25, 0.42, 0.9, 7, 0x2b1d16, 0.18, 0.18, 0, neck, { material: hide, rotZ: -0.82 });
  cyl(0.18, 0.25, 0.5, 6, 0x3a281d, 0.56, 0.52, 0, neck, { material: hidePale, rotZ: -0.55 });

  const head = new THREE.Group();
  head.position.set(0.78, 0.66, 0);
  head.rotation.z = -0.18;
  neck.add(head);
  // Elongated skull.
  sphere(0.34, 8, 7, 0x4a3526, 0.18, 0.05, 0, head, { material: hidePale, sx: 1.55, sy: 0.8, sz: 0.76 });
  sphere(0.2, 7, 5, 0x2b1d16, 0.58, -0.02, 0, head, { material: hide, sx: 1.5, sy: 0.6, sz: 0.9 });
  // Brow ridge.
  box(0.52, 0.12, 0.62, 0x35251b, 0.28, 0.2, 0, head, { material: hideDark, rotZ: -0.08 });
  // Too many eyes. Two big, four small, all lit from inside.
  for (const [ex, ey, ez, r] of [
    [0.56, 0.19, 0.27, 0.058], [0.56, 0.19, -0.27, 0.058],
    [0.34, 0.23, 0.35, 0.032], [0.34, 0.23, -0.35, 0.032],
    [0.74, 0.1, 0.17, 0.028], [0.74, 0.1, -0.17, 0.028],
  ]) {
    sphere(r, 6, 5, 0xff8a42, ex, ey, ez, head, { material: eyeMat });
  }
  // Eye-shine sprites, only visible in the dark.
  const eyeGlows = [];
  for (const side of [-1, 1]) {
    const glow = broodGlow(0.86, 0xff7a38, 0.85);
    glow.position.set(0.61, 0.2, side * 0.27);
    head.add(glow);
    eyeGlows.push(glow);
  }
  // Nasal slit.
  sphere(0.09, 6, 5, 0x1a0f0c, 0.76, 0.04, 0, head, { material: mawMat, sx: 1.1, sy: 0.55, sz: 1.0 });

  // Lower jaw, hinged so it can yawn past the skull.
  const jaw = new THREE.Group();
  jaw.position.set(0.24, -0.16, 0);
  head.add(jaw);
  sphere(0.24, 8, 5, 0x3a281d, 0.5, -0.16, 0, jaw, { material: hidePale, sx: 1.8, sy: 0.35, sz: 0.72 });
  box(0.78, 0.13, 0.5, 0x200a09, 0.55, -0.06, 0, jaw, { material: mawMat });
  // Teeth. More than a mouth should hold.
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    const x = 0.18 + (i >> 1) * 0.15;
    cyl(0.004, 0.033, 0.2 + (i % 3) * 0.04, 4, 0xd7ccae, x, -0.27, side * 0.17, jaw, {
      material: tooth, rotX: side * 0.18, rotZ: 0.1,
    });
  }
  // Upper teeth.
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const x = 0.5 + (i >> 1) * 0.12;
    cyl(0.004, 0.028, 0.17, 4, 0xd7ccae, x, -0.16, side * 0.18, head, {
      material: tooth, rotX: side * 0.12, rotZ: Math.PI,
    });
  }
  // Tongue, long and pale.
  cyl(0.055, 0.015, 0.54, 5, 0x7a4a44, 0.55, -0.15, 0, jaw, { material: mawMat, rotZ: Math.PI / 2, rotX: 0.08 });

  // Antlers: bone branches growing out of the skull in every direction.
  const antlerTips = [];
  for (const side of [-1, 1]) {
    const root = new THREE.Group();
    root.position.set(0.1, 0.25, side * 0.22);
    root.rotation.set(side * 0.5, 0, -0.65);
    head.add(root);
    let parent = root;
    let px = 0;
    let py = 0;
    for (let i = 0; i < 3; i++) {
      const len = 0.48 - i * 0.08;
      const seg = new THREE.Group();
      seg.position.set(px, py, 0);
      seg.rotation.z = 0.32 + i * 0.18;
      parent.add(seg);
      cyl(0.035 - i * 0.008, 0.055 - i * 0.01, len, 4, 0xb9ad92, 0, len / 2, 0, seg, { material: bone });
      // Side tine.
      if (i < 2) {
        const tine = new THREE.Group();
        tine.position.set(0, len * 0.72, 0);
        tine.rotation.z = -0.9;
        tine.rotation.x = side * 0.55;
        seg.add(tine);
        cyl(0.012, 0.035, 0.34, 4, 0xb9ad92, 0, 0.16, 0, tine, { material: bone });
        antlerTips.push(tine);
      }
      const next = new THREE.Group();
      next.position.set(0, len, 0);
      seg.add(next);
      parent = next;
      px = 0;
      py = 0;
    }
    antlerTips.push(parent);
  }

  // Legs. Four of them, each a hip/knee/foot chain.
  const legs = [];
  for (const [x, z, phase] of [
    [0.66, 0.54, 0], [0.66, -0.54, Math.PI],
    [-0.92, 0.5, Math.PI * 0.55], [-0.92, -0.5, Math.PI * 1.55],
  ]) {
    const hip = new THREE.Group();
    hip.position.set(x, -0.3, z);
    body.add(hip);
    hip.rotation.z = 0.16;
    cyl(0.15, 0.2, 0.9, 6, 0x2b1d16, 0, -0.44, 0, hip, { material: hide });
    const knee = new THREE.Group();
    knee.position.set(0, -0.88, 0);
    knee.rotation.z = -0.42;
    hip.add(knee);
    cyl(0.085, 0.12, 0.96, 5, 0x241812, 0, -0.46, 0, knee, { material: hideDark });
    const ankle = new THREE.Group();
    ankle.position.set(0, -0.92, 0);
    ankle.rotation.z = 0.38;
    knee.add(ankle);
    // Long foot and three splayed claws.
    box(0.46, 0.12, 0.24, 0x1a1210, 0.12, -0.02, 0, ankle, { material: hideDark });
    for (let i = -1; i <= 1; i++) {
      cyl(0.008, 0.04, 0.3, 4, 0x17110d, 0.38, -0.06, i * 0.09, ankle, {
        material: claw, rotZ: -1.35, rotX: i * 0.24,
      });
    }
    legs.push({ hip, knee, ankle, phase, baseHip: hip.rotation.z, baseKnee: knee.rotation.z, baseAnkle: ankle.rotation.z });
  }

  // Forelimbs. The arms are the part that reaches for you.
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.8, 0.16, side * 0.54);
    body.add(shoulder);
    shoulder.rotation.z = -0.55;
    shoulder.rotation.x = side * -0.28;
    cyl(0.16, 0.22, 0.86, 6, 0x2b1d16, 0, -0.42, 0, shoulder, { material: hide });
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.84, 0);
    elbow.rotation.z = 1.05;
    shoulder.add(elbow);
    cyl(0.09, 0.14, 0.9, 5, 0x3a281d, 0, -0.44, 0, elbow, { material: hidePale });
    const wrist = new THREE.Group();
    wrist.position.set(0, -0.88, 0);
    wrist.rotation.z = -0.7;
    elbow.add(wrist);
    sphere(0.14, 6, 5, 0x3a281d, 0, -0.04, 0, wrist, { material: hidePale, sx: 0.9, sy: 1.1, sz: 0.8 });
    // Four fingers, each too long.
    for (let f = 0; f < 4; f++) {
      const spread = (f - 1.5) * 0.1;
      const finger = new THREE.Group();
      finger.position.set(0.02, -0.1, spread);
      finger.rotation.z = -0.35 - f * 0.06;
      finger.rotation.x = spread * 1.4;
      wrist.add(finger);
      cyl(0.022, 0.032, 0.44, 4, 0x3a281d, 0, -0.2, 0, finger, { material: hidePale });
      cyl(0.006, 0.024, 0.24, 4, 0x17110d, 0, -0.5, 0, finger, { material: claw });
    }
    arms.push({ shoulder, elbow, wrist, side, baseShoulder: shoulder.rotation.z, baseElbow: elbow.rotation.z });
  }

  // Tail. Four drooping segments.
  const tailSegs = [];
  let tailParent = new THREE.Group();
  tailParent.position.set(-1.38, 0.18, 0);
  body.add(tailParent);
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group();
    if (i > 0) seg.position.set(-0.5, 0, 0);
    tailParent.add(seg);
    const r = 0.12 - i * 0.026;
    cyl(r, r * 1.35, 0.58, 5, 0x241812, -0.26, 0.02 - i * 0.02, 0, seg, { material: hideDark, rotZ: Math.PI / 2 });
    tailParent = seg;
    tailSegs.push(seg);
  }

  // A faint sickly glow under the ribs, like something inside is still alive.
  const chestGlow = broodGlow(2.3, 0x6f1c0e, 0.16);
  chestGlow.position.set(0.38, -0.04, 0);
  body.add(chestGlow);
  const bellyGlow = broodGlow(1.5, 0x50140a, 0.12);
  bellyGlow.position.set(-0.2, -0.46, 0);
  body.add(bellyGlow);

  g.scale.setScalar(scale);
  g.userData.brood = {
    body, neck, head, jaw, legs, arms, tailSegs, eyeGlows, eyeMat,
    chestGlow, bellyGlow, antlerTips,
    jawOpen: 0,
    headYaw: 0,
    headPitch: 0,
    rear: 0,
    swipe: 0,
  };
  return g;
}

export function makeRabbit() {  const g = new THREE.Group();
  const fur = 0x776a52;
  const fur2 = 0x8d8065;
  sphere(0.22, 8, 6, fur, 0, 0.25, 0, g, { sx: 1.25, sy: 0.95, sz: 0.85 });
  sphere(0.14, 8, 6, fur2, 0, 0.36, 0.22, g, { sx: 0.95, sy: 0.95, sz: 1.0 });
  sphere(0.055, 6, 5, 0xd8cdb2, 0, 0.22, 0.35, g, { sx: 0.9, sy: 0.7, sz: 0.7 });
  sphere(0.027, 5, 4, 0x0a0908, 0.065, 0.4, 0.33, g);
  sphere(0.027, 5, 4, 0x0a0908, -0.065, 0.4, 0.33, g);
  for (const side of [-1, 1]) {
    sphere(0.035, 5, 4, 0x3a2d24, side * 0.07, 0.48, 0.22, g, { sx: 0.8, sy: 1.7, sz: 0.5, material: basic(0x3a2d24) });
    sphere(0.055, 6, 5, fur, side * 0.12, 0.08, -0.08, g, { sx: 0.85, sy: 0.55, sz: 1.3 });
  }
  sphere(0.07, 6, 5, 0xb8ac90, 0, 0.28, -0.25, g);
  outlineGroup(g, 1.06);
  return g;
}

export function makeCrab() {
  const g = new THREE.Group();
  const shell = 0x8a3f2c;
  const shell2 = 0xa65b3e;
  sphere(0.17, 8, 5, shell, 0, 0.13, 0, g, { sx: 1.35, sy: 0.45, sz: 1.0 });
  sphere(0.08, 6, 4, shell2, 0, 0.16, 0.17, g, { sx: 1.0, sy: 0.45, sz: 0.9 });
  for (const side of [-1, 1]) {
    sphere(0.065, 6, 4, shell2, side * 0.2, 0.12, 0.21, g, { sx: 1.0, sy: 0.5, sz: 1.5, rotZ: side * 0.5 });
    for (let i = 0; i < 3; i++) {
      cyl(0.008, 0.014, 0.17, 4, 0x4b2a21, side * (0.18 + i * 0.045), 0.07, -0.06 + i * 0.06, g, { rotZ: side * 0.9, rotX: 0.3 });
    }
    cyl(0.009, 0.012, 0.08, 4, 0x1b1411, side * 0.06, 0.22, 0.27, g);
  }
  outlineGroup(g, 1.06);
  return g;
}

export function makeBird() {
  const g = new THREE.Group();
  const body = 0x2b2f2c;
  sphere(0.09, 6, 4, body, 0, 0, 0, g, { sx: 0.7, sy: 0.6, sz: 1.5 });
  const left = box(0.42, 0.02, 0.12, body, -0.25, 0.01, 0, g, { rotZ: 0.1 });
  const right = box(0.42, 0.02, 0.12, body, 0.25, 0.01, 0, g, { rotZ: -0.1 });
  g.userData.wings = [left, right];
  return g;
}

// ---------------------------------------------------------------------------
// Gear and quest props.
// ---------------------------------------------------------------------------

export function makeHatchet() {
  const g = new THREE.Group();
  cyl(0.022, 0.028, 0.56, 6, 0x5a3b24, 0, 0.22, 0, g);
  box(0.04, 0.1, 0.22, 0x6f7b78, 0, 0.47, 0.09, g, { rotX: 0.02 });
  box(0.05, 0.16, 0.06, 0x4c5653, 0, 0.47, -0.01, g);
  box(0.015, 0.04, 0.06, 0x8b9894, 0, 0.47, 0.19, g);
  cyl(0.016, 0.016, 0.16, 5, 0x2c2119, 0, 0.48, -0.02, g, { rotZ: Math.PI / 2 });
  return g;
}

export function makeSpear() {
  const g = new THREE.Group();
  cyl(0.018, 0.026, 1.65, 6, 0x6a4a2c, 0, 0.7, 0, g);
  cyl(0.005, 0.045, 0.3, 5, 0x8a958f, 0, 1.57, 0, g);
  cyl(0.03, 0.035, 0.12, 6, 0x3c2b1d, 0, 1.38, 0, g);
  box(0.012, 0.42, 0.012, 0x2b2119, 0.05, 0.82, 0, g, { rotZ: -0.12 });
  return g;
}

export function makeFuse() {
  const g = new THREE.Group();
  cyl(0.055, 0.055, 0.26, 8, 0x9b8f6c, 0, 0.13, 0, g);
  cyl(0.065, 0.065, 0.04, 8, 0x3c4440, 0, 0.02, 0, g);
  cyl(0.065, 0.065, 0.04, 8, 0x3c4440, 0, 0.24, 0, g);
  cyl(0.02, 0.02, 0.07, 6, 0xc9a04a, 0, 0.29, 0, g);
  box(0.09, 0.055, 0.025, 0xd8d2c0, 0, 0.13, 0.055, g);
  return g;
}

export function makeMedkit() {
  const g = new THREE.Group();
  box(0.36, 0.18, 0.25, 0xc4c0ad, 0, 0.09, 0, g);
  box(0.38, 0.035, 0.27, 0x8d2a20, 0, 0.18, 0, g);
  box(0.12, 0.08, 0.04, 0xffffff, 0, 0.1, 0.13, g);
  box(0.04, 0.13, 0.04, 0xffffff, 0, 0.1, 0.13, g);
  box(0.15, 0.05, 0.03, 0x6b6a60, 0, 0.23, 0, g);
  return g;
}

// ---------------------------------------------------------------------------
// Scare heads. These are built once and snapped onto the camera at ~0.6 m.
// They are deliberately unlit, depth-tested off, and detailed enough to read
// when they fill the whole screen. The normal world models stay cheap.
// ---------------------------------------------------------------------------

function scareMat(color, opts = {}) {
  return new THREE.MeshBasicMaterial({
    color,
    fog: false,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    ...opts,
  });
}

function markScare(group) {
  group.frustumCulled = false;
  group.traverse((o) => {
    o.frustumCulled = false;
    if (!o.isMesh) return;
    o.renderOrder = 2500;
    o.castShadow = false;
    o.receiveShadow = false;
    if (o.material) {
      o.material.depthTest = false;
      o.material.depthWrite = false;
      o.material.fog = false;
    }
  });
  return group;
}

export function makeCrawlerScareHead() {
  const g = new THREE.Group();
  const skin = scareMat(0x8a8574);
  const skinDark = scareMat(0x5f5a4a);
  const skinPale = scareMat(0xa9a28c);
  const gum = scareMat(0x2a0706);
  const tooth = scareMat(0xd6c9a8);
  const tongue = scareMat(0x5a2c2a);
  const socket = scareMat(0x030202);
  const eye = scareMat(0xc9b98c);

  // A starved, asymmetric skull. The left eye sits lower than the right.
  sphere(0.41, 12, 9, 0x8a8574, 0, 0, 0, g, { material: skin, sx: 1.18, sy: 0.92, sz: 0.92 });
  sphere(0.2, 8, 6, 0x6f6a58, 0, -0.08, 0.27, g, { material: skinDark, sx: 1.35, sy: 0.62, sz: 0.8 });
  for (const [side, y, r] of [[-1, 0.095, 0.105], [1, 0.035, 0.09]]) {
    sphere(0.19, 8, 6, 0x5f5a4a, side * 0.3, -0.1, 0.14, g, { material: skinDark, sx: 0.9, sy: 0.72, sz: 0.72 });
    // Sunken sockets with a single wet pinprick each. No friendly eyeballs.
    sphere(r, 8, 6, 0x030202, side * 0.175, y, 0.315, g, { material: socket, sx: 1.15, sy: 0.7, sz: 0.48 });
    sphere(0.014, 6, 4, 0xc9b98c, side * 0.175, y - 0.005, 0.372, g, { material: eye });
    // Heavy, uneven lids.
    box(0.23, 0.045, 0.07, 0x5f5a4a, side * 0.175, y + 0.08, 0.355, g, { material: skinDark, rotZ: side * -0.14 });
    box(0.2, 0.03, 0.05, 0x6f6a58, side * 0.175, y - 0.075, 0.36, g, { material: skinDark, rotZ: side * 0.1 });
    // A thin scar under the left socket.
    if (side < 0) box(0.018, 0.12, 0.014, 0x4c473b, side * 0.19, y - 0.14, 0.365, g, { material: skinDark, rotZ: 0.3 });
  }
  // Brow, forehead knots, and a torn upper lip.
  box(0.36, 0.075, 0.15, 0x5f5a4a, -0.17, 0.2, 0.3, g, { material: skinDark, rotZ: -0.2 });
  box(0.34, 0.07, 0.14, 0x5f5a4a, 0.17, 0.17, 0.3, g, { material: skinDark, rotZ: 0.14 });
  sphere(0.08, 7, 5, 0x6f6a58, 0.05, 0.24, 0.27, g, { material: skinDark, sx: 1.1, sy: 0.8, sz: 0.7 });
  for (const side of [-1, 1]) {
    sphere(0.03, 6, 4, 0x030202, side * 0.052, -0.02, 0.395, g, { material: socket, sz: 1.5 });
  }
  box(0.45, 0.055, 0.3, 0x2a0706, 0, -0.16, 0.24, g, { material: gum, rotZ: 0.035 });
  // The mouth is a black cavity behind the teeth, not a red plate.
  box(0.36, 0.19, 0.1, 0x080101, 0, -0.235, 0.17, g, { material: scareMat(0x080101) });
  box(0.5, 0.045, 0.09, 0x6f6a58, 0, -0.135, 0.355, g, { material: skinDark, rotZ: 0.03 });
  // Skin cracks and old scarring.
  for (let i = 0; i < 5; i++) {
    box(0.012, 0.16 + (i % 3) * 0.06, 0.012, 0x4c473b, -0.28 + i * 0.14, 0.15, 0.36, g, {
      material: skinDark, rotZ: -0.3 + i * 0.16,
    });
  }

  // Hinged lower jaw, crooked and too long for the skull.
  const jaw = new THREE.Group();
  jaw.position.set(0.015, -0.23, 0.03);
  jaw.rotation.z = -0.035;
  g.add(jaw);
  sphere(0.25, 9, 6, 0x6f6a58, 0, -0.09, 0.19, jaw, { material: skinDark, sx: 1.2, sy: 0.52, sz: 0.88 });
  box(0.38, 0.05, 0.3, 0x2a0706, 0, 0.005, 0.24, jaw, { material: gum });
  box(0.11, 0.035, 0.26, 0x4a1e1e, 0, 0.03, 0.25, jaw, { material: tongue, rotX: 0.06 });
  box(0.44, 0.04, 0.07, 0x6f6a58, 0, 0.045, 0.35, jaw, { material: skinDark });
  // Needle teeth, short and irregular. One is missing in each row.
  for (let i = 0; i < 14; i++) {
    if (i === 7) continue;
    const side = i % 2 ? 1 : -1;
    const x = -0.235 + i * 0.036;
    const len = 0.045 + (i % 4) * 0.018 + (i === 4 ? 0.025 : 0);
    cyl(0.003, 0.013, len, 4, 0xd6c9a8, x, 0.035 + len * 0.5, 0.375, jaw, {
      material: tooth, rotX: -0.12 + (i % 3) * 0.04, rotZ: side * 0.12,
    });
  }
  for (let i = 0; i < 14; i++) {
    if (i === 3) continue;
    const x = -0.235 + i * 0.036;
    const len = 0.05 + (i % 5) * 0.016;
    cyl(0.003, 0.012, len, 4, 0xd6c9a8, x, -0.21 - len * 0.5, 0.365, g, {
      material: tooth, rotX: Math.PI + 0.1, rotZ: (i % 2 ? 1 : -1) * 0.1,
    });
  }
  // Pale gum edge above the upper teeth.
  box(0.42, 0.025, 0.03, 0xa9a28c, 0, -0.205, 0.37, g, { material: skinPale });

  markScare(g);
  g.userData.rig = { jaw, eyes: [eye, eye], kind: "crawler", jawOpen: 0 };
  return g;
}

export function makeTenantScareHead() {
  const g = new THREE.Group();
  const black = scareMat(0x030303);
  const mouth = scareMat(0x1a0505);
  const tooth = scareMat(0xc9c2aa);
  const eye = scareMat(0xf0ead2);

  // A faint charcoal rim keeps the black head readable against the black.
  sphere(0.46, 12, 10, 0x0d0d0d, 0, 0, -0.045, g, { material: scareMat(0x0d0d0d), sx: 0.86, sy: 1.4, sz: 0.72 });
  // A featureless black oval. The eyes are the only fixed points.
  sphere(0.38, 12, 10, 0x030303, 0, 0, 0, g, { material: black, sx: 0.82, sy: 1.32, sz: 0.78 });
  for (const side of [-1, 1]) {
    sphere(0.021, 7, 5, 0xf0ead2, side * 0.085, 0.13, 0.285, g, { material: eye });
  }
  // The mouth is a vertical seam that should not be there.
  box(0.16, 0.42, 0.05, 0x1a0505, 0, -0.02, 0.285, g, { material: mouth });
  for (let i = 0; i < 7; i++) {
    const y = 0.12 - i * 0.07;
    const side = i % 2 ? 1 : -1;
    box(0.025, 0.05, 0.03, 0xc9c2aa, side * 0.055, y, 0.315, g, { material: tooth, rotZ: side * 0.35 });
  }

  // Lower face / chin. It drops open as one piece.
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.16, 0.04);
  g.add(jaw);
  sphere(0.24, 10, 7, 0x030303, 0, -0.12, 0.16, jaw, { material: black, sx: 0.9, sy: 0.92, sz: 0.75 });
  box(0.14, 0.3, 0.04, 0x1a0505, 0, -0.06, 0.27, jaw, { material: mouth });
  for (let i = 0; i < 5; i++) {
    const x = -0.08 + i * 0.04;
    box(0.018, 0.04, 0.02, 0xc9c2aa, x, 0.055, 0.29, jaw, { material: tooth });
  }
  markScare(g);
  g.userData.rig = { jaw, eyes: [eye, eye], kind: "tenant", jawOpen: 0 };
  return g;
}

export function makeBroodScareHead() {
  const g = new THREE.Group();
  const hide = scareMat(0x4a3526);
  const hideDark = scareMat(0x2b1d16);
  const bone = scareMat(0xb9ad92);
  const tooth = scareMat(0xd7ccae);
  const maw = scareMat(0x200a09);
  const tongue = scareMat(0x7a4a44);
  const eyeMat = scareMat(0xff8a42);

  sphere(0.46, 12, 9, 0x4a3526, 0.02, 0.02, 0, g, { material: hide, sx: 1.2, sy: 0.98, sz: 0.9 });
  sphere(0.3, 9, 7, 0x2b1d16, 0.04, -0.08, 0.3, g, { material: hideDark, sx: 1.25, sy: 0.7, sz: 0.95 });
  box(0.78, 0.14, 0.2, 0x2b1d16, 0, 0.18, 0.28, g, { material: hideDark, rotZ: -0.08 });
  // Too many eyes. Two big, four small.
  for (const [x, y, z, r] of [
    [0.22, 0.11, 0.435, 0.062], [-0.22, 0.11, 0.435, 0.062],
    [0.4, 0.18, 0.37, 0.03], [-0.4, 0.18, 0.37, 0.03],
    [0.06, 0.2, 0.44, 0.025], [-0.06, 0.2, 0.44, 0.025],
  ]) {
    sphere(r, 7, 5, 0xff8a42, x, y, z, g, { material: eyeMat });
  }
  // Nasal slit.
  sphere(0.07, 6, 5, 0x200a09, 0.02, -0.02, 0.41, g, { material: maw, sx: 1.1, sy: 0.55 });
  // Upper teeth.
  for (let i = 0; i < 11; i++) {
    const side = i % 2 ? 1 : -1;
    const x = -0.24 + (i >> 1) * 0.06;
    box(0.022, 0.16 + (i % 3) * 0.035, 0.022, 0xd7ccae, x, -0.18, 0.4, g, { material: tooth, rotX: 0.1, rotZ: side * 0.1 });
  }
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.24, 0.02);
  g.add(jaw);
  sphere(0.28, 10, 7, 0x3a281d, 0, -0.12, 0.2, jaw, { material: hide, sx: 1.55, sy: 0.52, sz: 0.95 });
  box(0.58, 0.12, 0.4, 0x200a09, 0, -0.02, 0.25, jaw, { material: maw });
  box(0.3, 0.06, 0.36, 0x7a4a44, 0, 0.02, 0.26, jaw, { material: tongue, rotX: 0.08 });
  for (let i = 0; i < 10; i++) {
    const x = -0.24 + i * 0.052;
    const len = 0.12 + (i % 4) * 0.03;
    box(0.024, len, 0.024, 0xd7ccae, x, 0.06 + len * 0.5, 0.39, jaw, { material: tooth, rotX: -0.12, rotZ: (i % 2 ? 1 : -1) * 0.08 });
  }
  // Antlers, close enough to scrape the lens.
  for (const side of [-1, 1]) {
    const root = new THREE.Group();
    root.position.set(side * 0.24, 0.28, -0.02);
    root.rotation.set(side * 0.28, 0, -side * 0.72);
    g.add(root);
    let parent = root;
    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Group();
      seg.position.set(0, i === 0 ? 0 : 0.36, 0);
      seg.rotation.z = side * (0.18 + i * 0.16);
      parent.add(seg);
      cyl(0.022, 0.045 - i * 0.008, 0.4, 4, 0xb9ad92, 0, 0.2, 0, seg, { material: bone });
      parent = seg;
      if (i < 2) {
        const tine = new THREE.Group();
        tine.position.set(0, 0.22, 0);
        tine.rotation.z = -side * 0.95;
        tine.rotation.x = side * 0.5;
        seg.add(tine);
        cyl(0.01, 0.026, 0.28, 4, 0xb9ad92, 0, 0.14, 0, tine, { material: bone });
      }
    }
  }
  markScare(g);
  g.userData.rig = { jaw, eyes: [eyeMat], kind: "brood", jawOpen: 0 };
  return g;
}

export function makeScareHead(kind) {
  if (kind === "tenant") return makeTenantScareHead();
  if (kind === "brood") return makeBroodScareHead();
  return makeCrawlerScareHead();
}

export function makeSpikeTrap() {
  const g = new THREE.Group();
  box(0.58, 0.06, 0.58, 0x3a2a1c, 0, 0.03, 0, g);
  for (const side of [-1, 1]) {
    box(0.08, 0.1, 0.68, 0x2b1e14, side * 0.24, 0.07, 0, g, { rotZ: side * 0.04 });
  }
  for (let ix = -1; ix <= 1; ix++) {
    for (let iz = -1; iz <= 1; iz++) {
      if (ix === 0 && iz === 0) continue;
      cyl(0.004, 0.028, 0.34 + Math.abs(ix * iz) * 0.08, 4, 0xb9ad92, ix * 0.15, 0.2, iz * 0.15, g, {
        rotZ: ix * 0.25,
        rotX: iz * -0.25,
      });
    }
  }
  cyl(0.004, 0.03, 0.42, 4, 0xb9ad92, 0, 0.25, 0, g);
  outlineGroup(g, 1.04);
  return g;
}
