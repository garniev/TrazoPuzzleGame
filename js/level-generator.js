'use strict';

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

  adjacent(first, second, size) {
    const horizontalDistance = Math.abs(first % size - second % size);
    const verticalDistance = Math.abs(
      Math.floor(first / size) - Math.floor(second / size)
    );

    return horizontalDistance + verticalDistance === 1;
  }

  generate(level) {
    const stage = Math.floor(Math.sqrt((level - 1) / 3));
    const size = Math.min(10, 3 + stage);
    let route = [];

    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) route.push(row * size + (row % 2 ? size - 1 - column : column));
    }

    for (let turn = 0; turn < size * size * 24; turn++) {
      if (this.random() < .5) {
        route.reverse();
      }

      const neighbors = route
        .map((cell, index) => index > 1 && this.adjacent(route[0], cell, size) ? index : -1)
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
    const count = Math.min(length, 3 + Math.floor(Math.sqrt(level - 1) * 1.7));
    const indices = new Set([0, length - 1]);

    while (indices.size < count) indices.add(1 + Math.floor(this.random() * (length - 2)));

    const clues = new Map(
      [...indices]
        .sort((first, second) => first - second)
        .map((index, order) => [solution[index], order + 1])
    );

    return { level, size, solution, clues, count };
  }
}
