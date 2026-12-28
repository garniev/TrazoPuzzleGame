'use strict';

class GameView {
  constructor() {
    this.canvas = document.getElementById('board');
    this.context = this.canvas.getContext('2d');
    const elementIds = [
      'level', 'difficulty', 'size', 'connected', 'total', 'time', 'status',
      'progress', 'completed', 'best', 'win', 'win-level', 'stage', 'objective', 'split', 'diagnose', 'win-goal',
      'win-summary', 'theme', 'retry', 'hint', 'next', 'review', 'series', 'chapter', 'metric', 'rules', 'undo', 'reveal', 'replay', 'share', 'share-result'
    ];

    this.elements = Object.fromEntries(
      elementIds.map(id => [id, document.getElementById(id)])
    );
  }

  resize() {
    const size = this.canvas.getBoundingClientRect().width;
    const ratio = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(size * ratio);
    this.canvas.height = Math.round(size * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.width = size;
  }

  cellAt(clientX, clientY, size, rect = this.canvas.getBoundingClientRect()) {
    const column = Math.floor((clientX - rect.left) / rect.width * size);
    const row = Math.floor((clientY - rect.top) / rect.height * size);

    return column < 0 || row < 0 || column >= size || row >= size ? -1 : row * size + column;
  }

  render(model, hint = null) {
    const context = this.context;
    const theme = document.documentElement.dataset.theme;
    if (this.theme !== theme) {
      const styles = getComputedStyle(document.documentElement);
      this.palette = Object.fromEntries(['soft','line','accent','error','paper','bg','ink'].map(name => [name, styles.getPropertyValue('--' + name).trim()]));
      this.theme = theme;
    }
    const color = name => this.palette[name];
    const cellSize = this.width / model.size;
    const center = cell => [
      (cell % model.size + .5) * cellSize,
      (Math.floor(cell / model.size) + .5) * cellSize
    ];

    context.clearRect(0, 0, this.width, this.width);
    context.fillStyle = color('soft');
    const displayedPath = hint?.review || model.path;
    for (const cell of displayedPath) {
      context.fillRect(
        cell % model.size * cellSize + 1,
        Math.floor(cell / model.size) * cellSize + 1,
        cellSize - 2,
        cellSize - 2
      );
    }

    context.strokeStyle = color('line');
    context.lineWidth = 1;
    context.beginPath();
    for (let index = 1; index < model.size; index++) {
      context.moveTo(index * cellSize, 0);
      context.lineTo(index * cellSize, this.width);
      context.moveTo(0, index * cellSize);
      context.lineTo(this.width, index * cellSize);
    }
    context.stroke();

    const drawRoute = (route, ink, alpha) => {
      if (!route.length) {
        return;
      }
      context.globalAlpha = alpha;
      context.strokeStyle = ink;
      context.fillStyle = ink;
      context.lineWidth = Math.max(4, cellSize * .09);
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.beginPath();

      route.forEach((cell, index) => {
        const [horizontal, vertical] = center(cell);

        if (index) {
          context.lineTo(horizontal, vertical);
        } else {
          context.moveTo(horizontal, vertical);
        }
      });

      context.stroke();

      for (const cell of [route[0], route[route.length - 1]]) {
        const [horizontal, vertical] = center(cell);

        context.beginPath();
        context.arc(horizontal, vertical, cellSize * .045, 0, Math.PI * 2);
        context.fill();
      }

      context.globalAlpha = 1;
    };

    for (const edge of model.walls || []) {
      const [first, second] = edge.split(':').map(Number);
      const [horizontal, vertical] = center(first);
      const side = second === first + 1;
      context.strokeStyle = color('ink'); context.lineWidth = Math.max(3, cellSize * .07);
      context.beginPath();
      context.moveTo(horizontal + (side ? .5 : -.46) * cellSize, vertical + (side ? -.46 : .5) * cellSize);
      context.lineTo(horizontal + (side ? .5 : .46) * cellSize, vertical + (side ? .46 : .5) * cellSize);
      context.stroke();
    }
    if (hint?.route) drawRoute(hint.route, color('accent'), .35);
    drawRoute(displayedPath, color('accent'), 1);
    const marker = hint?.cell ?? model.errorCell;
    if (Number.isInteger(marker) && marker >= 0) {
      const [horizontal, vertical] = center(marker);
      context.strokeStyle = color(hint && !hint.review ? 'accent' : 'error'); context.lineWidth = 3;
      context.setLineDash(hint ? [4, 3] : []);
      context.strokeRect(horizontal - cellSize * .4, vertical - cellSize * .4, cellSize * .8, cellSize * .8);
      context.setLineDash([]);
    }

    for (const [index, cell] of (model.duel || []).entries()) {
      const [horizontal, vertical] = center(cell);
      context.font = 'bold ' + Math.floor(cellSize * .24) + 'px sans-serif';
      context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillStyle = color('ink');
      context.fillText(index ? 'B' : 'A', horizontal + cellSize * .25, vertical - cellSize * .22);
    }
    for (const [cell, number] of model.clues) {
      const [horizontal, vertical] = center(cell);
      const reached = hint?.review ? displayedPath.includes(cell) : model.visited.has(cell);
      const radius = Math.max(10, cellSize * .205);
      context.beginPath();
      context.arc(horizontal, vertical, radius, 0, Math.PI * 2);
      context.fillStyle = color(reached ? 'accent' : 'paper');
      context.fill();
      context.strokeStyle = color(number === model.next || reached ? 'accent' : 'line');
      context.lineWidth = number === model.next ? 2 : 1.4;
      context.stroke();
      context.fillStyle = reached
        ? color(document.documentElement.dataset.theme === 'dark' ? 'bg' : 'paper')
        : color('ink');
      context.font = '500 ' + Math.max(11, Math.floor(cellSize * .19)) + 'px "Avenir Next", "Trebuchet MS", sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(String(number), horizontal, vertical + 1);
    }

    const elements = this.elements;
    const location = cell => 'row ' + (Math.floor(cell / model.size) + 1) + ', column ' + (cell % model.size + 1);
    if (this.board !== model) {
      elements.difficulty.textContent = model.difficulty;
      elements.size.textContent = model.size + ' \u00d7 ' + model.size;
      const clues = [...model.clues].map(([cell, number]) => number + ': ' + location(cell));
      const walls = [...model.walls].map(edge => 'Wall between ' + edge.split(':').map(cell => location(Number(cell))).join(' and '));
      const marks = (model.duel || []).map((cell, index) => (index ? 'B: ' : 'A: ') + location(cell));
      this.canvas.setAttribute('aria-label', ['Board ' + model.size + ' by ' + model.size, ...clues, ...walls, ...marks].join('. '));
      this.board = model;
    }
    if (model.mode === 'logic') elements.time.textContent = model.path.length;
    elements.connected.textContent = model.next - 1;
    elements.total.textContent = '/ ' + model.count;
    const tip = model.path.at(-1);
    const status = model.won ? 'Path complete' : [hint?.message || model.error, hint?.cell != null ? location(hint.cell) : '', tip != null ? 'Tip: ' + location(tip) : '', 'Next: ' + model.next].filter(Boolean).join('. ');
    if (elements.status.textContent !== status) elements.status.textContent = status;
    elements.status.dataset.error = String(Boolean(model.error));
    elements.progress.style.width = (model.next - 1) / model.count * 100 + '%';

    elements.progress.parentElement.setAttribute('aria-valuemax', model.count);
    elements.progress.parentElement.setAttribute('aria-valuenow', model.next - 1);

    if (this.won !== model.won) {
      this.hintIcon ??= elements.hint.innerHTML;
      elements.hint.innerHTML = model.won ? '&#8594;' : this.hintIcon;
      elements.hint.dataset.tip = model.won ? 'Continue' : 'Hint';
      elements.hint.setAttribute('aria-label', elements.hint.dataset.tip);
      this.won = model.won;
    }
    elements.undo.hidden = model.mode !== 'logic';
    elements.undo.disabled = !model.path.length || model.won;
    elements.reveal.disabled = model.won;
    elements.retry.disabled = model.won;
  }

  time(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    this.elements.time.textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }
}
