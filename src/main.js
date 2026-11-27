import * as THREE from "three";
import { createWorld } from "./world.js?v=38";
import { UI, RECIPES, SHOP_ITEMS, BUNKER_ACTIONS } from "./ui.js?v=38";
import { AudioEngine } from "./audio.js?v=38";
import { makeCrawler, makeTenant, makeHatchet, makeSpear, makeBroodmother, makeScareHead, makeSpikeTrap, toonMat } from "./models.js?v=38";

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------

const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.06, 1600);
camera.rotation.order = "YXZ";
scene.add(camera);
const lampLight = new THREE.PointLight(0xffa45a, 0, 17, 1.55);
lampLight.position.set(0, -0.12, -0.35);
lampLight.castShadow = false;
camera.add(lampLight);

const world = createWorld(scene);
const audio = new AudioEngine();

const ui = new UI(world, {
  onCraft: craftItem,
  onBuy: buyItem,
  onBunkerAction: bunkerAction,
  onClosePanel: closePanel,
  onAdvanceDialogue: advanceDialogue,
  onOpenCraft: openCraft,
  onOpenInventory: openInventory,
  onUseItem: useInventoryItem,
});

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------

const START_HOUR = 8.0;
const HOURS_PER_SECOND = 24 / (15 * 60); // 15 real minutes for a full day
const NIGHTS_TO_SURVIVE = 3;
const LANDMARK_ORDER = ["shore", "wreck", "camp", "pond", "bunker", "ruins", "lighthouse", "cave", "camp1", "camp2", "camp3", "camp4", "camp5"];

const player = {
  pos: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  eye: 1.68,
  bobTime: 0,
  stepDist: 0,
  moving: false,
  sprinting: false,
  wading: false,
  swimming: false,
  vy: 0,
  grounded: true,
  jumpQueued: false,
  wasInWater: false,
  camY: 0,
};

const game = {
  state: "title",
  paused: true,
  menu: null,
  hour: START_HOUR,
  day: 1,
  playSeconds: 0,
  stats: {
    health: 100,
    hunger: 78,
    thirst: 74,
    warmth: 100,
    stamina: 100,
    battery: 100,
    lamp: 100,
  },
  inventory: {
    wood: 8,
    stone: 6,
    fiber: 5,
    berries: 2,
    rawMeat: 0,
    cookedMeat: 1,
    scrap: 12,
    parts: 0,
    medkit: 1,
    bandage: 2,
  },
  unlocked: { hatchet: true, spear: false, coat: false },
  equipped: "hatchet",
  discovered: new Set(["camp"]),
  flags: {
    metTokar: false,
    metVera: false,
    night: false,
    wreckTrigger: false,
    bunkerTrigger: false,
    caveEntered: false,
    breach: false,
  },
  bunker: {
    door: 72,
    doorMax: 100,
    air: 58,
    airMax: 100,
    power: 100,
    supplies: 40,
    doorLevel: 0,
    filterLevel: 0,
    lastAttack: 0,
    attackCount: 0,
  },
  nightsSurvived: 0,
  nightNumber: 1,
  nightActive: false,
  titan: null,
  titanDread: 0,
  bunkerFlicker: 0,
  doorCycle: 0,
  siege: { crawlerTimer: 9, tenantTimer: 14, variantSpawned: false },
  scare: { active: false, type: "", t: 0, dur: 1.15, cooldown: 0, lastType: "", count: 0 },
  underground: false,
  caveScares: {},
  caveScareTimer: 0,
  caveDarkUntil: 0,
  caveTriggers: {},
  campsTriggered: {},
  repairs: 0,
  crawlers: [],
  tenants: [],
  traps: [],
  fishReadyAt: 0,
  effects: [],
  kills: 0,
  deaths: 0,
  spawnTimer: 0,
  tenantTimer: 0,
  invuln: 0,
  shake: 0,
  flashlightOn: false,
  lampOn: false,
  hintText: "",
  hintUntil: 0,
  attackCooldown: 0,
  viewSwing: 0,
  lastHour: START_HOUR,
  lastHud: 0,
  lastObjective: 0,
  lastTasks: 0,
  lastPrompt: 0,
  lastAudioEnv: 0,
  lastDiscovery: 0,
  titleTime: 0,
  damageTaken: 0,
  scrapFound: 0,
  deathReason: "",
};

const keys = new Set();
const titleFocus = new THREE.Vector3(0, 18, 0);
const clock = new THREE.Clock();
const forward2 = new THREE.Vector2();
const dir3 = new THREE.Vector3();
const tempVec = new THREE.Vector3();
const EMERGENCY_LIGHT = new THREE.Color(0xd23b2a);

ui.setWorld(world);
ui.setObjective("THE BUNKER", "Door, air, power and supplies hold the community together.");
ui.setObjectiveVisible(false);
ui.setTime(game.hour, game.day, game.nightNumber);
ui.updateVitals(game.stats, game.inventory, game.equipped, game.unlocked);

// ---------------------------------------------------------------------------
// View model
// ---------------------------------------------------------------------------

const viewModels = {};
let viewGroup = new THREE.Group();
camera.add(viewGroup);

function prepareViewModel(group, base) {
  const g = new THREE.Group();
  g.add(group);
  g.position.set(base.x, base.y, base.z);
  g.rotation.set(base.rx, base.ry, base.rz);
  g.scale.setScalar(base.scale);
  g.userData.base = base;
  g.traverse((o) => {
    if (o.isMesh) {
      o.renderOrder = 999;
      o.castShadow = false;
      o.receiveShadow = false;
      if (o.material) {
        o.material = o.material.clone();
        o.material.depthTest = false;
        o.material.depthWrite = false;
        o.material.fog = false;
      }
    }
  });
  g.visible = false;
  viewGroup.add(g);
  return g;
}

function buildViewModels() {
  if (viewGroup) camera.remove(viewGroup);
  viewGroup = new THREE.Group();
  camera.add(viewGroup);
  // Fists. Small, low in frame, with the forearms mostly out of view.
  const fistGroup = new THREE.Group();
  const skin = toonMat(0x8a5c42);
  const sleeve = toonMat(0x2a3532);
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.22, 0.085), sleeve);
    forearm.position.set(side * 0.21, -0.49, -0.58);
    forearm.rotation.set(-0.42, 0, side * 0.13);
    arm.add(forearm);
    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.11, 0.16), skin);
    fist.position.set(side * 0.225, -0.37, -0.62);
    fist.rotation.set(-0.38, side * 0.18, 0);
    arm.add(fist);
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.09), skin);
    thumb.position.set(side * 0.285, -0.36, -0.6);
    thumb.rotation.set(-0.25, side * 0.3, side * 0.2);
    arm.add(thumb);
    fistGroup.add(arm);
  }
  viewModels.fists = prepareViewModel(fistGroup, { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1 });

  const hatchetModel = makeHatchet();
  hatchetModel.rotation.set(-0.18, 0.2, -0.55);
  viewModels.hatchet = prepareViewModel(hatchetModel, { x: 0.38, y: -0.45, z: -0.68, rx: 0.05, ry: 0, rz: 0, scale: 0.86 });

  const spearModel = makeSpear();
  spearModel.rotation.set(0, 0, 0);
  viewModels.spear = prepareViewModel(spearModel, { x: 0.32, y: -0.7, z: -0.62, rx: -1.02, ry: 0.1, rz: -0.18, scale: 0.9 });

  updateViewModel();
}

function updateViewModel() {
  for (const [kind, model] of Object.entries(viewModels)) {
    model.visible = kind === game.equipped;
  }
}

buildViewModels();

// A small handheld fire-lamp. The light is real; the mesh is only for presence.
const lampView = new THREE.Group();
{
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.12), toonMat(0x3a2a1c));
  body.position.y = -0.03;
  lampView.add(body);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb066, fog: false }));
  glass.position.y = 0.045;
  lampView.add(glass);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.04, 6), toonMat(0x252a26));
  cap.position.y = 0.13;
  lampView.add(cap);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 4, 8), toonMat(0x252a26));
  handle.position.y = 0.18;
  handle.rotation.x = Math.PI / 2;
  lampView.add(handle);
  lampView.position.set(0.3, -0.42, -0.58);
  lampView.visible = false;
  camera.add(lampView);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function distanceTo(x, z) {
  return Math.hypot(x - player.pos.x, z - player.pos.z);
}
function angleDelta(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function dampAngle(current, target, lambda, dt) {
  return current + angleDelta(current, target) * (1 - Math.exp(-lambda * dt));
}
// Stereo position of an off-screen threat, relative to the camera's facing.
function panTo(x, z) {
  const fx = -Math.sin(player.yaw);
  const fz = -Math.cos(player.yaw);
  const dx = x - player.pos.x;
  const dz = z - player.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  return clamp(((dx * -fz + dz * fx) / d) * 0.9, -1, 1);
}
function formatMinutes(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
function isNightNow() {
  return game.hour >= 19.6 || game.hour < 5.5;
}

// ---------------------------------------------------------------------------
// Close-up scares
// ---------------------------------------------------------------------------

const scareHeads = {};
let activeScareHead = null;
let scareBackdrop = null;

function getScareBackdrop() {
  if (!scareBackdrop) {
    scareBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 9),
      new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, depthTest: false, depthWrite: false })
    );
    scareBackdrop.position.set(0, 0, -2.2);
    scareBackdrop.renderOrder = 2400;
    scareBackdrop.frustumCulled = false;
    scareBackdrop.visible = false;
  }
  return scareBackdrop;
}

function getScareHead(kind) {
  if (!scareHeads[kind]) {
    scareHeads[kind] = makeScareHead(kind);
    scareHeads[kind].visible = false;
  }
  return scareHeads[kind];
}

function removeScareHead() {
  if (scareBackdrop) {
    camera.remove(scareBackdrop);
    scareBackdrop.visible = false;
  }
  if (!activeScareHead) return;
  camera.remove(activeScareHead);
  activeScareHead.visible = false;
  activeScareHead = null;
}

function triggerScare(kind = "crawler", opts = {}) {
  if (game.scare.active) return false;
  if (!opts.force && (!isPlaying() || game.paused || game.menu || game.scare.cooldown > 0)) return false;
  const head = getScareHead(kind);
  const rig = head.userData.rig;
  activeScareHead = head;
  head.visible = true;
  head.position.set(0, kind === "brood" ? 0.02 : -0.01, kind === "tenant" ? -0.98 : kind === "brood" ? -1.18 : -1.02);
  head.rotation.set(0, 0, 0);
  head.scale.setScalar(kind === "tenant" ? 0.86 : kind === "brood" ? 0.9 : 0.82);
  if (rig?.jaw) rig.jaw.rotation.x = 0.08;
  const backdrop = getScareBackdrop();
  backdrop.visible = true;
  camera.add(backdrop);
  camera.add(head);
  game.scare.active = true;
  game.scare.type = kind;
  game.scare.lastType = kind;
  game.scare.t = 0;
  game.scare.baseZ = kind === "tenant" ? -0.98 : kind === "brood" ? -1.18 : -1.02;
  game.scare.dur = opts.dur || (kind === "brood" ? 1.45 : kind === "tenant" ? 1.25 : 1.05);
  game.scare.count += 1;
  game.invuln = Math.max(game.invuln, game.scare.dur + 0.35);
  game.shake = Math.max(game.shake, kind === "brood" ? 1.6 : 1.15);
  document.body.classList.add("scare-on");
  if (typeof audio.scareSting === "function") audio.scareSting(kind);
  return true;
}

function updateScare(dt) {
  game.scare.cooldown = Math.max(0, game.scare.cooldown - dt);
  if (!game.scare.active) return;
  game.scare.t += dt;
  const t = game.scare.t;
  const head = activeScareHead;
  if (head) {
    const rig = head.userData.rig;
    const p = clamp(t / game.scare.dur, 0, 1);
    const lunge = Math.sin(Math.min(1, p * 1.35) * Math.PI);
    head.position.x = Math.sin(t * 61) * 0.012;
    head.position.y = (game.scare.type === "brood" ? 0.02 : -0.01) + Math.sin(t * 47) * 0.012;
    head.position.z = (game.scare.baseZ || -1.02) + lunge * 0.11;
    head.rotation.z = Math.sin(t * 38) * 0.035;
    head.rotation.x = Math.sin(t * 29) * 0.02;
    head.scale.setScalar((game.scare.type === "tenant" ? 0.86 : game.scare.type === "brood" ? 0.9 : 0.82) * (1.0 + lunge * 0.06));
    if (rig?.jaw) rig.jaw.rotation.x = 0.12 + Math.max(0, Math.sin(t * 34)) * (game.scare.type === "tenant" ? 0.55 : 0.7);
  }
  if (t >= game.scare.dur) {
    game.scare.active = false;
    game.scare.cooldown = 48 + Math.random() * 24;
    removeScareHead();
    document.body.classList.remove("scare-on");
  }
}
function isPlaying() {
  return game.state === "playing";
}
function canSimulate() {
  return game.state === "playing" && !game.paused && !game.menu && !ui.isDialogueOpen();
}
function addItem(item, amount = 1) {
  if (!(item in game.inventory)) game.inventory[item] = 0;
  game.inventory[item] += amount;
  ui.pulseResource(item, amount);
}
function takeItem(item, amount = 1) {
  if ((game.inventory[item] || 0) < amount) return false;
  game.inventory[item] -= amount;
  return true;
}
function toast(text, tone = "") {
  // The game is wordless now. Pickups read through icons, bars, and sound.
}
function showHint(text, seconds = 9) {
  // Only the pointer-lock prompt survives. Everything else is environmental.
  if (!/^CLICK/.test(text)) return;
  game.hintText = text;
  game.hintUntil = game.playSeconds + seconds;
  ui.setHint(text);
}
function hideHint() {
  game.hintText = "";
  ui.setHint("");
}
function requestLock() {
  if (!canvas.requestPointerLock || document.pointerLockElement === canvas) return;
  try {
    const result = canvas.requestPointerLock();
    if (result && result.catch) result.catch(() => {});
  } catch {
    // The player can click the canvas to acquire the lock.
  }
}
function releaseLock() {
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch {}
  }
}
function clearKeys() {
  keys.clear();
}
function setPaused(paused) {
  game.paused = paused;
  if (paused) {
    clearKeys();
    player.jumpQueued = false;
    ui.setPrompt(null);
    ui.setCrosshair(null);
  }
}
function lockMenu(menu) {
  game.menu = menu;
  setPaused(true);
  clearKeys();
  releaseLock();
  document.body.classList.add("menu-open");
}
function unlockMenu() {
  game.menu = null;
  document.body.classList.remove("menu-open");
}
function attemptResume() {
  if (game.state !== "playing" || game.menu || ui.isDialogueOpen()) return;
  if (document.pointerLockElement === canvas) {
    setPaused(false);
    hideHint();
  } else {
    setPaused(true);
    showHint("CLICK TO LOOK · WASD TO MOVE", 9999);
  }
}

function nearestLitFire(x, z) {
  let best = null;
  for (const fire of world.campfires) {
    if (!fire.lit) continue;
    const d = Math.hypot(x - fire.x, z - fire.z);
    if (!best || d < best.d) best = { fire, d };
  }
  return best;
}

function isNearBunker() {
  return (
    world.isInsideBunker(player.pos.x, player.pos.z) ||
    Math.hypot(player.pos.x - world.bunker.x, player.pos.z - world.bunker.z) < 42
  );
}

function refreshBunkerCard() {
  const show = isNearBunker() || game.nightActive;
  ui.setObjectiveVisible(show);
  const b = game.bunker;
  if (world.setBunkerDoorHealth) world.setBunkerDoorHealth(b.door / b.doorMax);
  if (!show) return;
  ui.setBunkerCard({ bunker: b });
}

function refreshObjective() {
  refreshBunkerCard();
}

function updateTasks() {
  const tasks = [];
  if (game.underground) {
    tasks.push({ icon: "arrow", text: "FIND THE WAY OUT" });
    if (!game.lampOn && game.stats.lamp > 0) tasks.push({ icon: "lamp", text: "LIGHT THE FIRE LAMP" });
  }
  if (!game.flags.metTokar && !game.nightActive) tasks.push({ icon: "trade", text: "TALK TO TOKAR" });
  if (game.nightActive) {
    if (!world.bunkerDoorClosed()) tasks.push({ icon: "bunker", text: "CLOSE THE BLAST DOOR" });
    tasks.push({ icon: "moon", text: "HOLD UNTIL DAWN" });
  } else {
    if (game.bunker.door < game.bunker.doorMax - 4) tasks.push({ icon: "bunker", text: "PATCH THE BLAST DOOR" });
    if (game.bunker.air < 45) tasks.push({ icon: "fuse", text: "CLEAR THE AIR VENT" });
    if (game.bunker.power < 55) tasks.push({ icon: "battery", text: "REFUEL THE GENERATOR" });
    if (game.bunker.supplies < 50) tasks.push({ icon: "food", text: "STOCK THE LARDER" });
    if (game.discovered.has("pond") && (game.inventory.cookedMeat || 0) + (game.inventory.rawMeat || 0) < 2) {
      tasks.push({ icon: "meat", text: "FISH AT THE POND" });
    }
    if (tasks.length < 3) tasks.push({ icon: "parts", text: "FIND MACHINE PARTS" });
  }
  if (!tasks.length) tasks.push({ icon: "moon", text: "SURVIVE THE NIGHT" });
  ui.setTasks(tasks);
}

// ---------------------------------------------------------------------------
// Run reset and title
// ---------------------------------------------------------------------------

function resetRun() {
  game.state = "starting";
  game.paused = true;
  game.menu = null;
  game.hour = START_HOUR;
  game.day = 1;
  game.playSeconds = 0;
  game.stats = { health: 100, hunger: 78, thirst: 74, warmth: 100, stamina: 100, battery: 100, lamp: 100 };
  game.inventory = { wood: 8, stone: 6, fiber: 5, berries: 2, rawMeat: 0, cookedMeat: 1, scrap: 12, parts: 0, medkit: 1, bandage: 2 };
  game.unlocked = { hatchet: true, spear: false, coat: false };
  game.equipped = "hatchet";
  game.discovered = new Set(["camp"]);
  game.flags = {
    metTokar: false,
    metVera: false,
    night: false,
    wreckTrigger: false,
    bunkerTrigger: false,
    caveEntered: false,
    breach: false,
  };
  game.bunker = {
    door: 72,
    doorMax: 100,
    air: 58,
    airMax: 100,
    power: 100,
    supplies: 40,
    doorLevel: 0,
    filterLevel: 0,
    lastAttack: 0,
    attackCount: 0,
  };
  game.nightsSurvived = 0;
  game.nightNumber = 1;
  game.nightActive = false;
  game.titanDread = 0;
  game.bunkerFlicker = 0;
  game.doorCycle = 0;
  game.siege = { crawlerTimer: 9, tenantTimer: 14, variantSpawned: false };
  game.scare = { active: false, type: "", t: 0, dur: 1.15, cooldown: 0, lastType: "", count: 0 };
  removeScareHead();
  document.body.classList.remove("scare-on");
  game.underground = false;
  game.caveScares = {};
  game.caveScareTimer = 0;
  game.caveDarkUntil = 0;
  game.caveTriggers = {};
  game.campsTriggered = {};
  game.repairs = 0;
  game.kills = 0;
  game.deaths = 0;
  game.spawnTimer = 0;
  game.tenantTimer = 0;
  game.invuln = 0;
  game.shake = 0;
  game.flashlightOn = false;
  game.lampOn = false;
  game.attackCooldown = 0;
  game.viewSwing = 0;
  game.hintText = "";
  game.hintUntil = 0;
  game.lastHour = START_HOUR;
  game.damageTaken = 0;
  game.scrapFound = 0;
  game._swimHinted = false;
  game.lastHud = 0;
  game.lastObjective = 0;
  game.lastTasks = 0;
  game.lastPrompt = 0;
  game.lastAudioEnv = 0;
  game.lastDiscovery = 0;
  game.deathReason = "";
  game.fishReadyAt = 0;
  game._doorWarn = 0;
  game._airWarnCue = 0;
  game._powerWarnCue = 0;
  game._openDoorWarnCue = 0;
  game._airWarn = 0;
  clearMonsters(false);
  clearTenants(false);
  clearTraps();
  clearTitan();
  for (const e of game.effects) scene.remove(e);
  game.effects = [];
  world.setStorm(false);
  world.setBunkerDoorClosed(false);
  world.setHour(START_HOUR);
  world.state.clock = 0;
  const spawn = world.getSpawn();
  player.pos.copy(spawn);
  player.yaw = 0;
  player.pitch = 0;
  player.bobTime = 0;
  player.stepDist = 0;
  player.moving = false;
  player.sprinting = false;
  player.wading = false;
  player.swimming = false;
  player.vy = 0;
  player.grounded = true;
  player.jumpQueued = false;
  player.wasInWater = false;
  player.camY = spawn.y;
  world.setUnderground(false);
  world.setCaveLights(true);
  if (world.flashlight) {
    world.flashlight.visible = false;
    world.flashlight.intensity = 0;
  }
  updateViewModel();
  ui.updateVitals(game.stats, game.inventory, game.equipped, game.unlocked);
  ui.setTime(game.hour, game.day, game.nightNumber);
  ui.setCompass(player.yaw, []);
  ui.setDread(0);
  ui.setTasks([]);
  refreshBunkerCard();
}

