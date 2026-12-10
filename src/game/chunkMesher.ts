import * as THREE from 'three';
import { BLOCK_DEFS, BlockId, isBlockTransparent } from './blocks';
import { ATLAS_GRID } from './textures';
import { CHUNK_SIZE, WORLD_HEIGHT, VoxelWorld } from './worldGen';

export interface ChunkMeshResult {
  opaque: THREE.BufferGeometry | null;
  cutout: THREE.BufferGeometry | null;
  water: THREE.BufferGeometry | null;
}

interface FaceDef {
  dir: [number, number, number];
  corners: [number, number, number][];
  uvs: [number, number][];
  shade: number;
  side: 'top' | 'bottom' | 'side' | 'front';
}

// CCW outward-facing quads for Three.js FrontSide culling
const FACES: FaceDef[] = [
  // +Y Top
  {
    dir: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    shade: 1.0,
    side: 'top',
  },
  // -Y Bottom
  {
    dir: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    shade: 0.56,
    side: 'bottom',
  },
  // +X East
  {
    dir: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    shade: 0.85,
    side: 'side',
  },
  // -X West
  {
    dir: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    shade: 0.85,
    side: 'side',
  },
  // +Z South (front)
  {
    dir: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    shade: 0.76,
    side: 'front',
  },
  // -Z North
  {
    dir: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    shade: 0.76,
    side: 'side',
  },
];

interface MeshBuilder {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
}

function createBuilder(): MeshBuilder {
  return { positions: [], normals: [], uvs: [], colors: [], indices: [] };
}

function finalizeGeometry(b: MeshBuilder): THREE.BufferGeometry | null {
  if (b.indices.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(b.colors, 3));
  geo.setIndex(b.indices);
  geo.computeBoundingSphere();
  return geo;
}

function isOpaqueForAO(blockId: number): boolean {
  return blockId !== BlockId.AIR && !isBlockTransparent(blockId);
}

/**
 * Computes voxel ambient occlusion (0..3 occluders) for a vertex on a face.
 */
function vertexAO(
  world: VoxelWorld,
  wx: number,
  wy: number,
  wz: number,
  dir: [number, number, number],
  corner: [number, number, number],
): number {
  const [nx, ny, nz] = dir;
  const cx = corner[0] === 1 ? 1 : -1;
  const cy = corner[1] === 1 ? 1 : -1;
  const cz = corner[2] === 1 ? 1 : -1;

  let s1 = false;
  let s2 = false;
  let c = false;

  if (ny !== 0) {
    const y = wy + ny;
    s1 = isOpaqueForAO(world.getBlock(wx + cx, y, wz));
    s2 = isOpaqueForAO(world.getBlock(wx, y, wz + cz));
    c = isOpaqueForAO(world.getBlock(wx + cx, y, wz + cz));
  } else if (nx !== 0) {
    const x = wx + nx;
    s1 = isOpaqueForAO(world.getBlock(x, wy + cy, wz));
    s2 = isOpaqueForAO(world.getBlock(x, wy, wz + cz));
    c = isOpaqueForAO(world.getBlock(x, wy + cy, wz + cz));
  } else {
    const z = wz + nz;
    s1 = isOpaqueForAO(world.getBlock(wx + cx, wy, z));
    s2 = isOpaqueForAO(world.getBlock(wx, wy + cy, z));
    c = isOpaqueForAO(world.getBlock(wx + cx, wy + cy, z));
  }

  const occ = s1 && s2 ? 3 : (s1 ? 1 : 0) + (s2 ? 1 : 0) + (c ? 1 : 0);
  // Subtle authentic voxel AO darkening
  return 1.0 - occ * 0.14;
}

function pushFace(
  b: MeshBuilder,
  wx: number,
  wy: number,
  wz: number,
  face: FaceDef,
  tileIndex: number,
  ao: [number, number, number, number],
  yTopOffset = 0,
): void {
  const baseVertex = b.positions.length / 3;
  const tx = tileIndex % ATLAS_GRID;
  const ty = Math.floor(tileIndex / ATLAS_GRID);
  // Inset slightly to avoid texture atlas bleeding
  const pad = 0.002;
  const u0 = tx / ATLAS_GRID + pad;
  const u1 = (tx + 1) / ATLAS_GRID - pad;
  // Canvas Y=0 is top, UV V=1 is top in Three.js CanvasTexture
  const v1 = 1 - ty / ATLAS_GRID - pad;
  const v0 = 1 - (ty + 1) / ATLAS_GRID + pad;

  for (let i = 0; i < 4; i++) {
    const [cx, cy, cz] = face.corners[i];
    const yOff = cy === 1 ? yTopOffset : 0;
    b.positions.push(wx + cx, wy + cy + yOff, wz + cz);
    b.normals.push(face.dir[0], face.dir[1], face.dir[2]);

    const [uu, vv] = face.uvs[i];
    b.uvs.push(uu === 0 ? u0 : u1, vv === 0 ? v0 : v1);

    const light = face.shade * ao[i];
    b.colors.push(light, light, light);
  }

  // Flip quad split when AO diagonal differs to eliminate shading anisotropy
  if (ao[0] + ao[2] > ao[1] + ao[3]) {
    b.indices.push(baseVertex, baseVertex + 1, baseVertex + 2, baseVertex, baseVertex + 2, baseVertex + 3);
  } else {
    b.indices.push(baseVertex + 1, baseVertex + 2, baseVertex + 3, baseVertex + 1, baseVertex + 3, baseVertex);
  }
}

