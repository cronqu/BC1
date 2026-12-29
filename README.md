# BC1
BC1 game few shot

## Coin Chase (working title)

A 2D side-scrolling platform game for the browser, built with Phaser 3.90.0, TypeScript and Vite. The full design is in `coin-chase-game-prompt.md`.

**Status: phase 7 of 7 (polish and the playtest record).** All eight worlds are built, with the later rounds of changes: Maya mode, random hiding places, the treat shop and the flight, side-panel touch controls, four-floor thief races, the get-ready break, the grown-up check and the settings panel. What is still open is listed under "Done means" and "Known limits" below. The game plays from the title screen to the victory scene: title, save slots, your hero, the intro, the opening race, the waterslides, then the Ice world, the Desert (quicksand and sandstorms), the Normal world (a sunny town and countryside), the Falling world (gliding and scrolling drops), the Cube world (turning rooms), the Ladder world (a town built upward, with moving ladders), the Scary world (a cosy night walk with lanterns and shy ghosts) and the Mansion (five floors reached by elevator), each with a thief's house and a race against the thief. Worlds 1 to 7 each hide a time travel portal that can swap the order of the worlds for 59 points (the Mansion's portal is always asleep), and every portal sells treats for Maya, and every world has two secret mini games, each of which gives a power-up for that world. Play is gentle for young players: a helper bump costs coins rather than a life, and long falls in the race towers and the tall parts of Worlds 6 and 7 are caught. The waterslides come in eight different shapes. There are short story scenes with music at the start and end of each level, a camera fly-over of a level before it starts, and sound settings. On a touch screen there is a four-way pad on the left and jump and use buttons on the right, on side panels beside the picture where the screen is wide enough. A settings panel holds the sound volumes, reduced motion and Easy mode.

The flow: Title → Slots → Customize → Intro → opening race → end story → Slides → Ice world story and fly-over → Ice world (reach 100 points, and Maya) → race story and fly-over → thief race → end story → the same steps in the Desert, Normal, Falling, Cube, Ladder and Scary worlds → Mansion story and fly-over → the Mansion (all five floors and 100 points) → roof race → ending story → victory scene → title. The game saves to the chosen slot by itself (save format version 6; older saves are upgraded when loaded).

### Get ready for the race, and Maya's tennis ball

When a world is completed and its thief race is about to start, the hero asks the player to get ready first. This break comes before the race story, once for each of the eight worlds. It does not come before the opening race, in the practice yard or when a lost race is run again, and it cannot be skipped. Until it is finished it stays owed: a reload, or Quit and Continue, comes back to it.

- **Four choices:** Move, Water, Bathroom or Fresh air, with keys, mouse or touch. The hero leads each one.
- **Move** is four moves, one each for eyes, neck and shoulders, hands, and the whole body. They are different each time: never one from the session before, and all of a group are used before any comes back.
- **Water, Bathroom and Fresh air** start with one whole-body move, then pictures, then "See you soon!" for a set time before "I'm back!" appears.
- Every session opens with "Go slowly. Stop if it hurts or you feel dizzy."
- **Hands off.** The session's clock runs only while the game is left alone. A touch, click, mouse movement, wheel or key stops it, and it starts again after 1.5 seconds of quiet. The game cannot see what is done in another window or app, or on another device.
- **The grown-up's question** ends the break: "Did the player take the break?" "Yes" is held for 2 seconds; "Not yet" goes back to the four choices with new moves. The Settings panel can switch the question off ("Grown-up check", on by default): it is held for 2 seconds to change, and with it off the ball comes straight after "Done" or "I'm back!".
- **The tennis ball.** Finishing gives one ball, shown in the HUD. It is used by the next Maya ride in a later world, where Maya's jumps are three times as high for as long as the ride lasts, dog treats included. A ride with cheese wings takes it too: the high jumps come during the ride, before the flight. The flight itself uses none, and a world finished by flying has no break and gives no ball. At most one is held. The ball given after the Mansion has no next world to be used in.

