# BUILD.md — Emberfall Tactics (`best-turn-based-tactics-game-20261213-1600`)

## What was built

An original 2D canvas turn-based tactics game, built in this session from
the kit's layout (starter read for structure only; no starter code or art
reused). $100 prize pool, top 50 paid (1st $20), deadline
2026-12-14T16:00:00Z, bundle required, no entry fee, no social
prerequisites. Competition opened 2026-12-13T16:00:00Z; this session
started after the open.

**The game:** 4 wardens vs the Ashen Horde on a 12x8 grid, 3 maps.
Click a warden to select it — blue tiles are its moves, red tiles are
enemies in range. Each unit moves once and acts once per turn (attack or
ability), then Space ends the turn and the enemy AI plays: it advances
along real paths, focus-fires the weakest (healers first), its shaman
mends hurt allies, and the boss slams a 3x3 every 4th turn. Win a map by
defeating every enemy; win all three to save the valley.

**Depth (judge criterion 2):** 4 warden classes with distinct abilities
(Shield Wall, Longshot, Fireball 3x3, Mend), 4 enemy types (grunt, wolf,
shaman, boss) with different speed/range/roles, 3 maps with different
terrain and rosters, terrain rules (forest −2 damage taken and −10% to
be hit, hill +1 damage and +5% to hit, ember vents heal +3, water and
rubble block), hit chance and damage variance, healer-first targeting on
both sides.

**Feel and look (criteria 3–4):** terrain drawn per tile (trees, hills,
water, vents, rubble), unit tokens with HP bars and status rings
(shield wall), floating combat text, turn-order bar, selected-unit card,
battle log, title / map-intro / victory / defeat screens, WebAudio synth
sounds (select, move, hit, miss, heal, fire, win, lose) with M to mute.
All art canvas-drawn, all sound synthesized — no asset files, no network
requests, no libraries.

**Structure (criterion 5):** `game/src/` split by one job per file, named
for what they do: `config.js` (maps, units, tuning), `random.js` (seeded
RNG), `input.js`, `audio.js`, `units.js` (movement BFS, range, combat
math — pure logic), `ai.js` (enemy AI + autopilot bot — pure logic),
`scene.js` (terrain), `render.js` (units, HUD, panels, screens),
`shots.js` (screenshot scenes), `main.js` (state machine + loop).

## Files

- `main.ts` — hand-in program (Node 22 stdlib only); copies `game/` and
  `screenshots/` to `/output`, writes `dossier.json` via the kit's
  vendored `buildDossier` (`vendor/makefun-game.ts`, copied unchanged,
  sha256 matches kit.json)
- `serve.ts` — tiny static server for local play (`node serve.ts`)
- `game/index.html`, `game/src/*.js` — the game (11 files)
- `screenshots/` — 4 real renders in headless Chromium (`shots.py`):
  `1-cover.png` (turn 3, Lyra selected, move + attack highlights),
  `2-fireball.png` (map 2, Fireball armed over two grunts),
  `3-boss.png` (map 3, Tyrant + Shield Wall), `4-victory.png` (map won)
- `shots.py`, `shots.json` — screenshot tooling (headless Chromium shell
  + `?shot=` scenes); `sim.mjs` — headless practice sim
- `LICENSE` (MIT), `.makefun/owner.json` (wallet
  BaBStLSXxkAQJ5JL6BiM11w79XVqZeKS8Faphem6hjcs), `README.md`

## Practice validation (measured, not guessed)

**Headless sim** (`node sim.mjs`, bot vs enemy AI, same logic files the
browser uses): 200 seeds per map.

| map | bot win rate | avg win |
|---|---|---|
| 1 Greenvale Meadow | 96% | 6.3 turns |
| 2 Ashen Ruins | 100% | 5.6 turns |
| 3 Cinder Keep (boss) | 25% | 7.7 turns |

Tuning history: the first sim showed maps 1–2 at 100% and the boss at
3%. Two real bugs were found and fixed: (1) greedy manhattan movement
stranded units across the river — movement now scores tiles by BFS path
distance; (2) the shaman healed itself forever — it now mends allies
only. Boss HP 46→26, damage 10→8, slam every 4th turn for 5; mage HP
13→15, archer 15→16, knight 26→30; Fireball 5→6, Mend 10→12. The bot
plays near-optimally (focus fire, healer-first, formation, abilities),
so a human first-timer will find maps 1–2 challenging and the boss a
real fight with retries allowed (R restarts the map).

**Browser autopilot** (`?shot=play&auto=1`, headless Chromium, same bot
driving the real page): `winner=player turns=4 screen=victory
wardens=4 horde=0` — the full game plays end-to-end in the browser.

**Hand-in check:** `MAKEFUN_OUTPUT_DIR=out node main.ts` writes
`dossier.json` (660,886 bytes, under the 1.5 MiB cap) with `game/` and 4
screenshots (each under the 256 KiB cap). Kit `check` + bundle + submit
run in the next round (stage 2).