function startGame() {
  if (game.state !== "title") return;
  game.state = "starting";
  ui.fade(true, 120);
  resetRun();
  ui.hideTitle();
  ui.showHud(true);
  ui.hideDeath();
  ui.hideWin();
  game.state = "playing";
  game.playSeconds = 0;
  game.paused = false;
  ui.setPrompt(null);
  ui.chapter("DAY ONE", "THE BUNKER", "THE STORM IS COMING");
  showHint("WASD MOVE · SPACE JUMP · SHIFT SPRINT · E INTERACT", 20);
  ui.subtitle("TOKAR", "You're awake. Door's holding. We need supplies and spare parts before dark.", 6500);
  refreshBunkerCard();
  audio.setEnvironment({ night: 0, storm: 0, fire: 1, health: 100, finale: false, shore: 0 });
  // Both of these have to happen inside the original click/keypress so the
  // browser grants pointer lock and starts the audio context.
  requestLock();
  audio.init();
  setTimeout(() => ui.fade(false, 700), 160);
  setTimeout(() => {
    if (game.state === "playing" && !game.menu && !ui.isDialogueOpen() && document.pointerLockElement !== canvas) {
      setPaused(true);
      showHint("CLICK TO LOOK · WASD TO MOVE", 9999);
    }
  }, 500);
}

function updateTitle(dt) {
  game.titleTime += dt;
  world.setHour(18.05);
  world.update(dt, titleFocus);
  const a = 0.92 + Math.sin(game.titleTime * 0.018) * 0.16 + game.titleTime * 0.0015;
  const r = 470 + Math.sin(game.titleTime * 0.014) * 25;
  const sx = Math.cos(a) * r;
  const sz = Math.sin(a) * r;
  camera.position.set(sx, 170 + Math.sin(game.titleTime * 0.04) * 8, sz);
  camera.lookAt(0, 14, -25);
  // The title shot is staged clearer than the in-game weather.
  if (scene.fog) scene.fog.density = 0.0024;
}

// ---------------------------------------------------------------------------
// Player movement and survival
// ---------------------------------------------------------------------------

function updatePlayerVertical(dt) {
  const ground = world.floorAt(player.pos.x, player.pos.z, player.pos.y);
  const water = world.waterLevelAt(player.pos.x, player.pos.z, player.pos.y);
  const depth = water != null ? water - ground : 0;
  const wasSwimming = player.swimming;
  const swimNow = water != null && depth > 1.0 && player.pos.y < water - 0.35;
  const inWater = water != null && ground < water - 0.02 && player.pos.y < water + 0.2;
  player.swimming = swimNow;
  player.wading = inWater && !swimNow;

  if (swimNow) {
    player.grounded = false;
    player.vy = 0;
    const target = water - 1.22;
    player.pos.y = lerp(player.pos.y, target, 1 - Math.exp(-dt * 6));
    if (!wasSwimming) {
      audio.splash();
      game.shake = Math.max(game.shake, 0.14);
      player.stepDist = 0;
      if (!game._swimHinted) {
        game._swimHinted = true;
        showHint("SWIMMING · WASD TO SWIM · SHIFT TO SWIM FASTER", 10);
      }
    }
    player.wasInWater = true;
    player.bobTime += dt * (player.moving ? 5.5 : 2.0);
    return;
  }

  if (wasSwimming) audio.splash();
  if (player.jumpQueued && player.grounded) {
    player.vy = 5.15;
    player.grounded = false;
    audio.jump();
  }
  player.jumpQueued = false;

  // Climb out of water and over small ledges without a ladder.
  if (player.vy <= 0 && ground > player.pos.y && ground - player.pos.y <= 2.25) {
    player.pos.y = ground;
    player.vy = 0;
    player.grounded = true;
    return;
  }

  if (player.grounded) {
    if (ground >= player.pos.y - 0.55) {
      player.pos.y = ground;
      player.vy = 0;
    } else {
      player.grounded = false;
      player.vy = 0;
    }
  }
  if (!player.grounded) {
    player.vy -= 15.5 * dt;
    player.pos.y += player.vy * dt;
    if (player.pos.y <= ground) {
      const impact = -player.vy;
      player.pos.y = ground;
      player.vy = 0;
      player.grounded = true;
      if (impact > 3.4) {
        audio.land();
        game.shake = Math.max(game.shake, Math.min(0.5, impact * 0.045));
      }
    }
  }
}

function movePlayer(dt) {
  if (game.scare.active) {
    player.moving = false;
    player.sprinting = false;
    return;
  }
  if (!isPlaying() || game.paused) return;
  const forward = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
  const strafe = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
  const sin = Math.sin(player.yaw);
  const cos = Math.cos(player.yaw);
  let dx = -sin * forward + cos * strafe;
  let dz = -cos * forward - sin * strafe;
  const len = Math.hypot(dx, dz);
  const moving = len > 0.001;
  if (moving) {
    dx /= len;
    dz /= len;
  }
  player.moving = moving;
  const wantsSprint = moving && (keys.has("ShiftLeft") || keys.has("ShiftRight")) && game.stats.stamina > 1;
  player.sprinting = wantsSprint;
  let speed = 4.15;
  if (player.swimming) speed = wantsSprint ? 4.25 : 2.7;
  else if (player.wading) speed = wantsSprint ? 4.1 : 2.45;
  else if (wantsSprint) speed = 6.35;
  if (player.swimming && game.stats.stamina <= 1) speed *= 0.62;
  if (wantsSprint) {
    game.stats.stamina = Math.max(0, game.stats.stamina - (player.swimming ? 14 : 17) * dt);
  } else if (player.swimming && moving) {
    game.stats.stamina = Math.max(0, game.stats.stamina - 2.4 * dt);
  } else if (!moving) {
    game.stats.stamina = Math.min(100, game.stats.stamina + 13 * dt);
  } else {
    game.stats.stamina = Math.min(100, game.stats.stamina + 4.5 * dt);
  }
  const h0 = world.floorAt(player.pos.x, player.pos.z, player.pos.y);
  if (!moving) {
    player.stepDist = 0;
    return;
  }
  const nextX = player.pos.x + dx * speed * dt;
  const nextZ = player.pos.z + dz * speed * dt;
  if (Math.hypot(nextX, nextZ) > 472) {
    if (game.playSeconds - (game._tideWarn || -10) > 8) {
      game._tideWarn = game.playSeconds;
      toast("THE CURRENT TURNS YOU BACK", "warn");
    }
    return;
  }
  const nextH = world.floorAt(nextX, nextZ, player.pos.y);
  const stepUp = nextH - h0;
  if (!player.swimming && player.grounded && player.vy <= 0) {
    if (world.slopeAt(nextX, nextZ) > 2.15 && stepUp > 0.025) return;
    if (nextH > player.pos.y + 0.55) return;
  }
  if (!player.swimming && !player.grounded && nextH > player.pos.y + 0.35) return;
  const proposed = tempVec.set(nextX, player.pos.y, nextZ);
  world.resolveCollisions(proposed, 0.44);
  const finalH = world.floorAt(proposed.x, proposed.z, player.pos.y);
  if (!player.swimming && !player.grounded && player.vy > 0 && finalH > player.pos.y + 0.35) return;
  const moved = Math.hypot(proposed.x - player.pos.x, proposed.z - player.pos.z);
  player.pos.x = proposed.x;
  player.pos.z = proposed.z;
  player.bobTime += dt * (player.swimming ? 4.2 : wantsSprint ? 10.5 : 7.2);
  player.stepDist += moved;
  const stride = player.swimming ? 2.25 : wantsSprint ? 2.35 : 1.9;
  if (player.stepDist > stride) {
    player.stepDist = 0;
    if (player.swimming) {
      audio.swimStroke();
    } else {
      const inWater = world.waterLevelAt(player.pos.x, player.pos.z, player.pos.y) != null;
      audio.step(inWater ? "water" : world.surfaceAt(player.pos.x, player.pos.z), wantsSprint);
    }
  }
}

function updateSurvival(dt) {
  const nearFire = game.underground ? null : nearestLitFire(player.pos.x, player.pos.z);
  const insideBunker = world.isInsideBunker(player.pos.x, player.pos.z);
  const caveWarm = game.underground && world.caveMaze.warmSpots.some((s) => Math.hypot(player.pos.x - s.x, player.pos.z - s.z) < s.r);
  const inFirelight = insideBunker || caveWarm || (nearFire && nearFire.d < nearFire.fire.safeRadius + 1.5);
  const cold = (isNightNow() || world.storm) && !insideBunker;
  const moving = player.moving;
  const sprinting = player.sprinting;
  game.stats.hunger = Math.max(0, game.stats.hunger - dt * (0.052 + (moving ? 0.012 : 0) + (sprinting ? 0.02 : 0)));
  game.stats.thirst = Math.max(0, game.stats.thirst - dt * (0.068 + (moving ? 0.012 : 0) + (sprinting ? 0.022 : 0)));
  if (inFirelight) {
    game.stats.warmth = Math.min(100, game.stats.warmth + dt * 7.5);
  } else if (cold) {
    const coat = game.unlocked.coat ? 0.58 : 1;
    const wet = player.wading || player.swimming ? 1.5 : 1;
    game.stats.warmth = Math.max(0, game.stats.warmth - dt * 0.19 * coat * wet);
  } else {
    game.stats.warmth = Math.min(100, game.stats.warmth + dt * 1.1);
  }
  if (game.flashlightOn) {
    game.stats.battery = Math.max(0, game.stats.battery - dt * 0.3);
    if (game.stats.battery <= 0) {
      game.flashlightOn = false;
      world.flashlight.visible = false;
      world.flashlight.intensity = 0;
      toast("THE FLASHLIGHT DIES", "warn");
    }
  }
  if (game.lampOn) {
    game.stats.lamp = Math.max(0, game.stats.lamp - dt * 0.24);
    if (game.stats.lamp <= 0) {
      game.lampOn = false;
      audio.error();
    }
  }
  if (!sprinting) {
    // Stamina recovery is handled in movePlayer so it only ticks while moving.
  }
  let drain = 0;
  if (game.stats.hunger <= 0) drain += 0.75;
  if (game.stats.thirst <= 0) drain += 0.9;
  if (game.stats.warmth <= 0) drain += 1.1;
  if (drain > 0) {
    game.stats.health = Math.max(0, game.stats.health - dt * drain);
    if (game.playSeconds - (game._starveWarn || -20) > 18) {
      game._starveWarn = game.playSeconds;
      if (game.stats.thirst <= 0) toast("YOUR THROAT IS DRY", "bad");
      else if (game.stats.hunger <= 0) toast("YOU NEED FOOD", "bad");
      else toast("THE COLD IS IN YOUR BONES", "bad");
    }
  } else if (game.stats.hunger > 62 && game.stats.thirst > 62 && game.stats.warmth > 40 && game.stats.health < 100) {
    game.stats.health = Math.min(100, game.stats.health + dt * 0.22);
  }
  if (game.stats.hunger < 28 && game.playSeconds - (game._hungryWarn || -40) > 38) {
    game._hungryWarn = game.playSeconds;
    toast("HUNGRY · Q TO EAT", "warn");
  }
  if (game.stats.thirst < 28 && game.playSeconds - (game._thirstWarn || -40) > 38) {
    game._thirstWarn = game.playSeconds;
    toast("THIRSTY · DRINK AT THE POND", "warn");
  }
  if (game.stats.warmth < 22 && game.playSeconds - (game._coldWarn || -40) > 38) {
    game._coldWarn = game.playSeconds;
    toast("FREEZING · FIND A FIRE", "bad");
  }
  if (game.stats.health <= 0) {
    game.deathReason =
      game.stats.thirst <= 0 ? "THIRST TOOK YOU" :
      game.stats.hunger <= 0 ? "HUNGER TOOK YOU" :
      "THE COLD TOOK YOU";
    die();
  }
}

// ---------------------------------------------------------------------------
// Interactions
// ---------------------------------------------------------------------------

function interact() {
  if (!isPlaying() || game.paused || game.menu || ui.isDialogueOpen() || game.scare.active) return;
  const near = world.nearestInteractable(player.pos, 4.2);
  if (!near) return;
  const item = near.item;
  if (item.kind === "node") {
    const drop = world.gatherNode(item.node);
    if (!drop) return;
    addItem(drop.item, drop.amount);
    audio.pickup();
    const names = { wood: "WOOD", stone: "STONE", fiber: "FIBER", berries: "BERRIES", scrap: "SCRAP" };
    toast(`+${drop.amount} ${names[drop.item] || drop.item.toUpperCase()}`);
    if (drop.item === "scrap") game.scrapFound += drop.amount;
    refreshBunkerCard();
    return;
  }
  if (item.kind === "part") {
    const part = item.part;
    if (!part || part.taken) return;
    part.taken = true;
    part.mesh.visible = false;
    part.glow.visible = false;
    item.active = false;
    game.inventory.parts += 1;
    ui.pulseResource("parts", 1);
    audio.pickup();
    return;
  }
  if (item.kind === "cache") {
    if (item.cache.taken) return;
    item.cache.taken = true;
    item.cache.mesh.visible = false;
    item.active = false;
    const found = [];
    const items = item.cache.items;
    if (items.medkit) { game.inventory.medkit += items.medkit; found.push(`+${items.medkit} MEDKIT`); }
    if (items.bandage) { game.inventory.bandage += items.bandage; found.push(`+${items.bandage} BANDAGE`); }
    if (items.scrap) { game.inventory.scrap += items.scrap; game.scrapFound += items.scrap; found.push(`+${items.scrap} SCRAP`); }
    if (items.parts) { game.inventory.parts += items.parts; found.push(`+${items.parts} MACHINE PART`); }
    if (items.berries) { game.inventory.berries += items.berries; found.push(`+${items.berries} BERRIES`); }
    if (items.cookedMeat) { game.inventory.cookedMeat += items.cookedMeat; found.push(`+${items.cookedMeat} RATION`); }
    if (items.battery) { game.stats.battery = Math.min(100, game.stats.battery + 45); found.push("+1 BATTERY"); }
    if (items.scrap) ui.pulseResource("scrap", items.scrap);
    if (items.berries) ui.pulseResource("berries", items.berries);
    if (items.cookedMeat) ui.pulseResource("cookedMeat", items.cookedMeat);
    if (items.parts) ui.pulseResource("parts", items.parts);
    audio.pickup();
    if (!world.isInsideBunker(player.pos.x, player.pos.z)) triggerScare("crawler");
    return;
  }
  if (item.kind === "water") {
    game.stats.thirst = Math.min(100, game.stats.thirst + 38);
    audio.drink();
    toast("DRANK FROM THE POND", "good");
    return;
  }
  if (item.kind === "campfire") {
    useCampfire(item.fire);
    return;
  }
  if (item.kind === "fishing") {
    fishPond();
    return;
  }
  if (item.kind === "caveEntrance") {
    enterCave(item.entranceId);
    return;
  }
  if (item.kind === "caveExit") {
    exitCave(item.exitId);
    return;
  }
  if (item.kind === "tokar") {
    talkTokar();
    return;
  }
  if (item.kind === "vera") {
    openShop();
    return;
  }
  if (item.kind === "bunkerHatch") {
    if (!game.nightActive) {
      openBunkerPanel();
      return;
    }
    if (game.doorCycle > 0) return;
    if (world.bunkerDoorClosed()) {
      world.setBunkerDoorClosed(false);
      game.doorCycle = 6;
      audio.creak();
      game.shake = Math.max(game.shake, 0.15);
    } else {
      world.setBunkerDoorClosed(true);
      game.doorCycle = 0;
      audio.creak();
    }
    return;
  }
  if (item.kind === "bunkerDoor") {
    const closed = world.bunkerDoorClosed();
    world.setBunkerDoorClosed(!closed);
    game.doorCycle = 0;
    audio.creak();
    game.shake = Math.max(game.shake, 0.18);
    refreshBunkerCard();
    return;
  }
  if (item.kind === "workbench" || item.kind === "airvent" || item.kind === "supplies" || item.kind === "generator") {
    openBunkerPanel();
    return;
  }
  if (item.kind === "medic") {
    if (game.stats.health >= 100) {
      toast("THE MEDIC WAVES YOU OFF", "warn");
      return;
    }
    if (game.inventory.scrap < 5) {
      toast("THE MEDIC NEEDS 5 SCRAP", "warn");
      audio.error();
      return;
    }
    game.inventory.scrap -= 5;
    game.stats.health = Math.min(100, game.stats.health + 42);
    audio.craft();
    toast("TREATED · +42 HEALTH", "good");
  }
}

function fishPond() {
  if (!isPlaying() || game.paused || game.scare.active) return;
  if (game.playSeconds < game.fishReadyAt) {
    audio.error();
    return;
  }
  game.fishReadyAt = game.playSeconds + 2.6;
  audio.splash();
  const chance = game.unlocked.spear ? 0.72 : 0.42;
  if (Math.random() < chance) {
    addItem("rawMeat", 1);
    audio.pickup();
    game.shake = Math.max(game.shake, 0.08);
  } else {
    audio.error();
  }
}

function useCampfire(fire) {
  if (!fire || !fire.lit) {
    if ((game.inventory.wood || 0) >= 2) {
      takeItem("wood", 2);
      fire.lit = true;
      fire.fuel = 210;
      fire.light.visible = true;
      fire.flames.forEach((f) => { f.visible = true; });
      fire.glow.visible = true;
      audio.ignite();
      toast("FIRE LIT", "good");
    } else {
      toast("THE FIRE IS OUT. IT NEEDS WOOD", "warn");
      audio.error();
    }
    return;
  }
  if (game.stats.lamp < 100 && game.inventory.wood > 0) {
    takeItem("wood", 1);
    game.stats.lamp = 100;
    game.lampOn = true;
    audio.ignite();
    ui.updateVitals(game.stats, game.inventory, game.equipped, game.unlocked);
    return;
  }
  if (game.inventory.rawMeat > 0) {
    const n = game.inventory.rawMeat;
    game.inventory.rawMeat = 0;
    game.inventory.cookedMeat += n;
    audio.eat();
    toast(`COOKED ${n} MEAT`, "good");
    return;
  }
  if (game.inventory.wood > 0) {
    takeItem("wood", 1);
    fire.fuel = Math.min(600, fire.fuel + 75);
    audio.crackle(1);
    toast("FED THE FIRE · +75s", "good");
    return;
  }
  toast("THE FIRE IS HUNGRY · GATHER WOOD", "warn");
}

