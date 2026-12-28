'use strict';

class ProgressStore {
  constructor() {
    this.available = true;
  }

  read() {
    try {
      const data = JSON.parse(localStorage.getItem('trazo-v1') || '{}');

      return {
        mode: data.mode === 'continuous' ? 'continuous' : 'logic',
        stage: Number.isInteger(data.stage) && data.stage >= 1 && data.stage <= LevelGenerator.chapterCount ? data.stage : 1,
        splits: Object.fromEntries(Object.entries(data.splits || {}).filter(([key, times]) => /^v2-[\w-]+-continuous-(solo|assisted)$/.test(key) && Array.isArray(times) && times.length <= 100 && times.every((time, index) => Number.isFinite(time) && time >= 0 && (!index || time >= times[index - 1])))),
        records: Object.fromEntries(Object.entries(data.records || {}).filter(([key, value]) => /^v2-[\w-]+$/.test(key) && Number.isFinite(value) && value > 0)),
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
        mode: 'logic', records: {}, stage: 1, splits: {},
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
