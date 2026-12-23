# Build prompt: Coin Chase (working title)

Build a complete 2D side-scrolling platform game that runs in a web browser. The player chases a thief through 8 worlds to win back coins stolen from the townspeople. Build all 8 worlds, following the phases in section 12.

Items marked `[ASSUMPTION]` are defaults the game's owner has not confirmed. Build them as written, and keep them easy to change.

---

## 1. Summary

| Item | Decision |
|---|---|
| Genre | Casual 2D side-scrolling platformer, single player |
| Audience | All ages. No gore, no realistic violence, short and simple text |
| Look | Flat cartoon: bold shapes, clean outlines, bright colours, a distinct palette per world |
| Devices | Desktop (keyboard) and phones or tablets (touch, landscape) |
| Tone | Playful chase. The thief is a cheeky rascal, not a menace |

**Full game flow**

1. Title screen, save slot, character customization
2. Opening race (mini-game)
3. Waterslide choice
4. World 1: earn 100 points, then race the thief up the building
5. Repeat for each world, in the player's current world order
6. World 8 finale: catch the thief
7. Victory scene: coins go back to the townspeople

---

## 2. Technical setup

- Use **Phaser 3** (pin version 3.90.0), **TypeScript** and **Vite**. `[ASSUMPTION]`
- Use Phaser Arcade Physics unless a world effect cannot work with it. If you switch, explain why before doing it.
- Produce a static build that runs on any simple web host. No server, accounts, ads, analytics or network calls while playing.
- Draw all art in code (shapes, generated textures or SVG files in the repo). Do not download art or use characters from existing games.
- Put every tunable number (points, lives, speeds, timers, costs) in one config file.
- Keep level layouts in data files, separate from game logic.
- Keep the rules (points, lives, world order, saving) in plain TypeScript modules that do not import Phaser, so tests can run them directly.
- Target 60 frames per second on a mid-range phone. Use time-based movement so speed is the same on every device.

---

## 3. Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | Arrow keys or A/D | Left and right buttons |
| Jump | Space | Jump button |
| Climb | Up/Down or W/S | Up and down buttons, shown near ropes and ladders |
| Interact (portal, elevator, switch, door) | E | Action button, shown when something is in reach |
| Pause and save | Esc | Pause button |

- Show touch buttons only on touch devices. Make them at least 48 px and place them clear of the action.
- Ask players to turn the phone sideways if it is in portrait.
- Make jumps forgiving: allow a jump just after leaving a ledge, and remember a jump pressed just before landing.
- Teach each control with a short on-screen hint the first time it is needed.

---

## 4. Characters

- **Hero:** customizable at the start of a new game. Offer a name, skin tone, hair style and colour, outfit colour, and hat or accessory. Show a live preview and a "surprise me" button.
- **Thief, 3 rival racers, helpers and town:** invent original placeholder names. Keep all names in one file so they are easy to change.
- **Thief's helpers:** small, funny characters who patrol. Touching one costs a life. Players avoid them; there is no combat.
- **Townspeople:** the people the coins were stolen from. Show a short intro (skippable, under 20 seconds) where the thief takes their coins.

---

## 5. Opening

### Opening race (mini-game)
- A 60 to 90 second side-scrolling obstacle course up a building, against 3 computer racers. `[ASSUMPTION: 3 racers]`
- Include climbing ropes, bridges and at least two other obstacles, such as swinging platforms and moving ledges.
- The first racer to the top earns **20 points**. If the player does not win, they earn 0 and the story continues.
- A fall here costs time only. It does not cost a life or points.
- Give rivals varied speeds and occasional mistakes, so a new player can win and the result is never certain.

### Waterslides
- At the top are **8 waterslides**. The player picks one.
- The 8 slides hold these values, one each, shuffled every new game: **5, 10, 15, 20, 25, 30, 35, 40**.
- Hide the values until after the ride. Then reveal what every slide held.
- Every slide leads to World 1.
- Race points and slide points both count toward World 1's target.

---

## 6. Points and lives

### Points
1. One coin equals one point.
2. Each world has a target of **100 points**. The score display shows progress toward it, for example "64 / 100".
3. When a world is completed, subtract 100. Leftover points carry into the next world. Example: finishing with 130 means the next world starts at 30.
4. Points never go below zero. This includes the subtraction in rule 3.
5. Spending points can drop the player below the target. They must earn those points back.

### Earning points in each world
- Scatter coins along the main path and in optional harder spots.
- The thief's house holds a stash of **50 coins**, collected once per world.
- Coins collected during the building race also count.
- Make sure a player can never get stuck. If the coins left in a world are not enough to reach the target, bring back collected coins away from the player's view. The stash never comes back.