function eat() {
  if (!isPlaying() || game.paused || game.scare.active) return;
  if (game.inventory.cookedMeat > 0) {
    takeItem("cookedMeat", 1);
    game.stats.hunger = Math.min(100, game.stats.hunger + 44);
    game.stats.health = Math.min(100, game.stats.health + 8);
    audio.eat();
    toast("ATE COOKED MEAT", "good");
    return;
  }
  if (game.inventory.berries > 0) {
    takeItem("berries", 1);
    game.stats.hunger = Math.min(100, game.stats.hunger + 12);
    game.stats.thirst = Math.min(100, game.stats.thirst + 4);
    audio.eat();
    toast("ATE BERRIES", "good");
    return;
  }
  if (game.inventory.rawMeat > 0) {
    toast("RAW MEAT · COOK IT AT A FIRE", "warn");
    return;
  }
  audio.error();
  toast("NOTHING TO EAT", "warn");
}

function useInventoryItem(id) {
  if (!isPlaying() || game.menu !== "bag" || ui.isDialogueOpen() || game.scare.active) return;
  const inv = game.inventory;
  if (id === "medkit") {
    if ((inv.medkit || 0) <= 0) return;
    if (game.stats.health >= 100) { audio.error(); return; }
    inv.medkit -= 1;
    game.stats.health = Math.min(100, game.stats.health + 55);
    audio.craft();
  } else if (id === "bandage") {
    if ((inv.bandage || 0) <= 0) return;
    if (game.stats.health >= 100) { audio.error(); return; }
    inv.bandage -= 1;
    game.stats.health = Math.min(100, game.stats.health + 20);
    audio.craft();
  } else if (id === "cookedMeat") {
    if ((inv.cookedMeat || 0) <= 0) return;
    if (game.stats.hunger >= 100 && game.stats.health >= 100) { audio.error(); return; }
    inv.cookedMeat -= 1;
    game.stats.hunger = Math.min(100, game.stats.hunger + 44);
    game.stats.health = Math.min(100, game.stats.health + 8);
    audio.eat();
  } else if (id === "berries") {
    if ((inv.berries || 0) <= 0) return;
    if (game.stats.hunger >= 100 && game.stats.thirst >= 100) { audio.error(); return; }
    inv.berries -= 1;
    game.stats.hunger = Math.min(100, game.stats.hunger + 12);
    game.stats.thirst = Math.min(100, game.stats.thirst + 4);
    audio.eat();
  } else {
    return;
  }
  ui.updateVitals(game.stats, game.inventory, game.equipped, game.unlocked);
  ui.openInventory(uiState());
}

function heal() {
  if (!isPlaying() || game.paused || game.scare.active) return;
  if (game.stats.health >= 100) {
    toast("YOU ARE WHOLE", "warn");
    return;
  }
  if (game.stats.health <= 42 && game.inventory.medkit > 0) {
    takeItem("medkit", 1);
    game.stats.health = Math.min(100, game.stats.health + 55);
    audio.craft();
    toast("USED A MEDKIT · +55", "good");
    return;
  }
  if (game.inventory.bandage > 0) {
    takeItem("bandage", 1);
    game.stats.health = Math.min(100, game.stats.health + 20);
    audio.craft();
    toast("BANDAGED · +20", "good");
    return;
  }
  if (game.inventory.medkit > 0) {
    takeItem("medkit", 1);
    game.stats.health = Math.min(100, game.stats.health + 55);
    audio.craft();
    toast("USED A MEDKIT · +55", "good");
    return;
  }
  audio.error();
  toast("NO SUPPLIES TO HEAL WITH", "bad");
}

// ---------------------------------------------------------------------------
// Tokar, Vera, crafting and trading
// ---------------------------------------------------------------------------

function talkTokar() {
  if (game.menu || ui.isDialogueOpen()) return;
  if (!game.flags.metTokar) {
    game.flags.metTokar = true;
    game.discovered.add("camp");
    game.inventory.bandage += 1;
    audio.pickup();
    game.shake = Math.max(game.shake, 0.08);
    return;
  }
  audio.ui();
}

function startDialogue(lines, done) {
  if (game.menu || ui.isDialogueOpen()) return;
  lockMenu("dialogue");
  ui.startDialogue(lines, done);
}

function advanceDialogue() {
  if (!ui.isDialogueOpen()) return;
  ui.advanceDialogue();
}

function finishDialogue() {
  ui.endDialogue();
  if (game.menu === "dialogue") {
    unlockMenu();
    setPaused(false);
    requestLock();
    attemptResume();
  }
}

function openCraft() {
  if (!isPlaying() || game.menu || ui.isDialogueOpen() || game.scare.active) return;
  lockMenu("craft");
  ui.openCraft(uiState());
  audio.ui();
}

function openInventory() {
  if (!isPlaying() || game.menu || ui.isDialogueOpen() || game.scare.active) return;
  lockMenu("bag");
  ui.openInventory(uiState());
  audio.ui();
}

function openShop() {
  if (!isPlaying() || game.menu || ui.isDialogueOpen() || game.scare.active) return;
  if (!game.flags.metVera) {
    game.flags.metVera = true;
    game.discovered.add("camp");
    ui.subtitle("VERA", "Scrap for supplies. Everything has a price, even in a bunker.", 4200);
    audio.ui();
  }
  lockMenu("shop");
  const line = document.getElementById("shop-line");
  if (line) line.textContent = game.inventory.scrap < 6 ? '"You look like the sea took your pockets."' : '"Everything has a price. Even the dry things."';
  ui.openShop(uiState());
}

function openBunkerPanel() {
  if (!isPlaying() || game.menu || ui.isDialogueOpen() || game.scare.active) return;
  lockMenu("bunker");
  ui.openBunker(uiState());
  audio.ui();
}

function openMap() {
  if (!isPlaying() || game.menu || ui.isDialogueOpen() || game.scare.active) return;
  if (game.underground) {
    audio.error();
    toast("THE MAP ENDS AT THE SURFACE", "warn");
    return;
  }
  lockMenu("map");
  ui.openMap(player, game.discovered, null);
  audio.ui();
}

function closePanel(kind) {
  if (!game.menu) return;
  if (game.menu === "craft") ui.closeCraft();
  else if (game.menu === "shop") ui.closeShop();
  else if (game.menu === "bunker") ui.closeBunker();
  else if (game.menu === "bag") ui.closeInventory();
  else if (game.menu === "map") ui.closeMap();
  else return;
  unlockMenu();
  setPaused(false);
  requestLock();
  attemptResume();
  audio.ui();
}

function uiState() {
  return {
    inventory: game.inventory,
    unlocked: game.unlocked,
    stats: game.stats,
    equipped: game.equipped,
    bunker: game.bunker,
    nightNumber: game.nightNumber,
    nightsSurvived: game.nightsSurvived,
  };
}

function trapSpot() {
  const dir = getForward2D();
  const x = player.pos.x + dir.x * 1.8;
  const z = player.pos.z + dir.y * 1.8;
  const y = game.underground ? world.caveMaze.floorY : world.heightAt(x, z);
  return { x, z, y };
}

function canPlaceSpikeTrap() {
  if (game.traps.filter((t) => !t.dead).length >= 6) return false;
  const spot = trapSpot();
  if (!game.underground && (spot.y < 0.4 || world.slopeAt(spot.x, spot.z) > 1.4)) return false;
  if (game.traps.some((t) => !t.dead && Math.hypot(t.x - spot.x, t.z - spot.z) < 1.3)) return false;
  return true;
}

function placeSpikeTrap() {
  const spot = trapSpot();
  const mesh = makeSpikeTrap();
  mesh.position.set(spot.x, spot.y, spot.z);
  mesh.rotation.y = Math.random() * Math.PI;
  mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(mesh);
  game.traps.push({ mesh, x: spot.x, z: spot.z, y: spot.y, dead: false });
  audio.chop();
}

function craftItem(id) {
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe) return;
  if (recipe.unique && game.unlocked[recipe.unique]) {
    audio.error();
    return;
  }
  const can = Object.entries(recipe.cost).every(([k, v]) => (game.inventory[k] || 0) >= v);
  if (!can) {
    audio.error();
    toast("NOT ENOUGH MATERIALS", "warn");
    return;
  }
  if (id === "spiketrap" && !canPlaceSpikeTrap()) {
    audio.error();
    return;
  }
  if (id === "campfire") {
    const built = world.campfires.filter((f) => !f.permanent).length;
    if (built >= 3) {
      audio.error();
      toast("YOU CAN KEEP THREE FIRES BURNING", "warn");
      return;
    }
  }
  let firePos = null;
  if (id === "campfire") {
    const dir = getForward2D();
    const options = [
      [player.pos.x + dir.x * 2.3, player.pos.z + dir.y * 2.3],
      [player.pos.x + 2.3, player.pos.z],
      [player.pos.x - 2.3, player.pos.z],
      [player.pos.x, player.pos.z + 2.3],
      [player.pos.x, player.pos.z - 2.3],
    ];
    for (const [x, z] of options) {
      const h = world.heightAt(x, z);
      if (h > 0.45 && world.slopeAt(x, z) < 0.9) {
        firePos = { x, z };
        break;
      }
    }
    if (!firePos) {
      audio.error();
      toast("NO DRY GROUND TO BUILD ON", "warn");
      return;
    }
  }
  for (const [k, v] of Object.entries(recipe.cost)) takeItem(k, v);
  audio.craft();
  if (id === "hatchet") {
    game.unlocked.hatchet = true;
    equip("hatchet");
    toast("CRAFTED STONE HATCHET", "good");
  } else if (id === "spear") {
    game.unlocked.spear = true;
    equip("spear");
    toast("CRAFTED STONE SPEAR", "good");
  } else if (id === "bandage") {
    game.inventory.bandage += 1;
    toast("CRAFTED BANDAGE", "good");
  } else if (id === "campfire") {
    const fire = world.addCampfire(firePos.x, firePos.z, { fuel: 240, scale: 1, safeRadius: 6.5 });
    audio.ignite();
    toast("CAMPFIRE BUILT · KEEP IT FED", "good");
    fire.light.visible = true;
  } else if (id === "spiketrap") {
    placeSpikeTrap();
  }
  ui.updateVitals(game.stats, game.inventory, game.equipped, game.unlocked);
  if (game.menu === "craft") ui.openCraft(uiState());
}

function buyItem(id) {
  const item = SHOP_ITEMS.find((s) => s.id === id);
  if (!item) return;
  if (item.unique && game.unlocked[item.unique]) {
    audio.error();
    return;
  }
  if (game.inventory.scrap < item.price) {
    audio.error();
    toast("NOT ENOUGH SCRAP", "warn");
    return;
  }
  game.inventory.scrap -= item.price;
  audio.pickup();
  if (id === "medkit") { game.inventory.medkit += 1; toast("BOUGHT A MEDKIT", "good"); }
  else if (id === "bandage") { game.inventory.bandage += 1; toast("BOUGHT A BANDAGE", "good"); }
  else if (id === "ration") { game.inventory.cookedMeat += 1; toast("BOUGHT A COOKED RATION", "good"); }
  else if (id === "battery") { game.stats.battery = Math.min(100, game.stats.battery + 62); toast("BATTERY CHARGED · +62", "good"); }
  else if (id === "parts") { game.inventory.parts += 1; toast("BOUGHT A MACHINE PART", "good"); }
  else if (id === "coat") { game.unlocked.coat = true; toast("OILSKIN COAT · WARMTH LASTS LONGER", "good"); }
  ui.updateVitals(game.stats, game.inventory, game.equipped, game.unlocked);
  if (game.menu === "shop") ui.openShop(uiState());
}

function bunkerAction(id) {
  const action = BUNKER_ACTIONS.find((a) => a.id === id);
  if (!action) return;
  const b = game.bunker;
  if (action.levelKey && (b[action.levelKey] || 0) >= (action.maxLevel || 0)) {
    audio.error();
    return;
  }
  if (id === "doorRepair" && b.door >= b.doorMax) {
    toast("THE BLAST DOOR IS ALREADY SOUND", "warn");
    return;
  }
  if (id === "ventRepair" && b.air >= b.airMax) {
    toast("THE AIR IS CLEAN ENOUGH", "warn");
    return;
  }
  if (id === "refuel" && b.power >= 100) {
    toast("THE GENERATOR IS FULL", "warn");
    return;
  }
  if (id === "stock" && b.supplies >= 100) {
    toast("THE LARDER IS FULL", "warn");
    return;
  }
  const canAfford = Object.entries(action.cost).every(([k, v]) => (game.inventory[k] || 0) >= v);
  if (!canAfford) {
    audio.error();
    toast("NOT ENOUGH MATERIALS", "warn");
    if (game.menu === "bunker") ui.openBunker(uiState());
    return;
  }
  for (const [k, v] of Object.entries(action.cost)) takeItem(k, v);
  game.repairs += 1;
  if (id === "doorRepair") {
    b.door = Math.min(b.doorMax, b.door + 35);
    toast("BLAST DOOR PATCHED · +35", "good");
  } else if (id === "doorUpgrade") {
    b.doorLevel += 1;
    b.doorMax += 25;
    b.door = Math.min(b.doorMax, b.door + 25);
    toast("DOOR REINFORCED · MAX +25", "good");
  } else if (id === "ventRepair") {
    b.air = Math.min(b.airMax, b.air + 30);
    toast("AIR VENT CLEARED · +30", "good");
  } else if (id === "ventUpgrade") {
    b.filterLevel += 1;
    b.airMax += 25;
    b.air = Math.min(b.airMax, b.air + 25);
    toast("FILTER UPGRADED · MAX +25", "good");
  } else if (id === "refuel") {
    b.power = Math.min(100, b.power + 60);
    toast("GENERATOR REFUELLED · +60", "good");
  } else if (id === "stock") {
    b.supplies = Math.min(100, b.supplies + 20);
    toast("COMMUNITY LARDER STOCKED · +20", "good");
  }
  audio.craft();
  ui.updateVitals(game.stats, game.inventory, game.equipped, game.unlocked);
  if (game.menu === "bunker") ui.openBunker(uiState());
  refreshBunkerCard();
}

function equip(kind) {
  if (kind === "hatchet" && !game.unlocked.hatchet) {
    toast("CRAFT A HATCHET FIRST", "warn");
    audio.error();
    return;
  }
  if (kind === "spear" && !game.unlocked.spear) {
    toast("CRAFT A SPEAR FIRST", "warn");
    audio.error();
    return;
  }
  game.equipped = kind;
  updateViewModel();
  audio.ui();
  ui.updateVitals(game.stats, game.inventory, game.equipped, game.unlocked);
}

// ---------------------------------------------------------------------------
// Combat
// ---------------------------------------------------------------------------

function getForward2D() {
  forward2.set(-Math.sin(player.yaw), -Math.cos(player.yaw));
  return forward2;
}

function nearestCrawlerInFront(range, minDot = 0.25) {
  const dir = getForward2D();
  let best = null;
  for (const c of game.crawlers) {
    if (c.dead) continue;
    const dx = c.x - player.pos.x;
    const dz = c.z - player.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > range || d < 0.01) continue;
    const dot = (dx * dir.x + dz * dir.y) / d;
    if (dot < minDot) continue;
    if (!best || d < best.d) best = { crawler: c, d, dot };
  }
  return best;
}

function attack() {
  if (!isPlaying() || game.paused || game.menu || ui.isDialogueOpen() || game.scare.active) return;
  if (game.attackCooldown > 0) return;
  const kind = game.equipped;
  const range = kind === "spear" ? 3.5 : kind === "hatchet" ? 2.65 : 1.95;
  const damage = kind === "spear" ? 28 : kind === "hatchet" ? 18 : 7;
  game.attackCooldown = kind === "spear" ? 0.72 : kind === "hatchet" ? 0.56 : 0.48;
  game.viewSwing = 0.34;
  audio.swing(kind);
  if (game.titan) {
    const d = Math.hypot(game.titan.x - player.pos.x, game.titan.z - player.pos.z);
    if (d < 4.5) {
      toast("IT DOESN'T BLEED", "bad");
      audio.hit();
      audio.titanSnarl(d, panTo(game.titan.x, game.titan.z));
      game.titan.jaw = 1;
      game.titan.roarHold = 0.6;
      game.titan.attackCd = Math.min(game.titan.attackCd, 0.45);
      game.shake = Math.max(game.shake, 0.45);
      ui.hitmarker();
      return;
    }
  }
  const dir = getForward2D();
  const hit = nearestCrawlerInFront(range, 0.28);
  if (hit) {
    hitCrawler(hit.crawler, damage, dir);
    return;
  }
  const animal = world.findAnimalInFront(player.pos, dir, kind === "spear" ? 3.2 : 2.8);
  if (animal) {
    const drop = world.killAnimal(animal.animal);
    if (drop) {
      addItem(drop.item, drop.amount);
      toast(`+${drop.amount} RAW MEAT`, "good");
      audio.hit();
      ui.hitmarker();
      spawnBurst(animal.animal.x, world.heightAt(animal.animal.x, animal.animal.z) + 0.3, animal.animal.z, 0x8a6a45, 7);
      refreshObjective();
    }
    return;
  }
  const treeHit = world.findTreeInFront(camera.position, dir, 3.5);
  if (treeHit) {
    if (kind !== "hatchet") {
      toast("YOU NEED A STONE HATCHET TO CUT WOOD", "warn");
      audio.error();
      return;
    }
    const tree = treeHit.tree;
    const result = world.chopTree(tree, 1);
    audio.chop();
    spawnBurst(tree.x, tree.y + 1.2, tree.z, 0x3e5238, 8);
    game.shake = Math.max(game.shake, 0.08);
    if (result.felled) {
      addItem("wood", result.wood);
      toast(`+${result.wood} WOOD · TREE FELLED`, "good");
      showHint("COLLECT STICKS AND STONES TOO · TAB TO CRAFT", 6);
    }
    refreshObjective();
  }
}

function hitCrawler(crawler, damage, dir) {
  crawler.hp -= damage;
  crawler.hurt = 0.2;
  crawler.knockX = dir.x * 1.8;
  crawler.knockZ = dir.y * 1.8;
  audio.hit();
  audio.crawlerHurt(distanceTo(crawler.x, crawler.z));
  ui.hitmarker();
  spawnBurst(crawler.x, world.heightAt(crawler.x, crawler.z) + 0.7, crawler.z, 0xa9a38b, 7);
  if (crawler.hp <= 0) {
    killCrawler(crawler);
  }
}

function killCrawler(crawler) {
  if (crawler.dead) return;
  crawler.dead = true;
  crawler.deathT = 0;
  game.kills += 1;
  audio.crawlerDeath(distanceTo(crawler.x, crawler.z));
  if (crawler.brood) {
    ui.subtitle(null, "The Broodmother folds into the dark.", 3600);
    toast("THE BROODMOTHER FALLS", "good");
    game.inventory.scrap += 6;
  } else if (Math.random() < 0.55) {
    game.inventory.scrap += 1;
    game.scrapFound += 1;
    toast("+1 SCRAP", "good");
  }
  spawnBurst(crawler.x, world.heightAt(crawler.x, crawler.z) + 0.4, crawler.z, 0x7b1f18, 10);
}

