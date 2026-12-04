'use strict';

class GameModel {
  constructor(puzzle) {
    Object.assign(this, puzzle);
    this.reset();
  }

  reset() {
    this.path = [];
    this.visited = new Set();
    this.next = 1;
    this.active = false;
    this.won = false;
    this.error = '';
  }

  begin(cell) {
    if (this.won) {
      return false;
    }

    this.reset();
    if (this.clues.get(cell) !== 1) {
      this.error = 'Start at 1';
      return false;
    }

    this.active = true;
    return this.visit(cell);
  }

  fail(message) {
    this.active = false;
    this.error = message;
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
      return this.fail('Outside the board');
    }
    if (this.visited.has(cell)) {
      return this.fail('Cell already visited');
    }
    if (last !== undefined && !LevelGenerator.prototype.adjacent(last, cell, this.size)) {
      return this.fail('Only adjacent cells');
    }

    const number = this.clues.get(cell);
    if (number && number !== this.next) {
      return this.fail('Next: ' + this.next);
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
      this.fail('Path interrupted');
    }
  }
}
