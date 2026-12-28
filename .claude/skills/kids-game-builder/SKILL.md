---
name: kids-game-builder
description: Plan and build simple, kind, browser-based games for children or all ages, from a loose idea to a tested, playable game. Draws the ideas out of the person with questions instead of supplying them, catches rules that clash, writes a build brief, builds in phases and playtests at desktop and phone sizes. Use this whenever someone wants to make a game for kids, a child, a class, a family or "all ages", turn a child's game idea or drawing into something playable, write a prompt or design brief for a casual game, or add worlds, levels, characters or power-ups to such a game, even if they only say "my kid wants a game where..." or name a type such as platformer, maze, matching, catching, racing or quiz game. Not for playing existing games, game reviews, or physical and board games.
---

# Kids game builder

Turn a loose idea into a game a child can play in a browser. The work has four stages: **interview, brief, build, playtest**. Join at whichever stage the person has reached. Someone with a finished brief needs no interview; someone who wants only a prompt gets the brief and nothing more.

Two things decide whether the result is good. The child must be able to start playing within seconds and never feel punished or stuck. The person asking must get their own game, with their odd and specific ideas intact, not a generic one.

## Whose ideas

**The ideas belong to the person. Ask for them; do not supply them.** Making things up is the fun part, above all for a child, and a suggestion tends to replace the idea they were about to have. Once "a snowy beach, a forest" is on the table, their own answer rarely comes.

| Theirs: ask openly, offer nothing | Yours: suggest, recommend, improve |
|---|---|
| Theme, story, setting, title | Clashes and gaps in the rules, with ways to fix them |
| Characters, names, personalities | How mechanics feel: speed, jump help, warnings, retries, pacing |
| What the player does and why | Balance and numbers |
| Worlds, levels and what is special in each | Fairness, safety and kindness for the age |
| Items, power-ups, secrets, surprises | Controls, devices, screen layout, saving, accessibility |
| Look, mood, music style, ending | Size, technology, build order, testing |

- Content questions are open, with no lettered options, no examples and no "for instance". An example is a suggestion too.
- Practical and mechanics questions can have lettered choices and a recommended answer.
- When fixing a mechanic, describe it by what it does, and let them decide what it is. Say "something could catch the player after a long fall. What would do that in your world?", not "a winged bubble could catch them".
- If they are stuck, or ask you for ideas, ask a smaller and more concrete question, or build one from their own earlier answers. `references/question-bank.md` has prompts for this.
- If something they did not mention is missing from the content, ask about it or leave it out. Do not fill it quietly.

## 1. Pick a size first

Size drives everything else, so settle it before details. Suggest the smallest size that holds the idea.

| Size | What it is | Form |
|---|---|---|
| **Small** | One idea on one screen, or one short level. Matching, catching, a maze, a quiz | One HTML file, no install, opens with a double-click |
| **Medium** | 2 to 4 levels, a start and an ending, saving | One HTML file, or a small project |
| **Large** | Several worlds with their own rules, story, music | A project built in phases over many sessions |

If the request is large, say plainly that it is, and offer the first world as a complete small game. If they still want all of it, build all of it, one phase at a time. "Simple" in the request means small unless the details say otherwise.

## 2. Interview

Read `references/question-bank.md` for the questions and suggested defaults.

- Start from what they already said. Never ask something they have answered.
- Ask 3 to 6 questions a round, one decision per question: a second question tucked inside the first gets missed.
- Put the open content questions first, then the practical ones as lettered choices with a recommended answer. Say that short or silly answers to the open ones are fine.
- One round is enough for a small game, two for medium, up to five for large.
- Follow up on what they give you. "You said the raccoon is sneaky. What does he do that is sneaky?" draws out more than a new topic does.
- Accept "you choose" for practical questions. For content questions, use the prompts for someone who is stuck.
- If they say "just build it" or "no questions", build with only the content they gave. Choose the practical matters yourself. Where the game cannot work without a missing piece of content, use a plain stand-in (a simple shape, "Level 2") and list it as theirs to fill in.
- Begin each later round with one or two lines on what is settled.
- Check their rules against each other and raise conflicts with a fix attached. Typical ones: numbers that do not divide evenly, a target that resets while leftovers carry over, spending that drops a player below a goal already reached, an ending that can be reached early.
- If a question goes unanswered, ask once more with the next round. After that, use a default for practical matters and label it as an assumption. For content, leave it marked `[YOUR IDEA NEEDED]`.
- When they change direction, follow, and say which earlier answers no longer apply.

If a child is part of the conversation, or their words are quoted, keep the child's names and strange details exactly. Those are the parts they will look for.

## 3. Write the brief

For medium and large games, or when the person asks for a prompt, copy `assets/brief-template.md` and fill it in as a `.md` file. Drop sections that do not apply. Write content in their words. Tag practical choices they did not make with `[ASSUMPTION]`, and content they have not decided with `[YOUR IDEA NEEDED]`. List both in your reply so they can settle them in one message.

For a small game, a short list of rules and assumptions in the chat is enough. Then build.

Before writing any rule about losing, scoring, difficulty or text, read `references/kind-design.md`. It holds design lessons from a full build that were mostly discovered late, after a child-friendly brief turned out to be too harsh.

## 4. Build

Read `references/build-guide.md` before writing code. The main points:

- **Small:** plain canvas or DOM in one HTML file. No libraries, downloads or network calls.
- **Medium and large:** use a project and a game engine only when physics or level count justify it.
- Draw art and make sound in code. Do not copy characters, names, music or level designs from existing games; if asked for a known character, explain why not, ask what they like about it, and ask them to invent their own with those qualities.
- Keep every tunable number in one place, and rules separate from drawing.
- For large games, stop after the first phase so someone can try the movement. Feel is hard to fix later, because every level is built around jump height and speed.

## 5. Playtest

A game that loads is not a game that works. Play it before calling it done.

1. Run the bundled smoke test. It opens the game at desktop and phone sizes, presses keys and taps, saves screenshots, and reports errors, blank screens and sideways scrolling:
   ```bash
   node <skill-dir>/scripts/smoke-test.cjs <file.html or URL> --out <folder>
   ```
2. **Look at the screenshots.** Check for overlapping text, a hero hidden behind buttons, and anything cut off on the phone size.
3. Write a short game-specific playtest that reaches the win, reaches a loss or setback, recovers from it and starts again. Use real key presses or taps, not direct changes to the score.
4. Go through the "before handing over" list in `references/kind-design.md`.

If there is no browser available, say the game has not been played, and give the person a 5-step check to do themselves.

## 6. Hand over

Keep it short, and lead with how to play:

1. How to open it on their device (iPhones need a web address, see the build guide), and the controls in one line
2. What was tested, and what was not. Emulated phones are not real phones, and a script is not a child
3. Practical assumptions made, and any stand-ins waiting for their ideas
4. One suggestion: watch the child play for five minutes without helping, and note the first place they get stuck. That is the best next change

When feedback arrives, look for the cause behind it. "It's too hard" may mean a jump is unclear, a warning is too short or a setback costs too much. Change the numbers first, then the rules, then the levels. If the fix needs new content, ask them for it.