function damagePlayer(amount, sourceX, sourceZ, reason = "THE CRAWLERS TOOK YOU", kind = "") {
  if (!isPlaying() || game.invuln > 0 || game.state !== "playing") return;
  game.stats.health = Math.max(0, game.stats.health - amount);
  game.damageTaken += amount;
  game.invuln = kind === "titan" ? 1.45 : 0.95;
  game.shake = kind === "titan" ? 1.2 : 0.55;
  audio.hurt();
  ui.hurt();
  if (kind === "titan") {
    game.titanDread = Math.max(game.titanDread, 1);
    ui.hurtHeavy();
    ui.dreadPulse();
  }
  if (sourceX != null) {
    const dx = player.pos.x - sourceX;
    const dz = player.pos.z - sourceZ;
    const d = Math.hypot(dx, dz) || 1;
    const knock = kind === "titan" ? 2.2 : 0.7;
    player.pos.x += (dx / d) * knock;
    player.pos.z += (dz / d) * knock;
    world.resolveCollisions(player.pos, 0.44);
  }
  if (game.stats.health <= 0) {
    game.deathReason = game.deathReason || reason;
    die();
  }
}

function spawnBurst(x, y, z, color, count = 6) {
  const group = new THREE.Group();
  const geo = new THREE.TetrahedronGeometry(0.055);
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    mesh.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 2.4, Math.random() * 2.2 + 0.4, (Math.random() - 0.5) * 2.4);
  }
  group.userData.life = 0.75;
  group.userData.meshes = group.children;
  group.userData.mat = mat;
  group.userData.geo = geo;
  scene.add(group);
  game.effects.push(group);
  if (game.effects.length > 24) {
    const old = game.effects.shift();
    scene.remove(old);
    old.userData.geo?.dispose();
    old.userData.mat?.dispose();
  }
}

function updateEffects(dt) {
  for (let i = game.effects.length - 1; i >= 0; i--) {
    const g = game.effects[i];
    g.userData.life -= dt;
    for (const m of g.userData.meshes) {
      m.userData.vel.y -= 9 * dt;
      m.position.addScaledVector(m.userData.vel, dt);
      m.rotation.x += dt * 4;
      m.rotation.y += dt * 3;
    }
    if (g.userData.life <= 0) {
      scene.remove(g);
      g.userData.mat.dispose();
      g.userData.geo?.dispose();
      game.effects.splice(i, 1);
    }
  }
}

// ---------------------------------------------------------------------------
// Crawlers, Tenants, and the night siege
// ---------------------------------------------------------------------------

function findSpawnAround(cx, cz, minR, maxR, avoidFire = true) {
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = minR + Math.random() * (maxR - minR);
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    const h = world.heightAt(x, z);
    if (h < 0.55 || h > 40) continue;
    if (world.slopeAt(x, z) > 1.35) continue;
    if (avoidFire && nearestLitFire(x, z)?.d < 10) continue;
    return { x, z };
  }
  return null;
}

function spawnCrawlerAt(x, z, opts = {}) {
  if (x == null || z == null) return null;
  // Brood variants are lesser Broodmothers; everything else is a Crawler.
  const mesh = opts.brood ? makeBroodmother({ scale: 0.62 }) : makeCrawler();
  if (!opts.brood) mesh.scale.setScalar(1.0);
  mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const y = opts.cave ? world.caveMaze.floorY : world.heightAt(x, z);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  const c = {
    mesh,
    x,
    z,
    y,
    hp: opts.brood ? 165 : 60,
    maxHp: opts.brood ? 165 : 60,
    speed: opts.brood ? 2.05 : 2.85,
    damage: opts.brood ? 24 : 12,
    attackCd: 0.8 + Math.random() * 0.8,
    lungeCd: 2 + Math.random() * 3,
    lungeT: 0,
    hurt: 0,
    dead: false,
    deathT: 0,
    ambush: !!opts.ambush,
    brood: !!opts.brood,
    cave: !!opts.cave,
    bunker: !!opts.bunker,
    bunkerTarget: opts.brood ? "door" : opts.bunkerTarget || (Math.random() < 0.56 ? "door" : Math.random() < 0.55 ? "vent" : "generator"),
    bunkerAttackCd: 2 + Math.random() * 2.5,
    skitterCd: 1.5 + Math.random() * 3,
    scareDone: false,
    faceOffset: opts.brood ? -Math.PI / 2 : 0,
    phase: Math.random() * 6.28,
    knockX: 0,
    knockZ: 0,
    circleDir: Math.random() < 0.5 ? -1 : 1,
  };
  game.crawlers.push(c);
  if (opts.cave) {
    c.dropT = 0.55;
    c.dropFromY = y + 3.1;
    c.mesh.position.y = c.dropFromY;
    c.mesh.rotation.x = -0.9;
  }
  if (opts.brood) {
    const d = distanceTo(x, z);
    audio.titanSnarl(d, panTo(x, z));
    game.shake = Math.max(game.shake, 0.45);
  }
  return c;
}

function crawlMove(c, tx, tz, speed, dt) {
  const dx = tx - c.x;
  const dz = tz - c.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.15) return;
  let nx = c.x + (dx / d) * speed * dt;
  let nz = c.z + (dz / d) * speed * dt;
  const inCavePool = c.cave && world.caveMaze.pools.some((p) => nx > p.x0 && nx < p.x1 && nz > p.z0 && nz < p.z1);
  const floor = c.cave ? world.caveMaze.floorY : world.heightAt(nx, nz);
  if (inCavePool) {
    // Cave Crawlers will not walk across the deep pool.
    nx = c.x;
    nz = c.z;
  } else if (!c.cave && floor < 0.45) {
    // Slide along the shore rather than wading into the sea.
    nx = c.x - (dz / d) * speed * dt;
    nz = c.z + (dx / d) * speed * dt;
  }
  const p = tempVec.set(nx, c.cave ? world.caveMaze.floorY : 0, nz);
  world.resolveCollisions(p, 0.5);
  // A sealed bunker is not a shortcut. Crawlers work the outside of the shell.
  if (!c.cave && world.isInsideBunker(p.x, p.z)) {
    c.y = world.heightAt(c.x, c.z);
    return;
  }
  c.x = p.x;
  c.z = p.z;
  c.y = c.cave ? world.caveMaze.floorY : world.heightAt(c.x, c.z);
}

function crawlerAttackBunker(c) {
  const b = game.bunker;
  const vent = c.bunkerTarget === "vent";
  const generator = c.bunkerTarget === "generator";
  const heavy = c.brood ? 3.2 : 0.55;
  if (vent) {
    b.air = Math.max(0, b.air - (c.brood ? 2.4 : 0.8));
    b.power = Math.max(0, b.power - (c.brood ? 1.0 : 0.22));
    if (world.joltBunkerDoor) world.joltBunkerDoor(c.brood ? 0.7 : 0.22);
    if (world.rattleVent) world.rattleVent(c.brood ? 1.4 : 0.55);
    if (typeof audio.ventScrape === "function") audio.ventScrape(distanceTo(world.bunker.x, world.bunker.z - 11.3));
    spawnBurst(world.bunker.x + (Math.random() - 0.5) * 1.2, world.bunker.y + 1.6, world.bunker.z - 10.8, 0x596057, 3);
  } else if (generator) {
    b.power = Math.max(0, b.power - (c.brood ? 2.0 : 0.5));
    b.air = Math.max(0, b.air - (c.brood ? 0.8 : 0.15));
    if (world.joltBunkerDoor) world.joltBunkerDoor(c.brood ? 0.5 : 0.16);
    if (typeof audio.ventScrape === "function") audio.ventScrape(distanceTo(world.bunker.x + 14.4, world.bunker.z + 6.2));
    spawnBurst(world.bunker.x + 13.6, world.bunker.y + 1.7, world.bunker.z + 6.2, 0x6a6350, 4);
  } else {
    b.door = Math.max(0, b.door - heavy);
    b.air = Math.max(0, b.air - (c.brood ? 1.2 : 0.2));
    if (world.joltBunkerDoor) world.joltBunkerDoor(c.brood ? 1.1 : 0.35);
    if (typeof audio.doorScrape === "function") {
      audio.doorScrape(distanceTo(world.bunker.doorOutside.x, world.bunker.doorOutside.z), panTo(world.bunker.doorOutside.x, world.bunker.doorOutside.z));
    }
    if (c.brood && typeof audio.doorHit === "function") {
      audio.doorHit(distanceTo(world.bunker.doorOutside.x, world.bunker.doorOutside.z), b.door <= 30);
    }
    spawnBurst(world.bunker.doorOutside.x + (Math.random() - 0.5) * 1.4, world.bunker.y + 1.1 + Math.random() * 2.2, world.bunker.doorOutside.z - 0.2, 0x8a8474, c.brood ? 7 : 3);
  }
  game.bunkerFlicker = Math.max(game.bunkerFlicker, c.brood ? 0.8 : 0.3);
  game.shake = Math.max(game.shake, c.brood ? 0.5 : 0.18);
  refreshBunkerCard();
  if (b.door <= 0) bunkerBreach();
}

function updateCrawlers(dt) {
  const playerFire = game.underground ? null : nearestLitFire(player.pos.x, player.pos.z);
  const playerInside = world.isInsideBunker(player.pos.x, player.pos.z);
  const sheltered = playerInside || (playerFire && playerFire.d < playerFire.fire.safeRadius);
  for (const c of game.crawlers) {
    if (c.dead) continue;
    // Surface and Deep monsters never share a floor.
    if (c.cave && !game.underground) continue;
    if (!c.cave && game.underground) continue;
    if (!isNightNow() && !c.ambush) {
      c.fadeAway = (c.fadeAway || 0) + dt;
      c.mesh.scale.setScalar(Math.max(0.01, 1 - c.fadeAway * 0.7));
      if (c.fadeAway > 1.5) {
        c.dead = true;
        c.deathT = 0;
        c.mesh.visible = false;
      }
      continue;
    }
    // Cave Crawlers drop from the ceiling before the chase starts.
    if (c.dropT > 0) {
      c.dropT = Math.max(0, c.dropT - dt);
      const k = 1 - c.dropT / 0.55;
      c.mesh.position.set(c.x, lerp(c.dropFromY, c.y, k), c.z);
      c.mesh.rotation.x = -0.9 + k * 0.8;
      if (c.dropT <= 0) {
        c.mesh.position.y = c.y;
        c.mesh.rotation.x = -0.08;
        audio.crawlerHiss(8, panTo(c.x, c.z));
      }
      continue;
    }
    c.attackCd -= dt;
    c.lungeCd -= dt;
    c.hurt -= dt;
    const dist = Math.hypot(player.pos.x - c.x, player.pos.z - c.z);
    let targetX = player.pos.x;
    let targetZ = player.pos.z;
    if ((playerInside || c.bunker) && !c.cave) {
      const bunker = world.bunker;
      const attackRange = c.brood ? 5.8 : 6.5;
      const targets = [
        { id: "door", x: bunker.doorOutside.x, z: bunker.doorOutside.z + 4.2, range: attackRange },
        { id: "vent", x: bunker.x, z: bunker.z - 11.3, range: 4.8 },
        { id: "generator", x: bunker.x + 14.4, z: bunker.z + 6.2, range: 5.2 },
      ];
      let targetId = c.bunkerTarget;
      let chosen = targets.find((t) => t.id === targetId) || targets[0];
      let dTarget = Math.hypot(chosen.x - c.x, chosen.z - c.z);
      // If the assigned side is unreachable, take the nearest reachable weak point.
      if (dTarget > chosen.range) {
        for (const t of targets) {
          const d = Math.hypot(t.x - c.x, t.z - c.z);
          if (d <= t.range && d < dTarget) {
            chosen = t;
            dTarget = d;
            targetId = t.id;
          }
        }
      }
      c.bunkerTarget = targetId;
      if (dTarget > chosen.range) {
        targetX = chosen.x;
        targetZ = chosen.z;
      } else {
        targetX = c.x;
        targetZ = c.z;
        c.bunkerAttackCd -= dt;
        if (c.bunkerAttackCd <= 0) {
          c.bunkerAttackCd = (c.brood ? 3.0 : 3.8) + Math.random() * 2.5;
          crawlerAttackBunker(c);
          if (game.state !== "playing") return;
        }
      }
    } else if (playerFire && playerFire.d < playerFire.fire.safeRadius) {
      const fire = playerFire.fire;
      const dx = c.x - fire.x;
      const dz = c.z - fire.z;
      const dd = Math.hypot(dx, dz) || 1;
      const ring = fire.safeRadius + 3;
      targetX = fire.x + (dx / dd) * ring;
      targetZ = fire.z + (dz / dd) * ring;
      const tx = -dz / dd;
      const tz = dx / dd;
      targetX += tx * c.circleDir * 1.5;
      targetZ += tz * c.circleDir * 1.5;
    } else if (c.lungeT > 0) {
      c.lungeT -= dt;
      targetX = player.pos.x;
      targetZ = player.pos.z;
    } else if (dist < 8 && c.lungeCd <= 0 && dist > 2.5) {
      c.lungeT = 0.42;
      c.lungeCd = 4.5 + Math.random() * 3;
      if (typeof audio.crawlerHiss === "function") audio.crawlerHiss(dist, panTo(c.x, c.z));
    }
    const speed = c.lungeT > 0 ? c.speed * 2.2 : c.speed;
    crawlMove(c, targetX, targetZ, speed, dt);
    if (c.knockX || c.knockZ) {
      c.x += c.knockX * dt * 4;
      c.z += c.knockZ * dt * 4;
      c.knockX *= 0.82;
      c.knockZ *= 0.82;
      if (Math.abs(c.knockX) < 0.05) c.knockX = 0;
      if (Math.abs(c.knockZ) < 0.05) c.knockZ = 0;
    }
    const near = Math.hypot(player.pos.x - c.x, player.pos.z - c.z);
    // Spike traps: a single brutal hit, then the trap is spent.
    for (const trap of game.traps) {
      if (trap.dead || c.dead) continue;
      if (Math.hypot(c.x - trap.x, c.z - trap.z) > 1.35) continue;
      trap.dead = true;
      trap.mesh.visible = false;
      spawnBurst(trap.x, trap.y + 0.3, trap.z, 0x8a8474, 8);
      c.hp -= 70;
      c.hurt = 0.25;
      const dx = c.x - trap.x;
      const dz = c.z - trap.z;
      const dd = Math.hypot(dx, dz) || 1;
      c.knockX = (dx / dd) * 2.6;
      c.knockZ = (dz / dd) * 2.6;
      if (c.hp <= 0) killCrawler(c);
      else audio.crawlerHurt(near);
      game.shake = Math.max(game.shake, 0.3);
    }
    if (c.dead) continue;
    c.skitterCd -= dt;
    if (c.skitterCd <= 0 && near < 26 && !c.cave) {
      c.skitterCd = 2.4 + Math.random() * 3.2;
      if (typeof audio.crawlerSkitter === "function") audio.crawlerSkitter(near, panTo(c.x, c.z));
    }
    const face = Math.atan2(player.pos.x - c.x, player.pos.z - c.z);
    c.mesh.rotation.y = face + (c.faceOffset || 0);
    c.mesh.rotation.z = Math.sin(game.playSeconds * 5 + c.phase) * 0.03;
    const bob = Math.sin(game.playSeconds * (c.brood ? 4 : 8) + c.phase) * (c.brood ? 0.06 : 0.045);
    c.mesh.position.set(c.x, c.y + bob, c.z);
    if (c.hurt > 0) {
      c.mesh.position.x += Math.sin(game.playSeconds * 60) * 0.025;
    }
    if (c.lungeT > 0) {
      c.mesh.rotation.x = -0.15 - Math.sin((0.42 - c.lungeT) / 0.42 * Math.PI) * 0.18;
    } else {
      c.mesh.rotation.x = -0.08;
    }
    if (near < (c.brood ? 3.0 : 2.15) && c.attackCd <= 0 && !sheltered) {
      c.attackCd = c.brood ? 1.9 : 1.35;
      damagePlayer(c.damage, c.x, c.z);
      if (game.state !== "playing") return;
      if (!c.scareDone && triggerScare(c.brood ? "brood" : "crawler")) c.scareDone = true;
    }
    if (near > 70 && !c.bunker) {
      c.fadeAway = (c.fadeAway || 0) + dt;
      if (c.fadeAway > 3) {
        c.dead = true;
        c.deathT = 0;
        c.mesh.visible = false;
      }
    }
  }
  // Remove finished death animations.
  for (let i = game.crawlers.length - 1; i >= 0; i--) {
    const c = game.crawlers[i];
    if (!c.dead) continue;
    c.deathT += dt;
    if (c.mesh.visible) {
      c.mesh.scale.multiplyScalar(1 - dt * 1.8);
      c.mesh.position.y -= dt * 0.5;
      c.mesh.rotation.z += dt * 0.7;
      if (c.deathT > 1.1) c.mesh.visible = false;
    }
    if (c.deathT > 1.4) {
      scene.remove(c.mesh);
      game.crawlers.splice(i, 1);
    }
  }
}

function spawnNightCrawlers() {
  if (game.underground || !game.nightActive) return;
  const inside = world.isInsideBunker(player.pos.x, player.pos.z);
  const alive = game.crawlers.filter((c) => !c.dead && !c.cave).length;
  const maxAlive = inside ? 1 + game.nightNumber : 3;
  if (alive >= maxAlive) return;
  const p = inside
    ? findSpawnAround(world.bunker.x, world.bunker.z, 23, 36)
    : findSpawnAround(player.pos.x, player.pos.z, 30, 48);
  if (!p) return;
  if (!inside && Math.hypot(p.x - world.bunker.x, p.z - world.bunker.z) <= 30) return;
  spawnCrawlerAt(p.x, p.z, {
    ambush: false,
    bunker: inside,
    bunkerTarget: inside ? (Math.random() < 0.56 ? "door" : Math.random() < 0.6 ? "vent" : "generator") : null,
  });
}

function spawnBunkerSiegeCrawler() {
  if (game.underground || !game.nightActive) return;
  if (game.crawlers.some((c) => !c.dead && c.bunker && !c.cave)) return;
  const p = findSpawnAround(world.bunker.x, world.bunker.z, 24, 36);
  if (!p) return;
  spawnCrawlerAt(p.x, p.z, {
    ambush: false,
    bunker: true,
    bunkerTarget: Math.random() < 0.55 ? "door" : Math.random() < 0.6 ? "vent" : "generator",
  });
}

function spawnSiegeBrood() {
  if (game.underground || !game.nightActive || game.nightNumber < 2) return;
  if (game.crawlers.some((c) => !c.dead && c.brood)) return;
  const p = findSpawnAround(world.bunker.x, world.bunker.z, 30, 42, false);
  if (!p) return;
  spawnCrawlerAt(p.x, p.z, { ambush: false, brood: true, bunker: true, bunkerTarget: "door" });
  game.shake = Math.max(game.shake, 0.45);
}

function updateNightSpawning(dt) {
  if (!game.nightActive) return;
  const inside = world.isInsideBunker(player.pos.x, player.pos.z);
  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0) {
    game.spawnTimer = inside ? 18 + Math.random() * 12 : 22 + Math.random() * 18;
    spawnNightCrawlers();
  }
  if (!inside) {
    game.siege.crawlerTimer -= dt;
    if (game.siege.crawlerTimer <= 0) {
      game.siege.crawlerTimer = 26 + Math.random() * 16;
      spawnBunkerSiegeCrawler();
    }
    game.siege.tenantTimer -= dt;
    if (game.siege.tenantTimer <= 0) {
      game.siege.tenantTimer = 34 + Math.random() * 20;
      if (!game.tenants.some((t) => t.bunker && t.vanish <= 0)) spawnTenant(true);
    }
  }
  if (!game.siege.variantSpawned && game.nightNumber >= 2) {
    game.siege.variantSpawned = true;
    spawnSiegeBrood();
  }
}

