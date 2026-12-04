// frameGen.ts
// Draws photo-strip frames in the browser (a TypeScript port of tools/frames/make_frame.py).
// A frame is a transparent PNG: the artwork around four (or six) see-through photo windows
// that sit EXACTLY where the Editor puts the photos.
//
// Used for: the extra built-in frames, and the frame designer (frames people make themselves).
// A design is stored as a small FrameSpec (a handful of numbers), so one design works for the
// 4-photo AND the 6-photo strip, and takes almost no storage.

import { drawSticker, type StickerType } from "./stickerShapes";
import { FONTS, fontCss, type FontId } from "./decoAssets";

export type PatternId =
  | "solid"
  | "dots"
  | "stripes"
  | "checker"
  | "grid"
  | "gingham"
  | "hearts"
  | "stars"
  | "gradient"
  | "holo"
  | "sunset";

export const PATTERNS: { id: PatternId; label: string }[] = [
  { id: "solid", label: "SOLID" },
  { id: "dots", label: "DOTS" },
  { id: "stripes", label: "STRIPES" },
  { id: "checker", label: "CHECKER" },
  { id: "grid", label: "GRID" },
  { id: "gingham", label: "GINGHAM" },
  { id: "hearts", label: "HEARTS" },
  { id: "stars", label: "STARS" },
]; // flat patterns only (FADE / HOLO / SUNSET still draw for the built-in frames)

/** patterns that ignore the pattern-size slider */
export const NO_SIZE: PatternId[] = ["solid", "gradient", "holo", "sunset"];

export interface StickerSpec {
  id: string;
  type: StickerType;
  /** centre, as a fraction of the strip (0..1) */
  x: number;
  y: number;
  /** width as a fraction of a 280px strip, so a sticker is the same size on 4 and 6 cuts */
  size: number;
  rot: number;
  color: string;
}

export interface FrameSpec {
  id: string;
  name: string;
  pattern: PatternId;
  bg: string;
  fg: string;
  /** pattern cell in px (at 1x) */
  size: number;
  /** rim around every photo, px at 1x */
  border: number;
  borderColor: string;
  /** rounded photo windows, px at 1x */
  radius: number;
  /** film sprocket holes down both sides */
  film: boolean;
  topText: string;
  bottomText: string;
  textFont: FontId;
  textColour: string;
  stickers: StickerSpec[];
}

export type FrameLayout = "4" | "6";

// ---------------------------------------------------------------------------------------
// THE GEOMETRY (CSS px at 1x). Must match .print-four / .print-six and their grids in Editor.css
// ---------------------------------------------------------------------------------------
export const GEOMETRY: Record<
  FrameLayout,
  { w: number; h: number; windows: [number, number, number, number][]; bandBottom: number }
> = {
  "4": {
    w: 280,
    h: 650,
    windows: [0, 1, 2, 3].map((i) => [14, 32 + i * 140.25, 252, 135.25] as [number, number, number, number]),
    bandBottom: 619, // centre line of the empty strip under the last photo
  },
  "6": {
    w: 420,
    h: 598,
    windows: [32, 202, 372].flatMap((y) =>
      [14, 213].map((x) => [x, y, 193, 164] as [number, number, number, number])
    ),
    bandBottom: 567,
  },
};

type Ctx = CanvasRenderingContext2D;

const roundRectPath = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number) => {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
};

// ---------------------------------------------------------------------------------------
// patterns
// ---------------------------------------------------------------------------------------
function stamp(ctx: Ctx, W: number, H: number, cell: number, fg: string, shape: (r: number) => void) {
  ctx.fillStyle = fg;
  let row = 0;
  for (let y = cell / 2; y < H + cell; y += cell * 0.62, row++) {
    for (let x = cell / 2 + (row % 2 ? cell / 2 : 0) - cell; x < W + cell; x += cell) {
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      shape(cell * 0.3);
      ctx.fill();
      ctx.restore();
    }
  }
}

