import * as THREE from 'three';

export interface GlobeThread {
  from: THREE.Vector3;
  to: THREE.Vector3;
  color: string;
  /** Thicker threads tie closer relatives */
  close: boolean;
}

export interface ThreadLayer {
  object: THREE.Object3D;
  set: (threads: GlobeThread[]) => void;
  update: (dt: number) => void;
  setSize: (width: number, height: number) => void;
  dispose: () => void;
}

const SEGMENTS = 56;
const SECONDS_PER_RADIAN = 0.62;
/** The farthest thread lands this long after the first one leaves, whatever the family */
const MAX_FLIGHT_SECONDS = 2.4;

/**
 * Threads of light that leave a language and land on its relatives. Each one is a ribbon that
 * keeps its width on screen, because WebGL lines are one pixel thin.
 */
export function createThreadLayer(reducedMotion: boolean): ThreadLayer {
  const uniforms = {
    uGrow: { value: 0 },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uMotion: { value: reducedMotion ? 0 : 1 },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `
      attribute vec3 aNext;
      attribute vec3 aColor;
      attribute vec4 aInfo; // side, position along the thread, flight seconds, half width in px
      uniform vec2 uResolution;
      varying vec3 vColor;
      varying vec2 vPath;
      varying float vFlight;
      varying float vSide;
      void main() {
        vec4 here = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec4 next = projectionMatrix * modelViewMatrix * vec4(aNext, 1.0);
        vec2 dir = (next.xy / next.w - here.xy / here.w) * uResolution;
        dir = length(dir) > 0.0001 ? normalize(dir) : vec2(1.0, 0.0);
        vec2 normal = vec2(-dir.y, dir.x);
        here.xy += normal * aInfo.x * aInfo.w * 2.0 / uResolution * here.w;
        vColor = aColor;
        vPath = vec2(aInfo.y, aInfo.x);
        vFlight = aInfo.z;
        vSide = aInfo.x;
        gl_Position = here;
      }`,
    fragmentShader: `
      uniform float uGrow;
      uniform float uTime;
      uniform float uMotion;
      varying vec3 vColor;
      varying vec2 vPath;
      varying float vFlight;
      varying float vSide;
      void main() {
        float head = uGrow / vFlight;
        if (vPath.x > head) discard;
        float soft = pow(1.0 - abs(vSide), 1.4);
        float tip = head < 1.05 ? exp(-(head - vPath.x) * 16.0) : 0.0;
        // Once it lands, a small spark keeps travelling along the thread
        float spark = fract(uTime * 0.16 + vFlight * 7.31);
        float pulse = exp(-pow((vPath.x - spark) * 26.0, 2.0)) * step(1.0, head) * uMotion;
        float light = (0.42 + tip * 1.4 + pulse * 0.9) * soft;
        vec3 color = mix(vec3(1.0, 0.93, 0.78), vColor, smoothstep(0.0, 0.3, vPath.x));
        gl_FragColor = vec4(color * light, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mesh.frustumCulled = false;
  mesh.visible = false;

  return {
    object: mesh,
    set(threads) {
      mesh.geometry.dispose();
      mesh.visible = threads.length > 0;
      if (threads.length === 0) {
        mesh.geometry = new THREE.BufferGeometry();
        return;
      }
      const perThread = (SEGMENTS + 1) * 2;
      const count = threads.length * perThread;
      const position = new Float32Array(count * 3);
      const next = new Float32Array(count * 3);
      const color = new Float32Array(count * 3);
      const info = new Float32Array(count * 4);
      const index: number[] = [];
      const tint = new THREE.Color();
      const axis = new THREE.Vector3();
      const points = Array.from({ length: SEGMENTS + 2 }, () => new THREE.Vector3());

      threads.forEach((thread, k) => {
        const angle = Math.max(0.0001, thread.from.angleTo(thread.to));
        axis.crossVectors(thread.from, thread.to);
        // Antipodes have no single shortest way round: any will do
        if (axis.lengthSq() < 1e-8) axis.set(0, 1, 0).cross(thread.from);
        axis.normalize();
        const lift = 0.02 + 0.32 * Math.pow(angle / Math.PI, 0.9);
        points.forEach((point, i) => {
          const t = i / SEGMENTS;
          point
            .copy(thread.from)
            .applyAxisAngle(axis, angle * t)
            .multiplyScalar(1.004 + lift * Math.sin(Math.PI * Math.min(1, t)));
        });
        const flight = Math.min(MAX_FLIGHT_SECONDS, 0.45 + angle * SECONDS_PER_RADIAN);
        const halfWidth = thread.close ? 2.1 : 1.35;
        tint.set(thread.color).convertLinearToSRGB();
        for (let i = 0; i <= SEGMENTS; i += 1) {
          for (let side = 0; side < 2; side += 1) {
            const v = k * perThread + i * 2 + side;
            points[i].toArray(position, v * 3);
            points[i + 1].toArray(next, v * 3);
            tint.toArray(color, v * 3);
            info.set([side * 2 - 1, i / SEGMENTS, flight, halfWidth], v * 4);
          }
          if (i < SEGMENTS) {
            const v = k * perThread + i * 2;
            index.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
          }
        }
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
      geometry.setAttribute('aNext', new THREE.BufferAttribute(next, 3));
      geometry.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
      geometry.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
      geometry.setIndex(index);
      mesh.geometry = geometry;
      uniforms.uGrow.value = reducedMotion ? 10 : 0;
    },
    update(dt) {
      uniforms.uGrow.value += dt;
      uniforms.uTime.value += dt;
    },
    setSize(width, height) {
      uniforms.uResolution.value.set(width, height);
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
