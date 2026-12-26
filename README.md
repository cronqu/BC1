# BC1
BC1 game few shot

## Coin Chase (working title)

A 2D side-scrolling platform game for the browser, built with Phaser 3.90.0, TypeScript and Vite. The full design is in `coin-chase-game-prompt.md`.

**Status: phase 6 of 7 (World 8, the Mansion, and the victory scene), including a round of feedback changes.** The game plays from the title screen to the victory scene: title, save slots, your hero, the intro, the opening race, the waterslides, then the Ice world, the Desert (quicksand and sandstorms), the Normal world (a sunny town and countryside), the Falling world (gliding and scrolling drops), the Cube world (turning rooms), the Ladder world (a town built upward, with moving ladders), the Scary world (a cosy night walk with lanterns and shy ghosts) and the Mansion (five floors reached by elevator), each with a thief's house and a race against the thief. Worlds 1 to 7 each hide a time travel portal that can swap the order of the worlds for 59 points (the Mansion's portal is always asleep), and every world has two secret mini games, each of which gives a power-up for that world. Play is gentle for young players: a helper bump costs coins rather than a life, and long falls in the race towers and the tall parts of Worlds 6 and 7 are caught. The waterslides come in eight different shapes. There are short story scenes with music at the start and end of each level, a camera fly-over of a level before it starts, and sound settings. On a touch screen there is a four-way pad on the left and jump and use buttons on the right. Easy mode and reduced motion settings arrive in the next phase.

The flow: Title → Slots → Customize → Intro → opening race → end story → Slides → Ice world story and fly-over → Ice world (reach 100 points) → race story and fly-over → thief race → end story → the same steps in the Desert, Normal, Falling, Cube, Ladder and Scary worlds → Mansion story and fly-over → the Mansion (all five floors and 100 points) → roof race → ending story → victory scene → title. The game saves to the chosen slot by itself.

### Bumps and lives

- Touching a helper, or a solid ghost, drops 10 coins (10 points) and costs no life. The score never goes below 0. The hero hops back, blinks and is safe for about 2 seconds.
- Pits, hazards, traps and losing a thief race still cost a life.

### Safe climbs

In the race towers (the opening race and the eight thief races):

- After a long fall (about one and a half storeys below the highest safe ledge reached), a warm winged bubble floats the hero back to that ledge. It costs no life and no points. The other climbers keep going while it floats.
- Low rails stand on the outer edges of each tower.