function spawnTenant(atBunker = false) {
  if (game.underground || !game.nightActive) return;
  if (game.tenants.length >= 2) return;
  const inside = atBunker || world.isInsideBunker(player.pos.x, player.pos.z);
  let p;
  if (inside) {
    p = {
      x: world.bunker.x + (Math.random() - 0.5) * 7,
      z: world.bunker.z - 12.2,
    };
  } else {
    p = findSpawnAround(player.pos.x, player.pos.z, 24, 38);
  }
  if (!p) return;
  const mesh = makeTenant(2.35);
  mesh.position.set(p.x, world.heightAt(p.x, p.z), p.z);
  const rig = mesh.userData.tenant;
  rig.baseY = mesh.position.y;
  scene.add(mesh);
  game.tenants.push({
    mesh,
    rig,
    phase: Math.random() * 6.28,
    seen: 0,
    vanish: 0,
    advances: 0,
    advanceCd: 1.6 + Math.random() * 1.4,
    moveT: 0,
    moveFrom: { x: p.x, z: p.z },
    moveTo: { x: p.x, z: p.z },
    drainCd: 1.2,
    bunker: inside,
    x: p.x,
    z: p.z,
  });
  audio.tenantWhisper(distanceTo(p.x, p.z));
}

function tenantVanish(t, safe = true) {
  if (t.vanish > 0) return;
  t.vanish = 0.55;
  audio.tenantVanish();
  if (safe) {
    game.stats.stamina = Math.max(0, game.stats.stamina - 8);
    game.stats.warmth = Math.max(0, game.stats.warmth - 3);
  }
}

function updateTenants(dt) {
  for (let i = game.tenants.length - 1; i >= 0; i--) {
    const t = game.tenants[i];
    const dx = player.pos.x - t.x;
    const dz = player.pos.z - t.z;
    const dist = Math.hypot(dx, dz);
    if (t.vanish > 0) {
      t.vanish -= dt;
      t.mesh.scale.multiplyScalar(1 - dt * 2.2);
      if (t.vanish <= 0) {
        scene.remove(t.mesh);
        game.tenants.splice(i, 1);
      }
      continue;
    }
    if (!isNightNow()) {
      tenantVanish(t, true);
      continue;
    }

    // Movement is a snap between two points. It only happens when unseen.
    if (t.moveT > 0) {
      t.moveT = Math.max(0, t.moveT - dt);
      const k = 1 - t.moveT / 0.55;
      t.x = lerp(t.moveFrom.x, t.moveTo.x, k);
      t.z = lerp(t.moveFrom.z, t.moveTo.z, k);
      t.rig.baseY = world.heightAt(t.x, t.z);
    }

    t.mesh.rotation.y = Math.atan2(dx, dz);
    camera.getWorldDirection(dir3);
    tempVec.set(t.x - camera.position.x, t.rig.baseY + 1.4 - camera.position.y, t.z - camera.position.z).normalize();
    const dot = tempVec.dot(dir3);
    const observed = dist < 58 && dot > 0.89;

    if (observed) {
      // Looking at it pins it in place. The head stops swaying completely.
      t.seen += dt;
      t.rig.head.rotation.z = lerp(t.rig.head.rotation.z, 0, 1 - Math.exp(-dt * 10));
      if (t.rig.neck) t.rig.neck.rotation.z = lerp(t.rig.neck.rotation.z, 0, 1 - Math.exp(-dt * 10));
      if (t.seen > 4.6) tenantVanish(t, true);
    } else {
      t.seen = Math.max(0, t.seen - dt * 0.6);
      const sway = Math.sin(game.playSeconds * 0.55 + t.phase);
      t.rig.head.rotation.z = sway * 0.03;
      if (t.rig.neck) t.rig.neck.rotation.z = sway * 0.012;

      // A bunker Tenant works on the power. It never touches the door.
      if (t.bunker) {
        t.drainCd -= dt;
        if (t.drainCd <= 0) {
          t.drainCd = 4.5 + Math.random() * 2.8;
          game.bunker.power = Math.max(0, game.bunker.power - (1.4 + Math.random() * 1.4));
          game.bunkerFlicker = Math.max(game.bunkerFlicker, 0.7);
          if (typeof audio.tenantDrain === "function") audio.tenantDrain(panTo(t.x, t.z));
          refreshBunkerCard();
        }
      }

      if (t.moveT <= 0) {
        t.advanceCd -= dt;
        if (t.advanceCd <= 0) {
          t.advanceCd = t.bunker ? 2.8 + Math.random() * 2.2 : 1.1 + Math.random() * 1.3;
          t.advances += 1;
          const targetX = t.bunker ? world.bunker.x : player.pos.x;
          const targetZ = t.bunker ? world.bunker.z - 11.15 : player.pos.z;
          const tx = targetX - t.x;
          const tz = targetZ - t.z;
          const d = Math.hypot(tx, tz) || 1;
          const step = t.bunker ? 0.55 : 6.5 + Math.random() * 2.5;
          t.moveFrom = { x: t.x, z: t.z };
          t.moveTo = {
            x: t.x + (tx / d) * step,
            z: t.bunker ? Math.min(t.z + (tz / d) * step, world.bunker.z - 10.95) : t.z + (tz / d) * step,
          };
          t.moveT = 0.55;
          t.mesh.position.y = t.rig.baseY;
          audio.tenantWhisper(dist);
          if (t.advances >= 3) {
            t.advances = 0;
            if (t.bunker) {
              game.bunker.power = Math.max(0, game.bunker.power - 10);
              refreshBunkerCard();
              if (dist < 32) triggerScare("tenant");
            } else {
              game.stats.warmth = Math.max(0, game.stats.warmth - 16);
              game.stats.stamina = Math.max(0, game.stats.stamina - 22);
              damagePlayer(8, t.x, t.z, "A TENANT FOUND YOU", "tenant");
              if (game.state === "playing") triggerScare("tenant");
            }
            tenantVanish(t, true);
          }
        }
      }
    }

    t.mesh.position.set(t.x, t.rig.baseY + Math.sin(game.playSeconds * 1.2 + t.phase) * 0.006, t.z);
  }
}

function updateNightTransitions() {
  const night = isNightNow();
  if (night && !game.flags.night) {
    onNightfall();
  } else if (!night && game.flags.night) {
    onDawn();
  }
}

function onNightfall() {
  game.flags.night = true;
  game.nightActive = true;
  game.nightNumber = game.nightsSurvived + 1;
  world.setStorm(true);
  const inBunker = world.isInsideBunker(player.pos.x, player.pos.z);
  // The door is the player's choice now. Nightfall only warns.
  game.doorCycle = 0;
  if (!world.bunkerDoorClosed()) {
    audio.error();
    game.bunkerFlicker = Math.max(game.bunkerFlicker, 0.8);
  }
  game.shake = Math.max(game.shake, 0.35);
  game.spawnTimer = 10;
  game.tenantTimer = 12;
  game.siege = { crawlerTimer: 9, tenantTimer: 14, variantSpawned: false };
  ui.chapter(
    `NIGHT ${game.nightNumber}`,
    game.underground ? "THE BUNKER IS WAITING" : "SHE HAS YOUR SCENT",
    game.underground ? "CLIMB OUT · THE DOOR IS TAKING HITS" : inBunker ? "THE BLAST DOOR SEALS" : "RUN FOR THE BUNKER",
    4600
  );
  toast("SOMETHING HUGE IS COMING", "bad");
  game.titanDread = Math.max(game.titanDread, 0.32);
  ui.dreadPulse();
  if (inBunker) toast("THE BLAST DOOR SEALS", "warn");
  if (game.underground) showHint("GET BACK TO THE SURFACE · THE DOOR IS TAKING HITS", 16);
  else if (!inBunker) showHint("GET INSIDE THE BUNKER · DO NOT LOOK BACK", 14);
  audio.setEnvironment({ storm: 1, night: 1, finale: false, dread: 0.32 });
  spawnTitan();
  spawnNightCrawlers();
}

function spawnTitan() {
  if (game.titan) return;
  const inside = world.isInsideBunker(player.pos.x, player.pos.z);
  const siege = inside || game.underground;
  const baseX = siege ? world.bunker.x : player.pos.x;
  const baseZ = siege ? world.bunker.z : player.pos.z;
  const spot = findSpawnAround(baseX, baseZ, 52, 74, false) || { x: baseX + 58, z: baseZ + 35 };
  const mesh = makeBroodmother({ scale: 1 });
  const y = world.heightAt(spot.x, spot.z);
  mesh.position.set(spot.x, y, spot.z);
  mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const heading = Math.atan2((siege ? world.bunker.x : player.pos.x) - spot.x, (siege ? world.bunker.z : player.pos.z) - spot.z) - Math.PI / 2;
  mesh.rotation.y = heading;
  scene.add(mesh);
  game.titan = {
    mesh,
    rig: mesh.userData.brood,
    x: spot.x,
    z: spot.z,
    y,
    heading,
    state: siege ? "siege" : "arrive",
    stateT: 0,
    attackCd: 2.2,
    slamT: 0,
    slamDur: 0.7,
    roarCd: 4 + Math.random() * 3,
    stepTimer: 0.2,
    step: Math.random() * 6.28,
    phase: Math.random() * 6.28,
    route: null,
    chargeCd: 5 + Math.random() * 4,
    chargeDX: 0,
    chargeDZ: 0,
    dread: 0,
    lastDread: -1,
    swipeT: 0,
    jaw: 1,
    roarHold: 1.6,
    circleDir: Math.random() < 0.5 ? -1 : 1,
    blinkT: 3 + Math.random() * 4,
    moved: 0,
  };
  game.shake = Math.max(game.shake, 1.05);
  game.titanDread = Math.max(game.titanDread, 0.35);
  ui.dreadPulse();
  if (game.underground) {
    ui.subtitle("THE DEEP", "Far above, the blast door takes its first hit. The community is alone.", 6000);
  } else {
    ui.subtitle("THE BROODMOTHER", "The trees go quiet. Then the ground begins to count her steps.", 6400);
  }
  toast("SOMETHING ENORMOUS IS AWAKE", "bad");
  if (game.nightNumber === 1 && !siege) showHint("SHE CANNOT BE KILLED · LIGHT STOPS HER · DO NOT LET HER REACH YOU", 18);
  audio.nightfallStinger();
  audio.titanRoar(58, panTo(spot.x, spot.z));
}

function clearTitan() {
  if (!game.titan) return;
  const mesh = game.titan.mesh;
  scene.remove(mesh);
  mesh.traverse((o) => {
    if (o.isMesh) {
      o.geometry?.dispose();
      o.material?.dispose();
    } else if (o.isSprite) {
      o.material?.dispose();
    }
  });
  game.titan = null;
  game.titanDread = 0;
  ui.setDread(0);
}

function retreatTitan() {
  const t = game.titan;
  if (!t) return;
  t.state = "retreat";
  t.stateT = 0;
  t.attackCd = 99;
  const away = Math.atan2(t.z - player.pos.z, t.x - player.pos.x);
  t.retreatX = t.x + Math.cos(away) * 90;
  t.retreatZ = t.z + Math.sin(away) * 90;
  audio.titanRetreat(panTo(t.x, t.z));
  ui.subtitle("THE BROODMOTHER", "She folds back into the treeline. The island exhales.", 4200);
}

function titanMove(t, tx, tz, speed, dt) {
  const dx = tx - t.x;
  const dz = tz - t.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.2) {
    t.moved = 0;
    return;
  }
  let nx = t.x + (dx / d) * speed * dt;
  let nz = t.z + (dz / d) * speed * dt;
  if (world.heightAt(nx, nz) < 0.5) {
    // Slide along the shoreline instead of walking into the sea.
    nx = t.x - (dz / d) * speed * dt;
    nz = t.z + (dx / d) * speed * dt;
  }
  const p = tempVec.set(nx, 0, nz);
  world.resolveCollisions(p, 1.05);
  t.moved = Math.hypot(p.x - t.x, p.z - t.z);
  t.x = p.x;
  t.z = p.z;
  t.y = world.heightAt(t.x, t.z);
}

function updateTitan(dt) {
  const t = game.titan;
  if (!t) return;

  if (t.state === "retreat") {
    t.stateT += dt;
    titanMove(t, t.retreatX, t.retreatZ, 9.2, dt);
    t.heading = dampAngle(t.heading, Math.atan2(t.retreatX - t.x, t.retreatZ - t.z) - Math.PI / 2, 4, dt);
    t.mesh.rotation.y = t.heading;
    t.step += dt * 13;
    animateTitan(t, dt, 9.2);
    t.dread = Math.max(0, t.dread - dt * 0.65);
    game.titanDread = t.dread;
    ui.setDread(t.dread * 0.7);
    if (t.stateT > 3.2) clearTitan();
    return;
  }

  if (!game.nightActive) {
    clearTitan();
    return;
  }

  const inside = world.isInsideBunker(player.pos.x, player.pos.z) || game.underground;
  const door = world.bunker.doorOutside;
  const cx = world.bunker.x;
  const cz = world.bunker.z;
  const dist = distanceTo(t.x, t.z);
  const doorDist = Math.hypot(door.x - t.x, door.z - t.z);
  const pan = panTo(t.x, t.z);
  let targetX = player.pos.x;
  let targetZ = player.pos.z;
  let speed = 0;

  t.attackCd -= dt;
  t.chargeCd -= dt;
  t.roarCd -= dt;
  t.roarHold = Math.max(0, (t.roarHold || 0) - dt);
  t.swipeT = Math.max(0, t.swipeT - dt);
  t.blinkT -= dt;

  // Does the flashlight beam currently fall on her?
  let watched = false;
  if (!inside && game.flashlightOn && dist < 34 && dist > 0.1) {
    const f = getForward2D();
    const dx = t.x - player.pos.x;
    const dz = t.z - player.pos.z;
    watched = (dx * f.x + dz * f.y) / dist > 0.83;
  }

  if (inside) {
    // The bunker has no back door. If she is behind or beside it, walk her
    // around the outside to the blast door instead of through the walls.
    if (!t.route) {
      t.sideSign = t.x >= cx ? 1 : -1;
      t.route = t.z < cz + 12 ? "side" : t.z < cz + 31 ? "front" : "door";
    }
    if (t.route === "side") {
      targetX = cx + t.sideSign * 32;
      targetZ = cz + 6;
      if (Math.hypot(t.x - targetX, t.z - targetZ) < 3.5) t.route = "sideSouth";
    } else if (t.route === "sideSouth") {
      targetX = cx + t.sideSign * 32;
      targetZ = cz + 22;
      if (Math.hypot(t.x - targetX, t.z - targetZ) < 3.5) t.route = "front";
    } else if (t.route === "front") {
      targetX = cx;
      targetZ = cz + 40;
      if (Math.hypot(t.x - targetX, t.z - targetZ) < 3.5) t.route = "door";
    } else {
      targetX = door.x;
      targetZ = door.z;
    }
    t.state = "siege";
    speed = 3.15;
    if (t.slamT > 0) {
      t.slamT = Math.max(0, t.slamT - dt);
      speed = 0;
      if (t.slamT <= 0) {
        titanAttackBunker();
        t.attackCd = Math.max(16, 26 - game.nightNumber * 2);
      }
    } else if (doorDist < 7.6 && t.attackCd <= 0) {
      t.slamT = t.slamDur;
      t.jaw = 1;
      t.roarHold = 0.8;
      audio.titanSnarl(8, pan);
      game.shake = Math.max(game.shake, 0.3);
    }
  } else {
    t.route = null;
    t.slamT = 0;

    if (t.state === "siege") t.state = "arrive";

    if (t.state === "arrive") {
      targetX = player.pos.x;
      targetZ = player.pos.z;
      speed = 2.6;
      if (dist < 32) {
        t.state = "stalk";
        t.stateT = 0;
        t.roarCd = 2.5;
      }
    } else if (t.state === "stalk") {
      t.stateT += dt;
      if (watched && dist < 30) {
        // The beam finds her and she simply stops. That is worse.
        speed = 0;
        t.jaw = 1;
        if (!t.watchWarned || game.playSeconds - t.watchWarned > 8) {
          t.watchWarned = game.playSeconds;
          audio.titanSnarl(dist, pan);
        }
        if (!t.watchTaught) {
          t.watchTaught = true;
          ui.subtitle("THE BROODMOTHER", "She stops when the beam finds her. She does not like being seen.", 4200);
        }
      } else if (dist > 24) {
        speed = 1.9;
      } else if (dist < 12) {
        speed = 1.5;
        targetX = t.x * 2 - player.pos.x;
        targetZ = t.z * 2 - player.pos.z;
      } else {
        speed = 1.45;
        const angle = Math.atan2(t.z - player.pos.z, t.x - player.pos.x) + t.circleDir * 0.6;
        targetX = player.pos.x + Math.cos(angle) * dist;
        targetZ = player.pos.z + Math.sin(angle) * dist;
      }
      if (t.stateT > 7 + (t.phase % 4) && !watched) {
        t.state = "hunt";
        t.stateT = 0;
        t.chargeCd = 1.4 + Math.random() * 2;
        audio.titanSnarl(dist, pan);
      }
    } else if (t.state === "hunt") {
      targetX = player.pos.x;
      targetZ = player.pos.z;
      speed = 3.45 + game.nightNumber * 0.12;
      if (watched && dist < 18) speed *= 0.55;
      if (dist < 21 && dist > 6 && t.chargeCd <= 0) {
        t.state = "wind";
        t.stateT = 0;
        t.jaw = 1;
        t.roarHold = 1.1;
        audio.titanChargeScream(dist, pan);
        game.shake = Math.max(game.shake, 0.45);
        ui.subtitle("THE BROODMOTHER", "She rears back. Do not be where you were.", 2200);
      }
    } else if (t.state === "wind") {
      speed = 0;
      t.stateT += dt;
      targetX = player.pos.x;
      targetZ = player.pos.z;
      if (t.stateT > 0.62) {
        const nd = Math.hypot(player.pos.x - t.x, player.pos.z - t.z) || 1;
        t.chargeDX = (player.pos.x - t.x) / nd;
        t.chargeDZ = (player.pos.z - t.z) / nd;
        t.state = "charge";
        t.stateT = 0;
        audio.titanChargeScream(10, pan);
      }
    } else if (t.state === "charge") {
      speed = 8.8;
      targetX = t.x + t.chargeDX * 30;
      targetZ = t.z + t.chargeDZ * 30;
      t.stateT += dt;
      if (dist < 4.2 && t.attackCd <= 0) titanHitPlayer(t);
      if (t.stateT > 1.05) {
        t.state = "recover";
        t.stateT = 0;
      }
    } else if (t.state === "recover") {
      speed = 0.5;
      targetX = player.pos.x;
      targetZ = player.pos.z;
      t.stateT += dt;
      if (t.stateT > 1.25) {
        t.state = "hunt";
        t.stateT = 0;
        t.chargeCd = 6 + Math.random() * 4;
      }
    }

    if (dist < 4.5 && t.attackCd <= 0) titanHitPlayer(t);
  }

  const stopDist = inside ? (t.route === "door" ? 5.6 : 0.7) : 3.55;
  const targetDist = Math.hypot(targetX - t.x, targetZ - t.z);
  if (t.slamT > 0) {
    t.moved = 0;
  } else if (speed > 0 && targetDist > stopDist) {
    titanMove(t, targetX, targetZ, speed, dt);
  } else {
    t.moved = 0;
  }

  const faceX = inside ? (t.route === "door" ? door.x : targetX) : player.pos.x;
  const faceZ = inside ? (t.route === "door" ? door.z : targetZ) : player.pos.z;
  t.heading = dampAngle(t.heading, Math.atan2(faceX - t.x, faceZ - t.z) - Math.PI / 2, t.state === "charge" ? 9 : 4.2, dt);
  t.mesh.rotation.y = t.heading;
  t.step += dt * (1.8 + Math.min(speed, 9) * 1.15);

  // Footfalls: sound, shake, and dust carry her distance better than any roar.
  if (t.moved > 0.002) {
    t.stepTimer -= dt;
    if (t.stepTimer <= 0) {
      t.stepTimer = clamp(1.18 / Math.max(0.7, speed / 3), 0.26, 0.9);
      audio.titanStep(dist, pan);
      const close = clamp(1 - dist / 40, 0, 1);
      game.shake = Math.max(game.shake, close * (t.state === "charge" ? 0.42 : 0.18));
      if (dist < 42) spawnBurst(t.x, t.y + 0.12, t.z, 0x6b6250, 3);
    }
  }

  if (t.roarCd <= 0) {
    t.roarCd = 8 + Math.random() * 8;
    t.roarHold = 1.5;
    t.jaw = 1;
    audio.titanRoar(dist, pan);
    if (dist < 34) game.shake = Math.max(game.shake, 0.4);
    if (dist < 26) {
      const lines = [
        "The sound comes from below the ground and all around it.",
        "A roar rolls through the trees. Nothing answers it.",
        "She is closer than the sound suggests.",
        "Something huge drags itself through the brush.",
      ];
      ui.subtitle("THE BROODMOTHER", lines[Math.floor(Math.random() * lines.length)], 2800);
    }
  }

  // Dread rises with proximity and with the siege itself.
  const prox = inside ? clamp(1 - doorDist / 30, 0, 1) : clamp(1 - dist / 62, 0, 1);
  const targetDread = clamp(0.08 + prox * 0.88 + (t.state === "charge" ? 0.12 : 0), 0, 1);
  t.dread += (targetDread - t.dread) * (1 - Math.exp(-dt * 2.1));
  game.titanDread = t.dread;
  const rounded = Math.round(t.dread * 100) / 100;
  if (rounded !== t.lastDread) {
    t.lastDread = rounded;
    ui.setDread(t.dread);
  }

  if (t.blinkT <= 0) {
    t.blinkT = 2.5 + Math.random() * 5;
    t.blink = 0.12;
  }
  t.blink = Math.max(0, (t.blink || 0) - dt);

  animateTitan(t, dt, speed);
}

