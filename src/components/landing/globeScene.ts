import * as THREE from 'three';
import { LAND_RINGS } from '../../lib/landOutline';
import type { GlobeItem } from '../../types/glottolog';
import { createLabelLayer, type GlobeLabel } from './globeLabels';
import { createThreadLayer } from './globeThreads';

export type GlobePick = { index: number; x: number; y: number };

export interface GlobeSceneOptions {
  container: HTMLElement;
  items: GlobeItem[];
  reducedMotion: boolean;
  onHover: (pick: GlobePick | null) => void;
  onSelect: (index: number | null) => void;
}

export interface GlobeScene {
  setColors: (hexByItem: (item: GlobeItem) => string) => void;
  /** Which vitality levels are lit (index 0 = unknown) */
  setLitLevels: (lit: boolean[]) => void;
  /** Macroarea index to highlight, or -1 for all */
  setMacroarea: (index: number) => void;
  setSelected: (index: number | null) => void;
  /** Languages to keep bright while the rest dims, or null for no focus */
  setFocus: (indices: Iterable<number> | null) => void;
  /** Threads of light from one language to others */
  setThreads: (from: number, to: { index: number; color: string; close: boolean }[]) => void;
  setLabels: (labels: GlobeLabel[]) => void;
  flyTo: (lat: number, lon: number, distance?: number) => void;
  zoomBy: (factor: number) => void;
  dispose: () => void;
}

const DEG = Math.PI / 180;
const MIN_DISTANCE = 1.7;
const MAX_DISTANCE = 4.6;
const LEVEL_COUNT = 7;
const SWITCH_OFF_SECONDS = 1.5;
const AUTO_SPIN_DEG = 4;
const IDLE_BEFORE_SPIN_MS = 5000;

/** Longitude 0 faces +z and longitude 90° E faces +x. */
function toVector(lat: number, lon: number, radius = 1): THREE.Vector3 {
  const phi = lat * DEG;
  const lambda = lon * DEG;
  return new THREE.Vector3(
    Math.cos(phi) * Math.sin(lambda) * radius,
    Math.sin(phi) * radius,
    Math.cos(phi) * Math.cos(lambda) * radius,
  );
}

function createEarthTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const px = (lon: number) => ((lon + 180) / 360) * canvas.width;
  const py = (lat: number) => ((90 - lat) / 180) * canvas.height;

  ctx.fillStyle = '#08111b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(130, 165, 205, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let lon = -180; lon <= 180; lon += 30) {
    ctx.moveTo(px(lon), 0);
    ctx.lineTo(px(lon), canvas.height);
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    ctx.moveTo(0, py(lat));
    ctx.lineTo(canvas.width, py(lat));
  }
  ctx.stroke();

  const fillPath = new Path2D();
  const strokePath = new Path2D();
  for (const ring of LAND_RINGS) {
    // Rings that cross the 180° meridian (Fiji, Chukotka, Antarctica) are unrolled past the edge
    const lons: number[] = [ring[0]];
    for (let i = 2; i < ring.length; i += 2) {
      let next = ring[i];
      next -= 360 * Math.round((next - lons[lons.length - 1]) / 360);
      lons.push(next);
    }
    const wrapsSouthPole = Math.abs(lons[lons.length - 1] - lons[0]) > 350;
    const shifts = [0];
    if (Math.max(...lons) > 180) shifts.push(-360);
    if (Math.min(...lons) < -180) shifts.push(360);
    for (const shift of shifts) {
      lons.forEach((x, i) => {
        const cx = px(x + shift);
        const cy = py(ring[i * 2 + 1]);
        if (i === 0) {
          fillPath.moveTo(cx, cy);
          strokePath.moveTo(cx, cy);
        } else {
          fillPath.lineTo(cx, cy);
          strokePath.lineTo(cx, cy);
        }
      });
      if (wrapsSouthPole) {
        fillPath.lineTo(px(lons[lons.length - 1] + shift), canvas.height);
        fillPath.lineTo(px(lons[0] + shift), canvas.height);
        fillPath.closePath();
      } else {
        fillPath.closePath();
        strokePath.closePath();
      }
    }
  }
  ctx.fillStyle = '#1a2736';
  ctx.fill(fillPath, 'evenodd');
  ctx.strokeStyle = '#3a506a';
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.stroke(strokePath);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Throws when WebGL is unavailable. */
export function createGlobeScene({
  container,
  items,
  reducedMotion,
  onHover,
  onSelect,
}: GlobeSceneOptions): GlobeScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setClearColor(0x060c13);
  const canvas = renderer.domElement;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  canvas.style.position = 'absolute';
  canvas.style.inset = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.cursor = 'grab';
  // Vertical swipes keep scrolling the page; horizontal ones turn the globe
  canvas.style.touchAction = 'pan-y';
  canvas.setAttribute('aria-hidden', 'true');
  container.prepend(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 20);
  const globe = new THREE.Group();
  scene.add(globe);

  const earthTexture = createEarthTexture();
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(1, 96, 64),
    new THREE.MeshBasicMaterial({ map: earthTexture }),
  );
  earth.rotation.y = -Math.PI / 2;
  globe.add(earth);

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.16, 64, 48),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          float edge = clamp(-dot(normalize(vNormal), normalize(vView)), 0.0, 1.0);
          gl_FragColor = vec4(vec3(0.30, 0.52, 0.80) * pow(edge, 2.6) * 1.5, 1.0);
        }`,
    }),
  );
  scene.add(atmosphere);

  // One light per language
  const count = items.length;
  const directions: THREE.Vector3[] = new Array(count);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const levels = new Float32Array(count);
  const areas = new Float32Array(count);
  const focus = new Float32Array(count).fill(1);
  items.forEach((item, i) => {
    const direction = toVector(item[3], item[4]);
    directions[i] = direction;
    direction.toArray(positions, i * 3);
    sizes[i] = 2.6 + Math.log10(item[7] + 1) * 0.62;
    phases[i] = (Math.sin(i * 127.1) * 43758.5453) % 1;
    if (phases[i] < 0) phases[i] += 1;
    levels[i] = item[5];
    areas[i] = item[6];
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aLevel', new THREE.BufferAttribute(levels, 1));
  geometry.setAttribute('aArea', new THREE.BufferAttribute(areas, 1));
  geometry.setAttribute('aFocus', new THREE.BufferAttribute(focus, 1));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: renderer.getPixelRatio() },
    uZoom: { value: 1 },
    uTwinkle: { value: reducedMotion ? 0 : 1 },
    uLit: { value: new Array<number>(LEVEL_COUNT).fill(1) },
    uArea: { value: -1 },
    uFocus: { value: 0 },
  };
  const lights = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      // Adding up thousands of lights would burn every color to white; the brightest one wins
      blending: THREE.CustomBlending,
      blendEquation: THREE.MaxEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      uniforms,
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        attribute float aLevel;
        attribute float aArea;
        attribute float aFocus;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uZoom;
        uniform float uTwinkle;
        uniform float uLit[${LEVEL_COUNT}];
        uniform float uArea;
        uniform float uFocus;
        varying vec3 vColor;
        varying float vLight;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position * 1.004, 1.0);
          vec3 outward = normalize(normalMatrix * position);
          float facing = smoothstep(0.02, 0.3, dot(outward, normalize(-mv.xyz)));

          float level = 1.0;
          for (int i = 0; i < ${LEVEL_COUNT}; i++) {
            if (abs(aLevel - float(i)) < 0.5) level = uLit[i];
          }
          // Lights of a group go out one after another, each with a last flicker
          float lit = smoothstep(aPhase * 0.7, aPhase * 0.7 + 0.3, level);
          float flicker = 1.0 + 1.4 * lit * (1.0 - lit) * 4.0;
          float twinkle = 1.0 + 0.22 * uTwinkle * sin(uTime * (0.8 + aPhase) + aPhase * 40.0);
          float inArea = (uArea < -0.5 || abs(aArea - uArea) < 0.5) ? 1.0 : 0.07;

          vLight = mix(0.28, twinkle * flicker, lit) * facing * inArea * mix(1.0, mix(0.1, 1.0, aFocus), uFocus);
          vColor = mix(vec3(0.55, 0.62, 0.72), aColor, lit);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * mix(0.7, 1.0, lit) * 3.0 * uZoom * uPixelRatio;
        }`,
      fragmentShader: `
        varying vec3 vColor;
        varying float vLight;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float core = smoothstep(0.42, 0.12, d);
          float halo = pow(1.0 - d, 2.4) * 0.42;
          vec3 color = mix(vColor, vec3(1.0), core * 0.22);
          gl_FragColor = vec4(color * (core + halo) * vLight, 1.0);
        }`,
    }),
  );
  globe.add(lights);

  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.024, 0.029, 48),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide }),
  );
  marker.visible = false;
  globe.add(marker);

  const threads = createThreadLayer(reducedMotion);
  globe.add(threads.object);
  const labels = createLabelLayer(container, (index) => onSelect(index));

  // View state: the point of the Earth facing the reader, and how close they are
  let lat = 12;
  let lon = 20;
  let distance = 3.35;
  let goal: { lat: number; lon: number; distance: number } | null = null;
  let spinLon = 0;
  let spinLat = 0;
  let lastTouched = -Infinity;
  let selected: number | null = null;
  let hovering = false;
  let width = 1;
  let height = 1;
  let focusGoal = 0;
  const litGoal = new Array<number>(LEVEL_COUNT).fill(1);

  /** Keep the whole globe inside narrow, tall containers. */
  const cameraDistance = () => distance * Math.max(1, 1.06 / Math.max(0.3, width / height));

  const resize = () => {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    threads.setSize(width, height);
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  /** Screen position of a language; false when it is on the far side */
  const toScreen = (index: number, out: THREE.Vector3): boolean => {
    out.copy(directions[index]).applyMatrix4(globe.matrixWorld);
    if (out.z < 1 / camera.position.z + 0.08) return false;
    out.project(camera);
    out.set((out.x * 0.5 + 0.5) * width, (-out.y * 0.5 + 0.5) * height, 0);
    return true;
  };

  const projected = new THREE.Vector3();
  const pickAt = (clientX: number, clientY: number, reach: number): GlobePick | null => {
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    globe.updateMatrixWorld();
    // Beyond this height above the globe's center plane, a point is on the visible side
    const horizon = 1 / camera.position.z + 0.04;
    let best: GlobePick | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < count; i += 1) {
      if (uniforms.uArea.value >= 0 && items[i][6] !== uniforms.uArea.value) continue;
      // While a family or a country stands out, the dimmed lights do not get in the way
      if (focusGoal > 0 && focus[i] < 0.5) continue;
      projected.copy(directions[i]).applyMatrix4(globe.matrixWorld);
      if (projected.z < horizon) continue;
      projected.project(camera);
      const x = (projected.x * 0.5 + 0.5) * width;
      const y = (-projected.y * 0.5 + 0.5) * height;
      const gap = Math.hypot(x - mx, y - my);
      if (gap > reach) continue;
      // Among neighbours, prefer lit and widely spoken languages
      const score = gap - sizes[i] * 0.7 + (litGoal[items[i][5]] > 0 ? 0 : 6);
      if (score < bestScore) {
        bestScore = score;
        best = { index: i, x, y };
      }
    }
    return best;
  };

  let press: { x: number; y: number; lastX: number; lastY: number; moved: boolean } | null = null;
  let hoverEvent: PointerEvent | null = null;

  const onPointerDown = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    press = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
    spinLon = 0;
    spinLat = 0;
    lastTouched = performance.now();
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!press) {
      if (e.pointerType === 'mouse') hoverEvent = e;
      return;
    }
    if (!e.isPrimary) return;
    if (!press.moved) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) return;
      press.moved = true;
      goal = null;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      onHover(null);
    }
    // Degrees per pixel at the center of the globe, so the ground follows the finger
    const perPixel =
      ((2 * Math.tan((camera.fov / 2) * DEG) * (cameraDistance() - 1)) / height) * (1 / DEG);
    spinLon = -(e.clientX - press.lastX) * perPixel;
    spinLat = (e.clientY - press.lastY) * perPixel;
    lon += spinLon;
    lat = Math.max(-80, Math.min(80, lat + spinLat));
    press.lastX = e.clientX;
    press.lastY = e.clientY;
    lastTouched = performance.now();
  };
  const onPointerUp = (e: PointerEvent) => {
    if (!press) return;
    const wasClick = !press.moved;
    press = null;
    canvas.style.cursor = 'grab';
    lastTouched = performance.now();
    if (reducedMotion) {
      spinLon = 0;
      spinLat = 0;
    }
    if (!wasClick) return;
    const pick = pickAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? 14 : 24);
    onSelect(pick ? pick.index : null);
  };
  const onPointerCancel = () => {
    press = null;
    canvas.style.cursor = 'grab';
  };
  const onPointerLeave = () => {
    hoverEvent = null;
    hovering = false;
    onHover(null);
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('pointerleave', onPointerLeave);

  let rafId = 0;
  let last = performance.now();
  const frame = (now: number) => {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    uniforms.uTime.value += dt;

    for (let i = 0; i < LEVEL_COUNT; i += 1) {
      const step = reducedMotion ? 1 : dt / SWITCH_OFF_SECONDS;
      const gap = litGoal[i] - uniforms.uLit.value[i];
      uniforms.uLit.value[i] += Math.sign(gap) * Math.min(Math.abs(gap), step);
    }

    const focusStep = reducedMotion ? 1 : dt * 2.5;
    const focusGap = focusGoal - uniforms.uFocus.value;
    uniforms.uFocus.value += Math.sign(focusGap) * Math.min(Math.abs(focusGap), focusStep);
    threads.update(dt);

    if (goal) {
      const k = reducedMotion ? 1 : 1 - Math.exp(-4 * dt);
      const turn = ((((goal.lon - lon) % 360) + 540) % 360) - 180;
      lon += turn * k;
      lat += (goal.lat - lat) * k;
      distance += (goal.distance - distance) * k;
      if (
        Math.abs(turn) < 0.05 &&
        Math.abs(goal.lat - lat) < 0.05 &&
        Math.abs(goal.distance - distance) < 0.002
      ) {
        goal = null;
      }
      lastTouched = now;
    } else if (!press) {
      // Keep turning a little after letting go
      const keep = Math.exp(-3.2 * dt);
      spinLon *= keep;
      spinLat *= keep;
      if (Math.abs(spinLon) > 0.002) lon += spinLon * dt * 60;
      if (Math.abs(spinLat) > 0.002) lat = Math.max(-80, Math.min(80, lat + spinLat * dt * 60));
      const idle = now - lastTouched > IDLE_BEFORE_SPIN_MS;
      if (idle && !reducedMotion && !hovering && selected == null && focusGoal === 0 && uniforms.uArea.value < 0) {
        lon -= AUTO_SPIN_DEG * dt;
      }
    }

    globe.rotation.set(lat * DEG, -lon * DEG, 0);
    camera.position.set(0, 0, cameraDistance());
    uniforms.uZoom.value = Math.min(1.7, Math.pow(3.35 / distance, 0.8));

    if (hoverEvent && !press) {
      const pick = pickAt(hoverEvent.clientX, hoverEvent.clientY, 10);
      hoverEvent = null;
      hovering = Boolean(pick);
      canvas.style.cursor = pick ? 'pointer' : 'grab';
      onHover(pick);
    }
    renderer.render(scene, camera);
    labels.place(toScreen, width, height);
  };

  // Only spend GPU time while the globe is on screen
  let running = false;
  const visibility = new IntersectionObserver((entries) => {
    const visible = entries[entries.length - 1].isIntersecting;
    if (visible && !running) {
      running = true;
      last = performance.now();
      rafId = requestAnimationFrame(frame);
    } else if (!visible && running) {
      running = false;
      cancelAnimationFrame(rafId);
    }
  });
  visibility.observe(container);

  const clampDistance = (d: number) => Math.max(MIN_DISTANCE, Math.min(MAX_DISTANCE, d));

  return {
    setColors(hexByItem) {
      const color = new THREE.Color();
      items.forEach((item, i) => {
        // The shader writes display colors directly
        color.set(hexByItem(item)).convertLinearToSRGB().toArray(colors, i * 3);
      });
      geometry.getAttribute('aColor').needsUpdate = true;
    },
    setLitLevels(lit) {
      for (let i = 0; i < LEVEL_COUNT; i += 1) litGoal[i] = lit[i] ? 1 : 0;
    },
    setMacroarea(index) {
      uniforms.uArea.value = index;
    },
    setSelected(index) {
      selected = index;
      marker.visible = index != null;
      if (index == null) return;
      marker.position.copy(directions[index]).multiplyScalar(1.006);
      marker.lookAt(marker.getWorldPosition(new THREE.Vector3()).multiplyScalar(2));
    },
    setFocus(indices) {
      focusGoal = indices ? 1 : 0;
      if (!indices) return;
      focus.fill(0);
      for (const index of indices) focus[index] = 1;
      geometry.getAttribute('aFocus').needsUpdate = true;
    },
    setThreads(from, to) {
      threads.set(
        to.map(({ index, color, close }) => ({
          from: directions[from],
          to: directions[index],
          color,
          close,
        })),
      );
    },
    setLabels: labels.set,
    flyTo(nextLat, nextLon, nextDistance) {
      spinLon = 0;
      spinLat = 0;
      goal = { lat: nextLat, lon: nextLon, distance: clampDistance(nextDistance ?? distance) };
    },
    zoomBy(factor) {
      const from = goal ?? { lat, lon, distance };
      goal = { lat: from.lat, lon: from.lon, distance: clampDistance(from.distance * factor) };
    },
    dispose() {
      cancelAnimationFrame(rafId);
      visibility.disconnect();
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      for (const mesh of [earth, atmosphere, lights, marker]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      threads.dispose();
      labels.dispose();
      earthTexture.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
