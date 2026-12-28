# Build guide

## Contents
1. Choosing the setup
2. One-file games
3. Project games
4. Movement and touch
5. Saving and sound
6. Phases for large games
7. Playtest scripts that hold up

## 1. Choosing the setup

| Game | Use |
|---|---|
| Matching, quiz, memory, drawing | HTML and CSS elements in one file |
| Catching, dodging, simple maze, one-level platformer | Canvas in one file |
| Several levels with physics | Phaser 3 (version pinned), TypeScript, Vite |

One file is best for families: it can be emailed or opened from a folder with no install. It opens this way on computers, and on Android in Chrome. **On iPhone and iPad, tapping an HTML file usually shows a preview where the game does not run**, so it needs a web address. Ask which phone, or cover both in the hand-over, and offer to host it if you have a way. Publish only when they say yes. If a project game also needs that, add a step that builds everything into a single HTML file.

3D costs much more to build and is harder for small children to steer. Suggest 2D unless 3D is the point.

## 2. One-file games

Order the script: `CONFIG` (every tunable number and name), state, rules, input, drawing, sound, loop.

- Use time-based movement and cap the time step (about 1/30 s), or the hero falls through the floor after the tab was in the background.
- Scale the canvas for sharp screens with `devicePixelRatio`, and keep game coordinates fixed.
- Pause when the tab is hidden, and clear held keys on `blur`, or the hero keeps running.
- Call `preventDefault` for arrow keys and space so the page does not scroll.
- Set the viewport tag, `touch-action: none` on the play area, and no text selection.

## 3. Project games

- Keep rules (points, lives, order, saves) in modules that do not import the engine, so they can be tested in milliseconds.
- Put levels in data files. New levels then need no new code, and a test can check every level: enough coins, every platform reachable, no reward before its time.
- Bake backgrounds that do not move into one picture. Redrawing them every frame is the usual cause of a slow phone.
- Split by concern: one file for each world effect. A single level file that knows about every world becomes hard to change.

## 4. Movement and touch

- Jump forgiveness: about 0.1 s after a ledge, about 0.12 s before landing. Shorter press, shorter jump.
- Keep one input state that keyboard and touch both write to. Game code never asks which one was used.
- Pad on the left, action buttons on the right. Support two touches at once: running and jumping needs both thumbs.
- Show touch controls only on touch devices. If the game needs landscape, show a simple "turn sideways" picture.
- Moving platforms and swings: when the player steps from one onto solid ground, let go of the platform at once. Otherwise it drags them through the floor.
- If gravity or the room turns, keep controls relative to the screen.

## 5. Saving and sound

- Save to `localStorage` inside `try/catch`, with a version number. Bad or missing data means a fresh start and a friendly note, never a crash.
- Save after key moments and when the page is hidden. Remember rewards already taken, or a reload lets them be earned twice.
- Tell the person that progress stays on that device and browser.
- Make sound with Web Audio after the first tap. Short, soft tones; keep the volume low by default. Store mute.

## 6. Phases for large games

1. Movement, controls, points, on a test level. **Stop and let someone try it**
2. One complete loop: title, one world, win, ending, saving
3. More worlds, one or two at a time
4. Ending
5. Sound, easy mode, reduced motion, balance, full playtest

Every phase ends playable, tested and committed. Ask for feedback from real play after phase 2, not only at the end: softening rules is easy with one world and slow with six. Build easy mode and reduced motion early if they were asked for; late in a project they touch everything.

## 7. Playtest scripts that hold up

`scripts/smoke-test.cjs` covers loading and layout. For game-specific scripts:

- Expose a small read-only view of the state in development, such as `window.__game = { get state() {...} }`. Scripts read it to know what happened and use real input to act.
- **Wait for a result, not a time.** Hold a key until the hero has moved, not for 100 ms. Short taps can fall between two frames and go unseen, which looks like a bug in the game.
- Allow a tolerance on positions (about 20 px) that matches the helper doing the walking.
- Test the setback path as well as the win.
- Add a way to jump to any level while developing, and leave it out of the finished build.
