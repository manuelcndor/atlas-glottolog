import type { GlobeItem } from '../types/glottolog';
import type { KinLink } from './globeKin';
import { LAND_RINGS } from './landOutline';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

export interface ShareCardContent {
  eyebrow: string;
  title: string;
  /** From the family down to the closest branch */
  lineage: string[];
  facts: string[];
  footer: string;
  /** Language the card is about and the relatives it has threads to */
  items: GlobeItem[];
  origin: number;
  threads: KinLink[];
  labels: { index: number; text: string }[];
  view: { lat: number; lon: number };
  colorOf: (item: GlobeItem) => string;
}

type Vec = [number, number, number];
const RAD = Math.PI / 180;
const SERIF = '"Source Serif 4", Georgia, serif';
const SANS = 'Inter, system-ui, sans-serif';
const MARGIN = 84;
const GLOBE = { x: CARD_WIDTH / 2, y: 640, r: 392 };

/** Point on the unit sphere seen from the chosen side: x right, y up, z towards the reader. */
function createProjection(lat0: number, lon0: number) {
  const sin0 = Math.sin(lat0 * RAD);
  const cos0 = Math.cos(lat0 * RAD);
  return (lat: number, lon: number): Vec => {
    const sin = Math.sin(lat * RAD);
    const cos = Math.cos(lat * RAD);
    const dLon = (lon - lon0) * RAD;
    return [
      cos * Math.sin(dLon),
      cos0 * sin - sin0 * cos * Math.cos(dLon),
      sin0 * sin + cos0 * cos * Math.cos(dLon),
    ];
  };
}

/** Breaks a text into lines and reports the size at which it fits in `maxLines`. */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: (size: number) => string,
  maxSize: number,
  minSize: number,
  maxWidth: number,
  maxLines: number,
): { lines: string[]; size: number } {
  for (let size = maxSize; ; size -= 4) {
    ctx.font = font(size);
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
    const fits =
      lines.length <= maxLines && lines.every((entry) => ctx.measureText(entry).width <= maxWidth);
    if (fits || size <= minSize) return { lines: lines.slice(0, maxLines), size };
  }
}

