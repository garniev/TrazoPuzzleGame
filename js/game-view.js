'use strict';

class GameView {
  constructor() {
    this.canvas = document.getElementById('board');
    this.context = this.canvas.getContext('2d');
    const elementIds = [
      'level', 'difficulty', 'size', 'connected', 'total', 'time', 'status',
      'progress', 'completed', 'best', 'win', 'win-level',
      'win-summary', 'theme', 'retry', 'hint', 'next', 'review'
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

  cellAt(clientX, clientY, size) {
    const rect = this.canvas.getBoundingClientRect();
    const column = Math.floor((clientX - rect.left) / rect.width * size);
    const row = Math.floor((clientY - rect.top) / rect.height * size);

    return column < 0 || row < 0 || column >= size || row >= size ? -1 : row * size + column;
  }

  render(model, hint = false, hintUsed = false) {
    const context = this.context;
    const styles = getComputedStyle(document.documentElement);
    const color = name => styles.getPropertyValue('--' + name).trim();
    const cellSize = this.width / model.size;
    const center = cell => [
      (cell % model.size + .5) * cellSize,
      (Math.floor(cell / model.size) + .5) * cellSize
    ];

    context.clearRect(0, 0, this.width, this.width);
    context.fillStyle = color('soft');
    for (const cell of model.path) {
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

    if (hint) {
      drawRoute(model.solution, color('accent'), .25);
    }
    drawRoute(model.path, color(model.error ? 'error' : 'accent'), model.active || model.won ? 1 : .55);

    for (const [cell, number] of model.clues) {
      const [horizontal, vertical] = center(cell);
      const reached = model.visited.has(cell);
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
    elements.level.textContent = 'Level ' + model.level;
    elements.difficulty.textContent = model.size <= 3
      ? 'Beginner'
      : model.size <= 5
        ? 'In progress'
        : model.size <= 7
          ? 'Challenge'
          : 'Expert';
    elements.size.textContent = model.size + ' \u00d7 ' + model.size;
    elements.connected.textContent = model.next - 1;
    elements.total.textContent = '/ ' + model.count;
    elements.status.textContent = model.won ? 'Path complete' : model.error || 'Next: ' + model.next;
    elements.status.dataset.error = String(Boolean(model.error));
    elements.progress.style.width = (model.next - 1) / model.count * 100 + '%';

    elements.progress.parentElement.setAttribute('aria-valuemax', model.count);
    elements.progress.parentElement.setAttribute('aria-valuenow', model.next - 1);

    const clueDescriptions = [...model.clues].map(([cell, number]) => {
      const row = Math.floor(cell / model.size) + 1;
      const column = cell % model.size + 1;

      return 'Number ' + number + ': row ' + row + ', column ' + column;
    });

    this.canvas.setAttribute(
      'aria-label',
      'Board ' + model.size + ' by ' + model.size + '. ' + clueDescriptions.join('. ')
    );
    elements.hint.innerHTML = model.won
      ? '&#8594;'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 4.5 4.5"></path></svg>';
    elements.hint.disabled = !model.won && hintUsed;
    elements.hint.dataset.tip = model.won ? 'Next level' : hintUsed ? 'Path hint used' : 'View path';
    elements.hint.setAttribute('aria-label', model.won
      ? 'Next level'
      : hintUsed ? 'Path hint already used' : 'Briefly show path');
    elements.retry.disabled = model.won;
  }

  time(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    this.elements.time.textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }
}
