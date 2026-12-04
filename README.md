# Trazo

A minimalist, dependency-free path puzzle. [index.html](index.html) contains the structure, [css/styles.css](css/styles.css) contains the styles, and the files in the `js/` folder contain the logic. It works by opening the HTML file directly, with no server, installation, or build step, as long as the folders remain alongside the file.

## How to Play

Press the number 1 and, without releasing the mouse button or lifting your finger, move through adjacent cells to connect all the numbers in order. Diagonal moves, leaving the board, and revisiting a cell are not allowed. You do not need to fill every cell. Releasing before you finish interrupts the attempt; start again at 1.

The controls let you retry, view the path for 1.6 seconds once per board, and switch between light and dark modes. When you finish, you can continue or review your path. Keyboard controls: focus the board with Tab, hold Space, and move along the path with the arrow keys; releasing Space interrupts the attempt.

Your level, theme, and results are saved locally in this browser. If storage is blocked, the game still works but progress is not saved. Time is tracked from your first attempt at a level, including pauses and retries. Hints do not block progress.

## Generation and Difficulty

The generator builds a path that visits every cell exactly once, then shuffles it using reversals that preserve continuity. It selects a segment and places the numbers in order along it: this segment is a guaranteed solution. Other valid solutions may exist.

The first levels use 3 x 3 boards; the starting level contains three numbers. The board, path length, and number of numbers increase progressively. The size is capped at 10 x 10 to keep it legible on mobile. Beyond this maximum difficulty, new procedural levels continue to appear, with no predefined final level. The generator does not guarantee that a board layout will never repeat. Seeds make it possible to reproduce and verify each board.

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