// VOID — chunky pixel-eye companion for Scriptable
// Version 0.4 | Medium Home Screen widget (2 × 4 app icons)
// iOS 17+ supports the interactive widget action used below.

const W = 338;
const EYE_H = 128;
const CELL = 7;
const BLACK = new Color("#030303");
const WHITE = new Color("#FFFFFF");
const STATE_FILE = "void_state.json";

const LEFT_EYE = [
  "000001111111100000",
  "000111111111111000",
  "001111111111111100",
  "011111111111111110",
  "111111111111111110",
  "111111111111111110",
  "111111111111111110",
  "111111111111111100",
  "011111111111111100",
  "001111111111111000",
  "000111111111110000",
  "000011111111100000",
  "000001111111000000",
  "000000111110000000",
  "000000011100000000",
  "000000001000000000"
];
const RIGHT_EYE = LEFT_EYE.map(row => row.split("").reverse().join(""));

const fm = FileManager.local();
const statePath = fm.joinPath(fm.libraryDirectory(), STATE_FILE);

function loadState() {
  try {
    if (!fm.fileExists(statePath)) return { pets: 0, lastPet: 0 };
    const s = JSON.parse(fm.readString(statePath));
    return {
      pets: Number.isFinite(s.pets) ? Math.max(0, s.pets) : 0,
      lastPet: Number.isFinite(s.lastPet) ? Math.max(0, s.lastPet) : 0
    };
  } catch (e) {
    console.warn("VOID state reset: " + e);
    return { pets: 0, lastPet: 0 };
  }
}

function saveState(s) {
  fm.writeString(statePath, JSON.stringify(s));
}

function drawEye(ctx, mask, x, y, cell, glowAlpha) {
  // Restrained phosphor halo, then hard-edged white pixel blocks.
  for (let r = 0; r < mask.length; r++) {
    for (let c = 0; c < mask[r].length; c++) {
      if (mask[r][c] !== "1") continue;
      const px = x + c * cell;
      const py = y + r * cell;
      ctx.setFillColor(new Color("#DFFFF0", glowAlpha));
      ctx.fillRect(new Rect(px - 5, py - 5, cell + 10, cell + 10));
      ctx.setFillColor(new Color("#EFFFF7", glowAlpha * 0.7));
      ctx.fillRect(new Rect(px - 2, py - 2, cell + 4, cell + 4));
    }
  }
  for (let r = 0; r < mask.length; r++) {
    for (let c = 0; c < mask[r].length; c++) {
      if (mask[r][c] !== "1") continue;
      ctx.setFillColor(WHITE);
      ctx.fillRect(new Rect(x + c * cell, y + r * cell, cell, cell));
    }
  }
}

function drawClosedEye(ctx, x, y, width, cell) {
  const shape = [1, 2, 3, 4, 5, 4, 3, 2, 1];
  const sx = x + (width - shape.length * cell) / 2;
  for (let i = 0; i < shape.length; i++) {
    const thickness = shape[i] * 2;
    ctx.setFillColor(WHITE);
    ctx.fillRect(new Rect(sx + i * cell, y + 48 + (5 - shape[i]) * 2, cell, thickness));
  }
}

function renderFace(now, state) {
  const ctx = new DrawContext();
  ctx.size = new Size(W, EYE_H);
  ctx.opaque = true;
  ctx.respectScreenScale = true;
  ctx.setFillColor(BLACK);
  ctx.fillRect(new Rect(0, 0, W, EYE_H));

  const eyeWidth = LEFT_EYE[0].length * CELL;
  const eyeHeight = LEFT_EYE.length * CELL;
  const gap = 22;
  const pairWidth = eyeWidth * 2 + gap;
  const leftX = Math.round((W - pairWidth) / 2);
  const rightX = leftX + eyeWidth + gap;

  const hour = now.getHours();
  const sleeping = hour >= 1 && hour < 6;
  const recentlyPetted = state.lastPet > 0 && now.getTime() - state.lastPet < 90 * 1000;
  const glow = recentlyPetted ? 0.16 : 0.075;

  // Small static offset based on time. This is not a continuous animation:
  // iOS decides when the widget snapshot is refreshed.
  const bobStep = Math.floor(now.getMinutes() / 10) % 3;
  const yOffset = [0, -2, 0][bobStep];
  const topY = Math.round((EYE_H - eyeHeight) / 2) + yOffset;

  if (sleeping) {
    drawClosedEye(ctx, leftX, topY, eyeWidth, CELL);
    drawClosedEye(ctx, rightX, topY, eyeWidth, CELL);
  } else {
    drawEye(ctx, LEFT_EYE, leftX, topY, CELL, glow);
    drawEye(ctx, RIGHT_EYE, rightX, topY, CELL, glow);
  }

  // Very faint CRT scanlines, without extra labels or dashboard elements.
  ctx.setFillColor(new Color("#000000", 0.045));
  for (let y = 2; y < EYE_H; y += 4) {
    ctx.fillRect(new Rect(0, y, W, 1));
  }
  return ctx.getImage();
}

async function main() {
  const files = FileManager.local();
  let state = loadState();

  // Match Scriptable's documented interactive-widget pattern:
  // read args.widgetAction?.id, update persistent state, then return.
  let action = args.widgetAction?.id;
  if (config.runsInWidget && action === "pet") {
    state.pets += 1;
    state.lastPet = Date.now();
    saveState(state);
    return;
  }

  // Optional fallback for older iOS versions; the user's iOS 27 supports
  // native interactive widget actions, so this path is normally unused.
  if (config.runsInWidget && parseInt(Device.systemVersion(), 10) < 17 &&
      args.queryParameters?.petVoid === "true") {
    state.pets += 1;
    state.lastPet = Date.now();
    saveState(state);
    return;
  }

  const widget = new ListWidget();
  widget.backgroundColor = BLACK;
  widget.setPadding(0, 0, 0, 0);
  widget.spacing = 0;

  const face = widget.addStack();
  face.size = new Size(W, EYE_H);
  face.addImage(renderFace(new Date(), state)).imageSize = new Size(W, EYE_H);

  widget.addSpacer(1);

  // One discreet, real control only — no HUD, meters, labels or button row.
  const controlRow = widget.addStack();
  controlRow.size = new Size(W, 22);
  controlRow.centerAlignContent();
  controlRow.addSpacer();

  const petButton = controlRow.addStack();
  petButton.size = new Size(26, 22);
  petButton.centerAlignContent();
  petButton.backgroundColor = new Color("#FFFFFF", 0.055);
  petButton.cornerRadius = 8;
  const heart = petButton.addText("♡");
  heart.font = Font.systemFont(15);
  heart.textColor = new Color("#FFFFFF", 0.82);
  heart.centerAlignText();
  petButton.setAction("Погладить VOID", { id: "pet" });

  controlRow.addSpacer();

  if (parseInt(Device.systemVersion(), 10) < 17) {
    widget.url = URLScheme.forRunningScript() + "?petVoid=true";
  }

  widget.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);

  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    await widget.presentMedium();
  }
  Script.complete();
}

await main();