import Matter from 'matter-js';

const { Bodies, Body, Composite, Constraint, Engine, Events, Query } = Matter;

const STEP = 1000 / 60;
const GHOST = 1;
const THING = 2;
const LANDING = 4;
const SOLID = GHOST | THING | LANDING;

interface TileBody {
  id: string;
  el: HTMLElement;
  body: Matter.Body;
  size: number;
  home: { x: number; y: number; angle: number };
  touching: boolean;
  slide: number;
  /** Steps since it touched the headline; 0 until then */
  onLetters: number;
}

interface HungTarget {
  el: HTMLElement;
  body: Matter.Body;
  x: number;
  y: number;
  rest: number;
  reach: number;
  half: number;
  weight: number;
  limit: number;
  lean: number;
  speed: number;
}

export interface ScriptTilePhysicsOptions {
  heroEl: HTMLElement;
  landingEl: HTMLElement;
  scopeEl: HTMLElement;
  onTileClick: (id: string) => void;
}

// Seals bounce on the headline for a moment and then roll aside, so the title stays readable
const BOUNCE_STEPS = 34;
const ROLL_STEPS = 330;
/** Room kept for the seals on the right of the headline, however long it is */
const PILE_WIDTH = 330;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

function readAngle(value: string): number {
  const num = parseFloat(value);
  if (!Number.isFinite(num)) return 0;
  return value.includes('rad') ? num : (num * Math.PI) / 180;
}

function measureInkBoxes(container: HTMLElement): DOMRect[] {
  const boxes: DOMRect[] = [];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const r = container.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? [r] : [];
  }

  const range = document.createRange();
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node.textContent ?? '';
    const parent = node.parentElement;
    if (!parent || !text.trim()) continue;
    const style = getComputedStyle(parent);
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const lineMetrics = ctx.measureText('Hg');
    const ascent = lineMetrics.fontBoundingBoxAscent || parseFloat(style.fontSize) * 0.8;
    const descent = lineMetrics.fontBoundingBoxDescent || parseFloat(style.fontSize) * 0.2;
    const lineHeight = ascent + descent;

    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (!ch || !ch.trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const ink = ctx.measureText(ch);
      const glyphAsc = ink.actualBoundingBoxAscent || ascent * 0.78;
      const glyphDesc = ink.actualBoundingBoxDescent || descent * 0.22;
      const baseline = rect.top + (rect.height - lineHeight) / 2 + ascent;
      const top = baseline - glyphAsc;
      const height = Math.max(8, glyphAsc + glyphDesc);
      boxes.push(new DOMRect(rect.left, top, Math.max(4, rect.width), height));
    }
  }
  return boxes;
}

/**
 * Rigid-body physics layer inspired by t3.codes logoPhysics.ts:
 * tiles float in the hero, drop with gravity on scroll, bounce off the landing
 * headline letters, rock tilted cards as damped pendulums, support pointer drag/fling,
 * and sleep at 0% CPU when at rest. Returns a full SPA cleanup callback.
 */