function titanHitPlayer(t) {
  t.attackCd = 2.6;
  t.swipeT = 0.45;
  t.jaw = 1;
  t.roarHold = 0.5;
  if (t.state === "charge" || t.state === "wind") {
    t.state = "recover";
    t.stateT = 0;
  }
  damagePlayer(46, t.x, t.z, "THE BROODMOTHER CAUGHT YOU", "titan");
  if (game.state === "playing") triggerScare("brood");
  game.shake = Math.max(game.shake, 1.15);
  audio.titanBite();
  ui.hurtHeavy();
}

function animateTitan(t, dt, speed) {
  const rig = t.rig;
  if (!rig) return;
  const walk = t.step;
  const slamPhase = t.slamT > 0 ? clamp(1 - t.slamT / t.slamDur, 0, 1) : 0;
  const rearP = t.slamT > 0 ? Math.sin(slamPhase * Math.PI) : 0;

  // The whole mass settles and rises with each step.
  rig.body.position.y = 2.12 + Math.abs(Math.sin(walk)) * 0.055 + (t.state === "charge" ? 0.05 : 0);
  rig.body.rotation.z = -0.06 + Math.sin(walk * 2) * 0.014 + rearP * 0.38;
  rig.body.rotation.x = Math.sin(walk) * 0.018;

  const legAmp = clamp(speed * 0.05, 0.02, 0.44);
  for (const leg of rig.legs) {
    const swing = Math.sin(walk + leg.phase);
    leg.hip.rotation.z = leg.baseHip + swing * legAmp;
    leg.knee.rotation.z = leg.baseKnee - Math.max(0, -swing) * legAmp * 1.15 + Math.max(0, swing) * legAmp * 0.18;
    leg.ankle.rotation.z = leg.baseAnkle + Math.max(0, -swing) * legAmp * 0.7;
  }

  // Arms: folded when stalking, reaching during the charge, raised before a slam.
  let shoulderT = -0.55;
  let elbowT = 1.05;
  if (t.slamT > 0) {
    if (slamPhase < 0.58) {
      shoulderT = -2.55;
      elbowT = 0.4;
    } else {
      shoulderT = 1.4;
      elbowT = -0.15;
    }
  } else if (t.state === "charge") {
    shoulderT = 1.38;
    elbowT = 0.2;
  } else if (t.swipeT > 0) {
    shoulderT = 1.6;
    elbowT = 0.08;
  } else if (t.state === "stalk") {
    shoulderT = -0.78;
    elbowT = 1.0;
  }
  for (const arm of rig.arms) {
    arm.shoulder.rotation.z = lerp(arm.shoulder.rotation.z, shoulderT + arm.side * 0.04, 1 - Math.exp(-dt * 7));
    arm.elbow.rotation.z = lerp(arm.elbow.rotation.z, elbowT, 1 - Math.exp(-dt * 7));
    arm.wrist.rotation.z = -0.7 + Math.sin(walk * 0.8 + arm.side) * 0.06;
  }

  // Jaw. It opens too far and stays open a beat too long.
  t.jaw = Math.max(0, (t.jaw || 0) - dt * 0.55);
  const jawTarget = clamp(Math.max(
    (t.roarHold || 0) > 0 ? 0.95 : 0.1,
    t.state === "charge" || t.state === "wind" ? 1 : 0,
    t.jaw || 0,
    t.swipeT > 0 ? 0.9 : 0
  ), 0, 1);
  rig.jawOpen = lerp(rig.jawOpen || 0, jawTarget, 1 - Math.exp(-dt * 11));
  rig.jaw.rotation.z = -0.12 - rig.jawOpen * 0.95;

  // Head tracks the player's side of the world, then snaps down before a charge.
  const twitch = Math.sin(game.playSeconds * 0.7 + t.phase) * 0.04 + Math.sin(game.playSeconds * 3.1) * 0.012;
  rig.head.rotation.y = twitch + (t.state === "stalk" ? 0.1 : 0);
  rig.head.rotation.z = -0.18 + Math.sin(walk * 0.55) * 0.025 - (t.state === "charge" ? 0.16 : 0) + rearP * 0.5;
  rig.neck.rotation.z = -0.05 + Math.sin(walk * 0.5) * 0.02 + rearP * 0.2;

  for (let i = 0; i < rig.tailSegs.length; i++) {
    const seg = rig.tailSegs[i];
    seg.rotation.y = Math.sin(walk * 0.55 + i * 0.85) * (0.12 + i * 0.035);
    seg.rotation.z = -0.08 - i * 0.055 + Math.sin(walk * 0.4 + i * 0.6) * 0.04;
  }

  // Eye-shine, breathing belly-glow, and a blink that makes her feel alive.
  const blink = t.blink > 0;
  const glowStrength = blink ? 0.02 : 0.16 + (t.dread || 0) * 0.84;
  for (const glow of rig.eyeGlows) {
    glow.material.opacity = glowStrength;
    glow.scale.setScalar(0.55 + (t.dread || 0) * 0.75);
  }
  rig.eyeMat.color.setHex(t.state === "charge" || t.state === "wind" ? 0xff3b1f : 0xff8a42);
  const breath = 0.1 + Math.sin(game.playSeconds * 1.9 + t.phase) * 0.035;
  rig.chestGlow.material.opacity = breath + (t.dread || 0) * 0.1;
  rig.bellyGlow.material.opacity = breath * 0.7;

  t.mesh.position.set(t.x, t.y + Math.abs(Math.sin(walk)) * 0.025, t.z);
  t.mesh.rotation.z = Math.sin(walk * 0.8) * 0.012;
}

function titanAttackBunker() {
  if (!game.nightActive || game.state !== "playing") return;
  const b = game.bunker;
  const powerPenalty = b.power <= 0 ? 1.55 : 1;
  const supplyPenalty = b.supplies < 20 ? 1.3 : 1;
  const openPenalty = world.bunkerDoorClosed() ? 1 : 1.35;
  const doorDamage = Math.round((6 + game.nightNumber * 2) * powerPenalty * supplyPenalty * openPenalty);
  const airDamage = 2 + game.nightNumber + (world.bunkerDoorClosed() ? 0 : 2);
  b.door = Math.max(0, b.door - doorDamage);
  b.air = Math.max(0, b.air - airDamage);
  b.power = Math.max(0, b.power - 2);
  b.attackCount += 1;
  b.lastAttack = game.playSeconds;
  const door = world.bunker.doorOutside;
  const inside = world.isInsideBunker(player.pos.x, player.pos.z) || game.underground;
  const impactDist = distanceTo(door.x, door.z);
  game.shake = Math.max(game.shake, inside ? 1.15 : clamp(1 - impactDist / 45, 0.18, 0.9));
  game.bunkerFlicker = 1.4;
  game.titanDread = Math.max(game.titanDread, inside ? 0.9 : 0.45);
  if (world.joltBunkerDoor) world.joltBunkerDoor(1.5);
  if (world.rattleVent) world.rattleVent(0.9);
  if (world.setBunkerDoorHealth) world.setBunkerDoorHealth(b.door / b.doorMax);
  audio.titanSlam(game.underground ? 18 : Math.hypot(door.x - player.pos.x, door.z - player.pos.z), panTo(door.x, door.z));
  if (typeof audio.doorHit === "function") audio.doorHit(impactDist, b.door <= 30);
  audio.creak();
  audio.titanRoar(game.underground ? 20 : distanceTo(door.x, door.z), panTo(door.x, door.z));
  if (game.underground) {
    audio.caveRumble();
    ui.dreadPulse();
    ui.subtitle("THE DEEP", "Far above, the blast door buckles. The community is taking the hits for you.", 3800);
  }
  spawnBurst(door.x, door.y + 1.4, door.z, 0x8a8474, 9);
  spawnBurst(door.x, door.y + 0.3, door.z, 0x5d4e3c, 6);
  if (world.bunker.doorPos) {
    spawnBurst(world.bunker.doorPos.x, world.bunker.doorPos.y + 2.2, world.bunker.doorPos.z, 0x6b6250, 7);
  }
  if (inside) {
    spawnBurst(player.pos.x + (Math.random() - 0.5) * 3, player.pos.y + 3.2, player.pos.z + (Math.random() - 0.5) * 3, 0x6b6250, 5);
  }
  toast(`THE DOOR SHUDDERS · ${Math.round(b.door)}%`, b.door < 30 ? "bad" : "warn");
  refreshBunkerCard();
  if (game.menu === "bunker") ui.openBunker(uiState());
  // At low door integrity she sometimes gets her face to the seam.
  if (inside && !game.underground && impactDist < 16) {
    const doorPeek = b.door <= b.doorMax * 0.35 && Math.random() < 0.38;
    const ventPeek = b.air <= 30 && Math.random() < 0.24;
    if (doorPeek || ventPeek) {
      setTimeout(() => {
        if (game.state === "playing" && !game.scare.active) triggerScare("brood");
      }, 320);
    }
  }
  if (b.door <= 0) bunkerBreach();
}

function bunkerBreach() {
  if (game.state !== "playing" || game.flags.breach) return;
  game.flags.breach = true;
  game.deathReason = "THE BLAST DOOR GAVE WAY";
  game.bunker.supplies = Math.max(0, game.bunker.supplies - 15);
  world.setBunkerDoorClosed(true);
  if (world.setBunkerBreach) world.setBunkerBreach();
  if (world.joltBunkerDoor) world.joltBunkerDoor(2.4);
  game.shake = 2.2;
  game.bunkerFlicker = 2.5;
  audio.titanSlam(2, 0);
  if (typeof audio.breachAlarm === "function") audio.breachAlarm();
  triggerScare("brood", { force: true, dur: 1.55 });
  setTimeout(() => {
    if (game.state === "playing") die();
  }, 1100);
}

function updateBunkerSystems(dt) {
  const b = game.bunker;
  const wasPowered = b.power > 0;
  const doorOpen = game.nightActive && !world.bunkerDoorClosed();
  if (world.setBunkerDoorWarning) world.setBunkerDoorWarning(doorOpen);
  b.power = Math.max(0, b.power - dt * (game.nightActive ? 0.12 : 0.025));
  game.bunkerFlicker = Math.max(0, game.bunkerFlicker - dt);
  if (world.setBunkerDoorHealth) world.setBunkerDoorHealth(b.door / b.doorMax);
  if (world.bunker.lights) {
    const factor = b.power > 0 ? 1 : 0.08;
    const calm = b.door > b.doorMax * 0.35 ? 1 : 0.55 + Math.random() * 0.4;
    const flicker = game.bunkerFlicker > 0 && Math.random() < 0.45 ? 0.18 : calm;
    const emergency = b.power <= 0 || b.door <= b.doorMax * 0.22;
    for (const entry of world.bunker.lights) {
      if (!entry.baseColor) entry.baseColor = entry.light.color.clone();
      entry.light.color.copy(entry.baseColor);
      if (emergency) entry.light.color.lerp(EMERGENCY_LIGHT, 0.65);
      entry.light.intensity = entry.base * factor * flicker;
    }
  }
  if (world.bunker.doorLampGlow) {
    const hit = game.bunkerFlicker > 0;
    world.bunker.doorLampGlow.material.opacity = hit ? 0.35 + Math.random() * 0.65 : 0.4;
    world.bunker.doorLampGlow.scale.setScalar(hit ? 1.5 + Math.random() * 1.2 : 1.4);
  }
  if (wasPowered && b.power <= 0) {
    audio.error();
  }
  // Wordless warning cues for systems that are close to failing.
  const warn = (key, interval = 17) => {
    if (game.playSeconds - (game[key] || -60) < interval) return false;
    game[key] = game.playSeconds;
    return true;
  };
  if (b.door > 0 && b.door <= b.doorMax * 0.25 && warn("_doorWarn")) {
    audio.error();
    if (world.joltBunkerDoor) world.joltBunkerDoor(0.16);
  }
  if (b.air <= 22 && warn("_airWarnCue")) {
    audio.error();
    if (world.rattleVent) world.rattleVent(0.6);
  }
  if (b.power <= 15 && warn("_powerWarnCue")) audio.error();
  if (doorOpen) {
    b.air = Math.max(0, b.air - dt * 0.32);
    b.power = Math.max(0, b.power - dt * 0.1);
    if (warn("_openDoorWarnCue", 14)) {
      audio.error();
      game.bunkerFlicker = Math.max(game.bunkerFlicker, 0.8);
    }
  }
  if (world.isInsideBunker(player.pos.x, player.pos.z) && b.air < 22) {
    game.stats.health = Math.max(0, game.stats.health - dt * (b.air <= 0 ? 0.8 : 0.25));
    if (game.playSeconds - (game._airWarn || -30) > 25) {
      game._airWarn = game.playSeconds;
      toast(b.air <= 0 ? "THE AIR IS UNBREATHABLE" : "THE AIR SCRUBBER IS FAILING", "bad");
    }
    if (game.stats.health <= 0) {
      game.deathReason = b.air <= 0 ? "THE AIR TURNED BAD" : "THE SCRUBBER FAILED";
      die();
    }
  }
}

function onDawn() {
  if (!game.nightActive) return;
  game.flags.night = false;
  game.nightActive = false;
  world.setStorm(false);
  world.setBunkerDoorClosed(false);
  game.doorCycle = 0;
  if (world.setBunkerDoorHealth) world.setBunkerDoorHealth(game.bunker.door / game.bunker.doorMax);
  retreatTitan();
  clearMonsters(false);
  clearTenants(false);
  ui.setDread(0);
  game.titanDread = 0;
  game.nightsSurvived += 1;
  const b = game.bunker;
  b.supplies = Math.max(0, b.supplies - (10 + game.nightNumber * 3));
  b.power = Math.max(0, b.power - 12);
  game.nightNumber = game.nightsSurvived + 1;
  if (game.nightsSurvived >= NIGHTS_TO_SURVIVE) {
    winGame();
    return;
  }
  ui.chapter("DAWN", `NIGHT ${game.nightsSurvived} SURVIVED`, game.underground ? "CLIMB OUT · THE DOOR HELD WITHOUT YOU" : "REPAIR THE BUNKER BEFORE DARK", 4200);
  toast(b.supplies <= 0 ? "THE COMMUNITY IS STARVING" : "DAWN · THE BROODMOTHER RETREATS", b.supplies <= 0 ? "bad" : "good");
  audio.setEnvironment({ storm: 0, night: 0, finale: false });
  refreshBunkerCard();
}

function clearMonsters(fade = true) {
  for (const c of game.crawlers) {
    if (fade) {
      c.dead = true;
      c.deathT = 0.9;
    } else {
      scene.remove(c.mesh);
    }
  }
  game.crawlers = [];
}

function clearTraps() {
  for (const trap of game.traps) scene.remove(trap.mesh);
  game.traps = [];
}

function clearTenants(fade = true) {
  for (const t of game.tenants) {
    if (fade) {
      t.vanish = 0.4;
    } else {
      scene.remove(t.mesh);
    }
  }
  if (!fade) game.tenants = [];
}

function enterCave(id) {
  if (!isPlaying() || game.paused || game.menu || ui.isDialogueOpen()) return;
  const entry = world.caveMaze?.entrances.find((e) => e.id === id);
  if (!entry) return;
  setPaused(true);
  clearKeys();
  ui.fade(true, 320);
  setTimeout(() => {
    if (game.state !== "playing") return;
    game.underground = true;
    game.caveScares = {};
    game.caveScareTimer = 18 + Math.random() * 10;
    game.caveDarkUntil = 0;
    world.setUnderground(true);
    world.setCaveLights(true);
    player.pos.set(entry.maze.x, world.caveMaze.floorY, entry.maze.z);
    player.yaw = entry.maze.yaw;
    player.pitch = 0;
    player.vy = 0;
    player.grounded = true;
    player.swimming = false;
    player.wading = false;
    player.jumpQueued = false;
    player.camY = player.pos.y;
    game.invuln = 3;
    ui.fade(false, 850);
    ui.chapter("THE DEEP", "BENEATH THE ISLAND", "THE MAP ENDS AT THE SURFACE", 4800);
    showHint("FIND A LADDER OUT · THE DARK IS NOT EMPTY", 16);
    audio.caveRumble();
    audio.setEnvironment({ cave: 1, storm: 0, fire: 0, shore: 0, night: 0 });
    ui.setObjectiveVisible(false);
    setPaused(false);
    setTimeout(attemptResume, 80);
  }, 340);
}