### Lives
1. The player has **8 lives for the whole game**, not 8 per world.
2. Losing a life costs **10 points**.
3. These cost a life: falling into a pit or off the screen, touching a hazard, or touching a helper.
4. After losing a life, the player returns to the last safe ground they stood on, with about 2 seconds of protection. Never respawn them on a crumbling platform, in a hazard or beside a helper.

### Game over (0 lives)
- Restart the **current world** with 8 lives.
- Reset the score to what the player had when they entered that world. `[ASSUMPTION]`
- Reset the world's coins and stash, and undo any portal swap made during that attempt, since the reset also refunds its cost.

---

## 7. Parts every world shares

1. **A main path** with platforms, hazards, helpers and coins in that world's style.
2. **A forest with the thief's house.** The forest matches the world (frosted pines, palm grove, cube trees). The player sneaks in, avoids helpers or simple traps, takes the 50-coin stash and gets out.
3. **A hidden time travel portal** (section 8).
4. **A tall building** that is the entrance to the next world.

### The race with the thief
1. When the player reaches 100 points, play a short alert: the thief has found them.
2. Move the player to the foot of the building and start the race after a 3-2-1 countdown.
3. The race is a vertical climb with obstacles from that world. Show both positions on a small progress bar.
4. If the player wins, the world is complete and the next one opens.
5. If the player loses, they lose a life (and 10 points) and race again right away. They do not have to earn the points back first, even if the score is now under 100. `[ASSUMPTION]`
6. If a hazard costs a life during the race, the player returns to the last safe ledge and the race continues.
7. Raise the thief's speed a little in each world **position** (first world played, second world played), not by world name. This keeps difficulty fair when the order changes.

---

## 8. Time travel portal

**What it does:** lets the player choose which world comes next. The chosen world trades places with the world that was due next. All 8 worlds must still be finished to win.

**Example:** the order is Ice, Desert, Normal, Falling, Cube, Ladder, Scary, Mansion. In Ice, the player uses the portal and picks Falling. The order becomes Ice, **Falling**, Normal, **Desert**, Cube, Ladder, Scary, Mansion.

**Rules**
1. Using the portal costs **59 points**. If the player has fewer, show how many more they need.
2. Show the choices and the resulting order, then ask the player to confirm before charging them.
3. The swap takes effect when the current world is finished. The player stays in the current world.
4. Finished worlds and the current world cannot be chosen.
5. The Mansion always comes last, because the story ends there. `[ASSUMPTION]`
6. The portal works once per world. `[ASSUMPTION]`
7. Each world has 3 possible hiding spots. Pick one at random when the player enters, and save it. `[ASSUMPTION]`
8. Hide it fairly, with a small visual or sound clue nearby.
9. If no other world can be chosen (the last worlds before the Mansion, and the Mansion itself), the portal appears asleep and charges nothing.
10. The portal closes once the thief race begins.

---

## 9. The 8 worlds

| # | World | Main effect |
|---|---|---|
| 1 | Ice | Slippery ground, slow to stop. Ice bridges crack and then break |
| 2 | Desert | Quicksand slows and sinks the player. Sandstorms push them sideways, with a warning first |
| 3 | Normal | No magic or strange physics. Standard platforming in a sunny town and countryside |
| 4 | Falling | The level scrolls downward and platforms crumble. Holding jump while falling makes the player glide |
| 5 | Cube | Switches rotate the world 90 degrees, so walls become floors. Everything is built from cubes |
| 6 | Ladder | Climbing is the main way to move. Houses and buildings sit on platforms beside ladders. Some ladders slide or retract |
| 7 | Scary | Dim light with a soft circle of light around the player. Ghosts fade in and out. Spooky and funny, not gory |
| 8 | Mansion | 1000 floors, an elevator, and a chase across 5 floors |

**For every world**
- Introduce its effect in a safe spot before using it near a hazard.
- Combine effects in new ways as the world goes on.
- Aim for 5 to 8 minutes for a first-time player.
- Give it its own palette, background, music and at least one small surprise.

**Cube world:** after a rotation, keep controls relative to the screen, so "right" always moves right. Pause movement during the turn. Check that ground detection, respawning and coins work in all 4 directions.

**Falling world:** the forest, thief's house and portal sit on large stable ledges where the scrolling pauses.

### World 8: the Mansion
1. An elevator lets the player enter any floor from 1 to 1000.
2. There are **5 playable floor styles: clock tower, attic, basement, kitchen and ballroom**. Whatever number the player enters, they get the next style they have not played yet. Shuffle the style order for each game, and display the chosen floor number.
3. Each floor has small houses built inside it, in that floor's style.
4. An **on-screen arrow** always points toward the thief on the current floor.
5. When the player gets close, the thief escapes by elevator to another floor. The arrow then points to the elevator, and the player picks the next number.
6. The thief's house stands in an indoor forest of giant potted trees, on the third floor visited.
7. The final race starts once the player has chased the thief through all 5 floors **and** has 100 points. If they are short after floor 5, they can revisit those floors by elevator to collect more.
8. The final race climbs the outside of the mansion to the roof. Winning it catches the thief.

