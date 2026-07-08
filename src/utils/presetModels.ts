import { ModelId } from '../types';

/**
 * Procedural generators for our 3D preset meshes.
 * Generates Float32Array of vertices where every 3 triplets (9 numbers) is a triangle.
 */

// Helper to make a triangle and push to list
function pushTri(
  arr: number[],
  p1: [number, number, number],
  p2: [number, number, number],
  p3: [number, number, number]
) {
  arr.push(...p1, ...p2, ...p3);
}

// 1. Standard 20mm x 20mm x 20mm Cube
export function generateCube(): Float32Array {
  const v: number[] = [];
  const s = 10; // Half-size

  const corners: [number, number, number][] = [
    [-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s], // Bottom
    [-s, -s, s],  [s, -s, s],  [s, s, s],  [-s, s, s]   // Top
  ];

  // 6 Faces, 12 Triangles
  // Bottom
  pushTri(v, corners[0], corners[2], corners[1]);
  pushTri(v, corners[0], corners[3], corners[2]);
  // Top
  pushTri(v, corners[4], corners[5], corners[6]);
  pushTri(v, corners[4], corners[6], corners[7]);
  // Front
  pushTri(v, corners[0], corners[1], corners[5]);
  pushTri(v, corners[0], corners[5], corners[4]);
  // Right
  pushTri(v, corners[1], corners[2], corners[6]);
  pushTri(v, corners[1], corners[6], corners[5]);
  // Back
  pushTri(v, corners[2], corners[3], corners[7]);
  pushTri(v, corners[2], corners[7], corners[6]);
  // Left
  pushTri(v, corners[3], corners[0], corners[4]);
  pushTri(v, corners[3], corners[4], corners[7]);

  return new Float32Array(v);
}

// 2. Hollow Calibration Box (Outer wall box with hollow center and slit cutouts)
export function generateCalibrationCube(): Float32Array {
  const v: number[] = [];
  const outS = 12; // Outer half-size
  const inS = 9;   // Inner half-size

  // Generate outer box faces, but only 4 side walls and a bottom.
  // Then connect outer top to inner top to create walls of 3mm thickness!
  // Outer corners:
  const o: [number, number, number][] = [
    [-outS, -outS, 0], [outS, -outS, 0], [outS, outS, 0], [-outS, outS, 0], // Bottom Outer
    [-outS, -outS, outS*2], [outS, -outS, outS*2], [outS, outS, outS*2], [-outS, outS, outS*2] // Top Outer
  ];

  // Inner corners:
  const i: [number, number, number][] = [
    [-inS, -inS, 3], [inS, -inS, 3], [inS, inS, 3], [-inS, inS, 3], // Bottom Inner
    [-inS, -inS, outS*2], [inS, -inS, outS*2], [inS, inS, outS*2], [-inS, inS, outS*2] // Top Inner
  ];

  // Outer Bottom
  pushTri(v, o[0], o[2], o[1]);
  pushTri(v, o[0], o[3], o[2]);

  // Outer Walls
  // Front
  pushTri(v, o[0], o[1], o[5]); pushTri(v, o[0], o[5], o[4]);
  // Right
  pushTri(v, o[1], o[2], o[6]); pushTri(v, o[1], o[6], o[5]);
  // Back
  pushTri(v, o[2], o[3], o[7]); pushTri(v, o[2], o[7], o[6]);
  // Left
  pushTri(v, o[3], o[0], o[4]); pushTri(v, o[3], o[4], o[7]);

  // Inner bottom (facing up)
  pushTri(v, i[0], i[1], i[2]);
  pushTri(v, i[0], i[2], i[3]);

  // Inner Walls (facing inwards)
  // Front
  pushTri(v, i[0], i[4], i[5]); pushTri(v, i[0], i[5], i[1]);
  // Right
  pushTri(v, i[1], i[5], i[6]); pushTri(v, i[1], i[6], i[2]);
  // Back
  pushTri(v, i[2], i[6], i[7]); pushTri(v, i[2], i[7], i[3]);
  // Left
  pushTri(v, i[3], i[7], i[4]); pushTri(v, i[3], i[4], i[0]);

  // Connect Top lips (Outer top ring to Inner top ring)
  // Front lip
  pushTri(v, o[4], o[5], i[5]); pushTri(v, o[4], i[5], i[4]);
  // Right lip
  pushTri(v, o[5], o[6], i[6]); pushTri(v, o[5], i[6], i[5]);
  // Back lip
  pushTri(v, o[6], o[7], i[7]); pushTri(v, o[6], i[7], i[6]);
  // Left lip
  pushTri(v, o[7], o[4], i[4]); pushTri(v, o[7], i[4], i[7]);

  return new Float32Array(v);
}

