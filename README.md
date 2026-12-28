# Trazo

A minimalist, dependency-free path puzzle. [index.html](index.html) contains the structure, [css/styles.css](css/styles.css) contains the styles, and the files in the `js/` folder contain the logic. It works by opening the HTML file directly, with no server, installation, or build step, as long as the folders remain alongside the file.

## How to Play

Start at 1 and connect the numbers in order. Move horizontally or vertically, never through walls or previously visited cells. You do not need to fill the board. In Logic mode, lift to pause and resume from the tip. Use Undo to take back a cell, including a numbered one. With keyboard focus on the board, use the arrows to play and Backspace to undo. In Continuous mode, keep the pointer pressed or hold Space while using the arrows; releasing interrupts the attempt.

The lightbulb suggests a next step from your current path. A bounded search distinguishes a proven dead end from an inconclusive search. Rules & assistance can also reveal the reference route. Either kind of help marks that run as assisted.

Campaign progress, mode, theme and records are saved locally when storage is available. Logic compares cell counts, Continuous compares time from the first valid start including retries. Records are separate per board, mode and assistance. Replay to improve a result without advancing twice. The daily board uses the UTC date and generator version, supports sharing the result, and never advances the campaign.

## Generation and Difficulty

Choose **Capítulos** for nine replayable boards grouped around entrances, shortcuts and walls. Each finale awards A and B separately: win through one marked cell without touching the other, then replay for the other mark. Chapters do not advance the campaign. After any win, the master target is the length of a verified winning route, not a claim of optimality. Reach it or beat it to keep the mastery badge.

**Por pasos** is the pause-and-undo mode. **De un trazo** is the continuous time trial: replay a board to compare checkpoint splits with your best finish in the same assistance category. No ghost route is shown. After abandoning a trace, the optional blockage review compares the last provably solvable prefix with the first provably unsolvable one. If the bounded search cannot prove the transition, it does not blame a move.

The generator builds a path that visits every cell exactly once, then shuffles it using reversals that preserve continuity. It selects a segment and places the numbers in order along it: this segment is a guaranteed solution. Other valid solutions may exist.

Five handcrafted lessons introduce order, reserving an entrance and finding a shortcut. Procedural boards alternate foresight, shortcuts, breathers and wall chapters, up to 9 x 9. Sparse clues leave room for decisions; a bounded search compares candidates using branching, dead ends, adjacent clues and discovered shortcuts. Difficulty is an estimate, not a proof of optimality or uniqueness. Seeds reproduce boards within a generator version.

## MVC Structure

The JavaScript is separated by responsibility while retaining the MVC classes:

- [js/level-generator.js](js/level-generator.js): `LevelGenerator`, for reproducible procedural generation.
- [js/game-model.js](js/game-model.js): `GameModel`, for game state and rule validation, with no DOM dependencies.
- [js/game-view.js](js/game-view.js): `GameView`, for drawing the board, statistics, and visual state.
- [js/game-controller.js](js/game-controller.js): `GameController`, for events, timing, and coordination.
- [js/progress-store.js](js/progress-store.js): `ProgressStore`, for persistence and validation of saved data.
- [js/app.js](js/app.js): the game's entry point and initialization.

The HTML loads classic scripts with `defer`, in dependency order and after the document has been parsed. ES modules are not used so the game can be opened directly via `file://`, without browser import restrictions.

The board uses Canvas with a resolution adapted to the screen. Controls share a visual class and support focus and accessible labels. The game respects the reduced-motion preference and follows the system theme until a theme is selected manually. The board exposes the positions of the numbers to assistive technologies; the primary interaction remains visual.

## GitHub Pages

1. Upload [index.html](index.html) and the `css/` and `js/` folders to the root of your repository, for example on the `main` branch, preserving their structure.
2. Open **Settings > Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Select `main` and `/(root)`, then save.
5. GitHub will display the URL when deployment is complete.

You do not need to publish the tests. There are no fonts, images, scripts, or services from third parties. On HTTPS (including GitHub Pages) or localhost, the service worker caches the app files on the first visit and lets you play again offline. When the HTML file is opened directly via `file://`, service worker registration is unavailable; the game still works using its local files.

## Tests

Requires Node.js 18 or later:

```sh
node --test tests/game.test.cjs
```

The tests load the scripts in the same order as the HTML and check local files, solutions across multiple seeds and levels, continuity, no repeated cells, number order, interrupted attempts, and difficulty progression.