function exitCave(id) {
  if (!isPlaying() || game.paused || game.menu || ui.isDialogueOpen()) return;
  const exit = world.caveMaze?.exits.find((e) => e.id === id);
  if (!exit) return;
  setPaused(true);
  clearKeys();
  ui.fade(true, 320);
  setTimeout(() => {
    if (game.state !== "playing") return;
    game.underground = false;
    game.caveDarkUntil = 0;
    world.setUnderground(false);
    world.setCaveLights(true);
    const surfaceY = exit.surface.y ?? world.heightAt(exit.surface.x, exit.surface.z);
    player.pos.set(exit.surface.x, surfaceY, exit.surface.z);
    player.yaw = exit.surface.yaw || 0;
    player.pitch = 0;
    player.vy = 0;
    player.grounded = true;
    player.swimming = false;
    player.wading = false;
    player.jumpQueued = false;
    player.camY = player.pos.y;
    game.invuln = 2;
    ui.fade(false, 850);
    ui.chapter("THE SURFACE", isNightNow() ? "THE NIGHT IS STILL HERE" : "BACK UNDER THE SKY", exit.name, 3600);
    showHint("THE BUNKER IS WAITING", 8);
    audio.setEnvironment({ cave: 0 });
    setPaused(false);
    setTimeout(attemptResume, 80);
  }, 340);
}

function spawnCaveCrawlers(count, cx, cz, radius = 8) {
  const maze = world.caveMaze;
  if (!maze) return;
  const alive = game.crawlers.filter((c) => !c.dead && c.cave).length;
  count = Math.min(count, Math.max(0, 4 - alive));
  let spawned = 0;
  for (let i = 0; i < count * 4 && spawned < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 3.5 + Math.random() * radius;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    if (x < maze.bounds.minX + 1 || x > maze.bounds.maxX - 1) continue;
    if (z < maze.bounds.minZ + 1 || z > maze.bounds.maxZ - 1) continue;
    if (world.floorAt(x, z) < maze.floorY - 1) continue;
    const c = spawnCrawlerAt(x, z, { ambush: true, cave: true });
    if (c) {
      c.dropT = 0.55;
      c.dropFromY = c.y + 3.1;
      c.mesh.position.y = c.dropFromY;
      c.mesh.rotation.x = -0.9;
      spawned++;
    }
  }
}

function triggerCaveScare(scare) {
  if (scare.type === "whisper") {
    audio.tenantWhisper(4);
    ui.subtitle(null, scare.text || "Something whispers from the next tunnel.", 4200);
  } else if (scare.type === "jumpscare") {
    triggerScare("crawler");
    audio.crawlerScream(3, true);
    game.shake = Math.max(game.shake, 0.9);
    spawnCaveCrawlers(2, scare.x, scare.z, 7);
  } else if (scare.type === "lights") {
    world.setCaveLights(false);
    game.caveDarkUntil = game.playSeconds + 6.5;
    audio.caveRumble();
    game.shake = Math.max(game.shake, 0.35);
    ui.subtitle(null, scare.text || "The dark closes in.", 4200);
  } else if (scare.type === "crawlers") {
    spawnCaveCrawlers(scare.count || 2, scare.x, scare.z, 9);
    audio.crawlerScream(6, true);
    if (scare.text) ui.subtitle(null, scare.text, 3400);
  } else if (scare.type === "pool") {
    audio.splash();
    spawnCaveCrawlers(2, scare.x, scare.z, 6);
    game.shake = Math.max(game.shake, 0.3);
    ui.subtitle(null, "The black water breaks.", 3400);
  } else if (scare.type === "tremor") {
    audio.caveRumble();
    game.shake = Math.max(game.shake, 0.75);
    spawnBurst(player.pos.x + (Math.random() - 0.5) * 4, player.pos.y + 3.4, player.pos.z + (Math.random() - 0.5) * 4, 0x6b6250, 9);
    ui.subtitle(null, scare.text || "The ceiling sheds dust.", 3600);
  }
}

function ambientCaveScare() {
  const roll = Math.random();
  if (roll < 0.34) {
    audio.tenantWhisper(4);
    ui.subtitle(null, ["You hear your own breathing twice.", "Something drags across stone.", "A voice with no words answers the dark."][Math.floor(Math.random() * 3)], 3600);
  } else if (roll < 0.58) {
    audio.caveRumble();
    game.shake = Math.max(game.shake, 0.35);
  } else if (roll < 0.78) {
    audio.crawlerScream(9, true);
  } else {
    spawnCaveCrawlers(1, player.pos.x, player.pos.z, 12);
  }
}

function updateCaveArea(dt) {
  if (!game.underground) return;
  if (game.caveDarkUntil && game.playSeconds > game.caveDarkUntil) {
    game.caveDarkUntil = 0;
    world.setCaveLights(true);
    toast("THE TORCHES CATCH AGAIN", "warn");
  }
  for (const scare of world.caveMaze.scares) {
    if (game.caveScares[scare.id]) continue;
    if (Math.hypot(player.pos.x - scare.x, player.pos.z - scare.z) > scare.r) continue;
    game.caveScares[scare.id] = true;
    triggerCaveScare(scare);
  }
  game.caveScareTimer -= dt;
  if (game.caveScareTimer <= 0) {
    game.caveScareTimer = 22 + Math.random() * 24;
    ambientCaveScare();
  }
}

function updateTriggers() {
  const wreck = world.landmarks.wreck;
  if (!game.flags.wreckTrigger && distanceTo(wreck.x, wreck.z) < 20) {
    game.flags.wreckTrigger = true;
    const p = findSpawnAround(wreck.x, wreck.z, 5, 12);
    if (p) spawnCrawlerAt(p.x, p.z, { ambush: true });
    triggerScare("crawler");
  }
  const outpost = world.landmarks.bunker;
  if (!game.flags.bunkerTrigger && distanceTo(outpost.x, outpost.z) < 15) {
    game.flags.bunkerTrigger = true;
    audio.creak();
    const p = findSpawnAround(outpost.x, outpost.z, 3, 8);
    if (p) spawnCrawlerAt(p.x, p.z, { ambush: true });
    triggerScare("crawler");
  }

  // Abandoned camps are not as empty as they look.
  for (const site of world.campSites) {
    if (game.campsTriggered[site.id]) continue;
    if (distanceTo(site.x, site.z) > 13) continue;
    game.campsTriggered[site.id] = true;
    spawnCrawlerAt(site.ambush.x, site.ambush.z, { ambush: true });
    audio.crawlerScream(12, true);
    triggerScare("crawler");
    game.shake = Math.max(game.shake, 0.25);
  }

  // The cave is worse.
  const cave = world.cave;
  if (!game.flags.caveEntered && Math.hypot(player.pos.x - cave.entrance.x, player.pos.z - cave.entrance.z) < 13) {
    game.flags.caveEntered = true;
    for (let i = 0; i < 4; i++) {
      const spot = cave.spawnSpots[i % cave.spawnSpots.length];
      spawnCrawlerAt(spot.x, spot.z, { ambush: true, cave: true });
    }
    triggerScare("crawler", { force: true });
    audio.crawlerScream(3, true);
    game.shake = 0.7;
  }
  for (const trigger of cave.triggers) {
    if (game.caveTriggers[trigger.id]) continue;
    if (Math.hypot(player.pos.x - trigger.x, player.pos.z - trigger.z) > trigger.r) continue;
    game.caveTriggers[trigger.id] = true;
    const count = trigger.id === "caveDeep" ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const spot = cave.spawnSpots[Math.floor(Math.random() * cave.spawnSpots.length)];
      spawnCrawlerAt(spot.x, spot.z, { ambush: true, cave: true });
    }
    if (trigger.id !== "caveEntry") {
      triggerScare("crawler");
      game.shake = 0.8;
      audio.crawlerScream(2, true);
    }
  }
}

// ---------------------------------------------------------------------------
// Player death / win
// ---------------------------------------------------------------------------

function die() {
  if (game.state !== "playing") return;
  game.state = "dead";
  game.paused = true;
  game.deaths += 1;
  releaseLock();
  clearKeys();
  audio.death();
  audio.setEnvironment({ health: 100, finale: false, storm: 0, dread: 0 });
  ui.setPrompt(null);
  ui.setHint("");
  ui.setCrosshair(null);
  const killedByBrood = /BROODMOTHER|BLAST DOOR|HER/i.test(game.deathReason);
  const killedByTenant = /TENANT/i.test(game.deathReason);
  if (killedByBrood) {
    triggerScare("brood", { force: true, dur: 1.5 });
    audio.titanRoar(0, 0);
    game.titanDread = 0;
  } else if (killedByTenant) {
    triggerScare("tenant", { force: true, dur: 1.4 });
  } else if (/CRAWLER/i.test(game.deathReason)) {
    triggerScare("crawler", { force: true, dur: 1.35 });
  }
  ui.setDread(0);
  const stats = `NIGHTS <strong>${game.nightsSurvived}/${NIGHTS_TO_SURVIVE}</strong> · DOOR <strong>${Math.round(game.bunker.door)}%</strong> · AIR <strong>${Math.round(game.bunker.air)}%</strong>`;
  const deathDelay = killedByBrood ? 1500 : killedByTenant || /CRAWLER/i.test(game.deathReason) ? 1400 : 700;
  setTimeout(() => ui.showDeath(stats), deathDelay);
  setTimeout(() => {
    if (game.state !== "dead" || !game.scare.active) return;
    game.scare.active = false;
    removeScareHead();
    document.body.classList.remove("scare-on");
  }, 1900);
}

function respawn() {
  if (game.state !== "dead") return;
  if (ui.el.death.hidden) return;
  requestLock();
  ui.hideDeath();
  ui.fade(true, 500);
  setTimeout(() => {
    const diedAtNight = game.nightActive || isNightNow();
    clearMonsters(false);
    clearTenants(false);
    clearTitan();
    if (diedAtNight) {
      game.nightActive = false;
      game.flags.night = false;
      game.hour = 6.0;
      world.setStorm(false);
      game.bunker.door = Math.max(35, game.bunker.door);
      game.bunker.air = Math.max(50, game.bunker.air);
      game.bunker.power = Math.max(50, game.bunker.power);
    }
    world.setHour(game.hour);
    world.setBunkerDoorClosed(false);
    if (world.setBunkerDoorHealth) world.setBunkerDoorHealth(game.bunker.door / game.bunker.doorMax);
    game.doorCycle = 0;
    game.scare.active = false;
    game.scare.cooldown = 0;
    removeScareHead();
    document.body.classList.remove("scare-on");
    game.underground = false;
    game.caveScares = {};
    game.caveScareTimer = 0;
    game.caveDarkUntil = 0;
    world.setUnderground(false);
    world.setCaveLights(true);
    const spawn = world.getSpawn();
    player.pos.copy(spawn);
    player.yaw = 0;
    player.pitch = 0;
    player.stepDist = 0;
    player.swimming = false;
    player.wading = false;
    player.vy = 0;
    player.grounded = true;
    player.jumpQueued = false;
    player.camY = player.pos.y;
    game.stats.health = 60;
    game.stats.hunger = Math.max(50, game.stats.hunger);
    game.stats.thirst = Math.max(50, game.stats.thirst);
    game.stats.warmth = 92;
    game.stats.stamina = 100;
    game.invuln = 1.2;
    game.flashlightOn = false;
    world.flashlight.visible = false;
    game.shake = 0;
    game.titanDread = 0;
    ui.setDread(0);
    game.flags.breach = false;
    game.deathReason = "";
    game.nightNumber = game.nightsSurvived + 1;
    game.state = "playing";
    game.paused = document.pointerLockElement !== canvas;
    refreshBunkerCard();
    ui.fade(false, 900);
    ui.chapter("YOU WAKE IN THE BUNKER", "THE COMMUNITY PATCHED YOU UP", diedAtNight ? "SOMETHING TOOK THE NIGHT" : "THE DAY IS STILL YOURS", 3600);
    showHint("REPAIR THE DOOR AND AIR VENT BEFORE DARK", 14);
    toast("YOU LOST TIME", "warn");
    setTimeout(attemptResume, 100);
  }, 550);
}

function winGame() {
  if (game.state !== "playing") return;
  game.state = "won";
  game.paused = true;
  releaseLock();
  clearKeys();
  game.scare.active = false;
  removeScareHead();
  document.body.classList.remove("scare-on");
  clearTitan();
  clearMonsters(false);
  clearTenants(false);
  game.underground = false;
  game.caveScares = {};
  game.caveDarkUntil = 0;
  world.setUnderground(false);
  world.setCaveLights(true);
  game.titanDread = 0;
  ui.setDread(0);
  world.setStorm(false);
  world.setBunkerDoorClosed(false);
  game.hour = 6.2;
  world.setHour(6.2);
  ui.setPrompt(null);
  ui.setHint("");
  ui.setCrosshair(null);
  audio.victory();
  audio.setEnvironment({ health: 100, finale: false, storm: 0, night: 0, fire: 0, shore: 0 });
  ui.fade(true, 1600);
  const mins = formatMinutes(game.playSeconds);
  const stats = `${NIGHTS_TO_SURVIVE} NIGHTS · ${mins} · REPAIRS <strong>${game.repairs}</strong> · KILLS <strong>${game.kills}</strong> · WAKINGS <strong>${game.deaths}</strong>`;
  setTimeout(() => {
    ui.showHud(false);
    ui.showWin(stats);
    ui.fade(false, 1200);
  }, 1550);
}

// ---------------------------------------------------------------------------
// Prompts and HUD
// ---------------------------------------------------------------------------

function updatePrompt() {
  if (!isPlaying() || game.paused || game.menu || ui.isDialogueOpen() || game.scare.active) {
    ui.setPrompt(null);
    ui.setCrosshair(null);
    return;
  }
  const enemy = nearestCrawlerInFront(4.2, 0.2);
  if (enemy && enemy.d < 3.6) {
    ui.setPrompt(game.equipped === "fists" ? "STRIKE · BARE HANDS" : "STRIKE", "LMB", "enemy");
    ui.setCrosshair("enemy");
    return;
  }
  if (game.titan) {
    const d = Math.hypot(game.titan.x - player.pos.x, game.titan.z - player.pos.z);
    if (d < 12) {
      ui.setPrompt("RUN", "SHIFT", "enemy");
      ui.setCrosshair("enemy");
      return;
    }
  }
  const dir = getForward2D();
  const tree = world.findTreeInFront(camera.position, dir, 3.5);
  if (tree) {
    if (game.equipped === "hatchet") {
      ui.setPrompt("CHOP TREE", "LMB");
      ui.setCrosshair("target");
      return;
    }
  }
  const near = world.nearestInteractable(player.pos, 4.2);
  if (near) {
    const item = near.item;
    let text = item.label || "INTERACT";
    let key = "E";
    let tone = "";
    if (item.kind === "campfire") {
      const f = item.fire;
      if (!f.lit) text = (game.inventory.wood >= 2) ? "RELIGHT THE FIRE" : "FIRE IS OUT · NEED WOOD";
      else if (game.inventory.rawMeat > 0) text = "COOK RAW MEAT";
      else if (game.inventory.wood > 0) text = "FEED THE FIRE";
      else text = "WARM YOURSELF";
    } else if (item.kind === "bunkerDoor") {
      text = world.bunkerDoorClosed() ? "OPEN THE BLAST DOOR" : "CLOSE THE BLAST DOOR";
    } else if (item.kind === "workbench" || item.kind === "airvent" || item.kind === "supplies" || item.kind === "generator") {
      text = item.label.toUpperCase();
    } else if (item.kind === "medic") {
      text = "ASK THE MEDIC · 5 SCRAP";
    } else if (item.kind === "tokar") {
      text = "TALK TO TOKAR";
    } else if (item.kind === "vera") {
      text = "TRADE WITH VERA";
    } else if (item.kind === "water") {
      text = "DRINK FROM THE POND";
    } else if (item.kind === "part") {
      text = item.label;
    } else if (item.kind === "cache") {
      text = item.label;
    } else if (item.kind === "node") {
      text = item.label;
    }
    ui.setPrompt(text, key, tone);
    ui.setCrosshair("target");
    return;
  }
  ui.setPrompt(null);
  ui.setCrosshair(null);
}

function compassMarkers() {
  const markers = [];
  const add = (x, z, type) => {
    const bearing = (Math.atan2(x - player.pos.x, -(z - player.pos.z)) * 180) / Math.PI;
    markers.push({ bearing: (bearing + 360) % 360, type });
  };
  add(world.bunker.x, world.bunker.z, "objective");
  for (const id of LANDMARK_ORDER) {
    if (id === "shore" || id === "camp" || !game.discovered.has(id)) continue;
    const lm = world.landmarks[id];
    if (lm) add(lm.x, lm.z, "camp");
  }
  if (game.titan) add(game.titan.x, game.titan.z, "danger");
  return markers;
}

function updateHud(dt) {
  game.lastHud += dt;
  game.lastObjective += dt;
  game.lastTasks += dt;
  game.lastPrompt += dt;
  game.lastDiscovery += dt;
  game.lastAudioEnv += dt;
  if (game.lastHud > 0.12) {
    game.lastHud = 0;
    ui.updateVitals(game.stats, game.inventory, game.equipped, game.unlocked);
    ui.setTime(game.hour, game.day, game.nightNumber);
    ui.setCompass(player.yaw, compassMarkers());
    if (game.hintText && game.playSeconds > game.hintUntil) hideHint();
  }
  if (game.lastObjective > 0.2) {
    game.lastObjective = 0;
    refreshBunkerCard();
  }
  if (game.lastTasks > 0.5) {
    game.lastTasks = 0;
    updateTasks();
  }
  if (game.lastPrompt > 0.1) {
    game.lastPrompt = 0;
    updatePrompt();
  }
  if (game.lastDiscovery > 0.55) {
    game.lastDiscovery = 0;
    for (const id of LANDMARK_ORDER) {
      if (id === "shore" || game.discovered.has(id)) continue;
      const lm = world.landmarks[id];
      if (Math.hypot(lm.x - player.pos.x, lm.z - player.pos.z) < 26) {
        game.discovered.add(id);
        toast(`FOUND · ${lm.name.toUpperCase()}`, "good");
        audio.ui();
      }
    }
  }
  if (game.lastAudioEnv > 0.25) {
    game.lastAudioEnv = 0;
    const fire = game.underground ? null : nearestLitFire(player.pos.x, player.pos.z);
    const inside = world.isInsideBunker(player.pos.x, player.pos.z);
    const fireProx = inside ? 1 : game.underground ? 0 : fire ? clamp(1 - fire.d / 22, 0, 1) : 0;
    const shoreProx = clamp(1 - Math.abs(Math.hypot(player.pos.x, player.pos.z) - 300) / 100, 0, 1);
    audio.setEnvironment({
      night: isNightNow() ? 1 : 0,
      storm: world.storm ? 1 : 0,
      fire: fireProx,
      health: game.stats.health,
      finale: game.nightActive,
      shore: shoreProx,
      dread: game.titanDread || 0,
      cave: game.underground ? 1 : 0,
    });
  }
}

// ---------------------------------------------------------------------------
// Camera and view weapon
// ---------------------------------------------------------------------------