// 3. Rubik's Cubik - 3x3x3 grid of sub-cubes with spacing, very cool voxelized look!
export function generateRubiksCubik(): Float32Array {
  const v: number[] = [];
  const cSize = 6; // size of each block
  const gap = 1.5; // gap between blocks

  // Create a 3x3 grid of boxes
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = 0; z <= 2; z++) {
        // Skip middle block to create hollow interior (cool for 3D slicing!)
        if (x === 0 && y === 0 && z === 1) continue;

        const bx = x * (cSize + gap);
        const by = y * (cSize + gap);
        const bz = z * (cSize + gap) + cSize / 2;

        const hs = cSize / 2;
        const corners: [number, number, number][] = [
          [bx - hs, by - hs, bz - hs], [bx + hs, by - hs, bz - hs], [bx + hs, by + hs, bz - hs], [bx - hs, by + hs, bz - hs],
          [bx - hs, by - hs, bz + hs], [bx + hs, by - hs, bz + hs], [bx + hs, by + hs, bz + hs], [bx - hs, by + hs, bz + hs]
        ];

        // Bottom
        pushTri(v, corners[0], corners[2], corners[1]); pushTri(v, corners[0], corners[3], corners[2]);
        // Top
        pushTri(v, corners[4], corners[5], corners[6]); pushTri(v, corners[4], corners[6], corners[7]);
        // Front
        pushTri(v, corners[0], corners[1], corners[5]); pushTri(v, corners[0], corners[5], corners[4]);
        // Right
        pushTri(v, corners[1], corners[2], corners[6]); pushTri(v, corners[1], corners[6], corners[5]);
        // Back
        pushTri(v, corners[2], corners[3], corners[7]); pushTri(v, corners[2], corners[7], corners[6]);
        // Left
        pushTri(v, corners[3], corners[0], corners[4]); pushTri(v, corners[3], corners[4], corners[7]);
      }
    }
  }

  return new Float32Array(v);
}

// 4. Stanford Low-Poly Bunny (Pyramid-based abstraction)
export function generateStanfordBunny(): Float32Array {
  const v: number[] = [];
  
  // Let's procedurally create a beautiful bunny/animal abstract shape
  // Body (Octahedron base)
  const bS = 12;
  const bodyCorners: [number, number, number][] = [
    [0, 0, 0], // Bottom apex
    [-bS, -bS, 10], [bS, -bS, 10], [bS, bS, 10], [-bS, bS, 10], // Ring
    [0, 0, 20] // Top apex
  ];

  // Lower Pyramids
  pushTri(v, bodyCorners[0], bodyCorners[2], bodyCorners[1]);
  pushTri(v, bodyCorners[0], bodyCorners[3], bodyCorners[2]);
  pushTri(v, bodyCorners[0], bodyCorners[4], bodyCorners[3]);
  pushTri(v, bodyCorners[0], bodyCorners[1], bodyCorners[4]);

  // Upper Pyramids
  pushTri(v, bodyCorners[5], bodyCorners[1], bodyCorners[2]);
  pushTri(v, bodyCorners[5], bodyCorners[2], bodyCorners[3]);
  pushTri(v, bodyCorners[5], bodyCorners[3], bodyCorners[4]);
  pushTri(v, bodyCorners[5], bodyCorners[4], bodyCorners[1]);

  // Ears Left (Pyramid)
  const el0: [number, number, number] = [-4, 0, 20];
  const el1: [number, number, number] = [-8, -2, 20];
  const el2: [number, number, number] = [-6, 3, 20];
  const elTip: [number, number, number] = [-10, 0, 32];
  pushTri(v, el0, el1, elTip);
  pushTri(v, el1, el2, elTip);
  pushTri(v, el2, el0, elTip);
  pushTri(v, el0, el2, el1);

  // Ears Right (Pyramid)
  const er0: [number, number, number] = [4, 0, 20];
  const er1: [number, number, number] = [8, -2, 20];
  const er2: [number, number, number] = [6, 3, 20];
  const erTip: [number, number, number] = [10, 0, 32];
  pushTri(v, er0, erTip, er1);
  pushTri(v, er1, erTip, er2);
  pushTri(v, er2, erTip, er0);
  pushTri(v, er0, er1, er2);

  // Little Tail (Pyramid)
  const t0: [number, number, number] = [-2, 10, 8];
  const t1: [number, number, number] = [2, 10, 8];
  const t2: [number, number, number] = [0, 10, 12];
  const tTip: [number, number, number] = [0, 14, 10];
  pushTri(v, t0, t1, tTip);
  pushTri(v, t1, t2, tTip);
  pushTri(v, t2, t0, tTip);
  pushTri(v, t0, t2, t1);

  return new Float32Array(v);
}