function drawGlobe(ctx: CanvasRenderingContext2D, content: ShareCardContent): void {
  const { x, y, r } = GLOBE;
  const project = createProjection(content.view.lat, content.view.lon);
  const toCanvas = ([px, py]: Vec, scale = 1): [number, number] => [
    x + px * r * scale,
    y - py * r * scale,
  ];

  const glow = ctx.createRadialGradient(x, y, r * 0.96, x, y, r * 1.2);
  glow.addColorStop(0, 'rgba(96, 152, 205, 0.34)');
  glow.addColorStop(1, 'rgba(96, 152, 205, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 1.25, y - r * 1.25, r * 2.5, r * 2.5);
  const sea = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  sea.addColorStop(0, '#16283a');
  sea.addColorStop(1, '#0a1420');
  ctx.fillStyle = sea;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Land: points behind the horizon slide to the rim, which closes each outline neatly
  ctx.fillStyle = '#2a4052';
  ctx.strokeStyle = 'rgba(150, 185, 212, 0.35)';
  ctx.lineWidth = 1.2;
  for (const ring of LAND_RINGS) {
    let visible = false;
    ctx.beginPath();
    for (let i = 0; i < ring.length; i += 2) {
      const point = project(ring[i + 1], ring[i]);
      if (point[2] > 0) visible = true;
      else {
        const length = Math.hypot(point[0], point[1]) || 1;
        point[0] /= length;
        point[1] /= length;
      }
      ctx.lineTo(...toCanvas(point));
    }
    if (!visible) continue;
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.globalCompositeOperation = 'lighter';
  for (const item of content.items) {
    const point = project(item[3], item[4]);
    if (point[2] <= 0.02) continue;
    ctx.fillStyle = 'rgba(190, 205, 220, 0.2)';
    ctx.beginPath();
    ctx.arc(...toCanvas(point), 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const origin = content.items[content.origin];
  const from = project(origin[3], origin[4]);
  for (const { index } of content.threads) {
    const item = content.items[index];
    const to = project(item[3], item[4]);
    const angle = Math.acos(
      Math.max(-1, Math.min(1, from[0] * to[0] + from[1] * to[1] + from[2] * to[2])),
    );
    if (angle < 1e-4) continue;
    ctx.strokeStyle = content.colorOf(item);
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.62;
    ctx.beginPath();
    let drawing = false;
    for (let i = 0; i <= 64; i += 1) {
      const t = i / 64;
      const a = Math.sin((1 - t) * angle) / Math.sin(angle);
      const b = Math.sin(t * angle) / Math.sin(angle);
      const lift = 1 + (0.02 + 0.3 * (angle / Math.PI)) * Math.sin(Math.PI * t);
      const point: Vec = [
        from[0] * a + to[0] * b,
        from[1] * a + to[1] * b,
        from[2] * a + to[2] * b,
      ];
      // Behind the planet, unless the arc rises above the rim
      const hidden = point[2] < 0 && Math.hypot(point[0], point[1]) * lift < 1;
      const [px, py] = toCanvas(point, lift);
      if (hidden) drawing = false;
      else if (drawing) ctx.lineTo(px, py);
      else {
        ctx.moveTo(px, py);
        drawing = true;
      }
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (to[2] > 0) {
      ctx.fillStyle = content.colorOf(item);
      ctx.beginPath();
      ctx.arc(...toCanvas(to), 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';

  const [ox, oy] = toCanvas(from);
  const spark = ctx.createRadialGradient(ox, oy, 0, ox, oy, 44);
  spark.addColorStop(0, 'rgba(255, 236, 190, 0.95)');
  spark.addColorStop(0.25, 'rgba(232, 184, 92, 0.55)');
  spark.addColorStop(1, 'rgba(232, 184, 92, 0)');
  ctx.fillStyle = spark;
  ctx.fillRect(ox - 44, oy - 44, 88, 88);

  // Names of a few relatives, skipping the ones that would touch another
  ctx.font = `500 25px ${SANS}`;
  ctx.textBaseline = 'middle';
  const placed: [number, number, number, number][] = [[ox - 22, oy - 22, ox + 22, oy + 22]];
  for (const { index, text } of content.labels) {
    const item = content.items[index];
    const point = project(item[3], item[4]);
    if (point[2] < 0.12) continue;
    const [px, py] = toCanvas(point);
    const width = ctx.measureText(text).width + 26;
    const left = px + 12 + width > CARD_WIDTH - 40 ? px - 12 - width : px + 12;
    const box: [number, number, number, number] = [left, py - 20, left + width, py + 20];
    if (placed.some(([l, t, rr, b]) => box[0] < rr + 6 && box[2] > l - 6 && box[1] < b + 6 && box[3] > t - 6)) {
      continue;
    }
    placed.push(box);
    ctx.fillStyle = 'rgba(6, 12, 19, 0.84)';
    ctx.beginPath();
    ctx.roundRect(left, py - 20, width, 40, 20);
    ctx.fill();
    ctx.fillStyle = '#f1ece2';
    ctx.textAlign = 'left';
    ctx.fillText(text, left + 13, py + 1);
  }
}

/** Portrait picture about one language, sized for stories and chats. */
export async function drawShareCard(
  canvas: HTMLCanvasElement,
  content: ShareCardContent,
): Promise<void> {
  // The page has probably loaded its fonts already, but the canvas would not wait for them
  await Promise.all(
    [`500 90px ${SERIF}`, `italic 400 34px ${SERIF}`, `500 30px ${SANS}`].map((font) =>
      document.fonts.load(font, content.title).catch(() => []),
    ),
  );
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not draw the card.');
  const width = CARD_WIDTH - MARGIN * 2;

  ctx.fillStyle = '#060c13';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  drawGlobe(ctx, content);

  // The name sits on top of a veil, so it reads over the globe's rim
  const veil = (fromY: number, toY: number) => {
    const shade = ctx.createLinearGradient(0, fromY, 0, toY);
    shade.addColorStop(0, '#060c13');
    shade.addColorStop(1, 'rgba(6, 12, 19, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, Math.min(fromY, toY), CARD_WIDTH, Math.abs(toY - fromY));
  };
  veil(0, 380);
  veil(CARD_HEIGHT - 180, 880);
  ctx.fillStyle = '#060c13';
  ctx.fillRect(0, CARD_HEIGHT - 181, CARD_WIDTH, 181);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#b9c4cf';
  ctx.font = `500 30px ${SANS}`;
  ctx.fillText(content.eyebrow, MARGIN, 108);

  const title = fitText(ctx, content.title, (size) => `500 ${size}px ${SERIF}`, 104, 52, width, 2);
  ctx.fillStyle = '#f6f1e7';
  ctx.font = `500 ${title.size}px ${SERIF}`;
  let y = 108 + title.size * 1.05;
  for (const line of title.lines) {
    ctx.fillText(line, MARGIN, y);
    y += title.size * 1.04;
  }

  const lineage = fitText(
    ctx,
    content.lineage.join('  ›  '),
    (size) => `italic 400 ${size}px ${SERIF}`,
    38,
    26,
    width,
    2,
  );
  const facts = content.facts.map((fact) =>
    fitText(ctx, fact, (size) => `500 ${size}px ${SANS}`, 36, 28, width, 2),
  );
  const height =
    lineage.lines.length * lineage.size * 1.3 +
    22 +
    facts.reduce((sum, fact) => sum + fact.lines.length * fact.size * 1.3 + 8, 0);
  y = CARD_HEIGHT - 132 - height + lineage.size;
  ctx.fillStyle = '#e8b85c';
  ctx.font = `italic 400 ${lineage.size}px ${SERIF}`;
  for (const line of lineage.lines) {
    ctx.fillText(line, MARGIN, y);
    y += lineage.size * 1.3;
  }
  y += 22;
  ctx.fillStyle = '#f1ece2';
  for (const fact of facts) {
    ctx.font = `500 ${fact.size}px ${SANS}`;
    for (const line of fact.lines) {
      ctx.fillText(line, MARGIN, y);
      y += fact.size * 1.3;
    }
    y += 8;
  }

  ctx.fillStyle = '#93a0ae';
  ctx.font = `400 26px ${SANS}`;
  ctx.fillText(content.footer, MARGIN, CARD_HEIGHT - 62);
}
