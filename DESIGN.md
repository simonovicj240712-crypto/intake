# LOWTIDE — Design Notes

**A bunker-survival game in the INTAKE universe.**
One island, one community, one door, three nights.

## Pillars

1. **One home.** The bunker is the only safe place on the island. It is not a
   menu; it is a room with people, a market, a workbench, bunks, a vent, a
   generator, and a door that has to hold.
2. **The island is the level.** Roughly ten times the old land area, with no
   trail network and no objective arrows. Landmarks are found by walking,
   sightlines, coastline, and memory. The map only shows discovered places.
3. **The dark changes the rules.** Day is for scavenging and repairs. Night
   seals the blast door and turns the bunker's systems into health bars.
4. **Go out to bring something back.** The bunker cannot be won by hiding.
   Machine parts, scrap, fiber, and food live in abandoned camps, the wreck, the
   outpost, and the cave. Every supply run is a risk.
5. **Keep the INTAKE DNA.** Tokar, Vera, the Crawlers, the Tenants, the
   Broodmother, the cel-shaded low-poly silhouettes, the palette, and the sound
   library remain. The island and the bunker are a new place in the same world.
6. **Survive, don't read.** Systems teach through icons, physical props, and
   short dialogue. No narration walls.

## Island layout

Coordinates are in meters from the island center; north is −Z. The terrain plane
is 1,000 m across and the coastline sits around a ~300 m radius.

| Place | Position | Role |
|---|---|---|
| The Bunker | `(10, 6)` | Community hub, spawn, market, workbench, bunker systems |
| South Beach | `(0, 260)` | Waking shore, driftwood, crabs, long walk home |
| Plane Wreck | `(−150, 230)` | Cockpit machine part, flight case, scrap |
| Freshwater Pond | `(−24, 24)` | Drinking water, reeds, fireflies |
| Collapsed Outpost | `(−150, −120)` | Machine part, med crate, Crawler ambush |
| Stone Ruins | `(44, −30)` | Supply cache, monoliths, quiet dread |
| Old Lighthouse | `(60, −245)` | Dead beacon, supply locker, north headland |
| The Sinkhole | `(180, −150)` | Large cave complex, parts, raider cache, jumpscares |
| The Deep | below the island | 13×13 underground maze, four entrances, flooded chamber, bone/hanging/meat/hatchery rooms |
| Abandoned Camp 1 | `(160, 120)` | Cache, scrap, ambush |
| Abandoned Camp 2 | `(−190, 140)` | Cache, scrap, ambush |
| Abandoned Camp 3 | `(−230, −50)` | Cache, scrap, ambush |
| Abandoned Camp 4 | `(120, −220)` | Cache, scrap, ambush |
| Abandoned Camp 5 | `(255, 20)` | Cache, scrap, ambush |

There is no path network. Trees, grass, rocks, and resources are scattered
across the whole island; the old trail meshes and their clearings are gone. The
bunker sits in a cleared defensive apron, and each landmark has a small flattened
pad so its props sit level.

## The bunker

The bunker is one interior hall plus an entry corridor and a sealed blast door.

- **Market** — Vera behind a counter, crates, shelves, and a painted sign.
- **Central table** — Tokar's planning table.
- **Workshop** — workbench, mechanic, toolboard, and the repair/upgrade panel.
- **Bunks and clinic** — four bunks, the medic, and a clinic sign.
- **Stove** — warm light and the community's cooking fire.
- **Air vent** — a large duct on the north wall with a filter screen.
- **Supply larder** — crates and a barrel on the west side.
- **Generator** — a humming unit on the east side with a green status glow.
- **Blast door** — two sliding steel panels with hazard bands, inside and outside
  bracing, handles, a status lamp, and a five-segment HP gauge on each face.
  Retracted by day; sealed at night. An outside hatch can cycle it for a late
  player.
- **Residents** — three community members who idle near the center of the hall.

### Bunker systems

| System | Start | Max | Night attack | Repair | Upgrade |
|---|---|---|---|---|---|
| Blast door | 72 | 100 (+25/level, 2 levels) | Broodmother `(6 + night×2) × penalties`; Crawlers `0.55` per bite; brood variants `3.2` | +35 for 3 wood, 2 scrap | +25 max for 10 wood, 8 stone, 6 scrap, 1 part |
| Air quality | 58 | 100 (+25/level, 2 levels) | Broodmother `2 + night`; Crawlers `0.8` at the vent | +30 for 4 fiber, 2 scrap | +25 max for 8 fiber, 4 scrap, 1 part |
| Generator power | 100 | 100 | 2 per Broodmother hit, 0.12/s during night, Tenant pulses, 12 at dawn | +60 for 6 wood, 1 scrap | — |
| Community supplies | 40 | 100 | Consumed at dawn: `10 + night×3`; breach steals supplies | +20 for 4 berries, 2 cooked meat | — |

