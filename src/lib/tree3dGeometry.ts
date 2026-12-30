import * as THREE from 'three';
import {
  TREE3D_FLOOR_Y,
  sampleCubicBezier3D,
  type Tree3DLinkLayout,
  type Vec3,
} from './tree3dLayout';

interface TubeSpec {
  points: Vec3[];
  r0: number;
  r1: number;
  color: THREE.Color;
}

function buildMergedTubes(
  tubes: TubeSpec[],
  radialSegments = 7,
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  if (tubes.length === 0) {
    geom.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute([], 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute([], 3));
    return geom;
  }

  let totalVerts = 0;
  let totalIndices = 0;
  const ringVerts = radialSegments + 1;

  for (const tube of tubes) {
    const segs = Math.max(1, tube.points.length - 1);
    totalVerts += (segs + 1) * ringVerts;
    totalIndices += segs * radialSegments * 6;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIndices);

  const tangent = new THREE.Vector3();
  const prevTangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const rotAxis = new THREE.Vector3();
  const pt = new THREE.Vector3();
  const nextPt = new THREE.Vector3();
  const prevPt = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const dir = new THREE.Vector3();

  let vOffset = 0;
  let iOffset = 0;

  for (const tube of tubes) {
    const pts = tube.points;
    const count = pts.length;
    if (count < 2) continue;

    const baseVertex = vOffset;
    const { r0, r1, color } = tube;

    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      pt.set(pts[i][0], pts[i][1], pts[i][2]);
      if (i === 0) {
        nextPt.set(pts[1][0], pts[1][1], pts[1][2]);
        tangent.subVectors(nextPt, pt).normalize();
      } else if (i === count - 1) {
        prevPt.set(pts[i - 1][0], pts[i - 1][1], pts[i - 1][2]);
        tangent.subVectors(pt, prevPt).normalize();
      } else {
        prevPt.set(pts[i - 1][0], pts[i - 1][1], pts[i - 1][2]);
        nextPt.set(pts[i + 1][0], pts[i + 1][1], pts[i + 1][2]);
        tangent.subVectors(nextPt, prevPt).normalize();
      }

      if (i === 0) {
        // Initialize parallel-transport frame robustly
        if (Math.abs(tangent.y) < 0.92) {
          normal.set(0, 1, 0).cross(tangent).normalize();
        } else {
          normal.set(1, 0, 0).cross(tangent).normalize();
        }
        binormal.crossVectors(tangent, normal).normalize();
        prevTangent.copy(tangent);
      } else {
        // Rotate normal along shortest arc between consecutive tangents (no Frenet twist)
        rotAxis.crossVectors(prevTangent, tangent);
        const sinAngle = rotAxis.length();
        if (sinAngle > 1e-5) {
          rotAxis.divideScalar(sinAngle);
          const angle = Math.atan2(sinAngle, prevTangent.dot(tangent));
          quat.setFromAxisAngle(rotAxis, angle);
          normal.applyQuaternion(quat).normalize();
          binormal.crossVectors(tangent, normal).normalize();
        }
        prevTangent.copy(tangent);
      }

      const radius = r0 + (r1 - r0) * Math.pow(t, 0.85);
      // Slight subtle bark brightening toward tip for organic sunlit depth
      const shade = 0.88 + 0.16 * t;

      for (let j = 0; j <= radialSegments; j += 1) {
        const phi = (j / radialSegments) * Math.PI * 2;
        const cosP = Math.cos(phi);
        const sinP = Math.sin(phi);

        dir
          .set(
            cosP * normal.x + sinP * binormal.x,
            cosP * normal.y + sinP * binormal.y,
            cosP * normal.z + sinP * binormal.z,
          )
          .normalize();

        const idx3 = vOffset * 3;
        positions[idx3] = pt.x + dir.x * radius;
        positions[idx3 + 1] = pt.y + dir.y * radius;
        positions[idx3 + 2] = pt.z + dir.z * radius;

        normals[idx3] = dir.x;
        normals[idx3 + 1] = dir.y;
        normals[idx3 + 2] = dir.z;

        colors[idx3] = Math.min(1, color.r * shade);
        colors[idx3 + 1] = Math.min(1, color.g * shade);
        colors[idx3 + 2] = Math.min(1, color.b * shade);

        vOffset += 1;
      }
    }

    for (let i = 0; i < count - 1; i += 1) {
      for (let j = 0; j < radialSegments; j += 1) {
        const a = baseVertex + i * ringVerts + j;
        const b = a + ringVerts;
        const c = b + 1;
        const d = a + 1;

        indices[iOffset] = a;
        indices[iOffset + 1] = b;
        indices[iOffset + 2] = d;
        indices[iOffset + 3] = b;
        indices[iOffset + 4] = c;
        indices[iOffset + 5] = d;
        iOffset += 6;
      }
    }
  }

  geom.setAttribute('position', new THREE.BufferAttribute(positions.subarray(0, vOffset * 3), 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normals.subarray(0, vOffset * 3), 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colors.subarray(0, vOffset * 3), 3));
  geom.setIndex(new THREE.BufferAttribute(indices.subarray(0, iOffset), 1));
  geom.computeBoundingSphere();
  return geom;
}

