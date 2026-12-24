# BC1
BC1 game few shot

## Coin Chase (working title)

A 2D side-scrolling platform game for the browser, built with Phaser 3.90.0, TypeScript and Vite. The full design is in `coin-chase-game-prompt.md`.

**Status: phase 2 of 7 (first full loop).** You can play from the title screen to the end of World 1 (Ice): title, save slots, your hero, the intro, the opening race, the waterslides, the Ice world, the thief's house and the race against the thief. The other worlds, the portal, sound, settings and the victory scene arrive in later phases.

The flow: Title → Slots → Customize → Intro → opening race → Slides → Ice world (reach 100 points) → thief race → "To be continued". The game saves to the chosen slot by itself.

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
| Move | Arrow keys or A/D | Left and right buttons |
| Jump | Space | Jump button |
| Climb | Up/Down or W/S | Up and down buttons near ladders |
| Interact | E | Action button when something is in reach |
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

Runs these five in order and stops at the first failure. Screenshots go to `playtest-shots/`.

| Script (`scripts/`) | What it covers |
|---|---|
| `playtest.cjs` (also `npm run playtest`) | Practice yard, engine, controls, touch |
| `playtest-menus.cjs` | Menus, hero, intro, slides, save slots |
| `playtest-race.cjs` | Both races |
| `playtest-ice.cjs` | The Ice world |
| `playtest-full.cjs` | The whole loop with real keys, saving and resuming, losing, and a touch pass |

Development shortcuts (dev server only, not in builds): `?level=practice`, `?level=openingRace`, `?level=world:ice&score=64&lives=3`, `?level=race:ice`, `?scene=Slides` (also `Intro`, `Customize`, `ComingSoon`). Games started this way are not saved.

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
| Rules (points, lives, world order, portal, saving), no Phaser | `src/rules/` |
| Game scenes, input and player movement | `src/game/` |