export function startScriptTilePhysics({
  heroEl,
  landingEl,
  scopeEl,
  onTileClick,
}: ScriptTilePhysicsOptions): () => void {
  const originals = Array.from(heroEl.querySelectorAll<HTMLElement>('.atlas-float-mark'));
  if (originals.length === 0) return () => undefined;

  const engine = Engine.create({
    gravity: { x: 0, y: 2.0 },
    positionIterations: 8,
  });

  const layer = document.createElement('div');
  layer.className = 'atlas-logo-layer';
  layer.setAttribute('aria-label', 'Interactive floating language script seals');

  let tiles: TileBody[] = [];
  let hung: HungTarget[] = [];
  let things: Matter.Body[] = [];
  let ledges: Matter.Body[] = [];
  let floor: Matter.Body | null = null;
  let floorTop = 0;
  let shelf = { left: 0, right: 0, bottom: 0 };
  let heroBottom = 0;
  /** Where the headline ends: the seals rest from here to the right */
  let titleEnd = 0;
  let titleTop = 0;
  let carryEnd = 0;
  let pageWidth = 0;
  let frame = 0;
  let lastTime = 0;
  let calmSince = 0;
  let wokenAt = 0;
  let snapshot: { x: number; y: number; angle: number }[] = [];
  let grip: Matter.Constraint | null = null;
  let builtFor = '';
  let destroyed = false;
  let resizeTimer = 0;

  const isAtTop = () => window.scrollY < 24;
  let wasFloating = isAtTop();

  // Clone anchor elements into document.body overlay; hide originals so positions remain measurable
  const clones = originals.map((el) => {
    const clone = el.cloneNode(true) as HTMLElement;
    clone.style.visibility = 'visible';
    clone.removeAttribute('aria-hidden');
    clone.setAttribute('role', 'button');
    clone.setAttribute('tabindex', '0');
    return clone;
  });
  for (const orig of originals) {
    orig.style.visibility = 'hidden';
    orig.style.pointerEvents = 'none';
  }

  const cleanupListeners: (() => void)[] = [];

  const getPageSize = () => `${document.body.offsetWidth}x${document.body.offsetHeight}`;

  const clearHungInlineStyles = () => {
    for (const item of hung) {
      item.el.style.translate = '';
      item.el.style.rotate = '';
    }
  };

  function measureHomes() {
    const sx = window.scrollX;
    const sy = window.scrollY;
    return originals.map((el) => {
      const rect = el.getBoundingClientRect();
      const size = Math.max(40, rect.width || 68);
      const rawRot = getComputedStyle(el).getPropertyValue('--rot').trim();
      const angle = readAngle(rawRot);
      return {
        id: el.dataset.scriptId ?? '',
        left: rect.left + sx,
        top: rect.top + sy,
        size,
        angle,
      };
    });
  }

  function buildWorld() {
    if (destroyed) return;
    clearHungInlineStyles();
    Composite.clear(engine.world, false);
    things = [];
    ledges = [];
    hung = [];

    const sx = window.scrollX;
    const sy = window.scrollY;
    pageWidth = document.documentElement.clientWidth || window.innerWidth;
    const pageHeight = Math.max(document.body.scrollHeight, window.innerHeight * 2);

    const heroRect = heroEl.getBoundingClientRect();
    heroBottom = heroRect.bottom + sy;

    const landingRect = landingEl.getBoundingClientRect();
    shelf = {
      left: Math.max(24, landingRect.left + sx - 40),
      right: Math.min(pageWidth - 24, landingRect.right + sx + 40),
      bottom: landingRect.bottom + sy + 6,
    };
    carryEnd = landingRect.bottom + sy + 120;

    // 1. Walls & moving viewport floor
    floorTop = Math.min(sy + window.innerHeight, shelf.bottom);
    floor = Bodies.rectangle(pageWidth / 2, floorTop + 500, pageWidth + 800, 1000, {
      isStatic: true,
      collisionFilter: { category: GHOST },
    });
    const wallLeft = Bodies.rectangle(-250, pageHeight / 2, 500, pageHeight + 1200, {
      isStatic: true,
      collisionFilter: { category: GHOST },
    });
    const wallRight = Bodies.rectangle(pageWidth + 250, pageHeight / 2, 500, pageHeight + 1200, {
      isStatic: true,
      collisionFilter: { category: GHOST },
    });
    Composite.add(engine.world, [floor, wallLeft, wallRight]);

    // 2. Per-letter ink collision ledges inside the landing headline
    const inkBoxes = measureInkBoxes(landingEl);
    for (const box of inkBoxes) {
      const ledge = Bodies.rectangle(
        box.left + sx + box.width / 2,
        box.top + sy + box.height / 2,
        box.width,
        box.height,
        {
          isStatic: true,
          restitution: 0.25,
          friction: 0.72,
          collisionFilter: { category: LANDING },
        },
      );
      ledges.push(ledge);
    }
    titleTop = landingRect.top + sy;
    titleEnd = Math.min(
      Math.max(0, ...inkBoxes.map((box) => box.right + sx)) + 14,
      pageWidth - PILE_WIDTH,
    );
    if (ledges.length > 0) {
      Composite.add(engine.world, ledges);
    }

    // 3. Register .atlas-tilt elements as damped hanging pendulums
    const tiltEls = Array.from(scopeEl.querySelectorAll<HTMLElement>('.atlas-tilt'));
    for (const el of tiltEls) {
      const rect = el.getBoundingClientRect();
      if (rect.width < 50 || rect.height < 40) continue;
      if (rect.top + sy < heroBottom - 40) continue;
      if (rect.top + sy > shelf.bottom + 360) continue;
      const cx = rect.left + sx + rect.width / 2;
      const cy = rect.top + sy + rect.height / 2;
      const rest = readAngle(getComputedStyle(el).getPropertyValue('--r').trim());
      const body = Bodies.rectangle(cx, cy, rect.width * 0.92, rect.height * 0.9, {
        isStatic: true,
        angle: rest,
        restitution: 0.22,
        friction: 0.65,
        collisionFilter: { category: THING },
      });
      things.push(body);
      hung.push({
        el,
        body,
        x: cx,
        y: cy,
        rest,
        reach: Math.min(80, rect.height * 0.35),
        half: Math.max(40, rect.width * 0.5),
        weight: Math.max(1.2, (rect.width * rect.height) / 14000),
        limit: 0.14,
        lean: 0,
        speed: 0,
      });
    }
    if (things.length > 0) {
      Composite.add(engine.world, things);
    }

    // 4. Spawn / re-home rigid-body tiles
    const homes = measureHomes();
    tiles = homes.map((h, i) => {
      const el = clones[i];
      el.style.width = `${h.size}px`;
      el.style.height = `${h.size}px`;
      const prev = tiles[i];
      const home = { x: h.left + h.size / 2, y: h.top + h.size / 2, angle: h.angle };
      const startX = prev && !isAtTop() ? prev.body.position.x : home.x;
      const startY = prev && !isAtTop() ? prev.body.position.y : home.y;
      const startAngle = prev && !isAtTop() ? prev.body.angle : home.angle;

      const body = Bodies.rectangle(startX, startY, h.size * 0.92, h.size * 0.92, {
        chamfer: { radius: h.size * 0.22 },
        restitution: 0.28,
        friction: 0.62,
        frictionAir: 0.014,
        angle: startAngle,
        collisionFilter: {
          category: GHOST,
          mask: isAtTop() ? 0 : SOLID,
        },
      });
      return {
        id: h.id,
        el,
        body,
        size: h.size,
        home,
        touching: false,
        slide: 0,
        onLetters: 0,
      };
    });

    Composite.add(
      engine.world,
      tiles.map((t) => t.body),
    );
    snapshot = tiles.map(({ body }) => ({ x: body.position.x, y: body.position.y, angle: body.angle }));
    builtFor = getPageSize();
  }

  function findTileByPair(pair: Matter.Pair): TileBody | undefined {
    return tiles.find((t) => t.body === pair.bodyA || t.body === pair.bodyB);
  }

  function findHungByPair(pair: Matter.Pair): HungTarget | undefined {
    return hung.find((h) => h.body === pair.bodyA || h.body === pair.bodyB);
  }

  Events.on(engine, 'collisionStart', ({ pairs }) => {
    for (const pair of pairs) {
      const target = findHungByPair(pair);
      const tile = findTileByPair(pair);
      if (!target || !tile || tile.body.speed < 2) continue;
      const arm = clamp((tile.body.position.x - target.x) / target.half, 1);
      const force = (Math.min(tile.body.speed, 22) / 22) * (tile.size / 140) * 2.1;
      target.speed += (arm * force) / target.weight;
    }
  });

  Events.on(engine, 'collisionActive', ({ pairs }) => {
    for (const pair of pairs) {
      for (const tile of tiles) {
        if (tile.body !== pair.bodyA && tile.body !== pair.bodyB) continue;
        tile.touching = true;
        const other = tile.body === pair.bodyA ? pair.bodyB : pair.bodyA;
        if (other.collisionFilter.category === LANDING) tile.onLetters ||= 1;
      }
    }
  });

  function hover(tile: TileBody) {
    const { body, home } = tile;
    tile.onLetters = 0;
    body.collisionFilter.mask = 0;
    body.force.y -= body.mass * engine.gravity.y * engine.gravity.scale;
    const turn = home.angle - body.angle;
    Body.setVelocity(body, {
      x: body.velocity.x * 0.86 + (home.x - body.position.x) * 0.015,
      y: body.velocity.y * 0.86 + (home.y - body.position.y) * 0.015,
    });
    Body.setAngularVelocity(
      body,
      body.angularVelocity * 0.86 + Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.014,
    );
  }

  function release() {
    for (const { body } of tiles) {
      Body.setVelocity(body, { x: (Math.random() - 0.5) * 4.5, y: 0.5 });
      Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.08);
    }
  }

  function fall(tile: TileBody) {
    const { body, size } = tile;
    const { x, y } = body.position;
    const edge = x - size * 0.5;
    if (edge < titleEnd && y > titleTop && body.speed < 1.5) tile.onLetters ||= 1;
    if (tile.onLetters > 0) tile.onLetters += 1;
    if (tile.onLetters > BOUNCE_STEPS && tile.onLetters < ROLL_STEPS && edge < titleEnd) {
      body.collisionFilter.mask = GHOST;
      Body.setVelocity(body, {
        x: Math.min(9, 2.5 + (titleEnd - edge) * 0.03),
        y: body.velocity.y,
      });
      return;
    }
    const leftBehind = y < window.scrollY - size && y < heroBottom;
    const mask = body.collisionFilter.mask ?? 0;
    const inThings = Query.collides(body, things);
    const inLedges = Query.collides(body, ledges);

    const meets = (kind: number, inside: Matter.Collision[]) =>
      !leftBehind && (mask & kind || inside.length === 0) ? kind : 0;

    body.collisionFilter.mask = GHOST | meets(THING, inThings) | meets(LANDING, inLedges);

    const inside = [
      ...(body.collisionFilter.mask & THING ? [] : inThings),
      ...(body.collisionFilter.mask & LANDING ? [] : inLedges),
    ];

    if (body.collisionFilter.mask === SOLID || leftBehind) {
      tile.slide = 0;
    } else if (inside.length > 0 && body.speed < 1.5) {
      const other = inside[0].bodyA === body ? inside[0].bodyB : inside[0].bodyA;
      tile.slide ||= x < other.position.x ? -1 : 1;
      Body.setVelocity(body, { x: tile.slide * 3, y: body.velocity.y });
    }

    const inset = size * 0.3;
    const drift = Math.max(shelf.left + inset - x, 0) + Math.min(shelf.right - inset - x, 0);
    if (drift && y > heroBottom && body.speed > 1) {
      const pull = Math.sign(drift) * Math.min(Math.abs(drift) + 80, 300);
      body.force.x += pull * body.mass * 0.0000075;
    }

    if (body.speed > 2) {
      const tilt = Math.atan2(Math.sin(body.angle), Math.cos(body.angle));
      Body.setAngularVelocity(body, body.angularVelocity * 0.994 - tilt * 0.0012);
    }
  }

  function swing(item: HungTarget) {
    if (!item.lean && !item.speed) return;
    const dt = STEP / 1000;
    item.speed += (-item.lean * 130 - item.speed * 15) * dt;
    item.lean += item.speed * dt;
    if (Math.abs(item.lean) > item.limit) {
      item.lean = clamp(item.lean, item.limit);
      item.speed *= -0.2;
    }
    if (Math.abs(item.lean) < 0.0004 && Math.abs(item.speed) < 0.004) {
      item.lean = 0;
      item.speed = 0;
    }
    Body.setPosition(item.body, {
      x: item.x - Math.sin(item.lean) * item.reach,
      y: item.y - (1 - Math.cos(item.lean)) * item.reach,
    });
    Body.setAngle(item.body, item.rest + item.lean);
  }

  function step(floating: boolean) {
    for (const tile of tiles) {
      if (grip?.bodyB === tile.body) continue;
      if (floating) hover(tile);
      else fall(tile);
    }
    for (const tile of tiles) {
      const { body, touching } = tile;
      tile.touching = false;
      if (!touching || body.speed > 0.6 || grip?.bodyB === body) continue;
      Body.setVelocity(body, { x: body.velocity.x * 0.8, y: body.velocity.y * 0.8 });
      Body.setAngularVelocity(body, body.angularVelocity * 0.8);
    }
    for (const item of hung) swing(item);
    Engine.update(engine, STEP);
  }

  function render() {
    for (const { el, body, size } of tiles) {
      el.style.transform = `translate3d(${(body.position.x - size / 2).toFixed(1)}px, ${(body.position.y - size / 2).toFixed(1)}px, 0) rotate(${body.angle.toFixed(4)}rad)`;
    }
    for (const { el, body, x, y, lean, speed } of hung) {
      if (lean === 0 && speed === 0) {
        el.style.translate = '';
        el.style.rotate = '';
      } else {
        el.style.translate = `${(body.position.x - x).toFixed(1)}px ${(body.position.y - y).toFixed(1)}px`;
        el.style.rotate = `${body.angle.toFixed(4)}rad`;
      }
    }
  }

  function hasMoved() {
    const moved = tiles.some(({ body }, i) => {
      const last = snapshot[i];
      return (
        !last ||
        Math.hypot(body.position.x - last.x, body.position.y - last.y) > 1.2 ||
        Math.abs(body.angle - last.angle) > 0.018
      );
    });
    if (moved) {
      snapshot = tiles.map(({ body }) => ({ x: body.position.x, y: body.position.y, angle: body.angle }));
    }
    return moved;
  }

  function tick(time: number) {
    if (destroyed) return;
    const floating = isAtTop();
    const carried = window.scrollY + window.innerHeight;
    const screenEnd = carried > carryEnd ? shelf.bottom : Math.min(carried, shelf.bottom);
    floorTop = floating ? screenEnd : Math.max(floorTop, screenEnd);
    if (floor) {
      Body.setPosition(floor, { x: pageWidth / 2, y: floorTop + 500 });
    }

    if (wasFloating && !floating) release();
    wasFloating = floating;

    const elapsed = Math.min(time - lastTime, 34);
    lastTime = time;
    for (let done = 0; done < elapsed; done += STEP) step(floating);
    render();

    const swinging = hung.some((h) => h.lean !== 0 || h.speed !== 0);
    if (grip || swinging || hasMoved()) calmSince = time;
    const done = time - calmSince > 500 || (!grip && time - wokenAt > 7000);
    frame = done ? 0 : requestAnimationFrame(tick);
  }

  function wake() {
    if (destroyed) return;
    calmSince = wokenAt = performance.now();
    if (frame) return;
    lastTime = calmSince;
    frame = requestAnimationFrame(tick);
  }

  function attachTileInteraction(el: HTMLElement, tileIndex: number) {
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || event.button !== 0) return;
      const tile = tiles[tileIndex];
      if (!tile) return;
      event.preventDefault();
      const startClient = { x: event.clientX, y: event.clientY };
      el.setPointerCapture?.(event.pointerId);

      const point = { x: event.pageX, y: event.pageY };
      tile.body.collisionFilter.mask = SOLID;
      tile.onLetters = 0;
      grip = Constraint.create({
        pointA: point,
        bodyB: tile.body,
        pointB: { x: point.x - tile.body.position.x, y: point.y - tile.body.position.y },
        length: 0,
        stiffness: 0.12,
        damping: 0.08,
      });
      Composite.add(engine.world, grip);

      let moved = false;
      const move = (next: PointerEvent) => {
        if (Math.hypot(next.clientX - startClient.x, next.clientY - startClient.y) >= 6) {
          moved = true;
        }
        if (grip) grip.pointA = { x: next.pageX, y: next.pageY };
        wake();
      };
      const releaseGrip = (upEvent?: PointerEvent) => {
        if (grip) {
          Composite.remove(engine.world, grip);
          grip = null;
        }
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('lostpointercapture', onLost);
        if (
          upEvent &&
          !moved &&
          Math.hypot(upEvent.clientX - startClient.x, upEvent.clientY - startClient.y) < 6
        ) {
          onTileClick(tile.id);
          return;
        }
        wake();
      };
      const onUp = (upEvent: PointerEvent) => releaseGrip(upEvent);
      const onLost = () => releaseGrip();

      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', onUp, { once: true });
      el.addEventListener('lostpointercapture', onLost, { once: true });
      wake();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        const tile = tiles[tileIndex];
        if (tile) onTileClick(tile.id);
      }
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('keydown', onKeyDown);
    cleanupListeners.push(() => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('keydown', onKeyDown);
    });
  }

  clones.forEach((el, idx) => {
    attachTileInteraction(el, idx);
    layer.appendChild(el);
  });
  document.body.appendChild(layer);

  buildWorld();
  render();
  wake();

  const onScroll = () => wake();
  window.addEventListener('scroll', onScroll, { passive: true });

  const ro = new ResizeObserver(() => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (destroyed) return;
      if (builtFor === getPageSize()) return;
      buildWorld();
      render();
      wake();
    }, 150);
  });
  ro.observe(document.body);

  return () => {
    destroyed = true;
    if (frame) cancelAnimationFrame(frame);
    window.clearTimeout(resizeTimer);
    window.removeEventListener('scroll', onScroll);
    ro.disconnect();
    for (const off of cleanupListeners) off();
    if (grip) {
      Composite.remove(engine.world, grip);
      grip = null;
    }
    clearHungInlineStyles();
    for (const orig of originals) {
      orig.style.visibility = '';
      orig.style.pointerEvents = '';
    }
    layer.remove();
    Composite.clear(engine.world, false);
    Engine.clear(engine);
  };
}
