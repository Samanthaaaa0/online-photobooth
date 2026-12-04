// stickerShapes.ts
// Little vector stickers for the frame designer (and the built-in frames).
// Every shape is drawn around (0,0) inside a 1 x 1 box, so `size` is simply the width in pixels.
// No images and no emoji fonts: they look the same on every device and stay sharp at any scale.

export type StickerType =
  | "heart"
  | "star"
  | "sparkle"
  | "flower"
  | "smiley"
  | "cloud"
  | "bolt"
  | "bow";

export const STICKER_TYPES: { id: StickerType; label: string }[] = [
  { id: "heart", label: "HEART" },
  { id: "star", label: "STAR" },
  { id: "sparkle", label: "SPARKLE" },
  { id: "flower", label: "FLOWER" },
  { id: "smiley", label: "SMILEY" },
  { id: "cloud", label: "CLOUD" },
  { id: "bolt", label: "BOLT" },
  { id: "bow", label: "BOW" },
];

type Ctx = CanvasRenderingContext2D;

function heartPath(ctx: Ctx) {
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const t = (i / 60) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    const px = (x / 34) * 1;
    const py = (y / 34) * 1 + 0.02;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function starPath(ctx: Ctx, points: number, inner: number, r = 0.5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * inner;
    const a = (Math.PI / points) * i - Math.PI / 2;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function sparklePath(ctx: Ctx) {
  // four-point twinkle with curved sides
  const r = 0.5;
  const k = 0.07;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(k, -k, r, 0);
  ctx.quadraticCurveTo(k, k, 0, r);
  ctx.quadraticCurveTo(-k, k, -r, 0);
  ctx.quadraticCurveTo(-k, -k, 0, -r);
  ctx.closePath();
}

function boltPath(ctx: Ctx) {
  ctx.beginPath();
  ctx.moveTo(0.1, -0.5);
  ctx.lineTo(-0.28, 0.06);
  ctx.lineTo(-0.02, 0.06);
  ctx.lineTo(-0.12, 0.5);
  ctx.lineTo(0.3, -0.1);
  ctx.lineTo(0.04, -0.1);
  ctx.closePath();
}

function bowPath(ctx: Ctx) {
  ctx.beginPath();
  // left loop
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-0.15, -0.38, -0.5, -0.34, -0.5, -0.02);
  ctx.bezierCurveTo(-0.5, 0.3, -0.15, 0.36, 0, 0);
  // right loop
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(0.15, -0.38, 0.5, -0.34, 0.5, -0.02);
  ctx.bezierCurveTo(0.5, 0.3, 0.15, 0.36, 0, 0);
  ctx.closePath();
}

/** draws one sticker. x, y = centre, size = width in px, rot in degrees */
export function drawSticker(
  ctx: Ctx,
  type: StickerType,
  x: number,
  y: number,
  size: number,
  rot: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.scale(size, size);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const outlined = (path: () => void, fill = color) => {
    path();
    ctx.lineWidth = 0.09;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke(); // white sticker rim first
    ctx.fillStyle = fill;
    path();
    ctx.fill();
  };

  switch (type) {
    case "heart":
      outlined(() => heartPath(ctx));
      // little shine
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.beginPath();
      ctx.ellipse(-0.17, -0.14, 0.07, 0.04, -0.6, 0, Math.PI * 2);
      ctx.fill();
      break;

    case "star":
      outlined(() => starPath(ctx, 5, 0.46));
      break;

    case "sparkle":
      outlined(() => sparklePath(ctx));
      break;

    case "flower": {
      const petal = () => {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
          ctx.moveTo(Math.cos(a) * 0.2 + 0.19, Math.sin(a) * 0.2);
          ctx.arc(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.19, 0, Math.PI * 2);
        }
      };
      petal();
      ctx.lineWidth = 0.09;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.fillStyle = color;
      petal();
      ctx.fill();
      ctx.fillStyle = "#ffe066";
      ctx.beginPath();
      ctx.arc(0, 0, 0.13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "smiley": {
      const face = () => {
        ctx.beginPath();
        ctx.arc(0, 0, 0.44, 0, Math.PI * 2);
      };
      face();
      ctx.lineWidth = 0.09;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.fillStyle = color;
      face();
      ctx.fill();
      ctx.fillStyle = "#272727";
      ctx.beginPath();
      ctx.arc(-0.14, -0.08, 0.05, 0, Math.PI * 2);
      ctx.arc(0.14, -0.08, 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#272727";
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.arc(0, 0.04, 0.2, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      break;
    }

    case "cloud": {
      const cloud = () => {
        ctx.beginPath();
        ctx.arc(-0.22, 0.1, 0.19, 0, Math.PI * 2);
        ctx.arc(-0.02, -0.06, 0.24, 0, Math.PI * 2);
        ctx.arc(0.22, 0.08, 0.2, 0, Math.PI * 2);
        ctx.rect(-0.22, 0.1, 0.44, 0.19);
      };
      cloud();
      ctx.lineWidth = 0.09;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.fillStyle = color;
      cloud();
      ctx.fill();
      break;
    }

    case "bolt":
      outlined(() => boltPath(ctx));
      break;

    case "bow": {
      outlined(() => bowPath(ctx));
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

/** a tiny picture of one sticker (for the picker buttons) */
export function stickerIcon(type: StickerType, color: string, px = 56): string {
  const c = document.createElement("canvas");
  c.width = c.height = px * 2;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  drawSticker(ctx, type, px, px, px * 1.55, 0, color);
  return c.toDataURL("image/png");
}
