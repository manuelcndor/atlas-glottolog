import type { TreeNode } from '../types/glottolog';

function escapeNewickLabel(name: string, id: string): string {
  const cleaned = name.replace(/[\r\n]+/g, ' ').replace(/'/g, "''").trim();
  return `'${cleaned} [${id}]'`;
}

export function serializeTreeToNewick(node: TreeNode): string {
  function encode(current: TreeNode): string {
    const label = escapeNewickLabel(current.n, current.id);
    if (!current.ch || current.ch.length === 0) {
      return `${label}:1`;
    }
    const childrenEncoded = current.ch.map((child) => encode(child)).join(',');
    return `(${childrenEncoded})${label}:1`;
  }
  return `${encode(node)};`;
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

const CSS_VAR_NAMES = [
  '--bg-canvas',
  '--bg-panel',
  '--bg-subtle',
  '--border-color',
  '--text-primary',
  '--text-secondary',
  '--text-muted',
  '--accent-lineage',
  '--accent-secondary',
  '--tree-link-color',
  '--tree-halo-color',
] as const;

function readCssVars(): Record<string, string> {
  const styles = getComputedStyle(document.documentElement);
  const resolved: Record<string, string> = {};
  for (const name of CSS_VAR_NAMES) {
    resolved[name] = styles.getPropertyValue(name).trim();
  }
  return resolved;
}

function replaceCssVarsInString(raw: string, vars: Record<string, string>): string {
  let out = raw;
  for (const [name, value] of Object.entries(vars)) {
    if (!value) continue;
    // Handle color-mix(...) expressions simply by falling back to the base color for viewers without color-mix
    out = out.replaceAll(`var(${name})`, value);
  }
  // Convert any remaining simple color-mix(in srgb, <color> <pct>%, transparent) to plain rgb/hex opacity fallback
  out = out.replace(
    /color-mix\(in srgb,\s*(#[0-9a-fA-F]{3,8}|rgb\([^)]+\))\s+(\d+(?:\.\d+)?)%,\s*transparent\)/g,
    '$1',
  );
  // Convert color-mix(in srgb, <c1> <pct>%, <c2>) to <c2> for safe static SVG rendering
  out = out.replace(/color-mix\(in srgb,\s*[^,]+,\s*([^)]+)\)/g, '$1');
  return out;
}

function buildStandaloneSvg(
  svgEl: SVGSVGElement,
  zoomLayerEl: SVGGElement,
  title: string,
  isDark: boolean,
): { svgString: string; width: number; height: number } {
  const vars = readCssVars();
  const bg = vars['--bg-canvas'] || (isDark ? '#111214' : '#faf8f4');
  const textPrimary = vars['--text-primary'] || (isDark ? '#efece6' : '#1c1b18');
  const textMuted = vars['--text-muted'] || (isDark ? '#706d65' : '#847f73');
  const border = vars['--border-color'] || (isDark ? '#2b2e36' : '#e5e0d6');
  const linkColor = vars['--tree-link-color'] || (isDark ? '#353a45' : '#d6cfc2');
  const accentLineage = vars['--accent-lineage'] || (isDark ? '#e07a5f' : '#b84a32');
  const haloColor = vars['--tree-halo-color'] || bg;

  const bbox = zoomLayerEl.getBBox();
  const padX = 48;
  const padTop = 76;
  const padBottom = 42;
  const width = Math.max(480, Math.ceil(bbox.width + padX * 2));
  const height = Math.max(320, Math.ceil(bbox.height + padTop + padBottom));

  const svgNs = 'http://www.w3.org/2000/svg';
  const clone = document.createElementNS(svgNs, 'svg');
  clone.setAttribute('xmlns', svgNs);
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('viewBox', `0 0 ${width} ${height}`);

  const styleEl = document.createElementNS(svgNs, 'style');
  styleEl.textContent = `
    text { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .font-serif-editorial { font-family: "Source Serif 4", Georgia, Cambria, "Times New Roman", serif; }
    .font-mono-code { font-family: "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace; }
    .tree-link { fill: none; stroke: ${linkColor}; }
    .tree-link-highlighted { stroke: ${accentLineage}; stroke-opacity: 1; }
    .tree-node-label { paint-order: stroke fill; stroke: ${haloColor}; stroke-width: 3.5px; stroke-linejoin: round; stroke-linecap: round; }
    .tree-node-label-strong { paint-order: stroke fill; stroke: ${haloColor}; stroke-width: 4.5px; stroke-linejoin: round; stroke-linecap: round; }
  `;
  clone.appendChild(styleEl);

  // Canvas background
  const bgRect = document.createElementNS(svgNs, 'rect');
  bgRect.setAttribute('x', '0');
  bgRect.setAttribute('y', '0');
  bgRect.setAttribute('width', String(width));
  bgRect.setAttribute('height', String(height));
  bgRect.setAttribute('fill', bg);
  clone.appendChild(bgRect);

  // Editorial header
  const headerTitle = document.createElementNS(svgNs, 'text');
  headerTitle.setAttribute('x', String(padX));
  headerTitle.setAttribute('y', '34');
  headerTitle.setAttribute('fill', textPrimary);
  headerTitle.setAttribute('font-size', '20');
  headerTitle.setAttribute('font-weight', '600');
  headerTitle.setAttribute('class', 'font-serif-editorial');
  headerTitle.textContent = title;
  clone.appendChild(headerTitle);

  const headerSub = document.createElementNS(svgNs, 'text');
  headerSub.setAttribute('x', String(padX));
  headerSub.setAttribute('y', '52');
  headerSub.setAttribute('fill', textMuted);
  headerSub.setAttribute('font-size', '11');
  headerSub.setAttribute('class', 'font-mono-code');
  headerSub.textContent = 'Phylogenetic Language Atlas · Glottolog 5.4';
  clone.appendChild(headerSub);

  const divider = document.createElementNS(svgNs, 'line');
  divider.setAttribute('x1', String(padX));
  divider.setAttribute('y1', '62');
  divider.setAttribute('x2', String(width - padX));
  divider.setAttribute('y2', '62');
  divider.setAttribute('stroke', border);
  divider.setAttribute('stroke-width', '1');
  clone.appendChild(divider);

  // Deep clone the zoom layer and re-center cleanly without interactive transform
  const contentClone = zoomLayerEl.cloneNode(true) as SVGGElement;
  contentClone.setAttribute(
    'transform',
    `translate(${(padX - bbox.x).toFixed(2)}, ${(padTop - bbox.y).toFixed(2)})`,
  );

  // Inline SVG attrs that may reference CSS vars
  const allElements = [contentClone, ...Array.from(contentClone.querySelectorAll('*'))];
  for (const el of allElements) {
    // Skip animation pulse circles in static export
    if (el.classList.contains('node-selected-pulse')) {
      el.remove();
      continue;
    }
    for (const attr of ['fill', 'stroke', 'style']) {
      const val = el.getAttribute(attr);
      if (val && (val.includes('var(') || val.includes('color-mix('))) {
        el.setAttribute(attr, replaceCssVarsInString(val, vars));
      }
    }
  }

  clone.appendChild(contentClone);

  // Ensure valid XML serialization even if svgEl had any quirks
  void svgEl;
  const serializer = new XMLSerializer();
  const svgString = `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
  return { svgString, width, height };
}

export function sanitizeFilename(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'atlas-glottolog';
}

export function exportTreeSvg(
  svgEl: SVGSVGElement,
  zoomLayerEl: SVGGElement,
  filenameBase: string,
  title: string,
  isDark: boolean,
): void {
  const { svgString } = buildStandaloneSvg(svgEl, zoomLayerEl, title, isDark);
  downloadTextFile(
    svgString,
    `${sanitizeFilename(filenameBase)}.svg`,
    'image/svg+xml;charset=utf-8',
  );
}

export async function exportTreePng(
  svgEl: SVGSVGElement,
  zoomLayerEl: SVGGElement,
  filenameBase: string,
  title: string,
  isDark: boolean,
): Promise<void> {
  const { svgString, width, height } = buildStandaloneSvg(
    svgEl,
    zoomLayerEl,
    title,
    isDark,
  );

  const maxSide = 4096;
  const targetScale = Math.min(2, maxSide / Math.max(width, height));
  const canvasW = Math.max(1, Math.round(width * targetScale));
  const canvasH = Math.max(1, Math.round(height * targetScale));

  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not render the PNG image.'));
      image.src = blobUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('The browser could not initialize the export canvas.');
    }

    ctx.scale(targetScale, targetScale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    );
    if (!pngBlob) {
      throw new Error('Could not generate the PNG file.');
    }

    const pngUrl = URL.createObjectURL(pngBlob);
    const anchor = document.createElement('a');
    anchor.href = pngUrl;
    anchor.download = `${sanitizeFilename(filenameBase)}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export function exportCanvasPng(
  sourceCanvas: HTMLCanvasElement,
  filenameBase: string,
  title: string,
  isDark: boolean,
): void {
  const vars = readCssVars();
  const bg = vars['--bg-canvas'] || (isDark ? '#090e14' : '#f5efe2');
  const textPrimary = vars['--text-primary'] || (isDark ? '#efece6' : '#1c1b18');
  const textMuted = vars['--text-muted'] || (isDark ? '#8b949e' : '#6f695e');
  const border = vars['--border-color'] || (isDark ? '#28303e' : '#dfd7c8');

  const padX = 48;
  const headerH = 82;
  const footerH = 26;
  const outW = Math.max(960, sourceCanvas.width);
  const scale = outW / Math.max(1, sourceCanvas.width);
  const drawH = Math.round(sourceCanvas.height * scale);
  const outH = drawH + headerH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize export canvas.');
  }

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, outW, outH);

  ctx.fillStyle = textPrimary;
  ctx.font = '600 26px "Source Serif 4", Georgia, serif';
  ctx.fillText(title, padX, 42);

  ctx.fillStyle = textMuted;
  ctx.font = '500 13px "JetBrains Mono", ui-monospace, Menlo, monospace';
  ctx.fillText('Phylogenetic Language Atlas · Glottolog 5.4 · 3D Canopy', padX, 64);

  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, headerH - 8);
  ctx.lineTo(outW - padX, headerH - 8);
  ctx.stroke();

  ctx.drawImage(sourceCanvas, 0, headerH, outW, drawH);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${sanitizeFilename(filenameBase)}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}