Penalties: at 0 power, door damage ×1.55. Below 20 supplies, door damage ×1.3.
At 0 power, the bunker lights drop to emergency brightness. Below 22 air, being
inside drains health; at 0 air the drain is severe.

If the door reaches 0 during an attack, the bunker is breached and the run ends
in death. The next morning the player respawns inside with the systems patched
to survivable minimums.

## The Deep

A second cave level sits at `y = −42` beneath the Sinkhole: a 13×13 maze built
from a seeded recursive-backtracker layout with extra loops and five widened
rooms. It has four surface entrances — the Sinkhole mouth, the Collapsed
Outpost, the Old Lighthouse, and the Stone Ruins — each with a rope ladder and
an interactable exit. Descents and climbs use a short fade and teleport the
player, so the maze does not need a hole cut through the terrain mesh.

The maze is fully enclosed: four outer walls, per-cell inner walls with
height-limited collision, a stone ceiling, stalactites, and eight dim point
lights. Most of it is lit only by the flashlight, glowing mushrooms, crystals,
and the rooms. The flooded chamber is a real 2 m-deep basin and is swimmable.
The rooms are a central shrine, a bone feast, a hanging room, a meat room, a
hatchery, and the flooded chamber.

Scare zones trigger once each: whispers, a full lights-out, jumpscares,
Crawler ambushes, a pool breach, and a ceiling tremor. Ambient whispers,
rumbles, distant screams, and Crawler spawns continue on a 22–46 second timer.
The island map is disabled underground. If night falls while the player is
below, the blast door stays as the player left it and the Broodmother begins her
siege. Closing it before descending matters; on return, the outside hatch can
cycle it. The cave is never a safe way to skip a night.

## Movement

Space jumps. Jump height is about 0.75 m, gravity 15.5 m/s². Grounded movement
snaps to terrain; airborne movement is less restrictive but cannot pass through
collision or ledges above the player's feet.

Every body of water is swimmable: the pond, the sea, and the flooded Deep.
Swimming floats the player at the surface, costs stamina while moving, and
counts as wet for warmth loss. Sprinting in water is faster but drains stamina
quickly. Moving into shallow water or a pool rim climbs the player out if the
ledge is within 2.25 m.

## Night siege

- Night runs from 19.6 to 5.5 on a 15-minute full day/night cycle. A night lasts
  about 6.2 real minutes.
- At nightfall the Broodmother spawns 52–74 m from the player or the bunker. She
  is a bespoke six-limbed horror: a starved ribcage, bone antlers, too many
  eyes, and arms that reach the ground. She cannot be damaged. Striking her
  produces "IT DOESN'T BLEED."
- The blast door is player-controlled. The console next to it opens or closes it
  at any time; a late player outside can also cycle the exterior hatch for six
  seconds. If the door is open at night, the bunker takes heavier damage and the
  status lamp turns red. The door's collision matches the visible panels.
- Outside, she runs a hunt state machine. She arrives low and slow, stalks at
  12–24 m, and holds still and silent when a direct flashlight beam finds her.
  After several seconds she hunts at 3.5 m/s, rears up with a scream, and
  charges at 8.8 m/s; the charge misses if the player breaks sideways. A hit is
  46 damage and a heavy knockback.
- Inside, she walks the outside of the bunker to the blast door, rears up, and
  slams. Impacts damage the door, the air system, and the generator, flicker the
  interior lights, and add falling dust. When power is gone or the door is
  critical, the bunker lamps shift to red emergency light. Attacks come at
  24 / 22 / 20 second intervals for nights 1 / 2 / 3.
- Footfalls, breathing, eye-shine, and a proximity dread overlay track her
  distance. Her eye-shine is visible before the rest of her is.
- Crawlers swarm the door seam and the air vent, chipping the door and air
  systems. Tenants gather at the vent and drain generator power when unobserved;
  looking at one pins it in place. Brood variants ram the door on later nights.
- The bunker is a second combat front: door HP, air, and power are the health
  bars, and every attack has a visible/audible tell before it lands.
- At dawn the storm clears, the titan retreats, the door opens, the larder is
  consumed, and the player gets a repair window before the next night.
- Three dawns win the run.

## Survival model

| Stat | Drain | Recovery |
|---|---|---|
| Health | Starvation, thirst, cold, Crawlers, bad air | Bandages, medkits, cooked meat, high vitals |
| Hunger | ~37 over a full day | Berries, cooked meat, rations |
| Thirst | ~49 over a full day | Pond water |
| Warmth | Night / rain, ~57 over a full night outside | Firelight, oilskin coat, daytime, bunker interior |
| Stamina | Sprinting | Walking / resting |
| Battery | Flashlight use | Batteries from Vera |

The bunker counts as warm and sheltered. The intended rhythm is: leave in the
morning, be back before dark, spend the night repairing. A player who ignores the
door will lose the bunker on night two.

