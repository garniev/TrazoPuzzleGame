'use strict';

class ProgressStore {
  constructor() {
    this.available = true;
  }

  read() {
    try {
      const data = JSON.parse(localStorage.getItem('trazo-v1') || '{}');

      return {
        level:
          Number.isSafeInteger(data.level) && data.level > 0 && data.level <= 1000000000
            ? data.level
            : 1,
        seed: Number.isInteger(data.seed)
          ? data.seed >>> 0
          : Math.floor(Math.random() * 4294967295),
        theme: ['light', 'dark'].includes(data.theme) ? data.theme : null,
        completed: Number.isSafeInteger(data.completed) && data.completed >= 0
          ? data.completed
          : 0,
        best: Number.isFinite(data.best) && data.best >= 0 ? data.best : null
      };
    } catch {
      this.available = false;
      return {
        level: 1,
        seed: Math.floor(Math.random() * 4294967295),
        theme: null,
        completed: 0,
        best: null
      };
    }
  }

  write(data) {
    try {
      localStorage.setItem('trazo-v1', JSON.stringify(data));
    } catch {
      this.available = false;
    }
  }
}
