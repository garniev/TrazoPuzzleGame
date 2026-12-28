'use strict';

class GameController {
  constructor() {
    this.store = new ProgressStore();
    this.progress = this.store.read();
    this.view = new GameView();
    this.pointer = null;
    this.frame = null;
    this.media = matchMedia('(prefers-color-scheme: dark)');
    this.setTheme();
    this.media.addEventListener('change', () => this.setTheme());
    this.bind();
    this.load();
    this.store.write(this.progress);
    setInterval(() => {
      if (this.started !== null && !this.model.won && this.model.mode === 'continuous') this.view.time(performance.now() - this.started);
    }, 250);
  }

  setTheme() {
    const theme = this.progress.theme || (this.media.matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#181c19' : '#f4f5f2';
    this.view.elements.theme.setAttribute('aria-pressed', String(theme === 'dark'));
    if (this.model) this.draw();
  }

  load(descriptor) {
    this.cancelPointer();
    this.daily = this.view.elements.series.value === 'daily';
    this.chapters = this.view.elements.series.value === 'chapters';
    const { level, seed } = this.progress;
    this.board = descriptor || (this.chapters ? { level: this.progress.stage, id: 'v2-chapter-' + this.progress.stage } : this.daily ? LevelGenerator.daily() : { level, seed, id: 'v2-campaign-' + level + '-' + (level <= 5 ? 'lesson' : seed) });
    this.model = new GameModel(this.chapters ? LevelGenerator.chapter(this.board.level) : new LevelGenerator(this.board.seed).generate(this.board.level), this.progress.mode);
    this.target = this.model.masterTarget();
    this.splits = [];
    this.abandoned = null;
    this.reviewPrefix = null;
    this.started = null;
    this.assisted = false;
    this.hint = null;
    const elements = this.view.elements;
    elements.split.textContent = '';
    elements.diagnose.hidden = true;
    elements.diagnose.textContent = '\u00bfD\u00f3nde me cerr\u00e9 el paso?';
    elements.stage.hidden = !this.chapters;
    elements.stage.value = this.board.level;
    elements.chapter.textContent = this.model.chapter;
    elements.level.textContent = this.daily ? 'Daily ' + this.board.id.slice(-10) : 'Level ' + this.model.level;
    elements.metric.textContent = this.model.mode === 'logic' ? 'Cells' : 'Time';
    elements.rules.textContent = 'Connect the numbers in order without crossing walls or revisiting cells. ' + (this.model.mode === 'logic' ? 'Lift to pause; resume at the tip. Use arrow keys to play and Backspace to undo.' : 'Hold your pointer or hold Space and use arrow keys. Releasing interrupts the attempt. Time starts at your first move from 1.');
    document.querySelector('input[value="' + this.progress.mode + '"]').checked = true;
    this.view.time(0);
    this.updateStats();
    this.view.resize();
    this.draw();
  }

  recordKey() { return this.board.id + '-' + this.model.mode + (this.assisted ? '-assisted' : '-solo'); }

  duelText() {
    if (!this.model.duel) return '';
    const mask = this.progress.records[this.board.id + '-duel'] || 0;
    return mask === 3 ? 'Duelo A/B completado' : mask === 1 ? 'Falta B: pasa por B sin tocar A' : mask === 2 ? 'Falta A: pasa por A sin tocar B' : 'Duelo: gana una vez por A y otra por B, sin tocar ambas';
  }

  updateStats() {
    const objective = this.view.elements.objective;
    const mastered = this.progress.records[this.board.id + '-master'];
    objective.textContent = [this.duelText(), mastered ? 'Ruta maestra conseguida' : this.progress.records[this.board.id + '-cleared'] ? 'Meta: ' + this.target + ' casillas o menos' : ''].filter(Boolean).join(' / ');
    objective.hidden = !objective.textContent;
    const best = this.progress.records[this.recordKey()];
    this.view.elements.best.textContent = (this.assisted ? 'Assisted best: ' : 'Solo best: ') + (best === undefined ? 'none yet' : this.model.mode === 'logic' ? best + ' cells' : (best / 1000).toFixed(1) + ' s');
    this.view.elements.completed.textContent = this.progress.completed + ' campaign levels completed';
  }

  draw() {
    if (this.frame !== null) return;
    this.frame = requestAnimationFrame(() => { this.frame = null; this.view.render(this.model, this.hint); });
  }

  cancelPointer() {
    const pointer = this.pointer;
    this.pointer = null;
    if (pointer != null && this.view.canvas.hasPointerCapture(pointer)) this.view.canvas.releasePointerCapture(pointer);
    this.previous = null;
  }

  begin(cell) {
    this.hint = null;
    if (this.model.begin(cell)) {
      if (this.started === null) this.started = performance.now();
      if (this.model.mode === 'continuous') {
        this.splits = [performance.now() - this.started];
        this.view.elements.split.textContent = '';
      }
    }
    this.draw();
  }

  move(cell) {
    if (cell === this.model.path.at(-1) || !this.model.active) return;
    this.hint = null;
    const accepted = this.model.visit(cell);
    if (!accepted) this.keepAttempt();
    if (accepted && this.model.mode === 'continuous' && this.model.clues.has(cell)) {
      const elapsed = performance.now() - this.started;
      this.splits.push(elapsed);
      const reference = this.progress.splits[this.recordKey()]?.[this.splits.length - 1];
      if (reference !== undefined) {
        const delta = elapsed - reference;
        this.view.elements.split.textContent = '#' + this.splits.length + ': ' + (delta < 0 ? '\u2212' : '+') + (Math.abs(delta) / 1000).toFixed(2) + ' s vs. tu marca';
      }
    }
    this.draw();
    if (this.model.won) this.finish();
  }

  finish() {
    this.cancelPointer();
    const elements = this.view.elements;
    const elapsed = Math.max(1, performance.now() - this.started);
    if (this.model.mode === 'continuous') this.view.time(elapsed);
    const result = this.model.mode === 'logic' ? this.model.path.length : elapsed;
    const key = this.recordKey();
    if (this.model.mode === 'continuous' && result < (this.progress.records[key] ?? Infinity)) this.progress.splits[key] = [...this.splits];
    this.progress.records[key] = Math.min(this.progress.records[key] ?? Infinity, result);
    this.progress.records[this.board.id + '-cleared'] = 1;
    elements.diagnose.hidden = true;
    if (this.model.path.length <= this.target) this.progress.records[this.board.id + '-master'] = 1;
    const duel = this.model.duelResult();
    if (duel) this.progress.records[this.board.id + '-duel'] = (this.progress.records[this.board.id + '-duel'] || 0) | duel;
    if (!this.daily && !this.chapters && this.progress.level === this.board.level) {
      this.progress.completed++;
      this.progress.level++;
      this.progress.seed = Math.floor(Math.random() * 4294967295);
    }
    this.store.write(this.progress);
    this.updateStats();
    elements['win-level'].textContent = elements.level.textContent;
    elements['win-summary'].textContent = this.model.path.length + ' cells' + (this.model.mode === 'continuous' ? ' / ' + (elapsed / 1000).toFixed(1) + ' s' : '') + (this.assisted ? ' / Assisted' : ' / No hints');
    elements['win-goal'].textContent = [this.model.path.length <= this.target ? 'Ruta maestra conseguida' : 'Ruta maestra: ' + this.target + ' casillas o menos', this.duelText(), this.model.mode === 'continuous' ? elements.split.textContent : ''].filter(Boolean).join(' / ');
    elements.replay.textContent = this.model.duel && this.duelText().includes('Falta') ? 'Probar la otra ruta' : this.model.mode === 'continuous' ? 'Revancha' : 'Mejorar mi ruta';
    elements.next.textContent = this.daily || (this.chapters && this.board.level === LevelGenerator.chapterCount) ? 'Return to campaign' : 'Next level';
    elements.share.hidden = !this.daily;
    elements['share-result'].textContent = '';
    elements.win.showModal();
  }

  showHint(reveal = false) {
    if (this.model.won) return this.advance();
    this.hint = reveal ? { route: this.model.solution, message: 'Reference route' } : this.model.suggest();
    if (!this.assisted) this.view.elements.split.textContent = '';
    this.assisted = true;
    this.updateStats();
    this.draw();
  }

  advance() {
    if (this.daily || (this.chapters && this.board.level === LevelGenerator.chapterCount)) this.view.elements.series.value = 'campaign';
    else if (this.chapters) { this.progress.stage = this.board.level + 1; this.store.write(this.progress); }
    this.load();
    this.view.canvas.focus();
  }

  keepAttempt() {
    if (this.model.path.length < 2 || this.model.won) return;
    this.abandoned = [...this.model.path];
    this.reviewPrefix = null;
    this.view.elements.diagnose.textContent = '\u00bfD\u00f3nde me cerr\u00e9 el paso?';
    this.view.elements.diagnose.hidden = false;
  }

  bind() {
    const { canvas, elements } = this.view;
    const release = () => { if (this.model.active && this.model.mode === 'continuous') this.keepAttempt(); this.model.release(); this.cancelPointer(); this.draw(); };
    canvas.addEventListener('pointerdown', event => {
      if (this.pointer !== null || this.model.won || event.button !== 0) return;
      event.preventDefault(); canvas.focus({ preventScroll: true });
      this.pointer = event.pointerId;
      this.previous = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      this.begin(this.view.cellAt(event.clientX, event.clientY, this.model.size));
    });
    const trace = event => {
      if (this.pointer !== event.pointerId || !this.model.active) return;
      const rect = canvas.getBoundingClientRect();
      for (const sample of [...(event.getCoalescedEvents?.() || []), event]) {
        if (!this.model.active) break;
        const origin = this.previous;
        const deltaX = sample.clientX - origin.x, deltaY = sample.clientY - origin.y;
        const steps = Math.max(1, Math.ceil(Math.hypot(deltaX, deltaY) / (rect.width / this.model.size / 4)));
        for (let step = 1; step <= steps && this.model.active; step++) this.move(this.view.cellAt(origin.x + deltaX * step / steps, origin.y + deltaY * step / steps, this.model.size, rect));
        if (this.pointer !== null) this.previous = { x: sample.clientX, y: sample.clientY };
      }
    };
    canvas.addEventListener('pointermove', trace);
    canvas.addEventListener('pointerup', event => { trace(event); if (this.pointer === event.pointerId) release(); });
    for (const type of ['pointercancel', 'lostpointercapture']) canvas.addEventListener(type, event => { if (this.pointer === event.pointerId) release(); });
    const undo = () => { this.cancelPointer(); this.model.undo(); this.hint = null; this.draw(); canvas.focus(); };
    canvas.addEventListener('keydown', event => {
      if (this.pointer !== null || this.model.won) return;
      const logic = this.model.mode === 'logic';
      if (logic && event.key === 'Backspace') { event.preventDefault(); undo(); return; }
      const start = () => this.begin(logic && this.model.path.length ? this.model.path.at(-1) : this.model.solution[0]);
      if (event.code === 'Space') { event.preventDefault(); if (!event.repeat) start(); return; }
      const offsets = { ArrowUp: -this.model.size, ArrowDown: this.model.size, ArrowLeft: -1, ArrowRight: 1 };
      if (event.key in offsets && (logic || this.model.active)) {
        event.preventDefault();
        if (!this.model.active) start();
        this.move(this.model.path.at(-1) + offsets[event.key]);
      }
    });
    canvas.addEventListener('keyup', event => { if (event.code === 'Space' && this.pointer === null) release(); });
    canvas.addEventListener('blur', () => { if (this.model.active) release(); });
    window.addEventListener('blur', () => { if (this.pointer !== null || this.model.active) release(); });
    elements.undo.onclick = undo;
    elements.theme.onclick = () => { this.progress.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; this.setTheme(); this.store.write(this.progress); };
    elements.retry.onclick = () => { this.keepAttempt(); this.cancelPointer(); this.model.reset(); this.hint = null; elements.split.textContent = ''; this.draw(); canvas.focus(); };
    elements.diagnose.onclick = () => {
      const prefix = this.reviewPrefix ?? this.model.blockage(this.abandoned);
      this.reviewPrefix = prefix;
      if (prefix) {
        const after = this.hint?.review?.length === prefix.length - 1;
        const review = after ? prefix : prefix.slice(0, -1);
        this.hint = { review, cell: review.at(-1), message: after ? 'Desde este paso ya no quedaba salida' : 'Hasta aqu\u00ed a\u00fan hab\u00eda una salida' };
        elements.diagnose.textContent = after ? 'Ver paso anterior' : 'Ver paso que bloquea';
      } else this.hint = { message: 'No se pudo demostrar un punto de bloqueo' };
      this.draw();
    };
    for (let level = 1; level <= LevelGenerator.chapterCount; level++) {
      const board = LevelGenerator.chapter(level);
      elements.stage.add(new Option(board.chapter + ' / ' + (board.duel ? 'Final A-B' : (level - 1) % 3 + 1), level));
    }
    elements.stage.onchange = () => { this.progress.stage = Number(elements.stage.value); this.store.write(this.progress); this.load(); };
    elements.hint.onclick = () => this.showHint();
    elements.reveal.onclick = () => this.showHint(true);
    elements.series.onchange = () => this.load();
    for (const radio of document.querySelectorAll('input[name="mode"]')) radio.onchange = () => { this.progress.mode = radio.value; this.store.write(this.progress); this.load(this.board); };
    elements.next.onclick = () => { elements.win.close(); this.advance(); };
    elements.review.onclick = () => elements.win.close();
    elements.replay.onclick = () => { elements.win.close(); this.load(this.board); canvas.focus(); };
    elements.share.onclick = async () => {
      const text = 'Trazo ' + this.board.id + ' / ' + this.model.mode + ' / ' + elements['win-summary'].textContent;
      try { await navigator.clipboard.writeText(text); elements['share-result'].textContent = 'Result copied'; }
      catch { elements['share-result'].textContent = text; }
    };
    new ResizeObserver(() => { this.view.resize(); this.draw(); }).observe(canvas);
  }
}