function pushTorchMesh(b: MeshBuilder, wx: number, wy: number, wz: number, tileIndex: number): void {
  const tx = tileIndex % ATLAS_GRID;
  const ty = Math.floor(tileIndex / ATLAS_GRID);
  const u0 = (tx + 0.42) / ATLAS_GRID;
  const u1 = (tx + 0.58) / ATLAS_GRID;
  const vTop = 1 - (ty + 0.18) / ATLAS_GRID;
  const vMid = 1 - (ty + 0.36) / ATLAS_GRID;
  const vBot = 1 - (ty + 0.9) / ATLAS_GRID;

  // Slender torch post + glowing flame cap
  const addBox = (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    vA: number,
    vB: number,
    tint: number,
  ) => {
    for (const face of FACES) {
      const base = b.positions.length / 3;
      for (let i = 0; i < 4; i++) {
        const [cx, cy, cz] = face.corners[i];
        b.positions.push(
          wx + (cx === 0 ? x0 : x1),
          wy + (cy === 0 ? y0 : y1),
          wz + (cz === 0 ? z0 : z1),
        );
        b.normals.push(face.dir[0], face.dir[1], face.dir[2]);
        const [uu, vv] = face.uvs[i];
        b.uvs.push(uu === 0 ? u0 : u1, vv === 0 ? vA : vB);
        b.colors.push(tint, tint, tint);
      }
      b.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  };

  // Wooden shaft
  addBox(0.43, 0.0, 0.43, 0.57, 0.56, 0.57, vBot, vMid, 0.95);
  // Bright flame tip
  addBox(0.42, 0.56, 0.42, 0.58, 0.72, 0.58, vMid, vTop, 1.4);
}

export function buildChunkMesh(world: VoxelWorld, cx: number, cz: number): ChunkMeshResult {
  const opaque = createBuilder();
  const cutout = createBuilder();
  const water = createBuilder();

  const baseX = cx * CHUNK_SIZE;
  const baseZ = cz * CHUNK_SIZE;

  for (let y = 0; y < WORLD_HEIGHT; y++) {
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = baseX + lx;
        const wz = baseZ + lz;
        const blockId = world.getBlock(wx, y, wz);
        if (blockId === BlockId.AIR) continue;

        const def = BLOCK_DEFS[blockId];
        if (!def) continue;

        if (def.isTorch) {
          pushTorchMesh(cutout, wx, y, wz, def.tiles.top);
          continue;
        }

        if (blockId === BlockId.WATER) {
          for (const face of FACES) {
            const neighbor = world.getBlock(wx + face.dir[0], y + face.dir[1], wz + face.dir[2]);
            if (neighbor === BlockId.WATER) continue;
            if (!isBlockTransparent(neighbor)) continue;
            const yTopOff = world.getBlock(wx, y + 1, wz) === BlockId.WATER ? 0 : -0.14;
            pushFace(water, wx, y, wz, face, def.tiles.top, [1, 1, 1, 1], yTopOff);
          }
          continue;
        }

        const targetBuilder = def.transparent ? cutout : opaque;

        for (const face of FACES) {
          const nx = wx + face.dir[0];
          const ny = y + face.dir[1];
          const nz = wz + face.dir[2];
          const neighbor = world.getBlock(nx, ny, nz);

          // Skip hidden faces
          if (!def.transparent && !isBlockTransparent(neighbor)) continue;
          if (def.transparent && neighbor === blockId && blockId === BlockId.GLASS) continue;
          if (def.transparent && !isBlockTransparent(neighbor)) continue;

          const tileIndex =
            face.side === 'top'
              ? def.tiles.top
              : face.side === 'bottom'
                ? def.tiles.bottom
                : face.side === 'front' && def.tiles.front !== undefined
                  ? def.tiles.front
                  : def.tiles.side;

          const ao: [number, number, number, number] = def.transparent
            ? [1, 1, 1, 1]
            : [
                vertexAO(world, wx, y, wz, face.dir, face.corners[0]),
                vertexAO(world, wx, y, wz, face.dir, face.corners[1]),
                vertexAO(world, wx, y, wz, face.dir, face.corners[2]),
                vertexAO(world, wx, y, wz, face.dir, face.corners[3]),
              ];

          pushFace(targetBuilder, wx, y, wz, face, tileIndex, ao);
        }
      }
    }
  }

  return {
    opaque: finalizeGeometry(opaque),
    cutout: finalizeGeometry(cutout),
    water: finalizeGeometry(water),
  };
}