### Victory scene
- The hero returns the coins to the townspeople they were stolen from. Show several of them reacting, and give the thief a light, kind ending, such as helping to hand the coins back.
- Show final stats: time played, coins collected and lives lost. Then show credits and "play again".

---

## 10. Saving

- **Autosave in the browser** (local storage), with no account needed. Save every 30 seconds and after key events: stash taken, life lost, portal used, race won, floor changed, world entered.
- Also save when the player hides or closes the tab.
- **Save anywhere:** the pause menu has a "Save now" button that works at any point.
- **3 save slots**, each showing hero, world, score, lives and date.
- **Reminders:** show a small "Progress saved" note after key events and on entering a world. Every 5 minutes, show how long ago the last save was. Do not show a note for each 30-second autosave. Notes never cover the action or pause the game.
- Loading returns the player to their last safe ground, with score, score at world entry, lives, collected coins, world order, portal state and mansion floors intact. If they saved during a race, restart that race from the countdown at no cost.
- Give the save data a version number. If data is missing or damaged, show a friendly message and keep the game running. Never erase a slot without asking.
- If the browser blocks storage, tell the player that progress will not be kept.
- On the save screen, say in plain words that progress stays on this device and browser, and that clearing browser data deletes it.

---

## 11. Sound and accessibility settings

**Sound**
- Make all music and effects in code with the Web Audio API. Use no audio files.
- Give each world a short looping tune with its own mood. Add effects for jump, coin, stash, life lost, portal, alert, countdown, win and lose.
- Start audio after the first tap or key press, as browsers require. Provide separate music and effects volume, plus mute.

**Reduced motion**
- Provide a setting, turned on by default if the device asks for reduced motion.
- When on: no screen shake, no moving background layers, a quick fade instead of the cube rotation, slower scrolling in the Falling world, and gentler sandstorm visuals.
- The game must be fully winnable with it on.

**Easy mode**
- Can be switched on or off at any time in settings, with no penalty and no judging language.
- When on: 12 lives instead of 8, a slower thief and rivals, slower helpers and longer hazard warnings. `[ASSUMPTION: 12 lives]`
- Turning it on adds 4 lives once per world attempt. Turning it off lowers lives to 8 if the player has more.

---

## 12. Build phases

Finish and test each phase before starting the next. Commit at the end of each phase. Do not push or deploy unless asked.

1. **Core:** project setup, player movement, keyboard and touch controls, coins, lives, score display, and the rules modules with their tests. **Stop here and ask the owner to try how it feels.**
2. **First full loop:** title, customization, opening race, slides, World 1, thief's house, thief race and saving.
3. **Portal, World 2 and World 3**
4. **World 4 and World 5**
5. **World 6 and World 7**
6. **World 8 and the victory scene**
7. **Polish:** sound, reduced motion, Easy mode, difficulty balance, performance and a full playtest

After the check-in at phase 1, continue through the remaining phases without stopping unless something blocks the work. At the end of each phase, report in a few lines what works, what was tested and what is not finished.

---

## 13. Testing

### Automated tests (rules)
- **Slides:** 8 slides hold the 8 values once each.
- **Points:** target, carry-over (130 becomes 30), spending, and never below zero.
- **Lives:** 10-point cost, 8 lives across worlds, and game over restoring the score from world entry.
- **Portal:** the example in section 8, the 59-point cost, blocked choices, one use per world, and the swap undone on game over.
- **World order:** after any series of swaps, all 8 worlds appear exactly once with the Mansion last.
- **Mansion:** any 5 floor numbers give 5 different styles.
- **Saving:** save and load returns the same state; damaged data does not crash the game.

### Browser playtest (every world)
- Use Playwright to run the game, press real keys, take screenshots and check for console errors. **Look at the screenshots** and fix what looks wrong.
- Add a development-only way to jump to any world, score or race. Leave it out of the final build.
- For each world, confirm that: the effect works, 100 points can be reached, the thief's house can be entered and left, all 3 portal spots can be reached, the race can be won and lost, and no spot traps the player.
- Test at a desktop size (1280 x 720) and a phone size (844 x 390) with touch.
- Play from the title to the victory scene at least once without the shortcuts, or say plainly that this was not done.

---

## 14. Done means

- [ ] The game can be played from title to victory, with all 8 worlds
- [ ] All automated tests pass
- [ ] Every world passed its browser playtest at both screen sizes, with no console errors
- [ ] Closing and reopening the browser resumes the game correctly
- [ ] Reduced motion and Easy mode work in every world
- [ ] The README explains how to run, test, build and host the game, and where to change names and numbers

If any item is not met, list it. Do not mark it as done.
