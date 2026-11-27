# LOWTIDE

**A bunker-survival game set in the INTAKE universe.**
One island. One door. Three nights.

Playable in the browser. No install, no build step. Desktop only.

## Play

**https://simonovicj240712-crypto.github.io/intake/**

Or run locally with any static file server. With Java 18+:

```powershell
jwebserver -p 8000 -d .
```

Then open <http://127.0.0.1:8000/>.

> Mouse + keyboard. Headphones recommended. Click **PLAY** to wake.
> If the browser dismisses the mouse capture, click the screen once to resume.

## What it is

You wake inside a fortified bunker in the middle of a much larger island. A
small community lives here — Tokar, Vera, a mechanic, a medic, and a handful of
residents — and the bunker is the only safe place on the island.

At night, something enormous comes out of the treeline. It hunts you across the
island and pounds on the blast door until dawn. The door, the air vent, the
generator, and the community larder are the real health bars. When they fail,
the bunker fails.

During the day you leave. There are no trails, no objective markers, and no
arrow pointing at the next thing. The map only remembers places you have already
found. You scavenge abandoned camps, recover machine parts from the plane wreck
and the collapsed outpost, and go down into the sinkhole — a huge cave network
full of Crawlers, bones, and things that scream in the dark.

Survive three nights and the community sees another morning.

### Survival

- **Health, hunger, thirst, warmth, stamina, flashlight battery, and fire-lamp
  fuel** — all visible in the icon HUD.
- **A 15-minute day/night cycle.** Day is for travel and scavenging. Night
  belongs to the Broodmother.
- **Jumping and swimming.** Every body of water — the pond, the sea, and the
  flooded chamber below — can be crossed by swimming. Deep water costs stamina
  and warmth.
- **Bunker systems** — blast door integrity, air quality, generator power, and
  community supplies. The blast door has a visible HP gauge on both faces and in
  the HUD. The workbench repairs and upgrades each system.
- **Nightly siege** — you choose when to close the blast door. The console by the
  door opens or closes it at any time; an open door at night takes heavier
  damage. The Broodmother slams it, Crawlers work the door seam, vent, and
  generator cables, and Tenants drain the generator until the lights fail. Patch
  the door between hits, keep the vent clear, refuel the generator, and stock the
  larder before the next night. If you are late, cycle the outside hatch.
- **Close-up scares** — the monsters do not stay at a distance. Crawlers can
  lunge into the camera, Tenants move when you look away, and the Broodmother
  can put her face against the door seam. Sound, silhouettes, and icons carry
  most of the information.
- **Fire lamp** — press **L** to carry a warm firelight into the caves. It burns
  fuel as it is used; refill it at any lit campfire by pressing **E**.
- **Tasks** — a small icon task list tells you what the bunker needs: patch the
  door, clear the vent, close the door at night, or get back to the surface.
- **Craft and Inventory buttons** — the HUD has clickable buttons for crafting
  and your pack, alongside **TAB** and **I**. In the inventory, click medkits,
  bandages, cooked meat, or berries to use them.
- **The Broodmother hunts in stages.** Outside she stalks at the edge of your
  light, holds still in a direct flashlight beam, then rears up and charges. A
  charge can outrun you. Sidestep it. She cannot be killed.
- **Campfires** still provide warmth, cooking, light, and a safe ring from
  Crawlers while you are out in the field. They will not save you from the
  Broodmother.
- **Crafting** — stone hatchet, stone spear, fiber bandages, campfires, and spike
  traps. Traps are placed in front of you and kill a Crawler in one bad step.
- **Fishing** — fish from the pond jetty for raw meat. A spear improves your
  chance; cook the catch at a fire.
- **Gathering** — driftwood, stone, dry grass, berries, scrap, machine parts,
  and fresh water from the pond.
- **Hunting** — rabbits and shore crabs can be killed for meat and cooked at a
  fire.
- **Trading** — Vera sells medkits, bandages, rations, batteries, machine parts,
  and an oilskin coat that slows warmth loss.
- **Cave and camp ambushes** — abandoned camps are not empty, and the sinkhole
  has several one-way scares.

### The island

The island is roughly ten times the land area of the old LOWTIDE build. It takes
real time to cross, the coast is not a signposted ring, and most of it is dark
forest, ridges, and shore.

| Place | Role |
|---|---|
| **The Bunker** — `(10, 6)` | The community hub. Market, bunks, workbench, air vent, generator, larder, blast door. |
| **South Beach** — `(0, 260)` | The long southern shore, driftwood, crabs, and the walk home. |
| **Plane Wreck** — `(−150, 230)` | A half-buried fuselage, a cockpit machine part, and a flight case. |
| **Collapsed Outpost** — `(−150, −120)` | An old concrete position, a part, a med crate, and a bad smell. |
| **Stone Ruins** — `(44, −30)` | A circle of monoliths and a supply cache. |
| **Old Lighthouse** — `(60, −245)` | The dead lighthouse on the north headland. Scenery, loot, and a long walk. |
| **Freshwater Pond** — `(−24, 24)` | The only safe drinking water. |
| **The Sinkhole** — `(180, −150)` | A huge cave complex. Machine parts, a raider cache, Crawlers, and jumpscares. |
| **The Deep** — below | A second, much larger underground maze with four entrances: the Sinkhole mouth, the Collapsed Outpost, the Old Lighthouse, and the Stone Ruins. |
| **Five abandoned camps** | Scattered across the island. Caches, scrap, and ambushes. |