The same rescue works in the tall parts of the Ladder world (the lift and rolling ladder, the ladder to the thief's deck, and the far towers) and around the old lookout in the Scary world. Rails stand on the exposed ledge ends there.

### Moving ladders and kinder climbing (World 6)

Rungtown rises from the street to the rooftops, and the way up is a ladder.

- Sliding ladders glide sideways or up and down, and rest at each end.
- A rolling ladder wobbles as a warning, rolls up, and comes back. It waits while the hero is on it.
- Easy ladders (also used in the Scary world) forgive: letting go sideways needs a short hold where there is no ledge, and climbing down, catching and hopping between ladders reach further.
- Cats asleep in the windows wake, stretch and settle again. They do nothing else.
- In the Ladder Tower race, the thief keeps to the fixed ladders. The sliding and rolling ladders are short cuts for the hero.

### The dark, lanterns and ghosts (World 7)

Glimmer Hollow is dim, never black, and the score bar is never dimmed.

- A circle of light follows the hero. Coins glow, and the stash, doors, portals, spikes and both sides of every gap stay lit.
- Walking past an unlit lantern lights it.
- Ghosts drift a short way, fade out, then shimmer and giggle before turning solid. Only a solid ghost can bump. A ghost in a lit lantern's light stays faded.
- A bump costs coins. The pits and the puff trap can cost a life.
- The crooked tower race is lighter than the walk and has no ghosts.

### The Mansion (World 8)

Thousandstep Manor is an entrance hall, five floors and a race up the outside wall to the roof.

- **The elevator.** Stand at its doors and press Use. A number pad opens and the game waits (no play time counts). Type any floor from 1 to 1000 with the pad or the number keys, then Go or Enter.
- **Floors.** A new number gives the next floor in an order shuffled for each game. A number used before goes back to that floor, where coins already taken stay taken. The pad lists the known floors as buttons, and "Hall" goes back to the entrance hall. After all five, only the known numbers work.

| Floor | Its idea |
|---|---|
| Clock tower | Pendulums over shallow gear pits, and a gear ferry over a real gap |
| Attic | Ladders up to lofts with cracking boards |
| Basement | Dim light and lanterns, wobbly planks and a raft over a drain |
| Kitchen | A just-mopped floor, layer cakes and crumbling biscuits |
| Ballroom | Swings hung high like chandeliers, and a rope to the gallery |

- **The thief** waits on each new floor, shouts when the hero comes close and rides away. That floor then counts as chased. An arrow points to the thief, then to the elevator, and keeps off the signs.
- **The house** and the 50 coin stash are on the third floor visited, among giant potted trees.
- **The roof race** starts from the elevator once all five floors are chased and the score is at least 100. Losing it costs a life and 10 points and starts it again.
- A game over sends the hero back to the entrance hall with the floors forgotten.
- A small surprise waits in the entrance hall.

### The ending

After the roof race and its ending story, the victory scene brings the coins back to the town. Each townsperson gets theirs, with the thief helping, and three final stats follow: time played, coins collected and lives lost. Then the credits and two buttons, "Play again" and "Back to title". Both go to the title. The save slot is kept and shows "All worlds finished"; "Continue" on it plays the ending again. A key or tap moves on one step.

### Power-ups from secrets

Winning a secret gives a power-up for the rest of that world, its thief race included. Completing the world or a game over clears it, and it is kept in the saved game.

| World | Secret | Power-up | What it does |
|---|---|---|---|
| Ice | Coin snowfall | Grip boots | Ice no longer slips |
| Ice | Snow chimes | Bubble shield | The next bump or hit costs nothing, then the bubble pops |
| Desert | Caravan stars | Sand shoes | The hero sinks in quicksand at half speed |
| Desert | Camel bells | Storm goggles | The sandstorm wind does not push the hero |
| Normal | Cow bells | Spring shoes | Jumps are about 15% higher |
| Normal | Meadow dash | Coin magnet | Coins within about 110 px fly to the hero |
| Falling | Feather dash | Big leaf | Glides are about a third slower |
| Falling | Wind chimes | Cloud boots | Crumbling pieces take twice as long to break |
| Cube | Block shower | Coin magnet | Coins within about 110 px fly to the hero |
| Cube | Toy chimes | Bubble shield | The next bump or hit costs nothing, then the bubble pops |
| Ladder | Balcony dash | Quick gloves | The hero climbs ladders and ropes about 40% faster |
| Ladder | Roof bells | Spring shoes | Jumps are about 15% higher |
| Scary | Moonbeam path | Big lantern | The hero's circle of light is half as wide again |
| Scary | Owl bells | Bubble shield | The next bump or hit costs nothing, then the bubble pops |
| Mansion | Sugar trail (kitchen) | Cloud boots | Crumbling pieces take twice as long to break |
| Mansion | Servant bells (ballroom) | Quick gloves | The hero climbs ladders and ropes about 40% faster |

### Waterslides

The eight slides have their own shapes: straight chute, spiral, wave, loop, zigzag, steep drop, humps and tunnel. A shape belongs to the slide's place in the row, so it gives no hint of the points inside.

### Kinder numbers

| What | Before | Now |
|---|---|---|
| Thief base speed (px per second) | 114 | 103 |
| Helper speed (px per second) | 60 | 51 |
| Crumbling piece, first step to breaking | 750 ms | 975 ms |
| Trap warning | 900 ms | 1170 ms |
| Sandstorm warning | as set for each storm | 30% longer |

### Story scenes and the fly-over

Every story can be skipped with the Skip button, or with any key or tap after a second. Stories are drawn and animated in code; there are no video files.

- A world's story and fly-over play on the first visit only. A reload inside the world goes straight back to it.
- The race story and fly-over play when the thief calls the race, not after a lost race or a reload.
- End stories follow a win (and the opening race either way). One Skip ends a whole intro, fly-over included.
- Nothing in the game moves on during a story or a fly-over: no points, lives or play time change.

### Sound

Music and effects are made with the Web Audio API and start after the first tap or key press. Music volume, effects volume and mute are under "Sound" on the title screen and along the bottom of the pause menu. They are stored apart from the save slots, under `coin-chase-settings`.

### Run

```bash
npm install
```

```bash
npm run dev
```

Open the address Vite prints (usually http://localhost:5173). To try it on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the "Network" address in landscape.

### Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | Arrow keys or A/D | Left and right on the pad |
| Jump | Space | Jump button |
| Glide (Falling world) | Hold Space while falling | Hold the jump button while falling |
| Climb | Up/Down or W/S | Up and down on the pad |
| Use (stash, lever, portal, elevator) | E | Use button, lit when something is in reach |
| Elevator number pad | Number keys, Backspace, Enter, Esc | The keys on the pad |
| Turn a room (Cube world, at a round arrow switch) | E | Use button |
| Pause | Esc | Pause button |

### Test

```bash
npm test
```

Runs the rules tests (points, lives, slides, portal, world order, mansion, saving, bumps, power-ups), the level data checks, the victory scene's steps and stats, and the pure parts of the level mechanics (turning rooms, scrolling drops, safe climbs, moving ladders, the dark and ghosts, the elevator and the arrow) with Vitest. These modules do not import Phaser.

Browser playtests run with Playwright against a dev server that is already running on port 5173 (`npm run dev` in another terminal). Playwright is not a project dependency; install it yourself if it is not already on your machine.

```bash
npm run playtest:all
```

Runs these twenty-six in order and stops at the first failure. Screenshots go to `playtest-shots/`.

| Script (`scripts/`) | What it covers |
|---|---|
| `playtest.cjs` (also `npm run playtest`) | Practice yard, engine, controls, touch |
| `playtest-menus.cjs` | Menus, hero, intro, slides, save slots |
| `playtest-slides.cjs` | The eight waterslide shapes: picking, riding and the reveal |
| `playtest-touch.cjs` | The touch pad and buttons at four screen sizes |
| `playtest-race.cjs` | The opening race and the Ice thief race |
| `playtest-climb.cjs` | Safe climbs (rails and the rescue) and bumps that cost coins |
| `playtest-portal.cjs` | The time travel portal |
| `playtest-secrets.cjs` | The secret mini games |
| `playtest-powerups.cjs` | The power-ups from secrets |
| `playtest-desertfx.cjs` | Quicksand, sandstorms and moving on to the next world |
| `playtest-fallingfx.cjs` | Gliding and the scrolling drops |
| `playtest-cubefx.cjs` | The turning rooms |
| `playtest-ladderfx.cjs` | Easy, sliding and rolling ladders, a tall climb and the quick gloves |
| `playtest-scaryfx.cjs` | The dark, lanterns and ghosts |
| `playtest-mansionfx.cjs` | The elevator, the number pad, the thief's escape, the arrow and the race gate, on small test floors |
| `playtest-ice.cjs` | The Ice world |
| `playtest-desert.cjs` | The Desert world and its race |
| `playtest-normal.cjs` | The Normal world and its race |
| `playtest-falling.cjs` | The Falling world and its race |
| `playtest-cube.cjs` | The Cube world and its race |
| `playtest-ladder.cjs` | The Ladder world and its race |
| `playtest-scary.cjs` | The Scary world and its race |
| `playtest-mansion.cjs` | The Mansion: hall, five floors, secrets, race and ending |
| `playtest-story.cjs` | Story scenes, the fly-over, skipping, sound and its settings |
| `playtest-victory.cjs` | The victory scene, the final stats and finished save slots |
| `playtest-full.cjs` | The whole loop, from the title through the Mansion to the victory scene and back: real keys into the Desert, shortcuts after that; saving and resuming, losing, and a touch pass |

Development shortcuts (dev server only, not in builds): `?level=practice`, `?level=openingRace`, `?level=world:ice&score=64&lives=3`, `?level=race:ice`, `?level=floor:attic&floor=42&chased=2` (a Mansion floor, with two others already chased), `?scene=Slides` (also `Intro`, `Customize`, `ComingSoon`, `VictoryScene`), `?scene=Story&story=world:ice:start`. Add `&peek=1` to a `?level=` shortcut to see its fly-over. Games started this way are not saved.

### Build and host

```bash
npm run build
```

The static site lands in `dist/`. Upload that folder to any simple web host; it needs no server code and makes no network calls while playing.

```bash
npm run build:single
```

Packs the build into one file, `dist/coin-chase.html`, that opens straight from disk in a browser. Useful for sending a test build to someone.

### Where to change things

| What | File |
|---|---|
| Every tunable number (points, lives, speeds, timers, costs) | `src/config.ts` |
| Moving and easy ladders, the dark, ghosts | the `ladders`, `dark` and `ghosts` blocks of `src/config.ts` |
| Quick gloves speed, big lantern size | `quickClimbSpeed` and `bigLanternLight` in the `powerUps` block |
| Scenery amounts for Worlds 6 and 7 | the `newWorlds` block of `src/config.ts` |
| Floor numbers, floor styles, which floor has the stash | the `mansion` block of `src/config.ts` |
| Elevator, thief escape, number pad keys, arrow | the `manor` block of `src/config.ts` |
| Victory scene timing | the `victory` block of `src/config.ts` |
| Victory scene steps and words | `src/game/story/victory.ts` |
| Names (title, town, thief, racers, helpers, worlds) | `src/names.ts` |
| Level layouts (`ice.ts`, `openingRace.ts`, `iceRace.ts`, `mansion.ts`, `mansionRace.ts`) | `src/levels/` |
| Art style (colours, outlines, world palettes) | `src/game/art/style.ts` |
| Which screen comes next | `src/game/flow.ts` |
| Story scenes (one entry per story: `world:<id>:start`, `race:<id>:start`, `world:<id>:end`) | `src/game/story/data.ts` |
| Music (one entry per track) and which level plays which | `src/game/audio/tracks.ts`, `levelMusic.ts` |
| Fly-over stops and captions (the `peek` list of a level) | `src/levels/` |
| Rules (points, lives, world order, portal, saving), no Phaser | `src/rules/` |
| Game scenes, input and player movement | `src/game/` |

### Level data for Worlds 6 and 7

Fields of a level (see `src/levels/types.ts`; `validate.ts` checks them):

| Field | What it holds |
|---|---|
| `slidingLadders` | A ladder with an `id` and a far place (`toX`, `toTopY`), with optional travel, rest and starting times. Each stop needs a still ledge. |
| `retractingLadders` | A ladder that rolls up on a timer: optional `outMs`, `warnMs`, `awayMs`, `phaseMs` and `whenOccupied` (`wait` or `drop`) |
| `easyLadders` | `true` turns on the forgiving ladders |
| `dark` | `darkness`, fixed `lights`, and `lanterns` (`id`, `x`, `y`, optional `radius` and `lit`) |
| `ghosts` | `id`, `x`, `y`, optional far end (`toX`, `toY`), times solid and faded, and a look (`variant`) |

### Level data for World 8

| Field | What it holds |
|---|---|
| `mansion` | `elevators`, and on a floor its style (`floor`), the `thief` (`x`, `y`, optional `noticePx`) and the `setPiece` (house, stash, forest, decor) used when it is the third floor visited. The hall has elevators only. |
| `race.win` | Optional `title` and `subtitle` for the winner's banner (used by the roof race) |

A floor's ids are `floor:<style>`; the hall is `world:mansion`. The thief runs straight to the nearest elevator, so keep that path clear.

### Known gaps

- The Mansion and the victory scene have only been played by the playtest bots so far.
- In the usual world order, the time travel portals in Worlds 6 and 7 stay asleep: only the Mansion, which never moves, follows the next world.
- Easy mode and reduced motion have no settings yet. They are the next phase.
- "Time played" counts time in levels only (not menus, stories, the waterslides, pauses or the number pad), and each level left can drop up to a second.
- The playtests emulate touch screens. They do not run on real phones or tablets.
