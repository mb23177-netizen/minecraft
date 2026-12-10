import { BlockId } from './blocks';

export const CHUNK_SIZE = 16;
export const WORLD_HEIGHT = 64;
export const SEA_LEVEL = 16;

function hash2(ix: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function hash3(ix: number, iy: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iy * 2147483647 + iz * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function noise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);

  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);

  return lerp(lerp(a, b, fx), lerp(c, d, fx), fz);
}

export function noise3D(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const fz = smoothstep(z - iz);

  const n000 = hash3(ix, iy, iz, seed);
  const n100 = hash3(ix + 1, iy, iz, seed);
  const n010 = hash3(ix, iy + 1, iz, seed);
  const n110 = hash3(ix + 1, iy + 1, iz, seed);
  const n001 = hash3(ix, iy, iz + 1, seed);
  const n101 = hash3(ix + 1, iy, iz + 1, seed);
  const n011 = hash3(ix, iy + 1, iz + 1, seed);
  const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const nx00 = lerp(n000, n100, fx);
  const nx10 = lerp(n010, n110, fx);
  const nx01 = lerp(n001, n101, fx);
  const nx11 = lerp(n011, n111, fx);

  return lerp(lerp(nx00, nx10, fy), lerp(nx01, nx11, fy), fz);
}

export function fbm2D(x: number, z: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, z * freq, seed + i * 101);
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return value / norm;
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function worldToChunkCoord(n: number): number {
  return Math.floor(n / CHUNK_SIZE);
}