There are no trails. The old path meshes, compass waypoints, objective
highlights, and directional markers are gone. The map shows only places you have
personally discovered, plus your own position.

Below the island is **The Deep**, a much larger maze of flooded chambers, bone
rooms, hanging rooms, a hatchery, and a central shrine. Take a ladder down from
any of its four entrances. The map does not work underground. If night falls
while you are below, the door stays as you left it. Close it before you descend;
if you leave it open, the bunker takes heavier siege damage. Cycle the outside
hatch when you climb out if it is sealed.

### The cast

- **Tokar** — the community's firekeeper and the closest thing to a plan.
- **Vera** — trader, scrap collector, and the only shop on the island.
- **The mechanic** — keeps the workbench and the generator running.
- **The medic** — trades treatment for scrap.
- **The residents** — the people the bunker is actually for.
- **Crawlers** — pale, fast, and hungry. They fear firelight, work the bunker
  vent and door seam, can lunge into the camera, and drop from the cave ceiling.
- **Tenants** — tall, black, faceless watchers. They freeze when observed and
  move when you look away. At the bunker they drain the generator.
- **The Broodmother** — an antlered six-limbed horror wearing the brood rat's
  shape. She stalks the treeline, freezes in a flashlight beam, and charges on
  all six limbs. She is not killable. The door is the answer.

### The loop

1. Wake inside the bunker. Tokar gives you a bandage.
2. Check the workbench. Patch the door and clear the air vent before dark.
3. Leave the bunker. Scavenge camps, the wreck, the outpost, and the cave for
   scrap, machine parts, wood, fiber, and food.
4. Return before nightfall and close the blast door from the console.
5. Survive the siege. Repair the door between attacks, keep the vent and
   generator alive, and stock the larder.
6. See dawn. Repeat. Survive three nights.

## Controls

| Input | Action |
|---|---|
| **W A S D** | Move |
| **Mouse** | Look |
| **Shift** | Sprint / swim faster |
| **Space** | Jump |
| **E** | Interact / gather / talk / trade / repair |
| **Left Mouse** | Strike / chop |
| **1 / 2 / 3** | Fists / hatchet / spear |
| **Tab** | Crafting |
| **I** | Inventory |
| **M** | Island map |
| **F** | Flashlight |
| **L** | Fire lamp |
| **Q** | Eat |
| **H** | Use bandage or medkit |
| **Esc** | Release the mouse / close a panel |
| **Click** | Capture the mouse while playing |

## Content warning

Sudden loud sounds, full-screen jumpscares, flashing/strobing light effects,
darkness, claustrophobic spaces, underground mazes, deep water, chase
sequences, screen shake, psychological horror, stylized violence, corpses, and
creatures. No gore. Headphones are recommended; the audio is deliberately
harsh.

## Debug

Development shortcuts do not affect normal play. In the console:

- `__lowtide.snapshot()` — current run state, bunker systems, night, titan.
- `__lowtide.worldInfo()` — landmark heights, spawn, bunker, cave, camps, and
  world counts.
- `__lowtide.setTime(21)` — jump the island clock.
- `__lowtide.give("wood", 10)`, `__lowtide.craft("hatchet")`,
  `__lowtide.buy("medkit")`, `__lowtide.toggleLamp()`,
  `__lowtide.openInventory()`.
- `__lowtide.teleport("cave")`, `__lowtide.goto("camp1")`.
- `__lowtide.interact()`, `__lowtide.attack()`.
- `__lowtide.spawnCrawler(2)`, `__lowtide.spawnTitan()`,
  `__lowtide.spawnNight()`, `__lowtide.spawnTenant()`, `__lowtide.siege()`,
  `__lowtide.killMonsters()`.
- `__lowtide.scare("crawler" | "tenant" | "brood")` — trigger a close-up scare.
- `__lowtide.cycleDoor()` — open/close the blast door during a siege.
- `__lowtide.damageBunker(20, 5)`, `__lowtide.setBunker({ door: 30 })`.
- `__lowtide.damage(20)`, `__lowtide.heal()`, `__lowtide.win()`.
- `__lowtide.step(10)` — simulate ten seconds.

## Tech

- [Three.js](https://threejs.org/) r160, vendored in `vendor/three.module.js`
- Vanilla ES modules
- No build step, no bundler, no npm
- ~1 km terrain plane with a ~300 m island radius, low-poly instanced forest,
  toon lighting, fog, water shaders, and rain
- Procedural Web Audio ambience and effects, with bundled CC0/UGC recordings
  for the creatures and breathing
- GitHub Pages

## Known limitations

- Desktop mouse and keyboard only.
- Pointer lock is granted by the browser. If it is dismissed, click the screen
  once to resume. The game pauses while the pointer is free.
- A full three-night run takes roughly 45–60 minutes. There are no save files
  yet.
- The island layout is the same on every run; creature spawns and loot drops
  vary.

## Credits

See [`CREDITS.md`](CREDITS.md). The INTAKE cast, creature designs, palette, and
audio library are reused by design; the enlarged island, bunker community, cave
network, abandoned camps, siege systems, and new props were built for this
project.
