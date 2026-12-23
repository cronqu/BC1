# BC1
BC1 game few shot

## Coin Chase (working title)

A 2D side-scrolling platform game for the browser, built with Phaser 3.90.0, TypeScript and Vite. The full design is in `coin-chase-game-prompt.md`.

**Status: phase 1 of 7 (core).** A practice level tests movement, keyboard and touch controls, coins, lives and the score display. The title screen, worlds, thief, portal, saving and sound arrive in later phases.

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

```bash
npm run playtest
```

Runs a Playwright browser playtest against a dev server that is already running on port 5173. It presses real keys, uses touch at phone size, checks for console errors and saves screenshots to `playtest-shots/`. Playwright is not a project dependency; install it yourself if it is not already on your machine.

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
| Level layouts | `src/levels/` |
| Rules (points, lives, world order, portal, saving), no Phaser | `src/rules/` |
| Game scenes, input and player movement | `src/game/` |
