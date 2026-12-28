'use strict';

class GameModel {
  constructor(puzzle, mode = 'continuous') {
    Object.assign(this, puzzle);
    this.mode = mode;
    this.reset();
  }

  reset() {
    this.path = [];
    this.visited = new Set();
    this.next = 1;
    this.active = false;
    this.won = false;
    this.error = '';
    this.errorCell = null;
  }

  begin(cell) {
    if (this.won) {
      return false;
    }

    if (this.mode === 'logic' && this.path.length) {
      if (cell !== this.path.at(-1)) return this.fail('Resume at the tip', cell);
      this.active = true;
      this.error = '';
      this.errorCell = null;
      return true;
    }
    this.reset();
    if (this.clues.get(cell) !== 1) {
      this.error = 'Start at 1';
      return false;
    }

    this.active = true;
    return this.visit(cell);
  }

  fail(message, cell = null) {
    this.active = false;
    this.error = message;
    this.errorCell = cell;
    return false;
  }

  visit(cell) {
    if (!this.active) {
      return false;
    }

    const last = this.path[this.path.length - 1];
    if (cell === last) {
      return true;
    }

    if (!Number.isInteger(cell) || cell < 0 || cell >= this.size * this.size) {
      return this.fail('Outside the board', last);
    }
    if (last !== undefined && !Grid.steps(this, last).includes(cell)) {
      return this.fail(Grid.distance(last, cell, this.size) === 1 ? 'Wall in the way' : 'Only adjacent cells', cell);
    }

    const number = this.clues.get(cell);
    if (!Grid.legal(this, cell, this.next, this.visited)) {
      return this.fail(this.visited.has(cell) ? 'Cell already visited' : 'Next: ' + this.next, cell);
    }

    this.path.push(cell);
    this.visited.add(cell);
    if (number) {
      this.next++;
    }

    if (this.next > this.count) {
      this.won = true;
      this.active = false;
    }

    return true;
  }

  release() {
    if (this.active) {
      if (this.mode === 'logic') this.active = false;
      else this.fail('Path interrupted');
    }
  }

  undo() {
    if (this.mode !== 'logic' || this.won || !this.path.length) return false;
    const cell = this.path.pop();
    this.visited.delete(cell);
    if (this.clues.has(cell)) this.next--;
    this.active = false;
    this.error = '';
    this.errorCell = null;
    return true;
  }

  suggest() {
    if (!this.path.length) return { cell: this.solution[0], message: 'Start here' };
    if (this.path.every((cell, index) => cell === this.solution[index])) return { cell: this.solution[this.path.length], message: 'Try the marked cell' };
    const result = Grid.solve(this, this.path);
    if (result.route) return { cell: result.route[this.path.length], message: 'Try the marked cell' };
    return { cell: null, message: result.exhausted ? 'No hint found within the search limit' : this.mode === 'logic' ? 'No way through. Undo a step.' : 'No way through. Try a different route.' };
  }

  masterTarget() {
    const candidate = Grid.solve(this, [], 1200).route;
    return Math.min(this.solution.length, this.alternate?.length ?? Infinity, candidate?.length ?? Infinity);
  }

  duelResult() {
    if (!this.won || !this.duel) return 0;
    const [first, second] = this.duel.map(cell => this.visited.has(cell));
    return first === second ? 0 : first ? 1 : 2;
  }

  blockage(path) {
    if (path.length < 2) return null;
    let low = 1, high = path.length;
    const possible = length => {
      if (path.slice(0, length).every((cell, index) => this.solution[index] === cell)) return true;
      const result = Grid.solve(this, path.slice(0, length), 1500);
      return result.route ? true : result.exhausted ? null : false;
    };
    if (possible(high) !== false) return null;
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      const viable = possible(middle);
      if (viable === null) return null;
      if (viable) low = middle; else high = middle;
    }
    return path.slice(0, high);
  }
}