The moves and their words are in `src/data/breakMoves.ts`, their poses in `src/game/art/breakPoses.ts`, the times and switches in the `breaks` and `companion.ball` blocks of `src/config.ts`, and the rules in `src/rules/breaks.ts` and `src/rules/handsOff.ts`.

### Bumps and lives

- Touching a helper, or a solid ghost, drops 10 coins (10 points) and costs no life. The score never goes below 0. The hero hops back, blinks and is safe for about 2 seconds.
- Pits, hazards, traps and losing a thief race still cost a life.

### Maya mode

Maya, a shiba inu, is hiding somewhere in each of the first seven worlds, and on one floor of the Mansion.

- **Somewhere new each time.** Each of those worlds has four hiding places and the Mansion's attic has three. A visit picks one at random, never the one used on the last visit to that world. All the places have their cover, as scenery, and only the one she is behind barks. The visit keeps its place through a reload. One place in each world is the old one, up a short ledge past the thief's house; the others are earlier on the route, and most of them are on the walking line, where simply walking into the right cover finds her. The places are in the level files (`companion` and `companionElsewhere`).
- **Find her by ear.** She is out of sight behind something, and she barks every few seconds. The bark is louder the nearer the hero is and comes from her side. Each bark also shakes her hiding place and floats a little "Woof!" above it, so the hunt works with the sound off. Nothing points to her from off screen.
- **Walk into her hiding place** and she jumps out with the hero on her back.
- **The ride lasts 20 seconds** of play (5 more for each dog treat). It holds in the pause menu, the number pad, a turning room, a rescue and the thief's house, and the last 5 seconds are marked.
- **While riding, nothing hurts.** Helpers and ghosts that are touched pop into 10 coins each, traps cost nothing, sand and wind have no pull, and after a fall into a gap Maya carries the hero back.
- **The thief waits for the ride.** Reaching 100 points during a ride does not call the race until the ride is over. In the Mansion, taking the elevator carries the ride to the next floor, and choosing the roof race ends it.
- **The thief also waits for Maya.** In Worlds 1 to 7 the 100 point alert does not sound until she has been reached: found and ridden, or walked past. The points keep counting, so the score can read more than 100 for a while, and one short hint says she is up ahead. Walking on always ends the wait.
- **Once in each visit.** A new world or a game over hides her again, somewhere else. A reload keeps the ride and the time left, and the thief's wait.

Coins are placed so that she usually comes first. In each of those worlds, a player who starts with no points holds 89 at most on reaching any of her hiding places, counting every coin on the way, both secrets and the 50 coin stash. Her earlier places come after only a few coins (under 40 counting both secrets). The other coins lie after her. Points carried over from the last world can still take the score past 100 sooner; the alert waits all the same.

"Walked past" means more than 260 px beyond this visit's hiding place along the route. In Tumblesky Cliffs (which drops) and Rungtown (which climbs) the hero must also be no further than 260 px behind her height, so a place further right on an earlier storey does not count.

The Mansion has no 100 point alert: the roof race is chosen in the elevator, and only once all five floors are chased, the attic included. The attic's thief stands beyond all of her places there, so chasing them means walking past her. The same hint ("Maya is hiding in the attic") shows if the score reaches 100 first.

The switch and the numbers are `alertWaitsForMaya`, `passPx`, `passSlackPx` and `waitHint` in the `companion` block of `src/config.ts`, and `beforeCompanionMax` in the `points` block. The rules are in `src/rules/companion.ts`.

### Treats for Maya

