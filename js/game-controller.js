'use strict';

class GameController {
  constructor() {
    this.store = new ProgressStore();
    this.progress = this.store.read();
    this.view = new GameView();
    this.pointer = null;
    this.hint = false;
    this.hintUsed = false;
    this.started = null;
    this.elapsed = 0;
    this.media = matchMedia('(prefers-color-scheme: dark)');
    this.setTheme(this.progress.theme || (this.media.matches ? 'dark' : 'light'));

    this.media.addEventListener('change', event => {
      if (!this.progress.theme) {
        this.setTheme(event.matches ? 'dark' : 'light');
      }
    });

    this.load();
    this.bind();
    this.persist();
    this.timer = setInterval(() => {
      if (this.started !== null && !this.model.won) {
        this.view.time(performance.now() - this.started);
      }
    }, 250);
  }

  setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#181c19' : '#f4f5f2';
    this.view.elements.theme.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    this.view.elements.theme.setAttribute('aria-pressed', String(theme === 'dark'));
    if (this.model) {
      this.draw();
    }
  }

  persist() {
    this.store.write(this.progress);
    this.view.elements.completed.textContent = this.progress.completed + (this.progress.completed === 1 ? ' level completed' : ' levels completed');
    this.view.elements.best.textContent = this.progress.best === null ? 'No best time yet' : 'Best time: ' + (this.progress.best / 1000).toFixed(1) + ' s';
  }

  load() {
    this.cancelPointer();
    clearTimeout(this.hintTimeout);
    this.hint = false;
    this.hintUsed = false;
    this.model = new GameModel(new LevelGenerator(this.progress.seed).generate(this.progress.level));
    this.started = null;
    this.elapsed = 0;
    this.view.time(0);
    this.view.resize();
    this.draw();
  }

  draw() {
    this.view.render(this.model, this.hint, this.hintUsed);
  }

  cancelPointer() {
    if (this.pointer !== null && this.view.canvas.hasPointerCapture(this.pointer)) {
      this.view.canvas.releasePointerCapture(this.pointer);
    }
    this.pointer = null;
    this.previous = null;
  }

  begin(cell) {
    clearTimeout(this.hintTimeout);
    this.hint = false;
    if (this.model.begin(cell) && this.started === null) {
      this.started = performance.now();
    }
    this.draw();
  }

  move(cell) {
    const wasWon = this.model.won;
    this.model.visit(cell);
    this.draw();
    if (!wasWon && this.model.won) {
      this.finish();
    }
  }

  finish() {
    this.elapsed = performance.now() - this.started;
    this.view.time(this.elapsed);
    this.cancelPointer();
    this.progress.completed++;
    this.progress.level++;
    this.progress.seed = Math.floor(Math.random() * 4294967295);
    if (this.progress.best === null || this.elapsed < this.progress.best) {
      this.progress.best = this.elapsed;
    }
    this.persist();
    this.view.elements['win-level'].textContent = 'Level ' + this.model.level + ' completed';
    this.view.elements['win-summary'].textContent = this.model.count + ' numbers \u00b7 ' + this.model.path.length + ' cells \u00b7 ' + (this.elapsed / 1000).toFixed(1) + ' s';
    this.view.elements.win.showModal();
  }

  showHint() {
    if (this.model.won) {
      this.load();
      this.view.canvas.focus({ preventScroll: true });
      return;
    }

    if (this.hintUsed) {
      return;
    }

    this.model.release();
    this.cancelPointer();
    this.hintUsed = true;
    this.hint = true;
    this.draw();
    clearTimeout(this.hintTimeout);
    this.hintTimeout = setTimeout(() => {
      this.hint = false;
      this.draw();
    }, 1600);
  }

  bind() {
    const canvas = this.view.canvas;

    canvas.addEventListener('pointerdown', event => {
      if (this.pointer !== null || this.model.won || event.button !== 0) {
        return;
      }
      event.preventDefault(); canvas.focus({ preventScroll: true });
      this.pointer = event.pointerId;
      this.previous = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      this.begin(this.view.cellAt(event.clientX, event.clientY, this.model.size));
    });

    canvas.addEventListener('pointermove', event => {
      if (this.pointer !== event.pointerId || !this.model.active) {
        return;
      }
      const samples = event.getCoalescedEvents ? event.getCoalescedEvents() : [];

      for (const sample of samples.length ? samples : [event]) {
        const origin = this.previous;
        const deltaX = sample.clientX - origin.x;
        const deltaY = sample.clientY - origin.y;
        const steps = Math.max(1, Math.ceil(Math.hypot(deltaX, deltaY) / (this.view.width / this.model.size / 4)));

        for (let step = 1; step <= steps && this.model.active; step++) {
          const x = origin.x + deltaX * step / steps;
          const y = origin.y + deltaY * step / steps;

          this.move(this.view.cellAt(x, y, this.model.size));
        }

        this.previous = { x: sample.clientX, y: sample.clientY };
      }
    });

    const release = event => {
      if (this.pointer !== event.pointerId) {
        return;
      }
      this.model.release();
      this.cancelPointer();
      this.draw();
    };

    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
    canvas.addEventListener('keydown', event => {
      if (this.pointer !== null || this.model.won) {
        return;
      }

      if (event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat) {
          this.begin([...this.model.clues].find(([, number]) => number === 1)[0]);
        }
      }

      const offsets = { ArrowUp: -this.model.size, ArrowDown: this.model.size, ArrowLeft: -1, ArrowRight: 1 };

      if (event.key in offsets && this.model.active) {
        event.preventDefault();
        this.move(this.model.path[this.model.path.length - 1] + offsets[event.key]);
      }
    });

    canvas.addEventListener('keyup', event => {
      if (event.code === 'Space' && this.pointer === null) {
        this.model.release();
        this.draw();
      }
    });
    canvas.addEventListener('blur', () => {
      if (this.pointer === null && this.model.active) {
        this.model.release();
        this.draw();
      }
    });
    window.addEventListener('blur', () => {
      if (this.model.active) {
        this.model.release();
        this.cancelPointer();
        this.draw();
      }
    });

    const elements = this.view.elements;
    elements.theme.addEventListener('click', () => {
      this.progress.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      this.setTheme(this.progress.theme);
      this.persist();
    });
    elements.retry.addEventListener('click', () => {
      this.cancelPointer();
      this.model.reset();
      this.draw();
    });
    elements.hint.addEventListener('click', () => this.showHint());

    elements.next.addEventListener('click', () => {
      elements.win.close();
      this.load();
      canvas.focus({ preventScroll: true });
    });
    elements.review.addEventListener('click', () => elements.win.close());
    new ResizeObserver(() => { this.view.resize(); this.draw(); }).observe(canvas);
  }
}
