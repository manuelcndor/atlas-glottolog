import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { createRandom, toForestGround, type ForestTree } from '../../lib/forestLayout';
import { LAND_RINGS } from '../../lib/landOutline';
import { createLabelLayer, type GlobeLabel } from '../landing/globeLabels';

export interface ForestLeaf {
  color: string;
  /** 0 to 1, by number of speakers */
  weight: number;
  /** Extinct languages lie on the ground */
  fallen: boolean;
}

export interface ForestTreeSpec extends ForestTree {
  color: string;
  leaves: ForestLeaf[];
}

export interface ForestScene {
  select: (index: number | null) => void;
  setLabels: (labels: GlobeLabel[]) => void;
  zoomBy: (factor: number) => void;
  /** Back to the whole forest */
  home: () => void;
  dispose: () => void;
}

interface ForestSceneOptions {
  container: HTMLElement;
  trees: ForestTreeSpec[];
  reducedMotion: boolean;
  onSelect: (index: number | null) => void;
}

const NIGHT = 0x050a10;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const BRANCH_STEPS = 6;
const BRANCH_SIDES = 5;
const MIN_DISTANCE = 5;
const MAX_DISTANCE = 230;
const FLIGHT_SECONDS = 1.9;
const TAP_LIMIT_PX = 8;

/** Trees sprout one after another, from west to east */
const GROWTH = `
  attribute vec3 aRoot; // x and z of the tree, and when it sprouts
  attribute float aTree;
  uniform float uGrow;
  uniform float uSelected;
  varying float vFocus;
  float sprout() {
    float t = clamp((uGrow - aRoot.z) / 1.3, 0.0, 1.0);
    return 1.0 - pow(1.0 - t, 3.0);
  }
  float focusOf() {
    return uSelected < -0.5 ? 1.0 : (abs(aTree - uSelected) < 0.5 ? 1.25 : 0.38);
  }`;

