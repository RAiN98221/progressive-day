import { progressColor } from "./clock.mjs";

// The logo: the mini bar in the dark palette, with the percent in white
// seven-segment digits over it. icon.png is this drawing at 52%; the settings
// sidebar and the alarm notification draw it with the current percent.
// Coordinates are for 128 x 128: 96 px of artwork inside 16 px of padding.
const blockCount = 5;
const segmentsOf = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];

function segment(context, digit, x, y, width, height, thickness) {
  const t = thickness, half = height / 2 - t * 0.9;
  const shapes = {
    a: [x + t * 0.6, y, width - t * 1.2, t],
    g: [x + t * 0.6, y + height / 2 - t / 2, width - t * 1.2, t],
    d: [x + t * 0.6, y + height - t, width - t * 1.2, t],
    f: [x, y + t * 0.6, t, half],
    b: [x + width - t, y + t * 0.6, t, half],
    e: [x, y + height / 2 + t * 0.3, t, half],
    c: [x + width - t, y + height / 2 + t * 0.3, t, half]
  };
  for (const key of segmentsOf[digit]) {
    context.beginPath();
    context.roundRect(...shapes[key], t / 3);
    context.fill();
  }
}

export function drawLogo(context, percent) {
  const width = 14, gap = 6, left = 17, top = 20, height = 88;
  for (let index = 0; index < blockCount; index++) {
    const x = left + index * (width + gap);
    const lit = Math.max(0, Math.min(1, percent / (100 / blockCount) - index));
    context.globalAlpha = 0.55;
    context.fillStyle = "#546b82";
    context.beginPath();
    context.roundRect(x, top, width, height, 4);
    context.fill();
    const litHeight = Math.round(height * lit);
    if (litHeight > 0) {
      context.globalAlpha = 1;
      context.fillStyle = progressColor((index + 0.5) / blockCount, true);
      context.beginPath();
      context.roundRect(x, top + height - litHeight, width, litHeight, 4);
      context.fill();
    }
  }
  // One or two digits are 34 px wide, 14 px apart; "100" is narrower to fit.
  const digits = String(Math.round(Math.max(0, Math.min(100, percent)))).split("").map(Number);
  const [digitWidth, space, thickness] = digits.length === 3 ? [28, 6, 8] : [34, 14, 9];
  const start = 64 - (digits.length * digitWidth + (digits.length - 1) * space) / 2;
  const place = draw => digits.forEach((digit, index) => draw(digit, start + index * (digitWidth + space)));
  // A dark outline keeps the digits readable over lit and unlit blocks.
  context.globalAlpha = 1;
  context.fillStyle = "#102138";
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) {
    place((digit, x) => segment(context, digit, x + dx, 35 + dy, digitWidth, 58, thickness));
  }
  context.globalAlpha = 0.95;
  context.fillStyle = "#f5f9ff";
  place((digit, x) => segment(context, digit, x, 35, digitWidth, 58, thickness));
  context.globalAlpha = 1;
}
