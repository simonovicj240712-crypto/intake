const ICON = (name, cls = "hud-icon") => `<svg class="${cls}" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;

function promptIconFor(text) {
  const t = String(text || "").toUpperCase();
  if (t.includes("CHOP") || t.includes("TREE")) return "hatchet";
  if (t.includes("STRIKE") || t.includes("BARE HANDS")) return "fist";
  if (t.includes("RUN") || t.includes("SPRINT")) return "stamina";
  if (t.includes("TALK") || t.includes("TRADE") || t.includes("VERA") || t.includes("TOKAR")) return "trade";
  if (t.includes("MEDIC") || t.includes("HEAL") || t.includes("TREAT")) return "medkit";
  if (t.includes("DRINK") || t.includes("POND") || t.includes("WATER")) return "water";
  if (t.includes("FISH")) return "meat";
  if (t.includes("COOK") || t.includes("MEAT")) return "cooked";
  if (t.includes("FIRE") || t.includes("WARM")) return "camp";
  if (t.includes("DOOR")) return "bunker";
  if (t.includes("VENT") || t.includes("AIR")) return "fuse";
  if (t.includes("GENERATOR") || t.includes("POWER")) return "battery";
  if (t.includes("SUPPLIES") || t.includes("LARDER") || t.includes("FOOD")) return "food";
  if (t.includes("WORKBENCH") || t.includes("CRAFT")) return "craft";
  if (t.includes("PART") || t.includes("FUSE")) return "parts";
  if (t.includes("CACHE") || t.includes("LOCKER") || t.includes("SALVAGE")) return "scrap";
  if (t.includes("CLIMB") || t.includes("DESCEND") || t.includes("ENTER")) return "arrow";
  if (t.includes("GATHER") || t.includes("PICK") || t.includes("STICK") || t.includes("STONE") || t.includes("FIBER") || t.includes("BERR")) return "fist";
  return "square";
}

export const RECIPES = [
  {
    id: "hatchet",
    name: "STONE HATCHET",
    icon: "hatchet",
    desc: "Fell trees and hit harder. The island gets easier with an edge.",
    cost: { wood: 2, stone: 2, fiber: 1 },
    unique: "hatchet",
  },
  {
    id: "spear",
    name: "STONE SPEAR",
    icon: "spear",
    desc: "Longer reach, more damage. It will not cut wood.",
    cost: { wood: 3, stone: 1, fiber: 2 },
    unique: "spear",
  },
  {
    id: "bandage",
    name: "FIBER BANDAGE",
    icon: "bandage",
    desc: "Stops the bleeding. Restores 20 health.",
    cost: { fiber: 3 },
  },
  {
    id: "campfire",
    name: "CAMPFIRE",
    icon: "camp",
    desc: "Warmth, cooking, and a ring the crawlers will not cross.",
    cost: { wood: 8, stone: 10 },
  },
  {
    id: "spiketrap",
    name: "SPIKE TRAP",
    icon: "trap",
    desc: "A ring of stakes. One Crawler, one very bad step.",
    cost: { wood: 2, stone: 3, fiber: 1 },
  },
];

export const SHOP_ITEMS = [
  {
    id: "medkit",
    name: "MEDKIT",
    icon: "medkit",
    desc: "Field surgery in a tin. Restores 55 health.",
    price: 12,
  },
  {
    id: "bandage",
    name: "BANDAGE",
    icon: "bandage",
    desc: "Clean linen. Restores 20 health.",
    price: 5,
  },
  {
    id: "ration",
    name: "COOKED RATION",
    icon: "cooked",
    desc: "Salt fish and root. Restores a full meal.",
    price: 6,
  },
  {
    id: "battery",
    name: "BATTERY",
    icon: "battery",
    desc: "For the flashlight. The dark is not generous.",
    price: 8,
  },
  {
    id: "parts",
    name: "MACHINE PART",
    icon: "parts",
    desc: "Salvaged machinery. Needed to reinforce the bunker.",
    price: 24,
  },
  {
    id: "coat",
    name: "OILSKIN COAT",
    icon: "warmth",
    desc: "Waxed canvas. You lose warmth far more slowly.",
    price: 30,
    unique: "coat",
  },
];

export const BUNKER_ACTIONS = [
  {
    id: "doorRepair",
    name: "PATCH THE BLAST DOOR",
    icon: "bunker",
    desc: "Weld plates back over the frame. +35 door integrity.",
    cost: { wood: 3, scrap: 2 },
    tone: "repair",
  },
  {
    id: "doorUpgrade",
    name: "REINFORCE THE DOOR",
    icon: "craft",
    desc: "Cross-brace the frame. +25 maximum door integrity.",
    cost: { wood: 10, stone: 8, scrap: 6, parts: 1 },
    tone: "upgrade",
    maxLevel: 2,
    levelKey: "doorLevel",
  },
  {
    id: "ventRepair",
    name: "REPAIR THE AIR VENT",
    icon: "fuse",
    desc: "Clear the filters and patch the duct. +30 air quality.",
    cost: { fiber: 4, scrap: 2 },
    tone: "repair",
  },
  {
    id: "ventUpgrade",
    name: "BUILD A BETTER FILTER",
    icon: "craft",
    desc: "A finer scrubber. +25 maximum air quality.",
    cost: { fiber: 8, scrap: 4, parts: 1 },
    tone: "upgrade",
    maxLevel: 2,
    levelKey: "filterLevel",
  },
  {
    id: "refuel",
    name: "REFUEL THE GENERATOR",
    icon: "battery",
    desc: "Keep the lights burning. +60 generator power.",
    cost: { wood: 6, scrap: 1 },
    tone: "repair",
  },
  {
    id: "stock",
    name: "STOCK THE LARDER",
    icon: "food",
    desc: "Feed the community. +20 supplies.",
    cost: { berries: 4, cookedMeat: 2 },
    tone: "supply",
  },
];

const INVENTORY_KEYS = ["wood", "stone", "fiber", "berries", "rawMeat", "cookedMeat", "scrap", "parts"];
const BAG_KEYS = [...INVENTORY_KEYS, "medkit", "bandage"];
const INVENTORY_ICONS = {
  wood: "wood",
  stone: "stone",
  fiber: "fiber",
  berries: "berry",
  rawMeat: "meat",
  cookedMeat: "cooked",
  scrap: "scrap",
  parts: "parts",
  medkit: "medkit",
  bandage: "bandage",
};
const RESOURCE_NAMES = {
  wood: "WOOD",
  stone: "STONE",
  fiber: "FIBER",
  berries: "BERRIES",
  rawMeat: "RAW MEAT",
  cookedMeat: "COOKED",
  scrap: "SCRAP",
  parts: "PARTS",
  medkit: "MEDKIT",
  bandage: "BANDAGE",
};

function fmtTime(hour) {
  const h = Math.floor(((hour % 24) + 24) % 24);
  const m = Math.floor((hour % 1) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function wrap180(a) {
  while (a > 180) a -= 360;
  while (a < -180) a += 360;
  return a;
}

export class UI {
  constructor(world, callbacks = {}) {
    this.world = world;
    this.cb = callbacks;
    this.dialogueLines = null;
    this.dialogueIndex = 0;
    this.dialogueDone = null;
    this.lastInventory = null;
    this.lastVitals = null;
    this.promptText = null;
    this._subtitleTimer = 0;
    this._chapterTimer = 0;
    this._toastTimers = new Set();
    this._lastCompass = 0;
    this._lastMapData = null;

    this.el = {
      hud: document.getElementById("hud"),
      title: document.getElementById("title"),
      start: document.getElementById("start"),
      objective: document.getElementById("objective"),
      tasks: document.getElementById("tasks"),
      hudCraft: document.getElementById("hud-craft"),
      hudBag: document.getElementById("hud-bag"),
      objTitle: document.getElementById("objective-title"),
      objSub: document.getElementById("objective-sub"),
      objDist: document.getElementById("objective-distance"),
      clockIcon: document.getElementById("clock-icon"),
      clockTime: document.getElementById("clock-time"),
      clockDay: document.getElementById("clock-day"),
      compass: document.getElementById("compass-canvas"),
      inventory: document.getElementById("inventory"),
      prompt: document.getElementById("prompt"),
      promptKey: document.getElementById("prompt-key"),
      promptText: document.getElementById("prompt-text"),
      promptIcon: document.getElementById("prompt-icon-use"),
      hint: document.getElementById("hint"),
      toasts: document.getElementById("toasts"),
      subtitle: document.getElementById("subtitle"),
      crosshair: document.getElementById("crosshair"),
      hitmarker: document.getElementById("hitmarker"),
      chapter: document.getElementById("chapter"),
      chapterKicker: document.getElementById("chapter-kicker"),
      chapterTitle: document.getElementById("chapter-title"),
      chapterSub: document.getElementById("chapter-sub"),
      fade: document.getElementById("fade"),
      dread: document.getElementById("dread"),
      hurt: document.getElementById("hurt"),
      flash: document.getElementById("flash"),
      broodJumpscare: document.getElementById("brood-jumpscare"),
      craft: document.getElementById("craft"),
      craftResources: document.getElementById("craft-resources"),
      craftList: document.getElementById("craft-list"),
      shop: document.getElementById("shop"),
      shopScrap: document.getElementById("shop-scrap"),
      shopList: document.getElementById("shop-list"),
      bunker: document.getElementById("bunker"),
      bunkerStatus: document.getElementById("bunker-status"),
      bunkerActions: document.getElementById("bunker-actions"),
      bunkerNight: document.getElementById("bunker-night"),
      bunkerResources: document.getElementById("bunker-resources"),
      bag: document.getElementById("bag"),
      bagGrid: document.getElementById("bag-grid"),
      bagGear: document.getElementById("bag-gear"),
      map: document.getElementById("map"),
      mapCanvas: document.getElementById("map-canvas"),
      mapLegend: document.getElementById("map-legend"),
      dialogue: document.getElementById("dialogue"),
      dialogueSpeaker: document.getElementById("dialogue-speaker"),
      dialogueText: document.getElementById("dialogue-text"),
      death: document.getElementById("death"),
      deathStats: document.getElementById("death-stats"),
      respawn: document.getElementById("respawn"),
      win: document.getElementById("win"),
      winStats: document.getElementById("win-stats"),
      restart: document.getElementById("restart"),
      jumpscare: document.getElementById("jumpscare"),
      weaponSlots: Array.from(document.querySelectorAll(".weapon-slot")),
      bars: {
        health: document.getElementById("bar-health"),
        hunger: document.getElementById("bar-hunger"),
        thirst: document.getElementById("bar-thirst"),
        warmth: document.getElementById("bar-warmth"),
        stamina: document.getElementById("bar-stamina"),
        battery: document.getElementById("bar-battery"),
        lamp: document.getElementById("bar-lamp"),
      },
      vals: {
        health: document.getElementById("val-health"),
        hunger: document.getElementById("val-hunger"),
        thirst: document.getElementById("val-thirst"),
        warmth: document.getElementById("val-warmth"),
        stamina: document.getElementById("val-stamina"),
        battery: document.getElementById("val-battery"),
        lamp: document.getElementById("val-lamp"),
        medkit: document.getElementById("val-medkit"),
        bandage: document.getElementById("val-bandage"),
      },
    };

    this.buildInventory();
    this.bindEvents();
  }

  setWorld(world) {
    this.world = world;
    if (this.el.mapLegend) {
      this.el.mapLegend.innerHTML = `
        <span><i class="legend-dot camp"></i> BUNKER</span>
        <span><i class="legend-dot"></i> DISCOVERED</span>
        <span><i class="legend-dot danger"></i> YOU</span>`;
    }
  }

  bindEvents() {
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => this.cb.onClosePanel && this.cb.onClosePanel(btn.dataset.close));
    });
    [this.el.craft, this.el.shop, this.el.map, this.el.bunker, this.el.bag].forEach((screen) => {
      if (!screen) return;
      screen.addEventListener("click", (e) => {
        if (e.target === screen && this.cb.onClosePanel) this.cb.onClosePanel(screen.id);
      });
    });
    this.el.craftList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-recipe]");
      if (btn && !btn.disabled && this.cb.onCraft) this.cb.onCraft(btn.dataset.recipe);
    });
    this.el.shopList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-shop]");
      if (btn && !btn.disabled && this.cb.onBuy) this.cb.onBuy(btn.dataset.shop);
    });
    this.el.bunkerActions.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-bunker]");
      if (btn && !btn.disabled && this.cb.onBunkerAction) this.cb.onBunkerAction(btn.dataset.bunker);
    });
    this.el.hudCraft?.addEventListener("click", (e) => {
      e.stopPropagation();
      this.cb.onOpenCraft && this.cb.onOpenCraft();
    });
    this.el.hudBag?.addEventListener("click", (e) => {
      e.stopPropagation();
      this.cb.onOpenInventory && this.cb.onOpenInventory();
    });
    this.el.bagGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-use]");
      if (btn && !btn.disabled && this.cb.onUseItem) this.cb.onUseItem(btn.dataset.use);
    });
    this.el.dialogue.addEventListener("click", () => {
      if (this.cb.onAdvanceDialogue) this.cb.onAdvanceDialogue();
    });
  }

  // -----------------------------------------------------------------------
  // Title and screens
  // -----------------------------------------------------------------------

  showBootStatus(text, isError = false) {
    const el = document.getElementById("boot-status");
    if (el) el.textContent = text;
    this.el.start.classList.toggle("error", isError);
  }

  hideTitle() {
    this.el.title.hidden = true;
    this.el.hud.classList.remove("is-hidden");
  }

  showHud(show) {
    this.el.hud.classList.toggle("is-hidden", !show);
  }

  fade(on, ms = 900) {
    this.el.fade.style.transitionDuration = `${ms}ms`;
    this.el.fade.classList.toggle("on", on);
  }

  chapter() {
    // Chapter cards are gone. The clock, weather, and door tell the story.
  }

  showDeath(stats) {
    this.el.deathStats.innerHTML = stats;
    this.el.death.hidden = false;
    document.body.classList.add("menu-open");
  }

  hideDeath() {
    this.el.death.hidden = true;
    document.body.classList.remove("menu-open");
  }

  showWin(stats) {
    this.el.winStats.innerHTML = stats;
    this.el.win.hidden = false;
    document.body.classList.add("menu-open");
  }

  hideWin() {
    this.el.win.hidden = true;
    document.body.classList.remove("menu-open");
  }

  // -----------------------------------------------------------------------
  // Objective, clock, compass
  // -----------------------------------------------------------------------

  setObjective(title, sub, distance = "") {
    // Kept for compatibility; the visible card is icon-only now.
    if (this.el.objTitle && this.el.objTitle.textContent !== title) this.el.objTitle.textContent = title;
    if (this.el.objSub && this.el.objSub.textContent !== sub) this.el.objSub.textContent = sub;
    if (this.el.objDist && this.el.objDist.textContent !== distance) this.el.objDist.textContent = distance;
  }

  setBunkerCard(state) {
    const el = this.el.objective;
    const b = state?.bunker;
    if (!el || !b) return;
    const rows = [
      { icon: "bunker", value: b.door, max: b.doorMax, critical: b.door <= b.doorMax * 0.3 },
      { icon: "fuse", value: b.air, max: b.airMax, critical: b.air <= 22 },
      { icon: "battery", value: b.power, max: 100, critical: b.power <= 20 },
      { icon: "food", value: b.supplies, max: 100, critical: b.supplies < 20 },
    ];
    el.innerHTML = `<div id="bunker-card">${rows.map((r) => {
      const pct = Math.max(0, Math.min(100, (r.value / r.max) * 100));
      return `<div class="bunker-mini${r.critical ? " critical" : ""}">
        ${ICON(r.icon)}
        <div class="mini-bar"><i style="width:${pct}%"></i></div>
        <span>${Math.round(r.value)}</span>
      </div>`;
    }).join("")}</div>`;
  }

  setTasks(tasks = []) {
    const el = this.el.tasks;
    if (!el) return;
    if (!tasks.length) {
      el.innerHTML = "";
      el.classList.add("is-hidden");
      return;
    }
    el.classList.remove("is-hidden");
    el.innerHTML = tasks.slice(0, 3).map((t) => `<div class="task${t.done ? " done" : ""}">
      ${ICON(t.icon || "square")}<span>${t.text}</span>
    </div>`).join("");
  }

  setTime(hour, day = 1, nightNumber = 1) {
    this.el.clockTime.textContent = fmtTime(hour);
    const night = hour >= 19.6 || hour < 5.5;
    this.el.clockDay.textContent = night ? `NIGHT ${nightNumber}` : `DAY ${day}`;
    const isDay = hour >= 6 && hour < 18;
    const href = isDay ? "#icon-sun" : "#icon-moon";
    if (this.el.clockIcon.firstElementChild?.getAttribute("href") !== href) {
      this.el.clockIcon.innerHTML = `<use href="${href}"></use>`;
    }
  }

  setCompass(yaw, markers = []) {
    const canvas = this.el.compass;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const heading = ((-yaw * 180) / Math.PI + 360) % 360;
    const center = w / 2;
    const pxPerDeg = 2.9;
    // Ticks and cardinal letters.
    for (let deg = 0; deg < 360; deg += 15) {
      const rel = wrap180(deg - heading);
      if (Math.abs(rel) > 76) continue;
      const x = center + rel * pxPerDeg;
      const cardinal = deg % 90 === 0;
      const major = deg % 45 === 0;
      ctx.strokeStyle = cardinal ? "rgba(216,210,192,0.55)" : major ? "rgba(216,210,192,0.32)" : "rgba(216,210,192,0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, cardinal ? 6 : major ? 12 : 16);
      ctx.lineTo(x, cardinal ? 23 : major ? 22 : 20);
      ctx.stroke();
      if (cardinal) {
        const labels = { 0: "N", 90: "E", 180: "S", 270: "W" };
        ctx.fillStyle = "rgba(216,210,192,0.72)";
        ctx.font = "700 10px Trebuchet MS, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(labels[deg], x, 35);
      }
    }
    // Ticks under the strip.
    ctx.strokeStyle = "rgba(216,210,192,0.12)";
    ctx.beginPath();
    ctx.moveTo(30, h - 3);
    ctx.lineTo(w - 30, h - 3);
    ctx.stroke();
    // Center pointer.
    ctx.fillStyle = "rgba(240,173,99,0.9)";
    ctx.beginPath();
    ctx.moveTo(center, 0);
    ctx.lineTo(center - 4, 5);
    ctx.lineTo(center + 4, 5);
    ctx.closePath();
    ctx.fill();
    // Markers.
    for (const m of markers) {
      const dx = m.x - this.world.spawn.x;
      const dz = m.z - this.world.spawn.z;
      // Marker bearing is supplied by main; fall back to world delta.
      const bearing = m.bearing ?? ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
      const rel = wrap180(bearing - heading);
      if (Math.abs(rel) > 68) continue;
      const x = center + rel * pxPerDeg;
      const color = m.type === "objective" ? "#f0ad63" : m.type === "camp" ? "#7fa36b" : m.type === "danger" ? "#e06450" : "rgba(216,210,192,0.55)";
      ctx.fillStyle = color;
      ctx.strokeStyle = "rgba(0,0,0,0.55)";
      ctx.lineWidth = 2;
      if (m.type === "objective") {
        ctx.beginPath();
        ctx.moveTo(x, 2);
        ctx.lineTo(x + 5, 7);
        ctx.lineTo(x, 12);
        ctx.lineTo(x - 5, 7);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x, 7, 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fill();
      }
    }
    this._lastCompass = heading;
  }

  // -----------------------------------------------------------------------
  // Vitals and inventory
  // -----------------------------------------------------------------------

  buildInventory() {
    this.el.inventory.innerHTML = INVENTORY_KEYS.map(
      (key) => `<div class="inv-chip zero" data-res="${key}">
        ${ICON(INVENTORY_ICONS[key])}
        <span class="count">0</span>
      </div>`
    ).join("");
    this.invChips = {};
    for (const chip of this.el.inventory.querySelectorAll(".inv-chip")) {
      this.invChips[chip.dataset.res] = chip;
    }
  }

  updateVitals(stats, inventory, equipment, unlocked) {
    const rounded = {};
    for (const k of ["health", "hunger", "thirst", "warmth", "stamina", "battery", "lamp"]) {
      rounded[k] = Math.ceil(stats[k] ?? 0);
      if (this.lastVitals?.[k] === rounded[k]) continue;
      const bar = this.el.bars[k];
      const val = this.el.vals[k];
      if (bar) bar.style.width = `${Math.max(0, Math.min(100, rounded[k]))}%`;
      if (val) val.textContent = String(rounded[k]);
    }
    this.lastVitals = rounded;
    for (const key of ["health", "hunger", "thirst", "warmth"]) {
      const row = this.el.hud.querySelector(`[data-vital="${key}"]`);
      if (row) row.classList.toggle("critical", rounded[key] <= 25);
    }
    if (inventory) {
      for (const key of INVENTORY_KEYS) {
        const count = inventory[key] ?? 0;
        const chip = this.invChips[key];
        if (!chip) continue;
        const span = chip.querySelector(".count");
        if (span.textContent !== String(count)) span.textContent = String(count);
        chip.classList.toggle("zero", count <= 0);
      }
      if (this.el.vals.medkit) this.el.vals.medkit.textContent = String(inventory.medkit ?? 0);
      if (this.el.vals.bandage) this.el.vals.bandage.textContent = String(inventory.bandage ?? 0);
    }
    if (equipment) {
      for (const slot of this.el.weaponSlots) {
        const id = slot.dataset.slot;
        const isUnlocked = id === "fists" || (id === "hatchet" && unlocked?.hatchet) || (id === "spear" && unlocked?.spear);
        slot.classList.toggle("locked", !isUnlocked);
        slot.classList.toggle("equipped", equipment === id);
      }
    }
  }

  pulseResource(key, amount = 1) {
    const chip = this.invChips?.[key];
    if (!chip) return;
    chip.classList.remove("gain");
    void chip.offsetWidth;
    chip.classList.add("gain");
    const tag = document.createElement("em");
    tag.className = "gain-num";
    tag.textContent = `+${amount}`;
    chip.appendChild(tag);
    setTimeout(() => tag.remove(), 900);
  }

  setPrompt(text, key = "E", tone = "") {
    if (!text) {
      this.el.prompt.classList.add("is-hidden");
      this.promptText = null;
      return;
    }
    const icon = promptIconFor(text);
    this.el.prompt.classList.remove("is-hidden");
    this.el.prompt.classList.toggle("near-enemy", tone === "enemy");
    if (this.el.promptKey.textContent !== key) this.el.promptKey.textContent = key;
    if (this.el.promptIcon) this.el.promptIcon.setAttribute("href", `#icon-${icon}`);
    this.el.prompt.setAttribute("aria-label", text);
    // The text stays out of the visual HUD.
    if (this.el.promptText && this.el.promptText.textContent) this.el.promptText.textContent = "";
    this.promptText = text;
  }

  setHint(text) {
    if (!text) {
      this.el.hint.classList.add("is-hidden");
      return;
    }
    this.el.hint.classList.remove("is-hidden");
    if (this.el.hint.textContent !== text) this.el.hint.textContent = text;
  }

  setCrosshair(kind) {
    this.el.crosshair.classList.toggle("target", kind === "target" || kind === "enemy");
    this.el.crosshair.classList.toggle("enemy", kind === "enemy");
  }

  hitmarker() {
    this.el.hitmarker.classList.remove("on");
    void this.el.hitmarker.offsetWidth;
    this.el.hitmarker.classList.add("on");
  }

  hurt() {
    this.el.hurt.classList.remove("heavy");
    this.el.hurt.classList.add("on");
    setTimeout(() => this.el.hurt.classList.remove("on"), 220);
  }

  hurtHeavy() {
    if (!this.el.hurt) return;
    this.el.hurt.classList.add("on", "heavy");
    setTimeout(() => {
      this.el.hurt.classList.remove("on");
      this.el.hurt.classList.remove("heavy");
    }, 520);
  }

  setDread(level) {
    if (!this.el.dread) return;
    const v = Math.max(0, Math.min(1, Number(level) || 0));
    this.el.dread.style.opacity = String(v);
    this.el.dread.classList.toggle("on", v > 0.06);
    document.body.classList.toggle("dread-on", v > 0.55);
  }

  dreadPulse() {
    if (!this.el.dread) return;
    this.el.dread.classList.remove("pulse");
    void this.el.dread.offsetWidth;
    this.el.dread.classList.add("pulse");
    setTimeout(() => this.el.dread.classList.remove("pulse"), 1100);
  }

  broodJumpscare() {
    if (!this.el.broodJumpscare) {
      this.jumpscare();
      return;
    }
    this.el.broodJumpscare.classList.remove("on");
    document.body.classList.add("jumpscare-on");
    void this.el.broodJumpscare.offsetWidth;
    this.el.broodJumpscare.classList.add("on");
    setTimeout(() => {
      this.el.broodJumpscare.classList.remove("on");
      document.body.classList.remove("jumpscare-on");
    }, 1250);
  }

  screenFlash() {
    this.el.flash.classList.remove("fire");
    void this.el.flash.offsetWidth;
    this.el.flash.classList.add("fire");
  }

  toast(text, tone = "") {
    const el = document.createElement("div");
    el.className = `toast ${tone}`;
    el.textContent = text;
    this.el.toasts.appendChild(el);
    const timer = setTimeout(() => {
      el.classList.add("fade");
      setTimeout(() => el.remove(), 550);
      this._toastTimers.delete(timer);
    }, 2800);
    this._toastTimers.add(timer);
    while (this.el.toasts.children.length > 6) this.el.toasts.firstElementChild.remove();
  }

  subtitle() {
    // No narration. Creature sounds and the world carry the information.
    if (this.el.subtitle) this.el.subtitle.classList.add("is-hidden");
  }

  // -----------------------------------------------------------------------
  // Crafting
  // -----------------------------------------------------------------------

  openCraft(state) {
    this.el.craftResources.innerHTML = INVENTORY_KEYS.filter((k) => k !== "fuse")
      .map((key) => {
        const n = state.inventory[key] ?? 0;
        return `<div class="resource-chip ${n > 0 ? "" : "low"}">${ICON(INVENTORY_ICONS[key])} ${n}</div>`;
      })
      .join("");
    this.el.craftList.innerHTML = RECIPES.map((r) => {
      const made = r.unique && state.unlocked?.[r.unique];
      const can = !made && Object.entries(r.cost).every(([k, v]) => (state.inventory[k] ?? 0) >= v);
      const costs = Object.entries(r.cost)
        .map(([k, v]) => {
          const have = state.inventory[k] ?? 0;
          return `<span class="cost ${have >= v ? "" : "missing"}">${ICON(INVENTORY_ICONS[k] || k)} ${v}</span>`;
        })
        .join("");
      return `<article class="recipe">
        <div class="recipe-icon">${ICON(r.icon)}</div>
        <div>
          <h3 class="recipe-name">${r.name}</h3>
          <p class="recipe-desc">${r.desc}</p>
          <div class="recipe-cost">${costs}</div>
        </div>
        <button class="craft-button ${made ? "made" : ""}" data-recipe="${r.id}" ${can ? "" : "disabled"}>
          ${made ? "MADE" : "CRAFT"}
        </button>
      </article>`;
    }).join("");
    this.el.craft.hidden = false;
    document.body.classList.add("menu-open");
  }

  closeCraft() {
    this.el.craft.hidden = true;
    document.body.classList.remove("menu-open");
  }

  // -----------------------------------------------------------------------
  // Vera's shop
  // -----------------------------------------------------------------------

  openShop(state) {
    this.el.shopScrap.textContent = String(state.inventory.scrap ?? 0);
    this.el.shopList.innerHTML = SHOP_ITEMS.map((item) => {
      const sold = item.unique && state.unlocked?.[item.unique];
      const affordable = (state.inventory.scrap ?? 0) >= item.price && !sold;
      return `<article class="shop-item">
        <div class="recipe-icon">${ICON(item.icon)}</div>
        <h3>${item.name}</h3>
        <p>${item.desc}</p>
        <button class="shop-buy" data-shop="${item.id}" ${affordable ? "" : "disabled"}>
          <span>${sold ? "SOLD" : "BUY"}</span>
          <span class="price">${ICON("scrap")} ${item.price}</span>
        </button>
      </article>`;
    }).join("");
    this.el.shop.hidden = false;
    document.body.classList.add("menu-open");
  }

  closeShop() {
    this.el.shop.hidden = true;
    document.body.classList.remove("menu-open");
  }

  // -----------------------------------------------------------------------
  // Inventory
  // -----------------------------------------------------------------------

  openInventory(state) {
    const usable = new Set(["medkit", "bandage", "cookedMeat", "berries"]);
    this.el.bagGrid.innerHTML = BAG_KEYS.map((key) => {
      const n = state.inventory[key] ?? 0;
      const isUsable = usable.has(key);
      const tag = isUsable ? "button" : "div";
      const attrs = isUsable ? ` type="button" data-use="${key}" ${n > 0 ? "" : "disabled"}` : "";
      return `<${tag} class="bag-item${n > 0 ? "" : " empty"}${isUsable ? " usable" : ""}"${attrs}>
        <div class="bag-icon">${ICON(INVENTORY_ICONS[key] || key)}</div>
        <span>${RESOURCE_NAMES[key] || key.toUpperCase()}</span>
        <b>${n}</b>
      </${tag}>`;
    }).join("");
    const equipped = state.equipped || "fists";
    this.el.bagGear.innerHTML = `<div class="bag-equipped">
      ${ICON(equipped === "fists" ? "fist" : equipped)}<span>${equipped.toUpperCase()}</span>
    </div>`;
    this.el.bag.hidden = false;
    document.body.classList.add("menu-open");
  }

  closeInventory() {
    this.el.bag.hidden = true;
    document.body.classList.remove("menu-open");
  }

  // -----------------------------------------------------------------------
  // Bunker management
  // -----------------------------------------------------------------------

  openBunker(state) {
    const b = state.bunker;
    if (!b) return;
    this.el.bunkerNight.textContent = `NIGHT ${state.nightNumber} OF 3 · ${state.nightsSurvived} SURVIVED`;
    const rows = [
      { id: "door", icon: "bunker", value: b.door, max: b.doorMax, className: "door" },
      { id: "air", icon: "fuse", value: b.air, max: b.airMax, className: "air" },
      { id: "power", icon: "battery", value: b.power, max: 100, className: "power" },
      { id: "supplies", icon: "food", value: b.supplies, max: 100, className: "supplies" },
    ];
    this.el.bunkerStatus.innerHTML = rows
      .map((r) => {
        const pct = Math.max(0, Math.min(100, (r.value / r.max) * 100));
        return `<div class="bunker-stat ${r.className}">
          <div class="bunker-stat-head">${ICON(r.icon)}<b>${Math.round(r.value)} / ${Math.round(r.max)}</b></div>
          <div class="bunker-stat-bar"><i style="width:${pct}%"></i></div>
        </div>`;
      })
      .join("");
    this.el.bunkerResources.innerHTML = INVENTORY_KEYS.filter((k) => k !== "rawMeat")
      .map((key) => `<div class="resource-chip ${(state.inventory[key] || 0) > 0 ? "" : "low"}">${ICON(INVENTORY_ICONS[key])} ${state.inventory[key] || 0}</div>`)
      .join("");
    this.el.bunkerActions.innerHTML = BUNKER_ACTIONS.map((action) => {
      const made = action.levelKey && (b[action.levelKey] || 0) >= (action.maxLevel || 0);
      const full =
        (action.id === "doorRepair" && b.door >= b.doorMax) ||
        (action.id === "ventRepair" && b.air >= b.airMax) ||
        (action.id === "refuel" && b.power >= 100) ||
        (action.id === "stock" && b.supplies >= 100);
      const canAfford = Object.entries(action.cost).every(([k, v]) => (state.inventory[k] || 0) >= v);
      const costs = Object.entries(action.cost)
        .map(([k, v]) => {
          const have = state.inventory[k] || 0;
          return `<span class="cost ${have >= v ? "" : "missing"}">${ICON(INVENTORY_ICONS[k] || k)} ${v}</span>`;
        })
        .join("");
      return `<article class="recipe bunker-action">
        <div class="recipe-icon">${ICON(action.icon)}</div>
        <div>
          <h3 class="recipe-name">${action.name}</h3>
          <p class="recipe-desc">${action.desc}</p>
          <div class="recipe-cost">${costs}</div>
        </div>
        <button class="craft-button" data-bunker="${action.id}" ${made || full || !canAfford ? "disabled" : ""}>
          ${made ? "MAXED" : full ? "FULL" : action.tone === "upgrade" ? "BUILD" : "DO"}
        </button>
      </article>`;
    }).join("");
    this.el.bunker.hidden = false;
    document.body.classList.add("menu-open");
  }

  closeBunker() {
    this.el.bunker.hidden = true;
    document.body.classList.remove("menu-open");
  }

  updateBunker(state) {
    if (this.el.bunker.hidden) return;
    this.openBunker(state);
  }

  jumpscare() {
    if (!this.el.jumpscare) return;
    this.el.jumpscare.classList.remove("on");
    document.body.classList.add("jumpscare-on");
    void this.el.jumpscare.offsetWidth;
    this.el.jumpscare.classList.add("on");
    setTimeout(() => {
      this.el.jumpscare.classList.remove("on");
      document.body.classList.remove("jumpscare-on");
    }, 900);
  }

  setObjectiveVisible(visible) {
    if (!this.el.objective) return;
    this.el.objective.classList.toggle("is-hidden", !visible);
  }

  // -----------------------------------------------------------------------
  // Map
  // -----------------------------------------------------------------------

  openMap(player, discovered, objectiveTarget = null) {
    this.el.map.hidden = false;
    document.body.classList.add("menu-open");
    this.drawMap(player, discovered, objectiveTarget);
  }

  closeMap() {
    this.el.map.hidden = true;
    document.body.classList.remove("menu-open");
  }

  drawMap(player, discovered, objectiveTarget) {
    const canvas = this.el.mapCanvas;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const data = this.world.mapData;
    const outline = data.outline;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of outline) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    const padX = 40;
    const padY = 32;
    const scale = Math.min((W - padX * 2) / (maxX - minX), (H - padY * 2) / (maxZ - minZ));
    const cx = W / 2;
    const cy = H / 2;
    const mx = (x) => cx + (x - (minX + maxX) / 2) * scale;
    const my = (z) => cy + (z - (minZ + maxZ) / 2) * scale;

    // Water.
    const waterGrad = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.7);
    waterGrad.addColorStop(0, "#0b1715");
    waterGrad.addColorStop(1, "#050b0a");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, 0, W, H);
    // Graticule.
    ctx.strokeStyle = "rgba(216,210,192,0.045)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 49) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 49) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    // Island.
    ctx.beginPath();
    outline.forEach((p, i) => {
      const x = mx(p.x);
      const y = my(p.z);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = "#1a261e";
    ctx.fill();
    ctx.strokeStyle = "rgba(216,210,192,0.5)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Inner contour.
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(216,210,192,0.09)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      outline.forEach((p, j) => {
        const x = mx(p.x * (1 - i * 0.09));
        const y = my(p.z * (1 - i * 0.09));
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.stroke();
    }
    // Pond.
    const pond = data.pond;
    ctx.beginPath();
    ctx.ellipse(mx(pond.x), my(pond.z), pond.r * scale, pond.r * scale * 0.78, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#15292a";
    ctx.fill();
    ctx.strokeStyle = "rgba(110,154,163,0.4)";
    ctx.stroke();
    ctx.restore();

    // Only places the player has actually found are marked.
    for (const lm of data.landmarks) {
      if (lm.id === "shore" || !discovered.has(lm.id)) continue;
      const x = mx(lm.x);
      const y = my(lm.z);
      ctx.beginPath();
      ctx.arc(x, y, lm.id === "camp" ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = lm.id === "camp" ? "#7fa36b" : "rgba(216,210,192,0.72)";
      ctx.fill();
    }

    // Player.
    const px = mx(player.pos.x);
    const py = my(player.pos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = "#f0ad63";
    ctx.strokeStyle = "rgba(0,0,0,0.65)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();

    // North arrow.
    ctx.strokeStyle = "rgba(216,210,192,0.55)";
    ctx.fillStyle = "rgba(216,210,192,0.75)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(W - 48, 58);
    ctx.lineTo(W - 48, 28);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W - 48, 20);
    ctx.lineTo(W - 54, 32);
    ctx.lineTo(W - 42, 32);
    ctx.closePath();
    ctx.fill();
    ctx.font = "700 10px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("N", W - 48, 72);

    this._lastMapData = { player: { x: player.pos.x, z: player.pos.z, yaw: player.yaw }, discovered: new Set(discovered), objectiveTarget };
  }

  // -----------------------------------------------------------------------
  // Dialogue
  // -----------------------------------------------------------------------

  startDialogue(lines, onDone) {
    if (!lines || !lines.length) return;
    this.dialogueLines = lines;
    this.dialogueIndex = 0;
    this.dialogueDone = onDone;
    this.el.dialogue.hidden = false;
    document.body.classList.add("menu-open");
    this.renderDialogueLine();
  }

  renderDialogueLine() {
    const line = this.dialogueLines?.[this.dialogueIndex];
    if (!line) return;
    this.el.dialogueSpeaker.textContent = line.speaker || "";
    this.el.dialogueText.textContent = line.text || "";
    const hint = document.getElementById("dialogue-hint");
    if (hint) hint.style.visibility = this.dialogueIndex < this.dialogueLines.length - 1 ? "visible" : "hidden";
  }

  advanceDialogue() {
    if (!this.dialogueLines) return;
    this.dialogueIndex++;
    if (this.dialogueIndex >= this.dialogueLines.length) {
      this.endDialogue();
    } else {
      this.renderDialogueLine();
    }
  }

  endDialogue() {
    this.el.dialogue.hidden = true;
    document.body.classList.remove("menu-open");
    const done = this.dialogueDone;
    this.dialogueLines = null;
    this.dialogueDone = null;
    if (done) done();
  }

  isDialogueOpen() {
    return !!this.dialogueLines;
  }

  // -----------------------------------------------------------------------
  // Misc
  // -----------------------------------------------------------------------

  closeAllPanels() {
    this.closeCraft();
    this.closeShop();
    this.closeBunker();
    this.closeInventory();
    this.closeMap();
  }

  isAnyPanelOpen() {
    return !this.el.craft.hidden || !this.el.shop.hidden || !this.el.bunker.hidden || !this.el.bag.hidden || !this.el.map.hidden || !this.el.death.hidden || !this.el.win.hidden;
  }
}
