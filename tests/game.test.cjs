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
const Grid = vm.runInContext('Grid', context);

test('every chapter finale has two exclusive winning routes and every mastery target has a witness', () => {
  for (let level = 1; level <= LevelGenerator.chapterCount; level++) {
    const board = LevelGenerator.chapter(level);
    assert.equal(Boolean(board.duel), level % 3 === 0);
    const model = new GameModel(board);
    const routes = [board.solution, board.alternate, Grid.solve(board, [], 1200).route].filter(Boolean);
    for (const route of routes) {
      model.reset(); assert.ok(model.begin(route[0]));
      for (const cell of route.slice(1)) assert.ok(model.visit(cell));
      assert.ok(model.won);
      if (board.duel && route === board.solution) assert.equal(model.duelResult(), 1);
      if (route === board.alternate) assert.equal(model.duelResult(), 2);
    }
    assert.ok(routes.some(route => route.length === model.masterTarget()));
  }
});

test('blockage review locates the first provably losing step, not the last move', () => {
  const model = new GameModel(LevelGenerator.chapter(1));
  const path = [1,4,3,6,7];
  const prefix = model.blockage(path);
  assert.deepEqual([...prefix], [1,4,3]);
  assert.ok(Grid.solve(model, prefix.slice(0, -1)).route);
  assert.equal(model.blockage(model.solution), null);
  assert.deepEqual([...model.path], []);
});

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
test('logic can undo a clue, pause, and resume only at the tip', () => {
  const model = new GameModel(new LevelGenerator(1).generate(1), 'logic');
  model.begin(0); model.visit(1); model.visit(2); model.release();
  assert.equal(model.begin(0), false); assert.deepEqual([...model.path], [0,1,2]);
  assert.ok(model.undo()); assert.equal(model.next, 2);
  assert.ok(model.begin(1)); assert.ok(model.visit(2)); assert.ok(model.visit(5)); assert.ok(model.won);
});
test('hints respect alternative routes and proven dead ends', () => {
  const model = new GameModel(new LevelGenerator(12).generate(4), 'logic');
  model.begin(0); model.visit(1);
  while (!model.won) assert.ok(model.visit(model.suggest().cell));
  assert.ok(model.path.length < model.solution.length);
  const trap = new GameModel(new LevelGenerator(1).generate(3), 'logic');
  trap.begin(1); trap.visit(4); trap.visit(3); trap.visit(6);
  assert.equal(Grid.solve(trap, trap.path, 0).exhausted, true);
  assert.match(trap.suggest().message, /No way through/);
});
test('walls block both directions and late boards leave space for decisions', () => {
  const board = new LevelGenerator(33).generate(13);
  const [first, second] = [...board.walls][0].split(':').map(Number);
  assert.ok(!Grid.steps(board, second).includes(first));
  const model = new GameModel({ ...board, clues: new Map([[first,1],[second,2]]), count: 2 });
  model.begin(first); assert.equal(model.visit(second), false); assert.match(model.error, /Wall/);
  for (const level of [13,50,148,1000,3000,3001,10000]) for (let seed = 1; seed <= 30; seed++) {
    const puzzle = new LevelGenerator(seed).generate(level);
    assert.ok(puzzle.count <= puzzle.solution.length / 2);
    if (puzzle.difficulty === 'Expert') {
      const cells = [...puzzle.clues.keys()];
      assert.ok(cells.slice(1).filter((cell,index) => Grid.distance(cells[index], cell, puzzle.size) === 1).length * 2 < puzzle.count - 1);
      const route = Grid.solve(puzzle, [], 320).route;
      if (route) assert.ok(route.length > puzzle.solution.length * .55);
    }
  }
});
test('seeded generation and UTC daily identity are reproducible', () => {
  assert.deepEqual(new LevelGenerator(12).generate(50), new LevelGenerator(12).generate(50));
  const daily = LevelGenerator.daily(new Date('2026-12-27T23:59:00-03:00'));
  assert.deepEqual(daily, LevelGenerator.daily(new Date('2026-12-28T02:59:00Z')));
  assert.notEqual(daily.id, LevelGenerator.daily(new Date('2026-12-29T00:00:00Z')).id);
});