export function buildMergedTaperedBranches(
  links: Tree3DLinkLayout[],
  getRadius0: (link: Tree3DLinkLayout) => number,
  getRadius1: (link: Tree3DLinkLayout) => number,
  getColorHex: (link: Tree3DLinkLayout) => string,
  radialSegments = 7,
  tubularSegments = 10,
): THREE.BufferGeometry {
  const tubes: TubeSpec[] = links.map((link) => {
    const points: Vec3[] = [];
    for (let i = 0; i <= tubularSegments; i += 1) {
      points.push(sampleCubicBezier3D(link.p0, link.p1, link.p2, link.p3, i / tubularSegments));
    }
    return {
      points,
      r0: getRadius0(link),
      r1: getRadius1(link),
      color: new THREE.Color(getColorHex(link)),
    };
  });

  return buildMergedTubes(tubes, radialSegments);
}

export function buildTrunkAndRootsGeometry(trunkColorHex: string): THREE.BufferGeometry {
  const baseColor = new THREE.Color(trunkColorHex);
  const darkerRoot = baseColor.clone().multiplyScalar(0.84);
  const tubes: TubeSpec[] = [];

  // Central flared botanical trunk from pedestal floor to root collar
  const trunkPts: Vec3[] = [];
  const trunkSegs = 12;
  for (let i = 0; i <= trunkSegs; i += 1) {
    const t = i / trunkSegs;
    const y = TREE3D_FLOOR_Y + t * (2 - TREE3D_FLOOR_Y);
    const swayX = Math.sin(t * Math.PI) * 1.1;
    const swayZ = Math.cos(t * Math.PI * 1.2) * 0.6;
    trunkPts.push([swayX, y, swayZ]);
  }
  tubes.push({
    points: trunkPts,
    r0: 8.6,
    r1: 3.4,
    color: baseColor,
  });

  // 5 sweeping 3D root buttresses
  for (let k = 0; k < 5; k += 1) {
    const angle = (k / 5) * Math.PI * 2 + 0.35;
    const reach = 24 + (k % 2) * 7;
    const p0: Vec3 = [Math.cos(angle) * 3.5, TREE3D_FLOOR_Y + 18, Math.sin(angle) * 3.5];
    const p1: Vec3 = [Math.cos(angle) * (reach * 0.38), TREE3D_FLOOR_Y + 6.5, Math.sin(angle) * (reach * 0.38)];
    const p2: Vec3 = [Math.cos(angle) * (reach * 0.72), TREE3D_FLOOR_Y + 2.2, Math.sin(angle) * (reach * 0.72)];
    const p3: Vec3 = [Math.cos(angle) * reach, TREE3D_FLOOR_Y + 0.4, Math.sin(angle) * reach];
    const rootPts: Vec3[] = [];
    for (let i = 0; i <= 8; i += 1) {
      rootPts.push(sampleCubicBezier3D(p0, p1, p2, p3, i / 8));
    }
    tubes.push({
      points: rootPts,
      r0: 3.6,
      r1: 0.65,
      color: darkerRoot,
    });
  }

  return buildMergedTubes(tubes, 10);
}

export function buildAlmondLeafGeometry(): THREE.BufferGeometry {
  // Sculpted 3D biconvex botanical leaf oriented along +Y (stem at 0, tip at 1.0)
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-0.56, 0.24, -0.58, 0.76, 0, 1.15);
  shape.bezierCurveTo(0.58, 0.76, 0.56, 0.24, 0, 0);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geom.translate(0, 0, -0.07);
  geom.scale(2.8, 3.2, 2.5);
  geom.computeVertexNormals();
  return geom;
}

export function createRadialGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      1,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0, 'rgba(255, 250, 232, 1)');
    grad.addColorStop(0.32, 'rgba(248, 214, 134, 0.78)');
    grad.addColorStop(0.7, 'rgba(240, 178, 92, 0.22)');
    grad.addColorStop(1, 'rgba(240, 178, 92, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
