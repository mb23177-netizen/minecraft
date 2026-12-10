import { BlockId } from './blocks';

export interface VoxelHit {
  hit: boolean;
  bx: number;
  by: number;
  bz: number;
  nx: number;
  ny: number;
  nz: number;
  blockId: number;
  distance: number;
}

const NO_HIT: VoxelHit = {
  hit: false,
  bx: 0,
  by: 0,
  bz: 0,
  nx: 0,
  ny: 0,
  nz: 0,
  blockId: BlockId.AIR,
  distance: 0,
};

/**
 * Exact 3D DDA traversal (Amanatides & Woo) through the voxel grid.
 */
export function raycastVoxels(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  getBlock: (x: number, y: number, z: number) => number,
): VoxelHit {
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return NO_HIT;
  const rx = dx / len;
  const ry = dy / len;
  const rz = dz / len;

  let bx = Math.floor(ox);
  let by = Math.floor(oy);
  let bz = Math.floor(oz);

  const stepX = rx > 0 ? 1 : -1;
  const stepY = ry > 0 ? 1 : -1;
  const stepZ = rz > 0 ? 1 : -1;

  const tDeltaX = rx !== 0 ? Math.abs(1 / rx) : 1e30;
  const tDeltaY = ry !== 0 ? Math.abs(1 / ry) : 1e30;
  const tDeltaZ = rz !== 0 ? Math.abs(1 / rz) : 1e30;

  let tMaxX = rx > 0 ? (bx + 1 - ox) * tDeltaX : (ox - bx) * tDeltaX;
  let tMaxY = ry > 0 ? (by + 1 - oy) * tDeltaY : (oy - by) * tDeltaY;
  let tMaxZ = rz > 0 ? (bz + 1 - oz) * tDeltaZ : (oz - bz) * tDeltaZ;

  let nx = 0;
  let ny = 0;
  let nz = 0;
  let t = 0;

  for (let i = 0; i < 64; i++) {
    if (t > maxDist) break;
    const blockId = getBlock(bx, by, bz);
    if (blockId !== BlockId.AIR && blockId !== BlockId.WATER) {
      return {
        hit: true,
        bx,
        by,
        bz,
        nx,
        ny,
        nz,
        blockId,
        distance: t,
      };
    }

    if (tMaxX < tMaxY) {
      if (tMaxX < tMaxZ) {
        t = tMaxX;
        tMaxX += tDeltaX;
        bx += stepX;
        nx = -stepX;
        ny = 0;
        nz = 0;
      } else {
        t = tMaxZ;
        tMaxZ += tDeltaZ;
        bz += stepZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
    } else {
      if (tMaxY < tMaxZ) {
        t = tMaxY;
        tMaxY += tDeltaY;
        by += stepY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        t = tMaxZ;
        tMaxZ += tDeltaZ;
        bz += stepZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
    }
  }

  return NO_HIT;
}
