// VOID — chunky pixel-eye companion for Scriptable
// Version 0.5 | Medium Home Screen widget (2 × 4 app icons)
// Interactive button pattern follows Scriptable's widgetAction/setAction API.

const W = 338;
const EYE_H = 118;
const CELL = 7;
const BLACK = new Color("#030303");
const WHITE = new Color("#FFFFFF");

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

const files = FileManager.local();
const storage = files.joinPath(files.libraryDirectory(), "void_state.json");

function readState() {
  try {
    if (!files.fileExists(storage)) return { pets: 0, lastPet: 0 };
    const saved = JSON.parse(files.readString(storage));
    return {
      pets: Number.isFinite(saved.pets) ? saved.pets : 0,
      lastPet: Number.isFinite(saved.lastPet) ? saved.lastPet : 0
    };
  } catch (error) {
    console.warn("VOID: resetting unreadable state: " + error);
    return { pets: 0, lastPet: 0 };
  }
}

function writeState(state) {
  files.writeString(storage, JSON.stringify(state));
}

// Handle the tap BEFORE building the widget, just like Scriptable's
// Daily Water Tracker example. Scriptable reruns this script with widgetAction.
let action = args.widgetAction?.id;
let state = readState();

if (action === "pet") {
  state.pets += 1;
  state.lastPet = Date.now();
  writeState(state);
  return;
}

function drawEye(ctx, mask, x, y, cell, glowAlpha) {
  // Soft halo blocks first; solid white square pixels on top.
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
    ctx.setFillColor(WHITE);
    ctx.fillRect(new Rect(sx + i * cell, y + 49 + (5 - shape[i]) * 2, cell, shape[i] * 2));
  }
}

function renderFace(now, petState) {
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
  const pettedRecently = petState.lastPet > 0 && now.getTime() - petState.lastPet < 90 * 1000;
  const glow = pettedRecently ? 0.18 : 0.075;

  // Tiny position changes only appear when iOS refreshes the widget snapshot.
  const bob = [0, -2, 0, 2][Math.floor(now.getMinutes() / 5) % 4];
  const topY = Math.round((EYE_H - eyeHeight) / 2) + bob;

  if (sleeping) {
    drawClosedEye(ctx, leftX, topY, eyeWidth, CELL);
    drawClosedEye(ctx, rightX, topY, eyeWidth, CELL);
  } else {
    drawEye(ctx, LEFT_EYE, leftX, topY, CELL, glow);
    drawEye(ctx, RIGHT_EYE, rightX, topY, CELL, glow);
  }

  // Barely visible CRT scanlines; no labels, meters or extra decoration.
  ctx.setFillColor(new Color("#000000", 0.045));
  for (let y = 2; y < EYE_H; y += 4) {
    ctx.fillRect(new Rect(0, y, W, 1));
  }
  return ctx.getImage();
}

function addPetControl(container) {
  // Same stack-based control pattern as the supplied Scriptable example.
  const button = container.addStack();
  button.size = new Size(34, 30);
  button.cornerRadius = 9;
  button.backgroundColor = new Color("#FFFFFF", 0.14);
  button.centerAlignContent();

  const symbol = SFSymbol.named("heart.fill");
  symbol.applySemiboldWeight();
  const icon = button.addImage(symbol.image);
  icon.imageSize = new Size(14, 14);
  icon.tintColor = Color.white();

  button.setAction("Погладить VOID", { id: "pet" });
}

const now = new Date();
const widget = new ListWidget();
widget.backgroundColor = BLACK;
widget.setPadding(0, 0, 0, 0);
widget.spacing = 0;

const eyes = widget.addStack();
eyes.size = new Size(W, EYE_H);
const faceImage = eyes.addImage(renderFace(now, state));
faceImage.imageSize = new Size(W, EYE_H);
faceImage.resizable = true;
faceImage.applyFittingContentMode();

widget.addSpacer(3);

const controls = widget.addStack();
controls.size = new Size(W, 30);
controls.centerAlignContent();
controls.addSpacer();
addPetControl(controls);
controls.addSpacer();

widget.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);

if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();