export function worldToLocalCoord(n: number): number {
  return ((n % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
}

export function blockIndex(lx: number, y: number, lz: number): number {
  return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
}

export class VoxelWorld {
  public readonly seed: number;
  public readonly chunks = new Map<string, Uint8Array>();
  public readonly dirtyChunks = new Set<string>();
  private landmarkBuilt = false;

  constructor(seed = 4219) {
    this.seed = seed;
  }

  public getTerrainHeight(wx: number, wz: number): number {
    // Keep a gentle sunlit meadow clearing right around spawn (0,0) and the starter cottage (8,-14)
    const distFromSpawn = Math.hypot(wx, wz);
    const distFromCabin = Math.hypot(wx - 8, wz + 14);
    const flattenSpawn = Math.max(0, 1 - distFromSpawn / 14);
    const flattenCabin = Math.max(0, 1 - distFromCabin / 11);
    const flatten = Math.max(flattenSpawn, flattenCabin);

    const cont = fbm2D(wx * 0.016, wz * 0.016, this.seed, 4);
    const detail = fbm2D(wx * 0.052, wz * 0.052, this.seed + 777, 3);
    const mountainMask = Math.max(0, cont - 0.52) * 2.3;

    // Scenic lake basin west of spawn (-12, -10)
    const distFromLake = Math.hypot(wx + 12, wz + 10);
    const lakeDip = Math.max(0, 1 - distFromLake / 8.5) * 7.5;

    let h = 14 + cont * 12 + detail * 4 + mountainMask * mountainMask * 22 - lakeDip;
    const spawnTargetY = 20;
    h = lerp(h, spawnTargetY, flatten * 0.85);
    return Math.max(4, Math.min(WORLD_HEIGHT - 12, Math.round(h)));
  }

  public getBiome(wx: number, wz: number, height: number): 'plains' | 'forest' | 'desert' | 'alpine' {
    if (height >= 33) return 'alpine';
    const moisture = fbm2D(wx * 0.018 + 300, wz * 0.018 - 200, this.seed + 555, 2);
    if (height <= SEA_LEVEL + 1 || moisture < 0.34) return 'desert';
    if (moisture > 0.52) return 'forest';
    return 'plains';
  }

  public ensureChunk(cx: number, cz: number): Uint8Array {
    const key = chunkKey(cx, cz);
    const existing = this.chunks.get(key);
    if (existing) return existing;

    const data = new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE);
    this.chunks.set(key, data);

    const baseX = cx * CHUNK_SIZE;
    const baseZ = cz * CHUNK_SIZE;

    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = baseX + lx;
        const wz = baseZ + lz;
        const surfaceY = this.getTerrainHeight(wx, wz);
        const biome = this.getBiome(wx, wz, surfaceY);

        for (let y = 0; y < WORLD_HEIGHT; y++) {
          let block: number = BlockId.AIR;

          if (y === 0) {
            block = BlockId.BEDROCK;
          } else if (y < surfaceY) {
            // Check 3D caves (skip caves right under spawn/cabin so ground is solid)
            const nearSafe = Math.hypot(wx, wz) < 12 || Math.hypot(wx - 8, wz + 14) < 10;
            const caveVal =
              !nearSafe && y > 2 && y < surfaceY - 2
                ? noise3D(wx * 0.09, y * 0.11, wz * 0.09, this.seed + 999)
                : 0;

            if (caveVal > 0.72) {
              block = BlockId.AIR;
            } else if (y >= surfaceY - 3 && biome !== 'alpine') {
              block = biome === 'desert' ? BlockId.SAND : BlockId.DIRT;
            } else if (y >= surfaceY - 4 && biome === 'desert') {
              block = BlockId.SANDSTONE;
            } else {
              // Stone & Ore veins
              const oreNoise = hash3(wx, y, wz, this.seed + 313);
              if (y <= 13 && oreNoise > 0.986) block = BlockId.DIAMOND_ORE;
              else if (y <= 22 && oreNoise > 0.976) block = BlockId.GOLD_ORE;
              else if (y <= 34 && oreNoise > 0.952) block = BlockId.IRON_ORE;
              else if (y <= 48 && oreNoise > 0.928) block = BlockId.COAL_ORE;
              else block = BlockId.STONE;
            }
          } else if (y === surfaceY) {
            if (surfaceY <= SEA_LEVEL) {
              block = BlockId.SAND;
            } else if (biome === 'desert') {
              block = BlockId.SAND;
            } else if (biome === 'alpine') {
              block = surfaceY >= 36 ? BlockId.SNOW_GRASS : BlockId.STONE;
            } else {
              block = BlockId.GRASS;
            }
          } else if (y <= SEA_LEVEL) {
            block = BlockId.WATER;
          }

          data[blockIndex(lx, y, lz)] = block;
        }
      }
    }

    // Populate deterministic trees (avoid spawn clearing and starter cabin vista)
    for (let lz = 2; lz < CHUNK_SIZE - 2; lz++) {
      for (let lx = 2; lx < CHUNK_SIZE - 2; lx++) {
        const wx = baseX + lx;
        const wz = baseZ + lz;
        if (Math.hypot(wx, wz) < 7) continue;
        if (wx >= 0 && wx <= 15 && wz >= -22 && wz <= -5) continue;

        const surfaceY = this.getTerrainHeight(wx, wz);
        if (surfaceY <= SEA_LEVEL + 1) continue;
        const biome = this.getBiome(wx, wz, surfaceY);
        if (biome !== 'forest' && biome !== 'plains') continue;

        const treeChance = biome === 'forest' ? 0.032 : 0.008;
        const r = hash2(wx, wz, this.seed + 1234);
        if (r < treeChance && data[blockIndex(lx, surfaceY, lz)] === BlockId.GRASS) {
          this.placeTreeInChunk(data, lx, surfaceY + 1, lz, r);
        }
      }
    }

    // Build starter landmark cabin when chunks around (8, -14) exist
    if (!this.landmarkBuilt && cx >= -1 && cx <= 1 && cz >= -2 && cz <= 0) {
      this.tryBuildStarterLandmark();
    }

    this.dirtyChunks.add(key);
    return data;
  }

  private placeTreeInChunk(
    data: Uint8Array,
    lx: number,
    baseY: number,
    lz: number,
    rand: number,
  ): void {
    const trunkH = 4 + (Math.floor(rand * 1000) % 2);
    if (baseY + trunkH + 3 >= WORLD_HEIGHT) return;

    for (let dy = 0; dy < trunkH; dy++) {
      data[blockIndex(lx, baseY + dy, lz)] = BlockId.OAK_LOG;
    }

    const leafStart = baseY + trunkH - 2;
    const leafTop = baseY + trunkH + 1;
    for (let y = leafStart; y <= leafTop; y++) {
      const radius = y === leafTop ? 1 : 2;
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (Math.abs(dx) === radius && Math.abs(dz) === radius && y === leafTop) continue;
          if (Math.abs(dx) === 2 && Math.abs(dz) === 2 && (y === leafStart || y === leafStart + 2)) {
            continue;
          }
          const nx = lx + dx;
          const nz = lz + dz;
          if (nx < 0 || nx >= CHUNK_SIZE || nz < 0 || nz >= CHUNK_SIZE) continue;
          const idx = blockIndex(nx, y, nz);
          if (data[idx] === BlockId.AIR) {
            data[idx] = BlockId.OAK_LEAVES;
          }
        }
      }
    }
  }

  private tryBuildStarterLandmark(): void {
    // Wait until chunks (0,-1) and (0,0) are available or force-ensure them safely
    const c0 = chunkKey(0, -1);
    const c1 = chunkKey(0, 0);
    if (!this.chunks.has(c0) || !this.chunks.has(c1)) return;
    this.landmarkBuilt = true;

    const floorY = this.getTerrainHeight(8, -14);
    const x0 = 5;
    const x1 = 11;
    const z0 = -17;
    const z1 = -11;

    // Foundation & floor
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        for (let y = floorY - 3; y <= floorY; y++) {
          this.setBlock(x, y, z, BlockId.COBBLESTONE);
        }
        // Clear interior air above floor
        for (let y = floorY + 1; y <= floorY + 7; y++) {
          this.setBlock(x, y, z, BlockId.AIR);
        }
      }
    }

    // Walls (4 blocks high)
    for (let y = floorY + 1; y <= floorY + 4; y++) {
      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) {
          const onXEdge = x === x0 || x === x1;
          const onZEdge = z === z0 || z === z1;
          if (!onXEdge && !onZEdge) continue;

          const isCorner = onXEdge && onZEdge;
          const isDoor = z === z1 && x === 8 && (y === floorY + 1 || y === floorY + 2);
          const isWindow =
            y === floorY + 2 &&
            ((onXEdge && (z === -15 || z === -13)) || (z === z0 && (x === 7 || x === 9)));

          if (isDoor) {
            this.setBlock(x, y, z, BlockId.AIR);
          } else if (isCorner) {
            this.setBlock(x, y, z, BlockId.OAK_LOG);
          } else if (isWindow) {
            this.setBlock(x, y, z, BlockId.GLASS);
          } else if (y === floorY + 1) {
            this.setBlock(x, y, z, BlockId.COBBLESTONE);
          } else {
            this.setBlock(x, y, z, BlockId.OAK_PLANKS);
          }
        }
      }
    }

    // Pitched watchtower roof & battlement tower corner
    for (let layer = 0; layer < 3; layer++) {
      for (let x = x0 - 1 + layer; x <= x1 + 1 - layer; x++) {
        for (let z = z0 - 1 + layer; z <= z1 + 1 - layer; z++) {
          if (layer === 0 || x === x0 - 1 + layer || x === x1 + 1 - layer || z === z0 - 1 + layer || z === z1 + 1 - layer) {
            this.setBlock(x, floorY + 5 + layer, z, BlockId.BRICKS);
          }
        }
      }
    }

    // Interior Crafting Table, Furnace, Torches
    this.setBlock(x0 + 1, floorY + 1, z0 + 1, BlockId.CRAFTING_TABLE);
    this.setBlock(x0 + 2, floorY + 1, z0 + 1, BlockId.FURNACE);
    this.setBlock(x1 - 1, floorY + 2, z0 + 1, BlockId.TORCH);
    this.setBlock(7, floorY + 3, z1 + 1, BlockId.TORCH);
    this.setBlock(9, floorY + 3, z1 + 1, BlockId.TORCH);

    // Stepping cobblestone path from spawn toward cabin door
    for (let step = 0; step <= 8; step++) {
      const px = Math.round(lerp(1, 8, step / 8));
      const pz = Math.round(lerp(-3, -10, step / 8));
      const py = this.findSurfaceSolidY(px, pz);
      if (py > 0) {
        this.setBlock(px, py, pz, BlockId.COBBLESTONE);
      }
    }
  }

  public getBlock(wx: number, wy: number, wz: number): number {
    if (wy < 0) return BlockId.BEDROCK;
    if (wy >= WORLD_HEIGHT) return BlockId.AIR;
    const bx = Math.floor(wx);
    const by = Math.floor(wy);
    const bz = Math.floor(wz);
    const cx = worldToChunkCoord(bx);
    const cz = worldToChunkCoord(bz);
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (!chunk) return BlockId.AIR;
    const lx = worldToLocalCoord(bx);
    const lz = worldToLocalCoord(bz);
    return chunk[blockIndex(lx, by, lz)];
  }

  public setBlock(wx: number, wy: number, wz: number, blockId: number): boolean {
    if (wy <= 0 || wy >= WORLD_HEIGHT) return false;
    const bx = Math.floor(wx);
    const by = Math.floor(wy);
    const bz = Math.floor(wz);
    const cx = worldToChunkCoord(bx);
    const cz = worldToChunkCoord(bz);
    const key = chunkKey(cx, cz);
    const chunk = this.chunks.get(key);
    if (!chunk) return false;

    const lx = worldToLocalCoord(bx);
    const lz = worldToLocalCoord(bz);
    const idx = blockIndex(lx, by, lz);
    if (chunk[idx] === blockId) return false;

    chunk[idx] = blockId;
    this.dirtyChunks.add(key);

    // Mark neighbor chunks dirty when modifying boundary voxels so face culling & AO stay seamless
    if (lx === 0) this.dirtyChunks.add(chunkKey(cx - 1, cz));
    if (lx === CHUNK_SIZE - 1) this.dirtyChunks.add(chunkKey(cx + 1, cz));
    if (lz === 0) this.dirtyChunks.add(chunkKey(cx, cz - 1));
    if (lz === CHUNK_SIZE - 1) this.dirtyChunks.add(chunkKey(cx, cz + 1));
    return true;
  }

  public findSurfaceSolidY(wx: number, wz: number): number {
    for (let y = WORLD_HEIGHT - 2; y >= 1; y--) {
      const b = this.getBlock(wx, y, wz);
      if (b !== BlockId.AIR && b !== BlockId.WATER && b !== BlockId.TORCH) {
        return y;
      }
    }
    return SEA_LEVEL;
  }

  public ensureArea(centerCx: number, centerCz: number, radiusChunks: number): void {
    for (let dz = -radiusChunks; dz <= radiusChunks; dz++) {
      for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
        this.ensureChunk(centerCx + dx, centerCz + dz);
      }
    }
  }
}