function paintPattern(ctx: Ctx, W: number, H: number, spec: FrameSpec, scale: number) {
  const cell = Math.max(4, Math.round(spec.size * scale));
  ctx.fillStyle = spec.bg;
  ctx.fillRect(0, 0, W, H);

  switch (spec.pattern) {
    case "solid":
      break;

    case "stripes": {
      ctx.fillStyle = spec.fg;
      for (let s = -H; s < W + H; s += cell * 2) {
        ctx.beginPath();
        ctx.moveTo(s, 0);
        ctx.lineTo(s + cell, 0);
        ctx.lineTo(s + cell - H, H);
        ctx.lineTo(s - H, H);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case "checker": {
      ctx.fillStyle = spec.fg;
      for (let y = 0; y * cell < H; y++)
        for (let x = 0; x * cell < W; x++)
          if ((x + y) % 2 === 0) ctx.fillRect(x * cell, y * cell, cell, cell);
      break;
    }

    case "grid": {
      const t = Math.max(1, Math.round(cell * 0.07));
      ctx.fillStyle = spec.fg;
      for (let x = 0; x < W; x += cell) ctx.fillRect(x, 0, t, H);
      for (let y = 0; y < H; y += cell) ctx.fillRect(0, y, W, t);
      break;
    }

    case "gingham": {
      ctx.fillStyle = spec.fg;
      ctx.globalAlpha = 0.5;
      for (let x = 0; x * cell < W; x += 2) ctx.fillRect(x * cell, 0, cell, H);
      for (let y = 0; y * cell < H; y += 2) ctx.fillRect(0, y * cell, W, cell);
      ctx.globalAlpha = 1;
      break;
    }

    case "hearts":
      stamp(ctx, W, H, cell, spec.fg, (r) => {
        for (let i = 0; i <= 40; i++) {
          const t = (i / 40) * Math.PI * 2;
          const x = (16 * Math.sin(t) ** 3 * r) / 16;
          const y = (-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * r) / 16;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      });
      break;

    case "stars":
      stamp(ctx, W, H, cell, spec.fg, (r) => {
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 === 0 ? r : r * 0.42;
          const a = (Math.PI / 5) * i - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
      });
      break;

    case "dots":
      stamp(ctx, W, H, cell, spec.fg, (r) => ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2));
      break;

    case "gradient": {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, spec.bg);
      g.addColorStop(1, spec.fg);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      break;
    }

    case "holo": {
      const g = ctx.createLinearGradient(0, 0, W, H);
      ["#ffd1ec", "#c9f7ff", "#e8d1ff", "#fffbc9", "#ffd1ec"].forEach((c, i, a) =>
        g.addColorStop(i / (a.length - 1), c)
      );
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      break;
    }

    case "sunset": {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#2b0a3d");
      g.addColorStop(0.55, "#ff1694");
      g.addColorStop(1, "#ffb347");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      break;
    }
  }
}

// ---------------------------------------------------------------------------------------
// the frame
// ---------------------------------------------------------------------------------------

/** window rectangles in px for this scale (rounded exactly like make_frame.py) */
export function windowsPx(layout: FrameLayout, scale: number): [number, number, number, number][] {
  return GEOMETRY[layout].windows.map(
    ([x, y, w, h]) =>
      [Math.round(x * scale), Math.round(y * scale), Math.round(w * scale), Math.round(h * scale)] as [
        number,
        number,
        number,
        number,
      ]
  );
}

export function renderFrame(layout: FrameLayout, spec: FrameSpec, scale: number): HTMLCanvasElement {
  const G = GEOMETRY[layout];
  const W = Math.round(G.w * scale);
  const H = Math.round(G.h * scale);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  paintPattern(ctx, W, H, spec, scale);

  const wins = windowsPx(layout, scale);

  // rim around every photo
  if (spec.border > 0) {
    const b = Math.round(spec.border * scale);
    ctx.fillStyle = spec.borderColor;
    wins.forEach(([x, y, w, h]) => {
      roundRectPath(ctx, x - b, y - b, w + b * 2, h + b * 2, spec.radius * scale + b);
      ctx.fill();
    });
  }

  // the photo windows are TRANSPARENT
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";
  wins.forEach(([x, y, w, h]) => {
    roundRectPath(ctx, x, y, w, h, spec.radius * scale);
    ctx.fill();
  });
  ctx.restore();

  // film sprocket holes
  if (spec.film) {
    ctx.fillStyle = "#f5f5f5";
    const hw = 6 * scale;
    const hh = 9 * scale;
    for (let y = 8 * scale; y < H - 6 * scale; y += 18 * scale) {
      [(14 * scale - hw) / 2, W - (14 * scale + hw) / 2].forEach((x) => {
        roundRectPath(ctx, x, y, hw, hh, 1.5 * scale);
        ctx.fill();
      });
    }
  }

  // stickers sit on top of everything (they may overlap a window corner on purpose)
  spec.stickers.forEach((s) => {
    drawSticker(ctx, s.type, s.x * W, s.y * H, s.size * 280 * scale, s.rot, s.color);
  });

  // text in the empty bands above the first photo and under the last
  const font = FONTS.find((f) => f.id === spec.textFont) ?? FONTS[0];
  const drawText = (raw: string, cy: number, px: number) => {
    const text = font.lowercaseOnly ? raw.toLowerCase() : raw;
    if (!text.trim()) return;
    ctx.fillStyle = spec.textColour;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let size = px * scale;
    ctx.font = `${font.weight} ${size}px ${fontCss(font)}`;
    const max = W - 36 * scale;
    const m = ctx.measureText(text).width;
    if (m > max) {
      size *= max / m;
      ctx.font = `${font.weight} ${size}px ${fontCss(font)}`;
    }
    ctx.fillText(text, W / 2, cy);
  };
  drawText(spec.topText, 16 * scale, 14);
  drawText(spec.bottomText, G.bandBottom * scale, 22);

  return canvas;
}

export const frameDataUrl = (layout: FrameLayout, spec: FrameSpec, scale = 3) =>
  renderFrame(layout, spec, scale).toDataURL("image/png");

// ---------------------------------------------------------------------------------------
// helpers + defaults
// ---------------------------------------------------------------------------------------
export const newId = () => Math.random().toString(36).slice(2, 9);

const sticker = (type: StickerType, x: number, y: number, size: number, rot: number, color: string): StickerSpec => ({
  id: newId(),
  type,
  x,
  y,
  size,
  rot,
  color,
});

export function blankSpec(): FrameSpec {
  return {
    id: `my-${Date.now().toString(36)}`,
    name: "MY FRAME",
    pattern: "solid",
    bg: "#272727",
    fg: "#8a8a8a",
    size: 28,
    border: 3,
    borderColor: "#f5f5f5",
    radius: 0,
    film: false,
    topText: "",
    bottomText: "photobooth",
    textFont: "tiktok",
    textColour: "#f5f5f5",
    stickers: [sticker("star", 0.88, 0.035, 0.1, 0, "#f5f5f5")],
  };
}

export const COLOURS = [
  "#272727",
  "#f5f5f5",
  "#8a8a8a",
  "#00ffef",
  "#ff1694",
  "#c3cf3f",
  "#bfe3ea",
  "#fff36b",
];

/** a surprise: random pattern, colours and stickers (the RANDOMISE button) */
export function randomSpec(base: FrameSpec): FrameSpec {
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  const types: StickerType[] = ["heart", "star", "sparkle", "flower", "smiley", "cloud", "bolt", "bow"];
  const bg = pick(COLOURS);
  let fg = pick(COLOURS);
  while (fg === bg) fg = pick(COLOURS);
  const n = 3 + Math.floor(Math.random() * 4);
  return {
    ...base,
    pattern: pick(PATTERNS).id,
    bg,
    fg,
    size: 18 + Math.floor(Math.random() * 24),
    border: pick([0, 2, 3, 4]),
    borderColor: pick(["#ffffff", "#272727", "#f5f5f5", fg]),
    radius: pick([0, 0, 6, 12]),
    film: false,
    stickers: Array.from({ length: n }, () => {
      const top = Math.random() < 0.5;
      return sticker(
        pick(types),
        0.08 + Math.random() * 0.84,
        top ? 0.03 : 0.95,
        0.08 + Math.random() * 0.06,
        Math.round((Math.random() - 0.5) * 50),
        pick(COLOURS.filter((c) => c !== bg))
      );
    }),
  };
}

// ---------------------------------------------------------------------------------------
// extra built-in frames (made here, so no PNG files to carry around)
// ---------------------------------------------------------------------------------------
const base = (over: Partial<FrameSpec> & Pick<FrameSpec, "id" | "name" | "pattern" | "bg" | "fg">): FrameSpec => ({
  size: 28,
  border: 3,
  borderColor: "#ffffff",
  radius: 0,
  film: false,
  topText: "",
  bottomText: "",
  textFont: "tiktok",
  textColour: "#f5f5f5",
  stickers: [],
  ...over,
});

export const BUILTIN_SPECS: FrameSpec[] = [
  base({
    id: "gen-cyber-checker",
    name: "CYBER CHECKER",
    pattern: "checker",
    bg: "#272727",
    fg: "#00ffef",
    size: 22,
    borderColor: "#f5f5f5",
    bottomText: "y2k",
    textFont: "gondens",
    textColour: "#00ffef",
    stickers: [sticker("bolt", 0.1, 0.03, 0.1, -10, "#fff36b"), sticker("bolt", 0.9, 0.03, 0.1, 10, "#ff1694")],
  }),
  base({
    id: "gen-bubblegum-stars",
    name: "BUBBLEGUM STARS",
    pattern: "stars",
    bg: "#ff1694",
    fg: "#ffd1ea",
    size: 30,
    bottomText: "xoxo",
    textFont: "ammonite",
    stickers: [sticker("heart", 0.9, 0.03, 0.1, 14, "#00ffef"), sticker("sparkle", 0.1, 0.95, 0.11, 0, "#fff36b")],
  }),
  base({
    id: "gen-lime-pop",
    name: "LIME POP",
    pattern: "stripes",
    bg: "#c3cf3f",
    fg: "#f5f5f5",
    size: 20,
    borderColor: "#272727",
    stickers: [sticker("smiley", 0.1, 0.03, 0.1, -8, "#fff36b"), sticker("flower", 0.9, 0.95, 0.11, 10, "#ff1694")],
  }),
  base({
    id: "gen-cherry-gingham",
    name: "CHERRY GINGHAM",
    pattern: "gingham",
    bg: "#ffffff",
    fg: "#ff4d6d",
    size: 24,
    bottomText: "picnic",
    textFont: "ammonite",
    textColour: "#ff4d6d",
    stickers: [sticker("bow", 0.5, 0.03, 0.14, 0, "#ff4d6d")],
  }),
  base({
    id: "gen-midnight-sparkle",
    name: "MIDNIGHT SPARKLE",
    pattern: "stars",
    bg: "#2b0a3d",
    fg: "#00ffef",
    size: 34,
    border: 2,
    borderColor: "#ff1694",
    stickers: [
      sticker("sparkle", 0.1, 0.035, 0.1, 0, "#fff36b"),
      sticker("sparkle", 0.9, 0.035, 0.07, 0, "#ff1694"),
      sticker("sparkle", 0.5, 0.955, 0.1, 0, "#00ffef"),
    ],
  }),
  base({
    id: "gen-film-strip",
    name: "FILM STRIP",
    pattern: "solid",
    bg: "#272727",
    fg: "#272727",
    border: 0,
    film: true,
    bottomText: "SMILE",
    textFont: "experimental",
    textColour: "#ffb347",
  }),
  base({
    id: "gen-sunset-glow",
    name: "SUNSET GLOW",
    pattern: "sunset",
    bg: "#2b0a3d",
    fg: "#ff1694",
    border: 3,
    radius: 8,
    bottomText: "golden hour",
    textFont: "ammonite",
    stickers: [sticker("star", 0.9, 0.03, 0.09, 12, "#fff36b"), sticker("star", 0.14, 0.955, 0.07, -8, "#fff36b")],
  }),
  base({
    id: "gen-cloud-nine",
    name: "CLOUD NINE",
    pattern: "dots",
    bg: "#bfe3ea",
    fg: "#ffffff",
    size: 26,
    radius: 10,
    stickers: [
      sticker("cloud", 0.14, 0.035, 0.16, 0, "#ffffff"),
      sticker("cloud", 0.84, 0.955, 0.16, 0, "#ffffff"),
      sticker("heart", 0.5, 0.955, 0.08, 0, "#ff1694"),
    ],
  }),
  base({
    id: "gen-holo-dream",
    name: "HOLO DREAM",
    pattern: "holo",
    bg: "#ffd1ec",
    fg: "#c9f7ff",
    border: 3,
    borderColor: "#ffffff",
    radius: 6,
    stickers: [sticker("sparkle", 0.1, 0.035, 0.11, 0, "#ffffff"), sticker("sparkle", 0.9, 0.955, 0.11, 0, "#ffffff")],
  }),
  base({
    id: "gen-baby-blue-hearts",
    name: "BABY BLUE HEARTS",
    pattern: "hearts",
    bg: "#bfe3ea",
    fg: "#ffffff",
    size: 30,
    bottomText: "cutie",
    textFont: "ammonite",
    textColour: "#ff1694",
    stickers: [sticker("heart", 0.9, 0.03, 0.1, 12, "#ff1694")],
  }),
];