## Crafting

| Recipe | Cost | Use |
|---|---|---|
| Stone Hatchet | 2 wood, 2 stone, 1 fiber | Chop trees (3 hits), 18 damage |
| Stone Spear | 3 wood, 1 stone, 2 fiber | 3.5 m reach, 28 damage, cannot chop |
| Fiber Bandage | 3 fiber | +20 health |
| Campfire | 8 wood, 10 stone | Warmth, cooking, light, Crawler repulsion |
| Spike Trap | 2 wood, 3 stone, 1 fiber | Placed in front of the player; one 70-damage hit, then spent |

Fists are always available (7 damage). The hatchet is the starting tool; the
spear is the cave and night weapon.

The pond jetty has a fishing interaction. It yields raw meat on a cooldown; a
spear improves the chance. Fishing is the low-risk food source, while spike
traps are the low-cost way to make a Crawler ambush one-sided.

## The loop

1. **Wake in the bunker.** Tokar gives you a bandage and points at the
   workbench. The door, vent, generator, and larder are taught by icons and
   sound, not text.
2. **Prepare.** Patch the door and vent with the starting materials. Decide
   whether to spend the first day on parts or supplies.
3. **Scavenge.** Hit the plane wreck, the camps, the outpost, and the sinkhole.
   Each abandoned camp has a cache and an ambush. The cave has multiple trigger
   points, a jumpscare overlay, and the best parts.
4. **Return before dark.** Close the blast door from its console. If you are
   late, cycle the outside hatch; the door opens for six seconds.
5. **Hold the night.** Repair the door between attacks, keep the air above 22,
   refuel the generator, and stock the larder with berries and cooked meat.
6. **See dawn.** Repeat with harder attacks and a bigger supply drain. Survive
   three nights to win.

## Creatures

- **Crawlers** — 60 HP. Stalk at night, lunge, and avoid the safe radius of a
  lit fire. They cannot enter the bunker; they attack the door seam, vent, and
  generator cables. The first one to reach you can fill the camera. In the cave
  they drop from the ceiling before the chase starts.
- **Tenants** — observation predators. They freeze under a direct look and move
  closer when unseen. At the bunker they drain power through the vent; three
  advances end in a face scare.
- **Broodmother** — an antlered six-limbed horror built from the brood rat's
  silhouette. Unkillable. Stalks, freezes under a direct beam, charges on all
  six limbs, and slams the door. 46 damage outside, bunker attacks inside. The
  siege clock.
- **Ambient wildlife** — rabbits, crabs, gulls, and cave vermin.

## Presentation

- Dark overcast days, near-black nights, warm bunker lamps, orange firelight,
  and a red door-status lamp. The handheld fire lamp is a warm point light with
  its own fuel bar; it burns down and is refilled at a lit fire.
- Flat-shaded low-poly terrain with vertex-colored sand, grass, rock, and mud.
- Instanced pines, grass, rocks, and flowers; individually placed palms and
  landmark props. Roughly 1,000 trees on the expanded island.
- Painted canvas stencil signs inside the bunker: SHELTER 7, MARKET, WORKSHOP,
  CLINIC.
- Icon-first HUD: slim bars, a compass strip with cardinal directions only, a
  local bunker status card with a visible door HP gauge, a three-row task list,
  and Craft/Inventory buttons. Tasks use short action labels; everything else is
  carried by icons and sound. No objective markers or distances.
- Close-up scares use a dedicated 3D head snapped to the camera, a black
  backdrop, scanlines, camera shake, and a layered sub/scream sting. The old
  static scare cards are only a fallback.
- Menus pause the simulation, release the pointer, and restore it on close.
- No guns. The island is about edges, fire, distance, and doors.

## Risks and tensions

- **The first night is a tutorial, the third is a test.** Door damage scales
  from 8 to 12 per hit, intervals shrink, and the dawn supply drain grows.
- **The cave is the best loot and the worst place to be.** Parts are deep inside,
  the triggers spawn multiple Crawlers, and the jumpscare is deliberately
  unfair.
- **Camp ambushes punish greed.** Each camp is safe-looking until the cache is
  touched.
- **The bunker is not a pause button.** The repair panel pauses the simulation
  for readability, but the siege resumes the moment it closes.
- **No objective markers.** The player has to learn the island, remember where
  the cave is, and watch the clock.

## Future passes

- Save slots and a run summary.
- An icon-only settings screen for volume, FOV, and jumpscare reduction.
- A second bunker upgrade tier for the generator and larder.
- Trap crafting and bait for Crawlers.
- A fishing loop at the pond and a reason to use the lighthouse.
- More side dialogue for Tokar, Vera, the mechanic, and the medic.
- Accessibility options: FOV, subtitles, jumpscare reduction, and colorblind
  palettes.

The pre-bunker LOWTIDE build is not shipped; its design is superseded by this
document.
