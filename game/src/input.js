// Scrap Rocket — mouse + keyboard. One job: translate clicks and keys into
// game actions. All geometry mirrors render.js so hit areas match the pixels.
import {
  CANVAS_W, CANVAS_H, TOOLBAR, GRID_COLS, GRID_ROWS, CELL, GRID_X0, GRID_Y0,
  GROUND_Y,
} from './config.js';
import { PART_ORDER } from './parts.js';

function toLogical(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * CANVAS_W,
    y: ((clientY - rect.top) / rect.height) * CANVAS_H,
  };
}

function toolbarHit(x, y) {
  for (let i = 0; i < PART_ORDER.length; i++) {
    const by = TOOLBAR.y + 58 + i * 44;
    if (x >= TOOLBAR.x + 10 && x <= TOOLBAR.x + TOOLBAR.w - 10 && y >= by && y <= by + 40) {
      return PART_ORDER[i];
    }
  }
  return null;
}

function gridHit(x, y) {
  if (x < GRID_X0 || x >= GRID_X0 + GRID_COLS * CELL) return null;
  if (y < GRID_Y0 || y >= GROUND_Y) return null;
  const col = Math.floor((x - GRID_X0) / CELL);
  const row = GRID_ROWS - 1 - Math.floor((y - GRID_Y0) / CELL);
  return { col, row };
}

export function attachInput(canvas, state, actions) {
  canvas.addEventListener('mousemove', (e) => {
    const { x, y } = toLogical(canvas, e.clientX, e.clientY);
    if (state.mode === 'build') {
      state.builder.hover = gridHit(x, y);
    }
  });

  canvas.addEventListener('click', (e) => {
    const { x, y } = toLogical(canvas, e.clientX, e.clientY);
    if (state.mode !== 'build') return;
    const partId = toolbarHit(x, y);
    if (partId) {
      actions.selectPart(partId);
      return;
    }
    // LAUNCH / CLEAR buttons.
    if (x >= 1040 && x <= 1180 && y >= 672 && y <= 728) {
      actions.launch();
      return;
    }
    if (x >= 1190 && x <= 1264 && y >= 672 && y <= 728) {
      actions.clearBuild();
      return;
    }
    const slot = gridHit(x, y);
    if (slot) actions.clickSlot(slot.col, slot.row);
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key;
    if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      if (state.mode === 'build') actions.launch();
      else if (state.mode === 'result') actions.flyAgain();
    } else if (k === 'r' || k === 'R') {
      actions.rebuild();
    } else if (k === 'p' || k === 'P') {
      actions.togglePause();
    } else if (k === 'm' || k === 'M') {
      actions.toggleMute();
    }
  });
}
