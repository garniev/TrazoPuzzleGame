'use strict';

const Grid = {
  edge(first, second) { return Math.min(first, second) + ':' + Math.max(first, second); },
  distance(first, second, size) {
    return Math.abs(first % size - second % size) + Math.abs(Math.floor(first / size) - Math.floor(second / size));
  },
  steps(board, cell) {
    return [cell - board.size, cell + 1, cell + board.size, cell - 1].filter(target =>
      target >= 0 && target < board.size ** 2 && this.distance(cell, target, board.size) === 1 &&
      !board.walls?.has(this.edge(cell, target)));
  },
  legal(board, cell, next, visited) {
    return !visited.has(cell) && (!board.clues.has(cell) || board.clues.get(cell) === next);
  },
  solve(board, prefix, budget = 4000) {
    const targets = [...board.clues.keys()];
    const path = prefix.length ? [...prefix] : [targets[0]];
    const visited = new Set(path);
    let remaining = budget, branches = 0, deadEnds = 0, forced = 0;
    const search = next => {
      if (next > board.count) return true;
      if (--remaining < 0) return false;
      const moves = this.steps(board, path.at(-1)).filter(cell => this.legal(board, cell, next, visited));
      if (moves.length > 1) branches++;
      else if (moves.length === 1) forced++;
      else deadEnds++;
      moves.sort((first, second) => this.distance(first, targets[next - 1], board.size) - this.distance(second, targets[next - 1], board.size));
      for (const cell of moves) {
        visited.add(cell); path.push(cell);
        if (search(next + Number(board.clues.has(cell)))) return true;
        visited.delete(cell); path.pop();
        if (remaining < 0) break;
      }
      return false;
    };
    const found = search(1 + path.filter(cell => board.clues.has(cell)).length);
    return { route: found ? path : null, exhausted: remaining < 0, branches, forced, deadEnds };
  }
};

class LevelGenerator {
  constructor(seed = Math.floor(Math.random() * 4294967295)) {
    this.state = seed >>> 0 || 1;
  }

  random() {
    this.state ^= this.state << 13;
    this.state ^= this.state >>> 17;
    this.state ^= this.state << 5;
    return (this.state >>> 0) / 4294967296;
  }

  static daily(date = new Date()) {
    const day = date.toISOString().slice(0, 10);
    const seed = Number(day.replaceAll('-', ''));
    return { level: 12 + seed % 21, seed, id: 'v2-daily-' + day };
  }

  static chapterCount = 9;

  static chapter(level) {
    const titles = ['Reserva una entrada', 'Encuentra el atajo', 'Lee los muros'];
    const designs = [
      [[1,4,7,6,3,0], [0,3,5], 3],
      [[2,6,10,9,8,4,0,1], [0,3,7], 4],
      [[0,4,8,9,10,6,2,3], [0,4,7], 4, [0,1,2,6,10,11,7,3]],
      [[0,4,8,9,5,1,2,3,7,11], [0,6,9], 4],
      [[3,7,11,10,9,5,1,0,4,8], [0,4,9], 4],
      [[0,4,8,12,13,14,10,6,7,11,15], [0,6,10], 4, [0,1,2,6,10,11,15]],
      [[0,4,5,6,2,3], [0,2,5], 4, null, [[0,1],[1,5]]],
      [[1,0,4,8,9,10,6,2,3], [0,4,8], 4, null, [[1,5],[5,9],[3,7]]],
      [[0,4,8,9,10,11,7,3], [0,4,7], 4, [0,1,5,6,10,14,15,11,7,3], [[1,2],[5,9],[6,7],[9,13]]]
    ];
    const [solution, indices, size, alternate, barriers = []] = designs[level - 1];
    const stage = (level - 1) % 3 + 1;
    return { level, size, solution, clues: new Map(indices.map((index, order) => [solution[index], order + 1])), count: indices.length,
      walls: new Set(barriers.map(([first, second]) => Grid.edge(first, second))),
      chapter: titles[Math.floor((level - 1) / 3)], difficulty: stage === 3 ? 'Finale' : 'Challenge ' + stage + '/3',
      duel: alternate ? [solution[1], alternate[1]] : null, alternate };
  }

