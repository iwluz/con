// VOID — chunky pixel eyes for Scriptable
// Version 0.3 | Medium widget (2 × 4 app icons)
// IMPORTANT: iOS Home Screen widgets are snapshots, not continuously animated views.
// This script changes its expression when iOS refreshes it; it cannot animate every frame.

const W = 338;
const H = 158;
const CELL = 7;
const BLACK = new Color("#030303");
const WHITE = new Color("#FFFFFF");

// Filled, large-pixel eye silhouettes. Each "1" is a solid white square.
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

function drawMask(ctx, mask, x, y, cell, glow = 0.07) {
  // Soft phosphor halo behind the crisp, square pixels.
  for (let r = 0; r < mask.length; r++) {
    for (let c = 0; c < mask[r].length; c++) {
      if (mask[r][c] !== "1") continue;
      const px = x + c * cell;
      const py = y + r * cell;
      ctx.setFillColor(new Color("#DFFFF0", glow));
      ctx.fillRect(new Rect(px - 5, py - 5, cell + 10, cell + 10));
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

function drawClosedLid(ctx, x, y, width, cell) {
  // A deliberately simple pixel eyelid, used only during the sleep period.
  const pixels = [1, 2, 3, 4, 5, 4, 3, 2, 1];
  const startX = x + (width - pixels.length * cell) / 2;
  const baseY = y + 7 * cell;
  for (let i = 0; i < pixels.length; i++) {
    ctx.setFillColor(WHITE);
    ctx.fillRect(new Rect(startX + i * cell, baseY + (5 - pixels[i]), cell, Math.max(2, pixels[i])));
  }
}

function renderEyes(now) {
  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.opaque = true;
  ctx.respectScreenScale = true;
  ctx.setFillColor(BLACK);
  ctx.fillRect(new Rect(0, 0, W, H));

  const eyeWidth = LEFT_EYE[0].length * CELL;
  const eyeHeight = LEFT_EYE.length * CELL;
  const gap = 22;
  const pairWidth = eyeWidth * 2 + gap;
  const leftX = Math.round((W - pairWidth) / 2);
  const rightX = leftX + eyeWidth + gap;
  const topY = Math.round((H - eyeHeight) / 2);

  // Only close the eyes late at night. No random "blink" that can get stuck
  // on screen when iOS postpones the next widget refresh.
  const hour = now.getHours();
  const sleeping = hour >= 1 && hour < 6;

  if (sleeping) {
    drawClosedLid(ctx, leftX, topY, eyeWidth, CELL);
    drawClosedLid(ctx, rightX, topY, eyeWidth, CELL);
  } else {
    drawMask(ctx, LEFT_EYE, leftX, topY, CELL);
    drawMask(ctx, RIGHT_EYE, rightX, topY, CELL);
  }

  // Subtle CRT scanlines, kept faint so the eyes remain solid white.
  ctx.setFillColor(new Color("#000000", 0.06));
  for (let y = 2; y < H; y += 4) {
    ctx.fillRect(new Rect(0, y, W, 1));
  }
  return ctx.getImage();
}

async function main() {
  const widget = new ListWidget();
  widget.backgroundColor = BLACK;
  widget.setPadding(0, 0, 0, 0);
  widget.spacing = 0;

  const image = widget.addImage(renderEyes(new Date()));
  image.imageSize = new Size(W, H);
  image.resizable = true;
  image.applyFittingContentMode();

  // Refresh request is advisory; iOS decides when the snapshot is refreshed.
  widget.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);

  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    await widget.presentMedium();
  }
  Script.complete();
}

await main();