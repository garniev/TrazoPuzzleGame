const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scriptPaths = [...html.matchAll(/<script src="([^"]+)" defer><\/script>/g)].map(match => match[1]);
const scripts = scriptPaths.map(filename => fs.readFileSync(path.join(root, filename), 'utf8'));
const stylesheetPath = html.match(/<link rel="stylesheet" href="([^"]+)">/)[1];
const stylesheet = fs.readFileSync(path.join(root, stylesheetPath), 'utf8');
const context = vm.createContext({});
scripts.forEach((source, index) => vm.runInContext(source, context, { filename:scriptPaths[index] }));
const { LevelGenerator, GameModel } = context.Trazo;
const GameController = vm.runInContext('GameController', context);

test('HTML loads local CSS and ordered scripts without inline code or control characters', () => {
  assert.equal(scriptPaths.length, 6);
  assert.equal(scriptPaths[scriptPaths.length - 1], 'js/app.js');
  assert.equal((html.match(/<script\b/g) || []).length, scriptPaths.length);
  assert.equal(html.includes('<style>'), false);
  assert.ok(stylesheet.includes(':root[data-theme="dark"]'));
  for (const source of [html, stylesheet, ...scripts]) assert.equal(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(source), false);
  assert.equal(/(?:src|href)=["']https?:\/\//.test(html), false);
});

test('service worker precaches every local app-shell asset', () => {
  const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const appShell = worker.match(/const APP_SHELL = (\[[\s\S]*?\]);/);
  assert.ok(appShell);
  const assets = vm.runInNewContext(appShell[1]);

  for (const asset of assets) {
    assert.ok(fs.existsSync(path.join(root, asset)), `missing app-shell asset: ${asset}`);
  }
  assert.match(fs.readFileSync(path.join(root, 'js/app.js'), 'utf8'), /serviceWorker\.register\('\.\/sw\.js'\)/);
});

test('generated levels have a simple, contiguous solution with every clue in order', () => {
  for (const level of [1, 2, 4, 12, 30, 75, 150, 1000, 1000000]) {
    for (let seed = 1; seed <= 80; seed++) {
      const puzzle = new LevelGenerator(seed).generate(level);
      assert.equal(new Set(puzzle.solution).size, puzzle.solution.length);
      const model = new GameModel(puzzle);
      assert.ok(model.begin(puzzle.solution[0]));
      for (const cell of puzzle.solution.slice(1)) assert.ok(model.visit(cell), `level ${level}, seed ${seed}: ${model.error}`);
      assert.ok(model.won);
      assert.equal(model.next, puzzle.count + 1);
      assert.ok(puzzle.solution.every(cell => cell >= 0 && cell < puzzle.size ** 2));
    }
  }
});

function fixture() { return new GameModel({ level:1, size:3, count:3, solution:[0,1,2,5,4], clues:new Map([[0,1],[2,2],[4,3]]) }); }
test('rejects wrong starts, repeated cells, diagonals, out-of-order clues and leaving the board', () => {
  const model = fixture();
  assert.equal(model.begin(1), false);
  model.begin(0); model.visit(1); assert.equal(model.visit(0), false);
  model.begin(0); assert.equal(model.visit(4), false);
  model.begin(0); model.visit(3); assert.equal(model.visit(4), false);
  model.begin(0); assert.equal(model.visit(-1), false);
  model.begin(0); assert.equal(model.visit(0), true);
  assert.equal(model.path.length, 1);
});
test('releasing interrupts a run; a fresh press resets it; winning is terminal', () => {
  const model = fixture(); model.begin(0); model.visit(1); model.release();
  assert.equal(model.visit(2), false);
  model.begin(0); assert.equal(model.path.length, 1);
  for (const cell of [1,2,5,4]) model.visit(cell);
  assert.ok(model.won); model.release(); assert.ok(model.won);
  assert.equal(model.begin(0), false);
});
test('path hint is available once per board and resets on the next board', () => {
  context.clearTimeout = () => {};
  context.setTimeout = () => 1;
  const controller = Object.create(GameController.prototype);
  const renders = [];
  controller.pointer = null;
  controller.previous = null;
  controller.hint = false;
  controller.hintUsed = false;
  controller.hintTimeout = null;
  controller.started = null;
  controller.elapsed = 0;
  controller.progress = { seed: 1, level: 1 };
  controller.model = { won: false, release() {} };
  controller.view = {
    canvas: { hasPointerCapture: () => false, focus() {} },
    time() {},
    resize() {},
    render(model, hint, hintUsed) { renders.push({ model, hint, hintUsed }); }
  };

  controller.showHint();
  assert.equal(controller.hintUsed, true);
  assert.equal(controller.hint, true);
  assert.equal(renders.length, 1);
  assert.equal(renders[0].hintUsed, true);
  controller.showHint();
  assert.equal(renders.length, 1);

  controller.load();
  assert.equal(controller.hintUsed, false);
  assert.equal(controller.hint, false);
  assert.equal(renders.at(-1).hintUsed, false);
});
test('size and clue counts grow; seeded generation is reproducible', () => {
  let previousSize = 0; let previousCount = 0;
  for (let level = 1; level <= 400; level++) {
    const puzzle = new LevelGenerator(71).generate(level);
    assert.ok(puzzle.size >= previousSize); assert.ok(puzzle.count >= previousCount);
    previousSize = puzzle.size; previousCount = puzzle.count;
  }
  assert.deepEqual(new LevelGenerator(12).generate(50), new LevelGenerator(12).generate(50));
});