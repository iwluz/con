// VOID — pixel-eye companion for Scriptable
// Version 0.2 | Designed for the Medium iOS widget (2 × 4 app icons)
// Paste this file into a Scriptable script named "VOID".
// Requires iOS/iPadOS 17+ for the tap interaction.

const fm = FileManager.local();
const statePath = fm.joinPath(fm.documentsDirectory(), "void_state.json");

// Medium widget point dimensions on the target iPhone layout.
// DrawContext scales this canvas for the device's Retina screen.
const W = 338;
const H = 158;
const CELL = 7;

const BLACK = new Color("#030303");
const WHITE = new Color("#FFFFFF");

// Chunky silhouettes inspired by the user's sketch: full white fill,
// no outline-only eyes, pupils, mouth, nose, body or decorative UI.
// The left eye tapers toward the center; the right eye is its mirror.
const LEFT_EYE = [
  "001111111111100000",
  "011111111111111000",
  "111111111111111100",
  "111111111111111110",
  "111111111111111110",
  "011111111111111100",
  "001111111111111000",
  "000111111111110000",
  "000011111111100000",
  "000001111111000000",
  "000000111110000000",
  "000000011100000000",
];
const RIGHT_EYE = LEFT_EYE.map(row => row.split("").reverse().join(""));

function defaultState() {
  return {
    version: 1,
    pets: 0,
    lastPet: 0,
  };
}

function readState() {
  try {
    if (!fm.fileExists(statePath)) return defaultState();
    const parsed = JSON.parse(fm.readString(statePath));
    return {
      version: 1,
      pets: Number.isFinite(parsed.pets) ? Math.max(0, parsed.pets) : 0,
      lastPet: Number.isFinite(parsed.lastPet) ? Math.max(0, parsed.lastPet) : 0,
    };
  } catch (error) {
    console.warn("VOID: state file could not be read; using defaults. " + error);
    return defaultState();
  }
}

function saveState(state) {
  try {
    fm.writeString(statePath, JSON.stringify(state));
  } catch (error) {
    console.error("VOID: failed to save state. " + error);
  }
}

function drawPixel(ctx, x, y, size, color) {
  ctx.setFillColor(color);
  ctx.fillRect(new Rect(x, y, size, size));
}

function drawEye(ctx, mask, x, y, cell, pixelHeight, glowBoost) {
  const rowCount = mask.length;
  const colCount = mask[0].length;
  const outerGlow = glowBoost ? 0.10 : 0.055;
  const innerGlow = glowBoost ? 0.18 : 0.10;

  // Two very restrained square-halo layers create a phosphor glow.
  // The hard white blocks are painted last to keep the pixel edges crisp.
  for (let row = 0; row < rowCount; row++) {
    for (let col = 0; col < colCount; col++) {
      if (mask[row][col] !== "1") continue;
      const px = x + col * cell;
      const py = y + row * pixelHeight;
      drawPixel(ctx, px - 5, py - 5, cell + 10, new Color("#CFFFF0", outerGlow));
      drawPixel(ctx, px - 2, py - 2, cell + 4, new Color("#E8FFF3", innerGlow));
    }
  }

  for (let row = 0; row < rowCount; row++) {
    for (let col = 0; col < colCount; col++) {
      if (mask[row][col] !== "1") continue;
      drawPixel(ctx, x + col * cell, y + row * pixelHeight, cell, WHITE);
    }
  }
}

function drawClosedEye(ctx, x, y, width, cell) {
  // Closed eyelid made from large, hard square pixels.
  const profile = [1, 2, 3, 4, 5, 4, 3, 2, 1];
  const totalWidth = profile.length * cell;
  const startX = x + (width - totalWidth) / 2;
  const centerY = y + 4 * cell;

  for (let i = 0; i < profile.length; i++) {
    const thickness = Math.max(2, profile[i]);
    const offset = (5 - profile[i]);
    ctx.setFillColor(new Color("#DFFFF0", 0.08));
    ctx.fillRect(new Rect(startX + i * cell - 3, centerY + offset - 3, cell + 6, thickness + 6));
    ctx.setFillColor(WHITE);
    ctx.fillRect(new Rect(startX + i * cell, centerY + offset, cell, thickness));
  }
}