The time travel portal also has a small shop. Coins are the score, so buying spends points, and nothing is sold during a thief race. A portal that cannot swap (already used, asleep, or with the thief's call waiting for Maya) opens straight at the shop.

- **Dog treat, 20 coins.** Maya mode lasts 5 seconds longer for each. Treats are held, at most 4, until a ride starts, in this world or a later one, and are all eaten then. Bought during a ride, a treat adds its 5 seconds at once.
- **Wheel of cheese, 100 coins.** At the next ride (or at once, during one) Maya grows wings. The ride runs its normal time, and then she flies the hero to the next world: this world counts as finished, with no thief race and no race stories, and the score at take-off goes along whole. A short flight scene shows it, and can be skipped.
- **A cheese is never wasted.** One is held at most. It is not sold once Maya has been used in this visit, or in the Mansion, where there is no next world. A cheese still held when a world ends the usual way stays held; on reaching the Mansion it turns back into 100 coins.
- Held treats and cheese are shown beside the score and in the pause menu. They are saved, and a game over puts back what was held on entering the world.

A cheese costs as much as the thief's call, and a world's coins before Maya are fewer than 100. To buy one, a player needs coins carried over from the last world, or has to collect them while the call is waiting for Maya, or during a ride.

The prices and limits are `treat`, `maxTreats` and `cheese` in the `companion` block of `src/config.ts`, with the flight's timings in `flight`. The rules are in `src/rules/shop.ts` and `src/rules/worldOrder.ts`.

### "cinnamon" things to spot

Each of the first seven worlds hides two small things that read "cinnamon", with a tiny cinnamon bun. The Mansion has one in the ballroom and one in the kitchen. They are there to be noticed; nothing is scored.

### Seeing what is what

Pictures have three depths. Only the play layer is at full strength; the backdrop is faded, with a thin veil in front of it, and so are plants and things that are only for show. Everything the hero can stand on has the same light lip and a shadow below; floors that crack have the lip in pieces. Things to use have a white rim, harmful things a warm red one. The amounts are in the `clarity` block of `src/config.ts`. `scripts/clarity-measure.cjs` measures how well each ledge shows (3 to 1 is the aim) and `scripts/clarity-shots.cjs` takes pictures of every level.

### Action bubbles

Next to something that can be used, a bubble says what to do, in words for keys ("Press E to pull the lever") or for touch ("Tap the hand button to pull the lever").

### The thief race towers: four floors each

Each of the eight thief races goes from the street up four floors, the fourth landing on the roof, where the flag is. Each floor asks for a different kind of move, and each tower leans on what is special about its world:

| Tower | Floor 1 | Floor 2 | Floor 3 | Floor 4 |
|---|---|---|---|---|
| Ice | Icy street and a pit | Icicles and snow steps | Ice sled ride | Breaking ice bridge |
| Desert | Quicksand hop | Sandstorm and rocks | Flying rug | Old planks and stone steps |
| Normal (clock tower) | Crate stairs | Bell swing | Window hoist | Old boards, then a jump |
| Falling (wind tower) | Rising cloud lift | Glide | Breaking cloud pieces | Swinging cloud |
| Cube (block tower) | A turning room | Cubes and block stairs | Toy ferry | Loose cubes |
| Ladder | Ladder | Rolling ladder | Cracking planks | Sliding ladder |
| Scary (crooked tower) | Mossy rocks | Floating raft | Rotten floorboards | A lantern and a sleepy ghost |
| Mansion (manor wall) | House lift | Chimney pots | Window box swing | Window cleaner's cradle |

No floor has a drop of more than one floor below it, and rails stand on the outer edges. The one turning room is the first and gentlest room of the Cube world, and the one ghost stays faded once its lantern is lit. The opening race is not a thief race and is unchanged.

### Real jumps and race timing

The thief and the opening race rivals jump on the hero's own jump arc and run no faster than the hero. In the Falling race, the thief crosses the glide gap on a cloud of its own, and in the Cube race a lift of its own takes it past the turning room. Each course sets how fast its thief may go (`thiefPace`). Times in seconds, for a playtest bot that makes no mistakes and for the fastest the opponent can be (the thief of the last place in the world order, where a time portal can put any world; in the opening race, the quickest rival). Jumps are the same in Easy mode; only the running speed is lower.

| Race | Bot | Opponent | Opponent, Easy mode |
|---|---|---|---|
| Opening | 70 | 107 | 128 |
| Ice | 39 | 68 | 79 |
| Desert | 40 | 67 | 78 |
| Normal | 37 | 61 | 73 |
| Falling | 34 | 61 | 74 |
| Cube | 37 | 61 | 69 |
| Ladder | 28 | 46 | 56 |
| Scary | 33 to 40 | 64 | 78 |
| Mansion | 34 to 39 | 61 | 68 |

The bot has not been timed in Easy mode on the four-floor towers.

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
- The crooked tower race is lighter than the walk and has one sleepy ghost, on the top floor, which the lantern there holds off.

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

Music and effects are made with the Web Audio API and start after the first tap or key press. Music and effects have their own volumes, and there is a mute. All three are in the settings panel. Each world has its own tune; the opening race and the practice yard use the town tune, and every thief race uses the race tune.

### Settings

"Settings" on the title screen and in the pause menu opens one panel, worked by keys or touch. The game stays paused behind it. It holds music volume, effects volume, mute, reduced motion, Easy mode and the grown-up check. Each change applies at once, except that the grown-up check is held for 2 seconds to change. The panel cannot be opened during a break.

The settings are kept for the device (under `coin-chase-settings`) and also in each saved game. Opening a saved game brings its settings back, except for anything changed on the title screen just before.

**Reduced motion** is on by default when the device asks for it (`prefers-reduced-motion`); once the player chooses, their choice wins. It calms what moves for show. Lengths, words, counts and the clock are the same either way.

| With reduced motion on | |
|---|---|
| Held still or put away | Far scenery and snow, drifting clouds, smoke, motes and glints, flying birds that are only scenery, bobbing, wobbling, swaying and blinking decorations, the title screen's chase, flickering lantern light, the waggle of cracking pieces, quicksand ripples, ghost bobbing |
| Replaced | The fly-over shows still views that fade; the waterslide ride fades from top to pool; cube rooms turn with a quick fade; the safe-climb rescue fades; the flight to the next world is told in still pictures; break moves are shown as still poses; blinking (a protected hero, coins about to fade) becomes a steady see-through |
| Removed | The red and white screen flashes on a lost life or a rescue (the tint and the sound still say it) |
| Gentler | The Falling world scrolls at 0.65 of its speed and the sandstorm dust is thinner |
| Stays as it is | Everything that is part of play: the hero, rivals, thief and helpers walk, run and jump, platforms, ladders, swings and ferries move, and the camera follows the hero. Story actors still walk from place to place. The small ring of dots when a coin, the stash or Maya is picked up, and the collected coin's short rise, still show |

The numbers are `calm` (the fade and see-through amounts), `falling.reducedMotionSpeedFactor`, `desert.storm.calmDust` and `slides.ride.reducedMotionMs` in `src/config.ts`; the switch itself is `src/game/motion.ts`. There is no screen shake in either setting.

**Easy mode** gives 12 lives instead of 8. Turning it on adds 4 lives, once per world attempt; turning it off lowers them to 8 if there are more. A world restarted after the last life starts with 12. It also slows what comes after the player and lengthens every warning. All of these are in `src/config.ts`, and normal mode does not use them:

| What | Setting | Easy mode |
|---|---|---|
| Lives | `lives.easyBonus` | 4 more |
| Thief and opening race rivals | `race.easySpeedMultiplier` | 0.85 of their speed |
| Helpers | `helper.easySpeedMultiplier` | 0.7 of their speed |
| Traps (icicles, snow bursts and the like) | `trap.easyWarnMultiplier` | 1.5 times the warning |
| Crumbling pieces (thin ice, planks, clouds) | `crumble.easyCrackMultiplier` | 1.5 times the time to break |
| Sandstorms | `desert.storm.easyWarnMultiplier` | 1.4 times the warning |
| Quicksand | `desert.quicksand.easySinkMultiplier` | sinking takes 1.5 times as long |
| Rolling ladders | `ladders.easyWarnMultiplier` | 1.5 times the warning |
| Ghosts | `ghosts.easyTellMultiplier` | 1.5 times the warning |
| Falling world's scrolling view | `falling.easySpeedFactor` | 0.8 of its speed |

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

On a touch screen the game picture sits between two plain side panels, like a handheld console: the pad is on the left one, and jump, use and pause are on the right one, so fingers stay off the picture. Older 16:9 phones have narrower panels, and tablets have none, so there the controls overlap the picture by what is missing. The numbers are in `src/config.ts` under `touch` and `touch.panels`, and the layout rule is in `src/rules/panels.ts`.

### Test

```bash
npm test
```

Runs the rules tests (points, lives, slides, portal, world order, mansion, saving, bumps, power-ups, Maya mode, her hiding places, the treat shop and the flight, settings and Easy mode), the racers' jump arcs, the action bubbles, the hidden things and hiding places, the level data checks, the victory scene's steps and stats, and the pure parts of the level mechanics (turning rooms, scrolling drops, safe climbs, moving ladders, the dark and ghosts, the elevator and the arrow) with Vitest. These modules do not import Phaser.

Browser playtests run with Playwright against a dev server that is already running on port 5173 (`npm run dev` in another terminal). Playwright is not a project dependency; install it yourself if it is not already on your machine.

```bash
npm run playtest:all
```

Runs these thirty-two in order and stops at the first failure. It takes several hours. Screenshots go to `playtest-shots/`.

| Script (`scripts/`) | What it covers |
|---|---|
| `playtest.cjs` (also `npm run playtest`) | Practice yard, engine, controls, touch |
| `playtest-menus.cjs` | Menus, hero, intro, slides, save slots |
| `playtest-slides.cjs` | The eight waterslide shapes: picking, riding and the reveal |
| `playtest-touch.cjs` | The touch pad and buttons at four screen sizes, and the side panels |
| `playtest-race.cjs` | The opening race, and all eight thief race towers from street to flag, by keys and by touch |
| `playtest-climb.cjs` | Safe climbs (rails and the rescue) and bumps that cost coins |
| `playtest-portal.cjs` | The time travel portal and its treat shop, on a desktop and two phone sizes |
| `playtest-secrets.cjs` | The secret mini games |
| `playtest-powerups.cjs` | The power-ups from secrets |
| `playtest-prompts.cjs` | The action bubbles, on keys and touch |
| `playtest-desertfx.cjs` | Quicksand, sandstorms and moving on to the next world |
| `playtest-fallingfx.cjs` | Gliding and the scrolling drops |
| `playtest-cubefx.cjs` | The turning rooms |
| `playtest-ladderfx.cjs` | Easy, sliding and rolling ladders, a tall climb and the quick gloves |
| `playtest-scaryfx.cjs` | The dark, lanterns and ghosts |
| `playtest-mansionfx.cjs` | The elevator, the number pad, the thief's escape, the arrow and the race gate, on small test floors |
| `playtest-dogfx.cjs` | Maya mode on small test levels: hiding, barking, the ride, popping, falls, saving |
| `playtest-ice.cjs` | The Ice world |
| `playtest-desert.cjs` | The Desert world and its race |
| `playtest-normal.cjs` | The Normal world and its race |
| `playtest-falling.cjs` | The Falling world and its race |
| `playtest-cube.cjs` | The Cube world and its race |
| `playtest-ladder.cjs` | The Ladder world and its race |
| `playtest-scary.cjs` | The Scary world and its race |
| `playtest-mansion.cjs` | The Mansion: hall, five floors, secrets, race and ending |
| `playtest-companion.cjs` | Maya and the "cinnamon" things in the real worlds: the hunt, the ride, the thief's call, turning rooms, sand, storm and gliding; every hiding place, the dog treat and the cheese's flight |
| `playtest-story.cjs` | Story scenes, the fly-over, skipping, sound and its settings |
| `playtest-victory.cjs` | The victory scene, the final stats and finished save slots |
| `playtest-settings.cjs` (also `npm run playtest:settings`) | The settings panel on keys and touch, saving the settings, Easy mode's lives, reduced motion, and every world and its race with both switched on (about an hour and a half) |
| `playtest-break.cjs` (also `npm run playtest:break`) | The get-ready break and the tennis ball, on keys and touch |
| `playtest-full.cjs` | The whole loop, from the title through the Mansion to the victory scene and back: real keys into the Desert, shortcuts after that; saving and resuming, losing, and a touch pass |
| `playtest-journey.cjs` | One new game from the title to the victory scene with no shortcuts, at 844x390 with touch (about 35 minutes) |

Most scripts use the development shortcuts below to set a scene up. The journey does not:

```bash
node scripts/playtest-journey.cjs http://localhost:5173 phone
node scripts/playtest-journey.cjs http://localhost:5173 desktop
```

It starts a new game on the title screen and plays it through with real taps (or real keys on the desktop, where the Mansion pad buttons that have no key, a known floor and the roof race, are clicked with the mouse): the opening race, the slides, all eight worlds, every break at full length with the grown-up check on, every thief race and the victory scene. It sets no score, lives or save data, pins nothing and teleports nowhere; the hooks that could are replaced with ones that fail the run. It reads the game's state to steer, including where Maya is hiding (a child finds her by ear), and it leaves stories and fly-overs with their Skip button. It prints a line for each world: time, coins, lives lost, break chosen, whether Maya was found, and anywhere it got stuck, with a picture in `playtest-shots/`. It is a bot, so it says nothing about how hard or clear the game is for a child.

Development shortcuts (dev server only, not in builds): `?level=practice`, `?level=openingRace`, `?level=world:ice&score=64&lives=3`, `?level=race:ice`, `?level=floor:attic&floor=42&chased=2` (a Mansion floor, with two others already chased), add `&maya=2` to fix her hiding place (0 is the one up the ledge), add `&ride=1` to a world to start on Maya with the whole ride (`&ride=8` for 8 seconds), `?scene=Slides` (also `Intro`, `Customize`, `ComingSoon`, `VictoryScene`), `?scene=Story&story=world:ice:start`. Add `&peek=1` to a `?level=` shortcut to see its fly-over. Games started this way are not saved.

On the dev server only, the get-ready break can be switched off or shortened for testing: set sessionStorage `coin-chase-dev-break` to `off`, or to a share of its real times such as `0.1` (`src/game/devBreak.ts`).

A score set by a shortcut also ends the thief's wait for Maya, so `score=100` (or `__coinChase.setScore(100)`) calls the race at once. To keep her to be reached first, add `&wait=1`, or call `__coinChase.setScore(100, { keepWait: true })`.

### Build and host

```bash
npm run build
```

The static site lands in `dist/`. Upload that folder to any simple web host; it needs no server code and makes no network calls while playing.

```bash
npm run build:single
```

Packs the build into one file, `dist/coin-chase.html`, that opens straight from disk in a browser. Useful for sending a test build to someone.

#### The offline package

An installable copy that keeps working without a network, made from the single file. The `docs/` folder holds the hosted test build in this form. The last two commands need Playwright (the first draws the icons with it).

```bash
npm run build:single
node scripts/build-offline.cjs dist/coin-chase.html docs
node scripts/playtest-offline.cjs docs
```

The second command writes `index.html`, a service worker, a web manifest and the icons into the folder given, so it replaces what is in `docs/`. Give it another folder to try it without doing that. The third command serves the folder itself, on port 5290, and tests it.

### Choices to confirm

The design prompt marks some defaults as not confirmed by the game's owner. Each is built as written, except where the line says otherwise.

| Assumption in the design prompt | As built | Where to change it |
|---|---|---|
| Phaser 3 (pinned to 3.90.0), TypeScript and Vite | As written | `package.json` |
| 3 computer racers in the opening race | As written | `race.rivals` in `src/config.ts`, names in `src/names.ts`, the course in `src/levels/openingRace.ts` |
| A game over puts the score back to what it was on entering the world | As written | `src/rules/lives.ts` |
| A lost thief race costs a life and 10 points and is run again, with nothing to earn back | As written | `src/rules/race.ts`, `lives.lifeLostPointCost` in `src/config.ts` |
| The Mansion always comes last | As written | `worlds.defaultOrder` in `src/config.ts`, `src/rules/portal.ts` |
| The portal works once per world | As written. `worlds.portalUsesPerWorld` in `src/config.ts` is not read by the code; changing it does nothing | the `used` flag in `src/rules/portal.ts` |
| 3 portal hiding spots per world, one picked on entry and saved | As written | `worlds.portalSpotsPerWorld` in `src/config.ts`, `portalSpots` in each level file |
| Easy mode gives 12 lives | As written | `lives.easyStart` and `lives.easyBonus` in `src/config.ts` (keep them in step) |

Readings the builders chose where a request left room:

| Reading | Where to change it |
|---|---|
| Maya's other hiding places are all at or before the one past the house, and every place keeps its cover as scenery | `companion` and `companionElsewhere` in `src/levels/` |
| The thief's call waits until Maya is reached or walked past by 260 px; the Mansion has no call | `companion.alertWaitsForMaya`, `passPx`, `passSlackPx` |
| Dog treats are held until the next ride, in this world or a later one, and are all eaten then; at most 4 are held | `companion.treat`, `companion.maxTreats`, `src/rules/shop.ts` |
| One cheese is held at most; the ride runs its time, then Maya flies; it is not sold where it would be wasted, and turns back into coins in the Mansion | `companion.cheese`, `flight`, `src/rules/shop.ts` |
| "Four floors" means the street and then four climbs, the fourth landing on the roof; each tower keeps about the coins it had | `src/levels/*Race.ts` |
| The break comes once per completed world, not before the opening race or a lost race run again; a world won again after a game over has a new break | `src/game/flow.ts`, `src/rules/breaks.ts` |
| Break times: safety line 3 s, 13 s a move, water at least 30 s away, bathroom and fresh air 45 s | the `breaks` block of `src/config.ts` |
| The break's clock runs only while the device is left alone, and starts again after 1.5 s of quiet | `breaks.handsOff` |
| The grown-up check is on by default and "Yes" is held for 2 s | `breaks.grownUp` |
| The ball is used by the next Maya ride and makes her jumps 3 times as high; the ball won after the Mansion is not used | `companion.ball` |
| Reduced motion follows the device until the player chooses | `src/rules/settings.ts`, `src/game/motion.ts` |

Other values marked `ASSUMPTION` in `src/config.ts` (the ride's speed, the how-to picture times, one breath's length, how far the mouse may stir) have the note beside them.

### Where to change things

| What | File |
|---|---|
| Every tunable number (points, lives, speeds, timers, costs) | `src/config.ts` |
| Moving and easy ladders, the dark, ghosts | the `ladders`, `dark` and `ghosts` blocks of `src/config.ts` |
| Quick gloves speed, big lantern size | `quickClimbSpeed` and `bigLanternLight` in the `powerUps` block |
| Scenery amounts for Worlds 6 and 7 | the `newWorlds` block of `src/config.ts` |
| Floor numbers, floor styles, which floor has the stash | the `mansion` block of `src/config.ts` |
| Elevator, thief escape, number pad keys, arrow | the `manor` block of `src/config.ts` |
| Maya mode: ride length, coins per pop, barking, holding the thief's call, the wait for Maya | the `companion` block of `src/config.ts` |
| Where Maya hides | `companion` in each level of `src/levels/` |
| Action bubbles: reach and words | the `actionPrompts` block of `src/config.ts`, `src/game/level/actionPromptPlan.ts` |
| Victory scene timing | the `victory` block of `src/config.ts` |
| Victory scene steps and words | `src/game/story/victory.ts` |
| Names (title, town, thief, racers, helpers, worlds) | `src/names.ts` |
| Level layouts (`ice.ts`, `openingRace.ts`, `iceRace.ts`, `mansion.ts`, `mansionRace.ts`) | `src/levels/` |
| Art style (colours, outlines, world palettes) | `src/game/art/style.ts` |
| Easy mode multipliers | the `...easy...` numbers in `src/config.ts` (table under Settings) |
| The settings panel; what is stored and how it loads | `src/game/ui/SettingsPanel.ts`; `src/rules/settings.ts` |
| Which screen comes next | `src/game/flow.ts` |
| Story scenes (one entry per story: `world:<id>:start`, `race:<id>:start`, `world:<id>:end`) | `src/game/story/data.ts` |
| Music (one entry per track) and which level plays which | `src/game/audio/tracks.ts`, `levelMusic.ts` |
| Fly-over stops and captions (the `peek` list of a level) | `src/levels/` |
| Get-ready break moves and words | `src/data/breakMoves.ts` |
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
| `race.cleanSeconds` | Thief races: what a clean run with real keys takes, as measured by `playtest-race.cjs`. A unit test keeps the thief at least 50% slower. |

A floor's ids are `floor:<style>`; the hall is `world:mansion`. The thief runs straight to the nearest elevator, so keep that path clear.

### Done means

The six items of section 14 of the design prompt. A tick means the item was checked in the way the line says, by a machine. No person has judged any of it on a real device.

- [x] **The game can be played from title to victory, with all 8 worlds.** `playtest-journey.cjs`, with no shortcuts: 37 of 37 checks at 844x390 with touch (8 worlds, 8 breaks, 8 thief races, 0 lives lost) and 36 of 36 at 1280x720 with keys.
- [x] **All automated tests pass.** `npm test`: 976 of 976. The 32 other browser scripts in `playtest:all` passed in their last run; `playtest-powerups.cjs` failed 2 of its 70 checks once and passed 70 of 70 when run again alone with nothing changed.
- [x] **Every world passed its browser playtest at both screen sizes, with no console errors.** The eight world scripts (`playtest-ice.cjs` to `playtest-mansion.cjs`: 61, 82, 99, 78, 85, 87, 103 and 113 checks) walk each whole world on the desktop and only part of it by touch; `playtest-journey.cjs` covers the whole of each world at both sizes, and `playtest-settings.cjs` does so with Easy mode and reduced motion on (689 checks).
- [x] **Closing and reopening the browser resumes the game correctly.** `playtest-reopen.cjs`: 45 of 45, at 1280x720 with keys and 844x390 with touch, closing the tab and then the whole browser and opening it again: mid-world, with a get-ready break owed, and with a second slot. A browser that is killed or crashes is not tested.
- [x] **Reduced motion and Easy mode work in every world.** `playtest-settings.cjs`: 689 of 689, every world and every thief race with both switched on, at both sizes.
- [x] **The README explains how to run, test, build and host the game, and where to change names and numbers.** The sections Run, Test, Build and host, Choices to confirm and Where to change things above. Checked by reading, not by a script.

### Known limits

Not checked:

- Not checked on a real phone or tablet. The playtests emulate touch screens.
- Sound is checked by counters, not by ear. The bark and the other new sounds have not been judged.
- No child has played the Mansion, the get-ready break, the shop or the flight. A child has played Worlds 1 to 7 only as they were before the later rounds, so Maya mode, the "cinnamon" things, the action bubbles, the newer racer jumps and timing and the four-floor towers have only been played by bots. Whether each tower floor reads at a glance still needs a child to try it.
- Easy mode and reduced motion have only been played by bots. The Easy mode numbers are first guesses.
- The journey bot reads the game's state to steer, so its times, and its lack of lost lives, say nothing about how hard the game is for a child.

How the game is:

- A child can hold the grown-up check's "Yes" as easily as an adult can. It is a pause to ask, not a lock.
- The hands-off check in the break sees only this window. It cannot see another app, another device or what the player does.
- Easy mode changes nothing about treats, the cheese, the break or the tennis ball.
- In the usual world order, the time travel portals in Worlds 6 and 7 stay asleep: only the Mansion, which never moves, follows the next world.
- "Time played" counts time in levels only (not menus, stories, the waterslides, pauses or the number pad), and each level left can drop up to a second.
- There is no screen shake, with reduced motion on or off.