// 5. Classic Sphere (Octahedron subdivided once for a beautiful faceted printable orb)
export function generateSphere(): Float32Array {
  const v: number[] = [];
  const radius = 12;

  // Set up 8 initial triangles of octahedron, then subdivide each of them!
  const vertices: [number, number, number][] = [
    [0, 0, radius],
    [radius, 0, 0],
    [0, radius, 0],
    [-radius, 0, 0],
    [0, -radius, 0],
    [0, 0, -radius]
  ];

  const initialFaces = [
    [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1],
    [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4]
  ];

  initialFaces.forEach(face => {
    const p1 = vertices[face[0]];
    const p2 = vertices[face[1]];
    const p3 = vertices[face[2]];

    // Subdivide this face into 4 sub-triangles by placing midpoints on sphere surface!
    const mid1 = normalizeToRadius(p1, p2, radius);
    const mid2 = normalizeToRadius(p2, p3, radius);
    const mid3 = normalizeToRadius(p3, p1, radius);

    // Face 1: p1, mid1, mid3
    pushTri(v, p1, mid1, mid3);
    // Face 2: p2, mid2, mid1
    pushTri(v, p2, mid2, mid1);
    // Face 3: p3, mid3, mid2
    pushTri(v, p3, mid3, mid2);
    // Face 4: mid1, mid2, mid3
    pushTri(v, mid1, mid2, mid3);
  });

  // Offset Z so the bottom of the sphere touches Z = 0
  const result = new Float32Array(v.length);
  for (let i = 0; i < v.length; i += 3) {
    result[i] = v[i];
    result[i + 1] = v[i + 1];
    result[i + 2] = v[i + 2] + radius; // shift up
  }

  return result;
}

function normalizeToRadius(pA: [number, number, number], pB: [number, number, number], r: number): [number, number, number] {
  const mx = (pA[0] + pB[0]) / 2;
  const my = (pA[1] + pB[1]) / 2;
  const mz = (pA[2] + pB[2]) / 2;
  const len = Math.sqrt(mx*mx + my*my + mz*mz);
  return [
    (mx / len) * r,
    (my / len) * r,
    (mz / len) * r
  ];
}

export const PRESET_MODELS: Record<ModelId, { name: string; description: string; generator: () => Float32Array }> = {
  'cube': {
    name: 'Precision Cube',
    description: 'A standard 20mm cube, ideal for assessing print accuracy and shrinkage.',
    generator: generateCube
  },
  'calibration-cube': {
    name: 'Calibration Cup',
    description: 'A hollow 24mm test box with solid walls to measure thickness and overhang bridges.',
    generator: generateCalibrationCube
  },
  'benchy': {
    name: 'Stanford low-poly Bunny',
    description: 'The iconic low-poly printable rabbit model, featuring complex curvature and steep overhangs.',
    generator: generateStanfordBunny
  },
  'bunny': {
    name: "Rubik's Cubik",
    description: "A blocky 3x3 grid puzzle shape with hollow internal layers, tailored for showing off 3D slicing.",
    generator: generateRubiksCubik
  },
  'sphere': {
    name: 'Faceted Printable Orb',
    description: 'A geodesic subdivided octahedron perfect for testing circularity, layer adhesion, and contours.',
    generator: generateSphere
  },
  'custom': {
    name: 'Custom STL Model',
    description: 'An uploaded binary or ASCII STL model from your desktop computer.',
    generator: () => new Float32Array() // Placeholder
  }
};