export function createForestScene({
  container,
  trees,
  reducedMotion,
  onSelect,
}: ForestSceneOptions): ForestScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(NIGHT);
  renderer.domElement.className = 'block h-full w-full touch-none';
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(NIGHT, 90, 330);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.5, 700);
  const uniforms = {
    uGrow: { value: reducedMotion ? 99 : 0 },
    uTime: { value: 0 },
    uSelected: { value: -1 },
    uScale: { value: 1 },
    uWind: { value: reducedMotion ? 0 : 1 },
  };

  // ---- Ground: the coasts, so the forest reads as a map
  const coast: number[] = [];
  for (const ring of LAND_RINGS) {
    for (let i = 0; i < ring.length - 2; i += 2) {
      if (ring[i + 1] < -60) continue;
      const a = toForestGround(ring[i + 1], ring[i]);
      const b = toForestGround(ring[i + 3], ring[i + 2]);
      // Skip the stretch that jumps from one edge of the map to the other
      if (Math.abs(a[0] - b[0]) > 60) continue;
      coast.push(a[0], 0, a[1], b[0], 0, b[1]);
    }
  }
  const coastGeometry = new THREE.BufferGeometry();
  coastGeometry.setAttribute('position', new THREE.Float32BufferAttribute(coast, 3));
  const coastLines = new THREE.LineSegments(
    coastGeometry,
    new THREE.LineBasicMaterial({ color: 0x3d6481, transparent: true, opacity: 0.75 }),
  );
  scene.add(coastLines);

  // ---- Wood, leaves and the light each tree sheds on the ground
  const wood = { position: [] as number[], color: [] as number[], root: [] as number[], tree: [] as number[], index: [] as number[] };
  const leaf = { position: [] as number[], color: [] as number[], root: [] as number[], tree: [] as number[], size: [] as number[] };
  const glow = { position: [] as number[], uv: [] as number[], color: [] as number[], root: [] as number[], tree: [] as number[], index: [] as number[] };
  const tint = new THREE.Color();
  const bark = new THREE.Color();
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const west = Math.min(...trees.map((tree) => tree.x));
  const east = Math.max(...trees.map((tree) => tree.x));

  const addBranch = (
    curve: THREE.QuadraticBezierCurve3,
    thick: number,
    thin: number,
    rootInfo: [number, number, number],
    treeIndex: number,
  ) => {
    const base = wood.position.length / 3;
    for (let i = 0; i <= BRANCH_STEPS; i += 1) {
      const t = i / BRANCH_STEPS;
      curve.getPoint(t, point);
      curve.getTangent(t, tangent);
      side.set(1, 0, 0).addScaledVector(tangent, -tangent.x);
      if (side.lengthSq() < 0.05) side.set(0, 0, 1).addScaledVector(tangent, -tangent.z);
      side.normalize();
      up.crossVectors(tangent, side);
      const radius = thick + (thin - thick) * Math.pow(t, 0.7);
      for (let k = 0; k < BRANCH_SIDES; k += 1) {
        const angle = (k / BRANCH_SIDES) * Math.PI * 2;
        const c = Math.cos(angle) * radius;
        const s = Math.sin(angle) * radius;
        wood.position.push(
          point.x + side.x * c + up.x * s,
          point.y + side.y * c + up.y * s,
          point.z + side.z * c + up.z * s,
        );
        // Lit from one side, so trunks look round without lights in the scene
        const shade = 0.62 + 0.38 * Math.cos(angle - 0.8);
        wood.color.push(bark.r * shade, bark.g * shade, bark.b * shade);
        wood.root.push(...rootInfo);
        wood.tree.push(treeIndex);
      }
      if (i === BRANCH_STEPS) continue;
      for (let k = 0; k < BRANCH_SIDES; k += 1) {
        const a = base + i * BRANCH_SIDES + k;
        const b = base + i * BRANCH_SIDES + ((k + 1) % BRANCH_SIDES);
        wood.index.push(a, b, a + BRANCH_SIDES, a + BRANCH_SIDES, b, b + BRANCH_SIDES);
      }
    }
  };

  trees.forEach((tree, treeIndex) => {
    const random = createRandom(tree.id);
    const sprout = ((tree.x - west) / (east - west)) * 1.5 + random() * 0.35;
    const info: [number, number, number] = [tree.x, tree.z, sprout];
    const fork = tree.height - tree.rise * 0.95;
    const standing = tree.leaves.filter((item) => !item.fallen);
    const canopy = standing.length > 0 ? standing : [];

    tint.set(tree.color);
    bark.set(0x8a6a50).lerp(tint, 0.24);
    const trunk = 0.055 + tree.radius * 0.062;
    const lean = (random() - 0.5) * tree.radius * 0.2;
    const top = new THREE.Vector3(tree.x + lean, fork, tree.z);
    addBranch(
      new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(tree.x, 0, tree.z),
        new THREE.Vector3(tree.x - lean * 0.6, fork * 0.5, tree.z),
        top,
      ),
      trunk * 1.35,
      trunk * 0.8,
      info,
      treeIndex,
    );

    // Each big branch carries a cloud of leaves
    const branchCount = Math.max(1, Math.min(13, Math.round(1.3 + Math.sqrt(tree.leaves.length) * 0.62)));
    const tips: THREE.Vector3[] = [];
    for (let k = 0; k < branchCount; k += 1) {
      const reach = branchCount === 1 ? 0 : Math.sqrt((k + 0.45) / branchCount);
      const angle = k * GOLDEN_ANGLE + random() * 0.5;
      const tip = new THREE.Vector3(
        tree.x + Math.cos(angle) * reach * tree.radius * 0.72,
        tree.height + tree.rise * (0.55 - reach * reach * 0.85),
        tree.z + Math.sin(angle) * reach * tree.radius * 0.72,
      );
      tips.push(tip);
      addBranch(
        new THREE.QuadraticBezierCurve3(
          top,
          new THREE.Vector3(
            top.x + (tip.x - top.x) * 0.62,
            top.y + (tip.y - top.y) * 0.3,
            top.z + (tip.z - top.z) * 0.62,
          ),
          tip,
        ),
        trunk * 0.62,
        trunk * 0.14,
        info,
        treeIndex,
      );
    }

    const cloud = branchCount === 1 ? tree.radius * 0.62 : (tree.radius * 0.92) / Math.sqrt(branchCount) + 0.18;
    canopy.forEach((item, i) => {
      const tip = tips[i % tips.length];
      // Spread evenly over a shell, which reads as foliage better than a solid ball
      const order = Math.floor(i / tips.length);
      const amount = Math.ceil(canopy.length / tips.length);
      const y = 1 - ((order + 0.5) / amount) * 1.7;
      const ring = Math.sqrt(Math.max(0, 1 - y * y));
      const angle = order * GOLDEN_ANGLE + i;
      const reach = canopy.length === 1 ? 0 : cloud * (0.72 + random() * 0.42);
      leaf.position.push(
        tip.x + Math.cos(angle) * ring * reach,
        tip.y + y * reach * 0.78 + (canopy.length === 1 ? 0.1 : 0),
        tip.z + Math.sin(angle) * ring * reach,
      );
      tint.set(item.color);
      const shade = (0.66 + 0.34 * ((y + 1) / 2)) * (0.86 + random() * 0.24);
      leaf.color.push(tint.r * shade, tint.g * shade, tint.b * shade);
      leaf.root.push(...info);
      leaf.tree.push(treeIndex);
      leaf.size.push((canopy.length < 4 ? 0.62 : 0.46) + item.weight * 0.34);
    });
    tree.leaves.forEach((item) => {
      if (!item.fallen) return;
      const angle = random() * Math.PI * 2;
      const reach = trunk + Math.sqrt(random()) * tree.radius * 0.95;
      leaf.position.push(tree.x + Math.cos(angle) * reach, 0.05, tree.z + Math.sin(angle) * reach);
      tint.set(item.color);
      leaf.color.push(tint.r * 0.62, tint.g * 0.62, tint.b * 0.62);
      leaf.root.push(...info);
      leaf.tree.push(treeIndex);
      leaf.size.push(0.32);
    });

    tint.set(tree.color);
    const spread = tree.radius * 1.55 + 0.3;
    const base = glow.position.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      glow.position.push(tree.x + u * spread, 0.01, tree.z + v * spread);
      glow.uv.push(u, v);
      glow.color.push(tint.r, tint.g, tint.b);
      glow.root.push(...info);
      glow.tree.push(treeIndex);
    }
    glow.index.push(base, base + 2, base + 1, base, base + 3, base + 2);
  });

  const toGeometry = (source: { position: number[]; color: number[]; root: number[]; tree: number[] }) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(source.position, 3));
    geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(source.color, 3));
    geometry.setAttribute('aRoot', new THREE.Float32BufferAttribute(source.root, 3));
    geometry.setAttribute('aTree', new THREE.Float32BufferAttribute(source.tree, 1));
    return geometry;
  };
  const OUTPUT = `
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.0196, 0.0392, 0.0627), vFog);`;
  const FOG = 'vFog = smoothstep(90.0, 330.0, -mv.z) * 0.92;';

  const glowGeometry = toGeometry(glow);
  glowGeometry.setAttribute('aUv', new THREE.Float32BufferAttribute(glow.uv, 2));
  glowGeometry.setIndex(glow.index);
  const glowMesh = new THREE.Mesh(
    glowGeometry,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        ${GROWTH}
        attribute vec3 aColor;
        attribute vec2 aUv;
        varying vec3 vColor;
        varying vec2 vUv;
        varying float vFog;
        void main() {
          vColor = aColor * sprout();
          vUv = aUv;
          vFocus = focusOf();
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          ${FOG}
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vColor;
        varying vec2 vUv;
        varying float vFocus;
        varying float vFog;
        void main() {
          float light = pow(max(0.0, 1.0 - length(vUv)), 2.0) * 0.3 * vFocus * (1.0 - vFog);
          gl_FragColor = vec4(vColor * light, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  scene.add(glowMesh);

  const woodGeometry = toGeometry(wood);
  woodGeometry.setIndex(wood.index);
  const woodMesh = new THREE.Mesh(
    woodGeometry,
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      vertexShader: `
        ${GROWTH}
        attribute vec3 aColor;
        varying vec3 vColor;
        varying float vFog;
        void main() {
          float grown = sprout();
          vec3 base = vec3(aRoot.x, 0.0, aRoot.y);
          vec3 place = base + (position - base) * vec3(grown * grown, grown, grown * grown);
          vFocus = focusOf();
          vColor = aColor * (0.55 + 0.45 * smoothstep(0.0, 4.0, position.y)) * min(1.1, vFocus);
          vec4 mv = modelViewMatrix * vec4(place, 1.0);
          ${FOG}
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vColor;
        varying float vFog;
        void main() {
          gl_FragColor = vec4(vColor, 1.0);
          ${OUTPUT}
        }`,
    }),
  );
  scene.add(woodMesh);

  const leafGeometry = toGeometry(leaf);
  leafGeometry.setAttribute('aSize', new THREE.Float32BufferAttribute(leaf.size, 1));
  const leaves = new THREE.Points(
    leafGeometry,
    new THREE.ShaderMaterial({
      uniforms,
      // Drawn after the light on the ground, which would otherwise tint the fallen leaves
      transparent: true,
      vertexShader: `
        ${GROWTH}
        attribute vec3 aColor;
        attribute float aSize;
        uniform float uTime;
        uniform float uScale;
        uniform float uWind;
        varying vec3 vColor;
        varying float vFog;
        varying vec2 vTurn;
        void main() {
          float turn = fract(sin(dot(position, vec3(12.99, 78.23, 37.72))) * 43758.5) * 6.2832;
          vTurn = vec2(cos(turn), sin(turn));
          float grown = sprout();
          float open = smoothstep(0.55, 1.0, grown);
          vec3 base = vec3(aRoot.x, 0.0, aRoot.y);
          vec3 place = base + (position - base) * vec3(grown * grown, grown, grown * grown);
          float breeze = sin(uTime * 0.9 + position.x * 0.35 + position.z * 0.25)
            + 0.5 * sin(uTime * 2.1 + position.x * 1.7 + position.y * 1.3);
          place.xz += breeze * 0.035 * min(position.y, 9.0) * 0.5 * uWind;
          vFocus = focusOf();
          vColor = aColor * vFocus;
          vec4 mv = modelViewMatrix * vec4(place, 1.0);
          ${FOG}
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(2.0, aSize * open * uScale / -mv.z);
          if (open <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vColor;
        varying float vFog;
        varying vec2 vTurn;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          p = vec2(p.x * vTurn.x - p.y * vTurn.y, p.x * vTurn.y + p.y * vTurn.x);
          // A leaf: two arcs that meet at the tips, with a vein and one side in the shade
          float edge = 0.62 * (1.0 - p.x * p.x);
          if (abs(p.y) > edge) discard;
          float vein = smoothstep(0.1, 0.02, abs(p.y)) * 0.22;
          float lit = (p.y > 0.0 ? 1.06 : 0.84) + vein;
          gl_FragColor = vec4(vColor * lit, 1.0);
          ${OUTPUT}
        }`,
    }),
  );
  leaves.renderOrder = 1;
  scene.add(leaves);

  // ---- Camera
  const controls = new MapControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.minDistance = MIN_DISTANCE;
  controls.maxDistance = MAX_DISTANCE;
  controls.maxPolarAngle = 1.42;
  controls.zoomToCursor = true;
  controls.zoomSpeed = 1.1;

  let width = 1;
  let height = 1;
  const homePose = () => {
    // Narrow screens see the forest from higher up, and a part of it
    const narrow = width / height < 0.8;
    const far = narrow ? 178 : 146;
    const x = narrow ? 24 : 6;
    const z = narrow ? -6 : -12;
    return {
      target: new THREE.Vector3(x, 0, z),
      position: new THREE.Vector3(x, far * 0.6, z + far * 0.8),
    };
  };

  let flight: {
    fromTarget: THREE.Vector3;
    fromPosition: THREE.Vector3;
    toTarget: THREE.Vector3;
    toPosition: THREE.Vector3;
    time: number;
    seconds: number;
  } | null = null;
  const flyTo = (toTarget: THREE.Vector3, toPosition: THREE.Vector3, seconds = FLIGHT_SECONDS) => {
    flight = {
      fromTarget: controls.target.clone(),
      fromPosition: camera.position.clone(),
      toTarget,
      toPosition,
      time: 0,
      seconds: reducedMotion ? 0.001 : seconds,
    };
  };
  const cancelFlight = () => {
    flight = null;
  };

  const resize = () => {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    uniforms.uScale.value =
      (height * pixelRatio) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  const start = homePose();
  controls.target.copy(start.target);
  if (reducedMotion) camera.position.copy(start.position);
  else {
    // The visit begins low among the trees and rises while they grow
    camera.position.set(start.target.x - 34, 20, start.target.z + 62);
    flyTo(start.target, start.position, 3.6);
  }

  // ---- Picking
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const crown = new THREE.Vector3();
  const pickAt = (clientX: number, clientY: number): number | null => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    ray.setFromCamera(pointer, camera);
    let best: number | null = null;
    let bestDistance = Infinity;
    trees.forEach((tree, index) => {
      crown.set(tree.x, tree.height * 0.8, tree.z);
      const along = crown.clone().sub(ray.ray.origin).dot(ray.ray.direction);
      if (along < 0 || along >= bestDistance) return;
      // Small trees far away would be impossible to tap without some margin
      const reach = tree.radius * 1.05 + along * 0.008;
      if (ray.ray.distanceSqToPoint(crown) > reach * reach) return;
      best = index;
      bestDistance = along;
    });
    return best;
  };

  let pressed: { x: number; y: number; id: number } | null = null;
  const onPointerDown = (event: PointerEvent) => {
    if (event.target !== renderer.domElement) return;
    cancelFlight();
    pressed = event.isPrimary ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
  };
  const onPointerUp = (event: PointerEvent) => {
    if (!pressed || pressed.id !== event.pointerId) return;
    const still = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < TAP_LIMIT_PX;
    pressed = null;
    if (still && event.button === 0) onSelect(pickAt(event.clientX, event.clientY));
  };
  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || event.buttons) return;
    renderer.domElement.style.cursor = pickAt(event.clientX, event.clientY) === null ? 'grab' : 'pointer';
  };
  // Before the controls, which capture the pointer
  container.addEventListener('pointerdown', onPointerDown, true);
  container.addEventListener('pointerup', onPointerUp, true);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('wheel', cancelFlight, { passive: true });

  const labels = createLabelLayer(container, (index) => onSelect(index));
  const toScreen = (index: number, out: THREE.Vector3): boolean => {
    const tree = trees[index];
    out.set(tree.x, tree.height + tree.rise * 0.9, tree.z);
    const distance = out.distanceTo(camera.position);
    // Names of small trees wait until the reader comes close
    if (index !== uniforms.uSelected.value && distance > 46 + tree.radius * 34) return false;
    out.project(camera);
    if (out.z > 1 || Math.abs(out.x) > 1.1 || Math.abs(out.y) > 1.1) return false;
    out.set((out.x * 0.5 + 0.5) * width, (-out.y * 0.5 + 0.5) * height, 0);
    const chosen = uniforms.uSelected.value;
    if (chosen === index) return true;
    const narrow = width < 640;
    // Leave the title, the search box and the card alone
    if (out.y < (narrow ? 124 : 118) && out.x < (narrow ? width : 500)) return false;
    if (out.y > height - (chosen >= 0 ? 290 : 76) && out.x < (narrow ? width : 400)) return false;
    if (chosen < 0) return true;
    // With one tree chosen, its crown stays clear and only the big neighbours are named
    return tree.radius > 1.5 && Math.hypot(out.x - crownOnScreen.x, out.y - crownOnScreen.y) > crownOnScreen.z;
  };
  /** Screen position of the chosen crown, and its radius in z */
  const crownOnScreen = new THREE.Vector3();
  const measureCrown = () => {
    const tree = trees[uniforms.uSelected.value];
    if (!tree) return;
    crownOnScreen.set(tree.x, tree.height, tree.z);
    const distance = crownOnScreen.distanceTo(camera.position);
    crownOnScreen.project(camera);
    crownOnScreen.set(
      (crownOnScreen.x * 0.5 + 0.5) * width,
      (-crownOnScreen.y * 0.5 + 0.5) * height,
      (tree.radius * 1.35 * uniforms.uScale.value) / pixelRatio / distance,
    );
  };

  let raf = 0;
  let last = performance.now();
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    uniforms.uGrow.value += dt;
    uniforms.uTime.value += dt;
    if (flight) {
      flight.time += dt;
      const t = Math.min(1, flight.time / flight.seconds);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      controls.target.lerpVectors(flight.fromTarget, flight.toTarget, eased);
      camera.position.lerpVectors(flight.fromPosition, flight.toPosition, eased);
      // Long trips rise over the crowns instead of cutting through them
      const trip = flight.fromTarget.distanceTo(flight.toTarget);
      camera.position.y += Math.sin(Math.PI * eased) * Math.min(26, trip * 0.22);
      if (t >= 1) flight = null;
    }
    // Keep the forest in sight
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -115, 125);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -60, 75);
    controls.target.y = Math.max(0, controls.target.y);
    controls.update();
    if (camera.position.y < 1.2) camera.position.y = 1.2;
    renderer.render(scene, camera);
    measureCrown();
    labels.place(toScreen, width, height);
  };
  const onVisibility = () => {
    cancelAnimationFrame(raf);
    if (document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  document.addEventListener('visibilitychange', onVisibility);
  raf = requestAnimationFrame(frame);

  return {
    select(index) {
      uniforms.uSelected.value = index ?? -1;
      if (index === null) return;
      const tree = trees[index];
      const narrow = width / height < 0.8;
      // The card covers the lower part of a phone, so the tree sits higher there
      const target = new THREE.Vector3(tree.x, tree.height * (narrow ? 0.25 : 0.72), tree.z);
      const distance = Math.max(MIN_DISTANCE + 1.5, tree.radius * (narrow ? 6.6 : 4.1) + 3.4);
      const heading = camera.position.clone().sub(controls.target);
      heading.y = 0;
      if (heading.lengthSq() < 0.01) heading.set(0, 0, 1);
      heading.normalize();
      flyTo(
        target,
        target
          .clone()
          .addScaledVector(heading, distance * 0.93)
          .add(new THREE.Vector3(0, distance * 0.36, 0)),
      );
    },
    setLabels: labels.set,
    zoomBy(factor) {
      const offset = camera.position.clone().sub(controls.target);
      offset.setLength(THREE.MathUtils.clamp(offset.length() * factor, MIN_DISTANCE, MAX_DISTANCE));
      flyTo(controls.target.clone(), controls.target.clone().add(offset), 0.45);
    },
    home() {
      const pose = homePose();
      flyTo(pose.target, pose.position);
    },
    dispose() {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      container.removeEventListener('pointerdown', onPointerDown, true);
      container.removeEventListener('pointerup', onPointerUp, true);
      observer.disconnect();
      controls.dispose();
      labels.dispose();
      for (const object of [coastLines, glowMesh, woodMesh, leaves]) {
        object.geometry.dispose();
        (object.material as THREE.Material).dispose();
      }
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