function updateCamera(dt) {
  if (game.state === "title" || game.state === "starting") return;
  const bob = player.swimming
    ? Math.sin(player.bobTime * 1.35) * 0.035 + Math.sin(performance.now() * 0.0015) * 0.012
    : player.moving && !player.wading
      ? Math.sin(player.bobTime * 2) * (player.sprinting ? 0.045 : 0.028)
      : Math.sin(performance.now() * 0.0012) * 0.004;
  const roll = player.moving ? Math.sin(player.bobTime) * 0.006 : 0;
  player.camY = lerp(player.camY, player.pos.y, 1 - Math.exp(-dt * (player.grounded ? 18 : 42)));
  game.shake = Math.max(0, game.shake - dt * 1.8);
  const shakeX = game.shake ? (Math.random() - 0.5) * game.shake * 0.06 : 0;
  const shakeY = game.shake ? (Math.random() - 0.5) * game.shake * 0.04 : 0;
  camera.position.set(player.pos.x, player.camY + player.eye + bob, player.pos.z);
  camera.rotation.set(player.pitch + shakeY, player.yaw + shakeX, roll);
  // Fear narrows the world and pulls the lens tight when she charges.
  const chargeFov = game.titan && (game.titan.state === "charge" || game.titan.state === "wind") ? 5 : 0;
  const scareFov = game.scare.active ? -12 : 0;
  const targetFov = 64 + (game.titanDread || 0) * 3.5 + chargeFov + scareFov;
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-dt * 3.2));
    camera.updateProjectionMatrix();
  }
  // Flashlight follows the eye.
  camera.getWorldDirection(dir3);
  world.flashlight.position.copy(camera.position);
  world.flashlight.target.position.copy(camera.position).addScaledVector(dir3, 30);
  world.flashlight.target.updateMatrixWorld();
  if (game.flashlightOn && game.stats.battery > 0) {
    world.flashlight.visible = true;
    const low = game.stats.battery < 18;
    let intensity = low ? 34 + Math.sin(performance.now() * 0.04) * 8 : 46;
    if (game.titan) {
      const td = distanceTo(game.titan.x, game.titan.z);
      if (td < 28) intensity *= 0.45 + Math.random() * 0.55;
    }
    if (game.scare.active) intensity *= 0.2;
    world.flashlight.intensity = intensity;
    world.flashlight.distance = 25;
    world.flashlight.angle = 0.33;
  } else {
    world.flashlight.visible = false;
    world.flashlight.intensity = 0;
  }
  // View weapon follows the camera.
  const showWeapon = isPlaying() && !game.menu && !ui.isDialogueOpen() && !game.paused && !game.scare.active && game.state === "playing";
  const lampOn = game.lampOn && game.stats.lamp > 0 && showWeapon;
  lampLight.intensity = lampOn ? 11 + Math.sin(performance.now() * 0.018) * 1.5 : 0;
  lampView.visible = lampOn;
  viewGroup.visible = showWeapon;
  if (showWeapon) {
    const model = viewModels[game.equipped];
    if (model) {
      const b = model.userData.base;
      const swingP = game.viewSwing > 0 ? 1 - game.viewSwing / 0.34 : 0;
      const swing = Math.sin(swingP * Math.PI);
      const idle = Math.sin(performance.now() * 0.0014) * 0.004 + Math.sin(player.bobTime * 2) * 0.006;
      if (game.equipped === "spear") {
        model.position.set(b.x + Math.cos(swing * Math.PI * 0.5) * -0.02, b.y + idle - swing * 0.08, b.z - swing * 0.42);
        model.rotation.set(b.rx - swing * 0.12, b.ry, b.rz + swing * 0.04);
      } else if (game.equipped === "hatchet") {
        model.position.set(b.x - swing * 0.06, b.y + idle - swing * 0.13, b.z - swing * 0.16);
        model.rotation.set(b.rx - swing * 0.65, b.ry + swing * 0.2, b.rz + swing * 0.45);
      } else {
        model.position.set(b.x + idle * 0.3, b.y + idle, b.z - swing * 0.26);
        model.rotation.set(b.rx - swing * 0.4, b.ry, b.rz);
      }
    }
  }
}

function updateViewSwing(dt) {
  game.viewSwing = Math.max(0, game.viewSwing - dt);
}

// ---------------------------------------------------------------------------
// Main simulation
// ---------------------------------------------------------------------------

function simulate(dt) {
  if (!isPlaying() || game.paused) return;
  game.playSeconds += dt;
  updateScare(dt);
  game.invuln = Math.max(0, game.invuln - dt);
  game.attackCooldown = Math.max(0, game.attackCooldown - dt);
  game.viewSwing = Math.max(0, game.viewSwing - dt);
  game.shake = Math.max(0, game.shake - dt * 1.6);
  const prevHour = game.hour;
  game.hour += dt * HOURS_PER_SECOND;
  if (game.hour >= 24) {
    game.hour -= 24;
    game.day += 1;
  }
  game.lastHour = prevHour;
  world.setHour(game.hour);
  movePlayer(dt);
  if (game.state !== "playing") return;
  updatePlayerVertical(dt);
  updateSurvival(dt);
  if (game.state !== "playing") return;
  updateTriggers();
  updateCaveArea(dt);
  updateCrawlers(dt);
  if (game.state !== "playing") return;
  updateNightSpawning(dt);
  updateNightTransitions();
  if (game.state !== "playing") return;
  updateTitan(dt);
  if (game.state !== "playing") return;
  updateBunkerSystems(dt);
  if (game.state !== "playing") return;
  if (game.doorCycle > 0) {
    game.doorCycle = Math.max(0, game.doorCycle - dt);
    if (world.isInsideBunker(player.pos.x, player.pos.z)) game.doorCycle = Math.min(game.doorCycle, 0.55);
    if (game.doorCycle <= 0 && !world.bunkerDoorClosed()) {
      world.setBunkerDoorClosed(true);
      audio.creak();
      game.shake = Math.max(game.shake, 0.2);
    }
  }
  if (game.nightActive) {
    game.tenantTimer -= dt;
    if (game.tenantTimer <= 0) {
      game.tenantTimer = 20 + Math.random() * 18;
      if (game.tenants.length < 2) spawnTenant();
    }
  }
  updateTenants(dt);
  updateEffects(dt);
  updateHud(dt);
  audio.update(dt);
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

window.addEventListener("keydown", (event) => {
  const code = event.code;
  if (code === "Tab" || code === "Space") event.preventDefault();
  if (game.state === "title" || game.state === "starting") {
    if (code === "Enter" || code === "Space") startGame();
    return;
  }
  if (game.state === "dead") {
    if (code === "Enter" || code === "Space") respawn();
    return;
  }
  if (game.state === "won") {
    if (code === "Enter" || code === "Space") window.location.reload();
    return;
  }
  if (ui.isDialogueOpen()) {
    if (code === "Enter" || code === "Space" || code === "KeyE") advanceDialogue();
    if (code === "Escape") {
      // Continue the conversation rather than trapping the player in it.
      advanceDialogue();
    }
    return;
  }
  if (game.menu) {
    if (code === "Escape") closePanel(game.menu);
    else if (code === "Tab" && game.menu === "craft") closePanel("craft");
    else if (code === "KeyM" && game.menu === "map") closePanel("map");
    else if (code === "KeyI" && game.menu === "bag") closePanel("bag");
    return;
  }
  if (!isPlaying()) return;
  if (code === "Tab") {
    openCraft();
    return;
  }
  if (code === "KeyM") {
    openMap();
    return;
  }
  if (code === "KeyI") {
    openInventory();
    return;
  }
  if (code === "Escape") {
    return;
  }
  if (event.repeat) {
    keys.add(code);
    return;
  }
  if (code === "Space") {
    if (!game.scare.active) player.jumpQueued = true;
    return;
  }
  if (code === "KeyE") {
    interact();
    return;
  }
  if (code === "KeyF") {
    toggleFlashlight();
    return;
  }
  if (code === "KeyL") {
    toggleLamp();
    return;
  }
  if (code === "KeyQ") {
    eat();
    return;
  }
  if (code === "KeyH") {
    heal();
    return;
  }
  if (code === "Digit1") { equip("fists"); return; }
  if (code === "Digit2") { equip("hatchet"); return; }
  if (code === "Digit3") { equip("spear"); return; }
  keys.add(code);
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

window.addEventListener("blur", () => {
  clearKeys();
  if (isPlaying() && !game.menu && !ui.isDialogueOpen() && document.pointerLockElement !== canvas) {
    setPaused(true);
  }
});

canvas.addEventListener("click", () => {
  if (isPlaying() && !game.menu && !ui.isDialogueOpen() && document.pointerLockElement !== canvas) {
    requestLock();
  }
});

canvas.addEventListener("mousedown", (event) => {
  if (event.button !== 0) return;
  if (!isPlaying()) return;
  if (document.pointerLockElement !== canvas) {
    if (!game.menu && !ui.isDialogueOpen()) requestLock();
    return;
  }
  attack();
});

window.addEventListener("contextmenu", (event) => event.preventDefault());

document.addEventListener("pointerlockchange", () => {
  const locked = document.pointerLockElement === canvas;
  document.body.classList.toggle("locked", locked);
  if (locked) {
    if (isPlaying() && !game.menu && !ui.isDialogueOpen()) {
      setPaused(false);
      if (/^CLICK/.test(game.hintText)) hideHint();
    }
  } else if (isPlaying() && !game.menu && !ui.isDialogueOpen()) {
    setPaused(true);
    showHint("CLICK TO LOOK · WASD TO MOVE", 9999);
  }
});
document.addEventListener("pointerlockerror", () => {
  if (isPlaying() && !game.menu && !ui.isDialogueOpen()) {
    setPaused(true);
    showHint("CLICK THE SCREEN TO LOOK", 9999);
  }
});
document.addEventListener("mousemove", (event) => {
  if (document.pointerLockElement !== canvas) return;
  if (!isPlaying() || game.menu || ui.isDialogueOpen() || game.scare.active) return;
  const sens = 0.00215;
  player.yaw -= event.movementX * sens;
  player.pitch -= event.movementY * sens;
  player.pitch = clamp(player.pitch, -1.28, 1.28);
});

function toggleFlashlight() {
  if (!isPlaying() || game.paused || game.scare.active) return;
  if (game.stats.battery <= 0) {
    audio.error();
    return;
  }
  game.flashlightOn = !game.flashlightOn;
  world.flashlight.visible = game.flashlightOn;
  world.flashlight.intensity = game.flashlightOn ? 46 : 0;
  audio.ui();
}

function toggleLamp() {
  if (!isPlaying() || game.paused || game.scare.active) return;
  if (game.stats.lamp <= 0) {
    audio.error();
    return;
  }
  game.lampOn = !game.lampOn;
  audio.ignite();
}

// ---------------------------------------------------------------------------
// Title interaction, panels, resize, loop
// ---------------------------------------------------------------------------

const titleEl = document.getElementById("title");
titleEl.addEventListener("click", (event) => {
  if (game.state !== "title") return;
  startGame();
});
document.getElementById("respawn").addEventListener("click", respawn);
document.getElementById("restart").addEventListener("click", () => window.location.reload());
document.getElementById("start").addEventListener("click", (event) => {
  event.stopPropagation();
  startGame();
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
});

// Initial title pose and lighting.
world.setHour(18.05);
world.update(0.016, titleFocus);
camera.position.set(282, 170, 375);
camera.lookAt(0, 14, -25);
if (scene.fog) scene.fog.density = 0.0024;
ui.showHud(false);
ui.showBootStatus("", false);
window.__lowtideBooted = true;
window.__lowtideStart = startGame;
const readyButton = document.getElementById("start");
if (readyButton) {
  readyButton.disabled = false;
  readyButton.classList.remove("loading", "pressed");
}
const readyCta = document.getElementById("title-cta");
if (readyCta) readyCta.textContent = "CLICK TO WAKE";

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;
  if (game.state === "title" || game.state === "starting") {
    updateTitle(dt);
    audio.update(dt);
  } else {
    if (canSimulate()) {
      simulate(dt);
    } else {
      if (game.scare.active) updateScare(dt);
      updateViewSwing(dt);
      world.update(0, player.pos);
    }
    if (game.state === "playing" || game.state === "dead" || game.state === "won") {
      updateCamera(dt);
    } else if (game.state === "starting") {
      updateTitle(dt);
    }
    if (canSimulate()) world.update(dt, player.pos);
    audio.update(dt);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------
// Debug API
// ---------------------------------------------------------------------------

window.__lowtide = {
  get ready() { return true; },
  get game() { return game; },
  get player() { return player; },
  get world() { return world; },
  get ui() { return ui; },
  get audio() { return audio; },
  get viewGroup() { return viewGroup; },
  refreshCamera(dt = 0.016) {
    updateCamera(dt);
    return { visible: viewGroup.visible, paused: game.paused, menu: game.menu };
  },
  perf() {
    return {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      points: renderer.info.render.points,
      lines: renderer.info.render.lines,
      textures: renderer.info.memory.textures,
      geometries: renderer.info.memory.geometries,
      programs: renderer.info.programs?.length ?? 0,
    };
  },
  snapshot() {
    return {
      state: game.state,
      paused: game.paused,
      menu: game.menu,
      hour: Number(game.hour.toFixed(2)),
      day: game.day,
      stats: { ...game.stats },
      inventory: { ...game.inventory },
      equipped: game.equipped,
      unlocked: { ...game.unlocked },
      flags: { ...game.flags },
      kills: game.kills,
      deaths: game.deaths,
      nightNumber: game.nightNumber,
      nightsSurvived: game.nightsSurvived,
      nightActive: game.nightActive,
      underground: game.underground,
      bunker: { ...game.bunker },
      doorCycle: game.doorCycle,
      scare: { ...game.scare },
      parts: game.inventory.parts,
      crawlers: game.crawlers.filter((c) => !c.dead).length,
      tenants: game.tenants.length,
      titan: game.titan ? { x: Number(game.titan.x.toFixed(1)), z: Number(game.titan.z.toFixed(1)) } : null,
      player: { x: Number(player.pos.x.toFixed(2)), y: Number(player.pos.y.toFixed(2)), z: Number(player.pos.z.toFixed(2)), yaw: player.yaw, pitch: player.pitch },
      pointerLocked: document.pointerLockElement === canvas,
    };
  },
  worldInfo() {
    const info = {};
    for (const [id, lm] of Object.entries(world.landmarks)) {
      info[id] = {
        x: lm.x,
        z: lm.z,
        y: Number((lm.y ?? world.heightAt(lm.x, lm.z)).toFixed(2)),
        height: Number(world.heightAt(lm.x, lm.z).toFixed(2)),
        slope: Number(world.slopeAt(lm.x, lm.z).toFixed(2)),
        water: world.heightAt(lm.x, lm.z) < 0.12,
      };
    }
    return {
      landmarks: info,
      spawn: { x: world.spawn.x, y: world.spawn.y, z: world.spawn.z },
      pondLevel: Number(world.pond.level.toFixed(2)),
      bunker: { x: world.bunker.x, z: world.bunker.z, floorY: world.bunker.floorY },
      cave: { x: world.cave.x, z: world.cave.z, entrance: world.cave.entrance.toArray() },
      caveMaze: {
        floorY: world.caveMaze.floorY,
        bounds: world.caveMaze.bounds,
        entrances: world.caveMaze.entrances.map((e) => ({ id: e.id, surface: e.surface, maze: e.maze })),
        pools: world.caveMaze.pools,
        scares: world.caveMaze.scares.length,
      },
      camps: world.campSites.map((c) => ({ id: c.id, x: c.x, z: c.z })),
      trees: world.trees.length,
      nodes: world.nodes.length,
      solids: world.solids.length,
      campfires: world.campfires.length,
      hour: world.hour,
    };
  },
  setTime(h) {
    game.hour = ((h % 24) + 24) % 24;
    world.setHour(game.hour);
    ui.setTime(game.hour, game.day, game.nightNumber);
    refreshObjective();
    return game.hour;
  },
  give(item, n = 1) {
    if (item === "battery") {
      game.stats.battery = Math.min(100, game.stats.battery + n);
    } else {
      addItem(item, n);
    }
    ui.updateVitals(game.stats, game.inventory, game.equipped, game.unlocked);
    return { ...game.inventory };
  },
  craft(id) {
    craftItem(id);
    return { ...game.inventory };
  },
  buy(id) {
    buyItem(id);
    return { ...game.inventory };
  },
  equip,
  toggleLamp,
  openInventory,
  teleport(x, z, yaw = null) {
    if (typeof x === "string") {
      const p = world.teleportPoint(x);
      if (!p) return false;
      const offsets = { wreck: [0, 8], bunker: [0, 9], lighthouse: [0, 7], camp: [0, 0], cave: [0, 16], pond: [0, 15], ruins: [0, 7] };
      const off = offsets[x] || [0, 6];
      const tx = p.x + off[0];
      const tz = p.z + off[1];
      player.pos.set(tx, world.heightAt(tx, tz), tz);
      if (yaw != null) player.yaw = yaw;
      return true;
    }
    player.pos.set(x, world.heightAt(x, z), z);
    if (yaw != null) player.yaw = yaw;
    return true;
  },
  goto(id) {
    const lm = world.landmarks[id];
    if (!lm) return false;
    this.teleport(id);
    // Face the landmark.
    const dx = lm.x - player.pos.x;
    const dz = lm.z - player.pos.z;
    player.yaw = Math.atan2(-dx, -dz);
    player.pitch = 0;
    return true;
  },
  interact,
  attack,
  jump() {
    player.jumpQueued = true;
    return { grounded: player.grounded, y: player.pos.y, swimming: player.swimming };
  },
  enterCave,
  exitCave,
  get caveMaze() { return world.caveMaze; },
  setHealth(n) {
    game.stats.health = clamp(n, 0, 100);
    if (game.stats.health <= 0) die();
  },
  damage(n) { damagePlayer(n); },
  heal(n = 100) { game.stats.health = clamp(game.stats.health + n, 0, 100); },
  killMonsters() { clearMonsters(false); clearTitan(); },
  spawnCrawler(n = 1, brood = false) {
    for (let i = 0; i < n; i++) {
      const p = findSpawnAround(player.pos.x, player.pos.z, 10, 20) || { x: player.pos.x + 10, z: player.pos.z + 10 };
      spawnCrawlerAt(p.x, p.z, { brood, ambush: true });
    }
    return game.crawlers.length;
  },
  spawnTitan,
  scare(kind = "crawler") {
    return triggerScare(kind, { force: true });
  },
  siege() {
    spawnSiegeBrood();
    return { crawlers: game.crawlers.length, tenants: game.tenants.length, titan: !!game.titan };
  },
  cycleDoor() {
    if (!game.nightActive) return false;
    world.setBunkerDoorClosed(!world.bunkerDoorClosed());
    game.doorCycle = world.bunkerDoorClosed() ? 0 : 6;
    return { closed: world.bunkerDoorClosed(), cycle: game.doorCycle };
  },
  spawnTenant,
  spawnNight() {
    game.flags.night = false;
    game.nightActive = false;
    game.hour = 21.0;
    world.setHour(game.hour);
    updateNightTransitions();
    return this.snapshot();
  },
  setBunker(values = {}) {
    Object.assign(game.bunker, values);
    refreshBunkerCard();
    if (game.menu === "bunker") ui.openBunker(uiState());
    return { ...game.bunker };
  },
  damageBunker(door = 10, air = 3) {
    game.bunker.door = Math.max(0, game.bunker.door - door);
    game.bunker.air = Math.max(0, game.bunker.air - air);
    if (game.bunker.door <= 0) bunkerBreach();
    refreshBunkerCard();
    return { ...game.bunker };
  },
  win: winGame,
  die() { game.stats.health = 0; die(); },
  step(seconds = 1) {
    const steps = Math.ceil(seconds / 0.1);
    for (let i = 0; i < steps; i++) {
      simulate(Math.min(0.1, seconds - i * 0.1));
      world.update(Math.min(0.1, seconds - i * 0.1), player.pos);
    }
    ui.updateVitals(game.stats, game.inventory, game.equipped, game.unlocked);
    ui.setTime(game.hour, game.day, game.nightNumber);
    updatePrompt();
    return this.snapshot();
  },
  closePanels() {
    ui.closeAllPanels();
    game.menu = null;
    document.body.classList.remove("menu-open");
    setPaused(false);
    attemptResume();
  },
  muteTitleForTest() {
    return true;
  },
};

ui.showBootStatus("", false);
requestAnimationFrame(frame);
