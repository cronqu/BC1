# BC1
BC1 game few shot

## Coin Chase (working title)

A 2D side-scrolling platform game for the browser, built with Phaser 3.90.0, TypeScript and Vite. The full design is in `coin-chase-game-prompt.md`.

**Status: phase 4 of 7 (Worlds 4 and 5).** You can play from the title screen to the end of World 5: title, save slots, your hero, the intro, the opening race, the waterslides, then the Ice world, the Desert (quicksand and sandstorms), the Normal world (a sunny town and countryside), the Falling world (gliding and scrolling drops) and the Cube world (turning rooms), each with a thief's house and a race against the thief. Every world hides a time travel portal that can swap the order of the worlds for 59 points, and two secret mini games. There are short story scenes with music at the start and end of each level, a camera fly-over of a level before it starts, and sound settings. On a touch screen there is a four-way pad on the left and jump and use buttons on the right. Worlds 6 to 8, Easy mode, reduced motion and the victory scene arrive in later phases.

The flow: Title → Slots → Customize → Intro → opening race → end story → Slides → Ice world story and fly-over → Ice world (reach 100 points) → race story and fly-over → thief race → end story → the same steps in the Desert, Normal, Falling and Cube worlds → "To be continued". The game saves to the chosen slot by itself.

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
| Use (stash, lever, portal) | E | Use button, lit when something is in reach |
| Turn a room (Cube world, at a round arrow switch) | E | Use button |
| Pause | Esc | Pause button |

### Test

```bash
npm test
```

Runs the rules tests (points, lives, slides, portal, world order, mansion, saving) with Vitest. These modules do not import Phaser.

Browser playtests run with Playwright against a dev server that is already running on port 5173 (`npm run dev` in another terminal). Playwright is not a project dependency; install it yourself if it is not already on your machine.

```bash
npm run playtest:all
```

Runs these sixteen in order and stops at the first failure. Screenshots go to `playtest-shots/`.

| Script (`scripts/`) | What it covers |
|---|---|
| `playtest.cjs` (also `npm run playtest`) | Practice yard, engine, controls, touch |
| `playtest-menus.cjs` | Menus, hero, intro, slides, save slots |
| `playtest-touch.cjs` | The touch pad and buttons at four screen sizes |
| `playtest-race.cjs` | The opening race and the Ice thief race |
| `playtest-portal.cjs` | The time travel portal |
| `playtest-secrets.cjs` | The secret mini games |
| `playtest-desertfx.cjs` | Quicksand, sandstorms and moving on to the next world |
| `playtest-fallingfx.cjs` | Gliding and the scrolling drops |
| `playtest-cubefx.cjs` | The turning rooms |
| `playtest-ice.cjs` | The Ice world |
| `playtest-desert.cjs` | The Desert world and its race |
| `playtest-normal.cjs` | The Normal world and its race |
| `playtest-falling.cjs` | The Falling world and its race |
| `playtest-cube.cjs` | The Cube world and its race |
| `playtest-story.cjs` | Story scenes, the fly-over, skipping, sound and its settings |
| `playtest-full.cjs` | The whole loop with real keys, saving and resuming, losing, and a touch pass |

Development shortcuts (dev server only, not in builds): `?level=practice`, `?level=openingRace`, `?level=world:ice&score=64&lives=3`, `?level=race:ice`, `?scene=Slides` (also `Intro`, `Customize`, `ComingSoon`), `?scene=Story&story=world:ice:start`. Add `&peek=1` to a `?level=` shortcut to see its fly-over. Games started this way are not saved.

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
| Names (title, town, thief, racers, helpers, worlds) | `src/names.ts` |
| Level layouts (`ice.ts`, `openingRace.ts`, `iceRace.ts`) | `src/levels/` |
| Art style (colours, outlines, world palettes) | `src/game/art/style.ts` |
| Which screen comes next | `src/game/flow.ts` |
| Story scenes (one entry per story: `world:<id>:start`, `race:<id>:start`, `world:<id>:end`) | `src/game/story/data.ts` |
| Music (one entry per track) and which level plays which | `src/game/audio/tracks.ts`, `levelMusic.ts` |
| Fly-over stops and captions (the `peek` list of a level) | `src/levels/` |
| Rules (points, lives, world order, portal, saving), no Phaser | `src/rules/` |
| Game scenes, input and player movement | `src/game/` |
