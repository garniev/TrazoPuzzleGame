'use strict';

globalThis.Trazo = { LevelGenerator, GameModel };

if (typeof document !== 'undefined') {
	globalThis.trazoApp = new GameController();

	if ('serviceWorker' in navigator) {
		window.addEventListener('load', () => {
			navigator.serviceWorker.register('./sw.js').catch(() => {});
		});
	}
}