function makeEyes(now, state) {
  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.opaque = true;
  ctx.respectScreenScale = true;
  ctx.setFillColor(BLACK);
  ctx.fillRect(new Rect(0, 0, W, H));

  const hour = now.getHours();
  const minute = now.getMinutes();
  const asleep = hour >= 0 && hour < 6;
  const sleepy = !asleep && (hour >= 22 || hour < 7);
  const justPetted = state.lastPet > 0 && (now.getTime() - state.lastPet) < 2 * 60 * 1000;

  // A subtle positional phase gives a slow idle bob whenever iOS refreshes.
  // Widgets cannot run a continuous animation loop; iOS controls refreshes.
  const bobPhase = Math.floor(minute / 5) % 4;
  const bob = [0, -CELL, 0, CELL][bobPhase];

  // A short time window provides occasional blink frames on refresh.
  // It is best-effort: iOS may defer or skip the requested refresh.
  const blink = !asleep && (minute % 23 === 0) && now.getSeconds() < 25;

  const eyeWidth = LEFT_EYE[0].length * CELL;
  const gap = 24;
  const pairWidth = eyeWidth * 2 + gap;
  const startX = (W - pairWidth) / 2;
  const pixelHeight = sleepy ? 6 : CELL;
  const renderedHeight = LEFT_EYE.length * pixelHeight;
  const startY = Math.round((H - renderedHeight) / 2) + bob;

  if (asleep || blink) {
    drawClosedEye(ctx, startX, startY, eyeWidth, CELL);
    drawClosedEye(ctx, startX + eyeWidth + gap, startY, eyeWidth, CELL);
  } else {
    drawEye(ctx, LEFT_EYE, startX, startY, CELL, pixelHeight, justPetted);
    drawEye(ctx, RIGHT_EYE, startX + eyeWidth + gap, startY, CELL, pixelHeight, justPetted);
  }

  // Very faint CRT scanlines; no text, frames, meters or status labels.
  ctx.setFillColor(new Color("#000000", 0.075));
  for (let y = 2; y < H; y += 4) {
    ctx.fillRect(new Rect(0, y, W, 1));
  }

  return ctx.getImage();
}

async function main() {
  const state = readState();
  const action = args.widgetAction;

  // The whole eye area is the one interaction target.
  // Do not gate this on widgetParameter: both can be present at once.
  if (action && action.id === "pet") {
    state.pets += 1;
    state.lastPet = Date.now();
    saveState(state);
  }

  const widget = new ListWidget();
  widget.backgroundColor = BLACK;
  widget.setPadding(0, 0, 0, 0);
  widget.spacing = 0;

  const eyeStack = widget.addStack();
  eyeStack.size = new Size(W, H);
  const renderTime = new Date();
  const asleep = renderTime.getHours() >= 0 && renderTime.getHours() < 6;
  const isBlinkFrame = !asleep && (renderTime.getMinutes() % 23 === 0) && renderTime.getSeconds() < 25;
  const image = eyeStack.addImage(makeEyes(renderTime, state));
  image.imageSize = new Size(W, H);
  image.resizable = true;
  image.applyFittingContentMode();
  eyeStack.setAction("Pet VOID", { id: "pet" });

  // Request refreshes for time-based expressions and idle-frame changes.
  // The operating system still decides the actual refresh schedule.
  widget.refreshAfterDate = new Date(Date.now() + (isBlinkFrame ? 60 * 1000 : 15 * 60 * 1000));

  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    await widget.presentMedium();
  }
  Script.complete();
}

await main();