  generate(level) {
    const lessons = [
      ['First connection', 3, [0,1,2,5], [0,2,3]],
      ['In order', 3, [0,3,6,7,4,1], [0,2,5]],
      ['Save an entrance', 3, [1,4,7,6,3,0], [0,3,5]],
      ['Find a shortcut', 4, [0,4,8,9,5,1,2,3,7,11], [0,6,9]],
      ['Plan ahead', 4, [1,5,9,8,4,0], [0,2,4,5]]
    ];
    if (level <= lessons.length) {
      const [chapter, size, solution, indices] = lessons[level - 1];
      return { level, size, solution, clues: new Map(indices.map((index, order) => [solution[index], order + 1])), count: indices.length, walls: new Set(), chapter, difficulty: 'Discovery' };
    }
    const chapter = level % 6 === 0 ? 'Breather' : level >= 12 && level % 6 < 4 ? 'Walls' : level % 2 ? 'Shortcuts' : 'Foresight';
    const size = chapter === 'Breather' ? 4 : Math.min(9, 4 + Math.floor(Math.sqrt(level / 9)));
    let best;
    for (let attempt = 0; attempt < 4; attempt++) {
      const board = this.candidate(level, size, chapter);
      const result = Grid.solve(board, [], 320);
      const cells = [...board.clues.keys()];
      const adjacent = cells.slice(1).filter((cell, index) => Grid.distance(cells[index], cell, size) === 1).length;
      const shortcut = result.route ? 1 - result.route.length / board.solution.length : 0;
      const score = Math.min(result.deadEnds, 12) + Math.min(result.branches, 12) / 3 - adjacent - Math.max(0, shortcut) * 5;
      board.difficulty = chapter === 'Breather' ? 'Easy' : score >= 8 && adjacent * 2 < cells.length - 1 && shortcut < .45 ? 'Expert' : score >= 3 ? 'Challenge' : 'Steady';
      const quality = chapter === 'Shortcuts' ? shortcut * 10 - adjacent : score;
      if (!best || quality > best.quality) best = { quality, board };
      if (chapter === 'Breather' || (chapter === 'Shortcuts' ? shortcut > .2 : board.difficulty === 'Expert')) break;
    }
    return best.board;
  }

  candidate(level, size, chapter) {
    let route = [];

    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) route.push(row * size + (row % 2 ? size - 1 - column : column));
    }

    for (let turn = 0; turn < size * size * 2; turn++) {
      if (this.random() < .5) {
        route.reverse();
      }

      const neighbors = route
        .map((cell, index) => index > 1 && Grid.distance(route[0], cell, size) === 1 ? index : -1)
        .filter(index => index >= 0);

      if (neighbors.length) {
        const pivot = neighbors[Math.floor(this.random() * neighbors.length)];
        route = route.slice(0, pivot).reverse().concat(route.slice(pivot));
      }
    }

    const density = Math.min(.92, .5 + Math.log2(level) * .035);
    const length = Math.max(4, Math.floor(size * size * density));
    const offset = Math.floor(this.random() * (route.length - length + 1));
    const solution = route.slice(offset, offset + length);
    const count = Math.max(3, Math.floor(length / 4));
    const indices = new Set([0, length - 1]);

    for (let order = 1; order < count - 1; order++) indices.add(Math.floor((order + this.random() * .5) * (length - 1) / (count - 1)));

    const clues = new Map(
      [...indices]
        .sort((first, second) => first - second)
        .map((index, order) => [solution[index], order + 1])
    );

    const walls = new Set();
    if (chapter === 'Walls') {
      const reserved = new Set(solution.slice(1).map((cell, index) => Grid.edge(cell, solution[index])));
      const candidates = route.flatMap(cell => Grid.steps({ size }, cell).filter(target => target > cell && !reserved.has(Grid.edge(cell, target))).map(target => Grid.edge(cell, target)));
      while (walls.size < size && candidates.length) walls.add(candidates.splice(Math.floor(this.random() * candidates.length), 1)[0]);
    }
    return { level, size, solution, clues, count, walls, chapter };
  }
}
