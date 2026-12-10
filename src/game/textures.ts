import * as THREE from 'three';
import { BLOCK_DEFS, BlockId, ITEM_DEFS, ItemId, TileIndex } from './blocks';

export const ATLAS_GRID = 8;
export const TILE_PX = 16;
export const ATLAS_PX = ATLAS_GRID * TILE_PX;

function hashPx(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  tileIndex: number,
  drawer: (px: number, py: number) => [number, number, number, number?],
): void {
  const tx = (tileIndex % ATLAS_GRID) * TILE_PX;
  const ty = Math.floor(tileIndex / ATLAS_GRID) * TILE_PX;
  const img = ctx.createImageData(TILE_PX, TILE_PX);
  for (let y = 0; y < TILE_PX; y++) {
    for (let x = 0; x < TILE_PX; x++) {
      const [r, g, b, a = 255] = drawer(x, y);
      const idx = (y * TILE_PX + x) * 4;
      img.data[idx] = clampByte(r);
      img.data[idx + 1] = clampByte(g);
      img.data[idx + 2] = clampByte(b);
      img.data[idx + 3] = clampByte(a);
    }
  }
  ctx.putImageData(img, tx, ty);
}

export function buildAtlasCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_PX;
  canvas.height = ATLAS_PX;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, ATLAS_PX, ATLAS_PX);

  // Grass Top
  drawTile(ctx, TileIndex.GRASS_TOP, (x, y) => {
    const n = hashPx(x, y, 1);
    const blade = n > 0.75 ? 16 : n < 0.2 ? -14 : 0;
    return [94 + blade, 158 + blade, 61 + blade * 0.6];
  });

  // Dirt
  drawTile(ctx, TileIndex.DIRT, (x, y) => {
    const n = hashPx(x, y, 2);
    const v = (n - 0.5) * 28;
    const pebble = n > 0.9 ? 25 : 0;
    return [134 + v + pebble, 94 + v + pebble * 0.7, 62 + v + pebble * 0.5];
  });

  // Grass Side
  drawTile(ctx, TileIndex.GRASS_SIDE, (x, y) => {
    const edge = 3 + Math.floor(hashPx(x, 0, 3) * 3);
    if (y < edge) {
      const n = (hashPx(x, y, 4) - 0.5) * 24;
      return [92 + n, 155 + n, 60 + n * 0.6];
    }
    const n = (hashPx(x, y, 2) - 0.5) * 28;
    return [134 + n, 94 + n, 62 + n];
  });

  // Stone
  drawTile(ctx, TileIndex.STONE, (x, y) => {
    const n = hashPx(x, y, 5);
    const streak = hashPx(Math.floor(x / 2), y, 6);
    const v = (n - 0.5) * 20 + (streak - 0.5) * 14;
    return [128 + v, 132 + v, 136 + v];
  });

  // Cobblestone
  drawTile(ctx, TileIndex.COBBLESTONE, (x, y) => {
    const mortar = x % 5 === 0 || y % 4 === 0 || (x + y * 2) % 7 === 0;
    const n = (hashPx(x, y, 7) - 0.5) * 20;
    const base = mortar ? 82 : 122 + (hashPx(Math.floor(x / 3), Math.floor(y / 3), 8) - 0.5) * 26;
    return [base + n, base + n, base + 2 + n];
  });

  // Oak Log Side
  drawTile(ctx, TileIndex.OAK_LOG_SIDE, (x, y) => {
    const bark = hashPx(x, Math.floor(y / 2), 9);
    const ridge = x % 3 === 0 ? -14 : 6;
    const v = (bark - 0.5) * 24 + ridge;
    return [104 + v, 76 + v * 0.8, 48 + v * 0.6];
  });

  // Oak Log Top
  drawTile(ctx, TileIndex.OAK_LOG_TOP, (x, y) => {
    const dx = x - 7.5;
    const dy = y - 7.5;
    const dist = Math.hypot(dx, dy);
    if (dist > 6.5) return [88, 63, 39];
    const ring = Math.sin(dist * 2.2) * 14;
    const n = (hashPx(x, y, 10) - 0.5) * 12;
    return [168 + ring + n, 128 + ring * 0.8 + n, 79 + ring * 0.6 + n];
  });

  // Oak Planks
  drawTile(ctx, TileIndex.OAK_PLANKS, (x, y) => {
    const seamH = y % 4 === 0;
    const seamV = (y < 4 || (y >= 8 && y < 12) ? x === 7 : x === 15);
    const grain = (hashPx(Math.floor(x / 2), y, 11) - 0.5) * 18;
    const dark = seamH || seamV ? -30 : 0;
    return [184 + grain + dark, 142 + grain * 0.8 + dark, 88 + grain * 0.6 + dark];
  });

  // Oak Leaves (alpha cutout)
  drawTile(ctx, TileIndex.OAK_LEAVES, (x, y) => {
    const hole = hashPx(x, y, 12) < 0.2;
    if (hole) return [0, 0, 0, 0];
    const n = (hashPx(x, y, 13) - 0.5) * 34;
    return [62 + n, 126 + n, 44 + n, 255];
  });

  // Sand
  drawTile(ctx, TileIndex.SAND, (x, y) => {
    const n = (hashPx(x, y, 14) - 0.5) * 20;
    return [222 + n, 208 + n, 154 + n];
  });

  // Water
  drawTile(ctx, TileIndex.WATER, (x, y) => {
    const wave = Math.sin((x + y * 0.7) * 0.8) * 14;
    return [46 + wave * 0.4, 124 + wave * 0.6, 208 + wave * 0.7, 210];
  });

  // Ores helper
  const drawOre = (tile: number, r: number, g: number, b: number, seed: number) => {
    drawTile(ctx, tile, (x, y) => {
      const speck = hashPx(x, y, seed);
      const cluster =
        (x >= 3 && x <= 5 && y >= 4 && y <= 6) ||
        (x >= 9 && x <= 12 && y >= 8 && y <= 11) ||
        (x >= 5 && x <= 7 && y >= 11 && y <= 13);
      if (cluster && speck > 0.35) {
        const bright = speck > 0.75 ? 25 : 0;
        return [r + bright, g + bright, b + bright];
      }
      const v = (hashPx(x, y, 5) - 0.5) * 22;
      return [126 + v, 130 + v, 134 + v];
    });
  };
  drawOre(TileIndex.COAL_ORE, 32, 34, 38, 15);
  drawOre(TileIndex.IRON_ORE, 214, 174, 144, 16);
  drawOre(TileIndex.GOLD_ORE, 246, 205, 58, 17);
  drawOre(TileIndex.DIAMOND_ORE, 68, 232, 224, 18);

  // Crafting Table Top
  drawTile(ctx, TileIndex.CRAFTING_TOP, (x, y) => {
    if (x === 0 || x === 15 || y === 0 || y === 15) return [124, 86, 48];
    if (x === 5 || x === 10 || y === 5 || y === 10) return [84, 56, 30];
    const n = (hashPx(x, y, 19) - 0.5) * 16;
    return [174 + n, 128 + n, 78 + n];
  });

  // Crafting Table Side
  drawTile(ctx, TileIndex.CRAFTING_SIDE, (x, y) => {
    if (y < 3) return [132, 92, 52];
    const tool = (x >= 4 && x <= 6 && y >= 5 && y <= 11) || (x >= 10 && x <= 12 && y >= 6 && y <= 11);
    if (tool) return [92, 96, 102];
    const seam = y % 4 === 0 ? -20 : 0;
    const n = (hashPx(x, y, 20) - 0.5) * 14;
    return [168 + n + seam, 126 + n + seam, 78 + n + seam];
  });

  // Furnace Front, Side, Top
  drawTile(ctx, TileIndex.FURNACE_FRONT, (x, y) => {
    if (x >= 4 && x <= 11 && y >= 4 && y <= 7) return [32, 32, 36];
    if (x >= 4 && x <= 11 && y >= 10 && y <= 13) {
      return y === 12 && x >= 6 && x <= 9 ? [245, 140, 45] : [36, 36, 40];
    }
    const n = (hashPx(x, y, 21) - 0.5) * 20;
    return [112 + n, 114 + n, 118 + n];
  });
  drawTile(ctx, TileIndex.FURNACE_SIDE, (x, y) => {
    const mortar = y === 4 || y === 11 || (x === 8 && y < 11);
    const n = (hashPx(x, y, 22) - 0.5) * 18;
    const base = mortar ? 82 : 118;
    return [base + n, base + n, base + 2 + n];
  });
  drawTile(ctx, TileIndex.FURNACE_TOP, (x, y) => {
    const border = x === 0 || x === 15 || y === 0 || y === 15 ? -20 : 0;
    const n = (hashPx(x, y, 23) - 0.5) * 16;
    return [116 + border + n, 118 + border + n, 122 + border + n];
  });

  // Torch tile (used for UV/icon)
  drawTile(ctx, TileIndex.TORCH, (x, y) => {
    if (x >= 7 && x <= 8 && y >= 3 && y <= 5) return [255, 224, 96, 255];
    if (x >= 7 && x <= 8 && y >= 6 && y <= 14) return [142, 98, 54, 255];
    return [0, 0, 0, 0];
  });

  // Glass
  drawTile(ctx, TileIndex.GLASS, (x, y) => {
    const border = x === 0 || x === 15 || y === 0 || y === 15;
    const glint = (x === 3 && y === 3) || (x === 4 && y === 4) || (x === 11 && y === 10);
    if (border) return [168, 224, 238, 255];
    if (glint) return [235, 250, 255, 220];
    return [180, 230, 245, 45];
  });

  // Bricks
  drawTile(ctx, TileIndex.BRICKS, (x, y) => {
    const row = Math.floor(y / 4);
    const offset = (row % 2) * 4;
    const mortar = y % 4 === 0 || (x + offset) % 8 === 0;
    if (mortar) return [192, 186, 176];
    const n = (hashPx(x, y, 24) - 0.5) * 22;
    return [162 + n, 76 + n * 0.6, 58 + n * 0.5];
  });

  // Bedrock
  drawTile(ctx, TileIndex.BEDROCK, (x, y) => {
    const n = hashPx(x, y, 25);
    const v = n > 0.7 ? 88 : n < 0.3 ? 32 : 56;
    return [v, v, v + 3];
  });

  // Snow Top & Side
  drawTile(ctx, TileIndex.SNOW_TOP, (x, y) => {
    const n = (hashPx(x, y, 26) - 0.5) * 14;
    return [238 + n, 244 + n, 248 + n];
  });
  drawTile(ctx, TileIndex.SNOW_SIDE, (x, y) => {
    const edge = 3 + Math.floor(hashPx(x, 0, 27) * 3);
    if (y < edge) {
      const n = (hashPx(x, y, 26) - 0.5) * 10;
      return [236 + n, 244 + n, 248 + n];
    }
    const n = (hashPx(x, y, 2) - 0.5) * 26;
    return [134 + n, 94 + n, 62 + n];
  });

  // Wool White
  drawTile(ctx, TileIndex.WOOL_WHITE, (x, y) => {
    const n = (hashPx(x, y, 28) - 0.5) * 18;
    return [236 + n, 236 + n, 240 + n];
  });

  // Sandstone Top & Side
  drawTile(ctx, TileIndex.SANDSTONE_TOP, (x, y) => {
    const n = (hashPx(x, y, 29) - 0.5) * 16;
    return [222 + n, 204 + n, 146 + n];
  });
  drawTile(ctx, TileIndex.SANDSTONE_SIDE, (x, y) => {
    const band = y === 3 || y === 10 ? -16 : 0;
    const n = (hashPx(x, y, 30) - 0.5) * 16;
    return [216 + band + n, 198 + band + n, 138 + band + n];
  });

  return canvas;
}

export function createAtlasTextures(): {
  atlasCanvas: HTMLCanvasElement;
  opaqueTexture: THREE.CanvasTexture;
  cutoutTexture: THREE.CanvasTexture;
} {
  const atlasCanvas = buildAtlasCanvas();

  const opaqueTexture = new THREE.CanvasTexture(atlasCanvas);
  opaqueTexture.colorSpace = THREE.SRGBColorSpace;
  opaqueTexture.magFilter = THREE.NearestFilter;
  opaqueTexture.minFilter = THREE.NearestFilter;
  opaqueTexture.generateMipmaps = false;
  opaqueTexture.needsUpdate = true;

  const cutoutTexture = new THREE.CanvasTexture(atlasCanvas);
  cutoutTexture.colorSpace = THREE.SRGBColorSpace;
  cutoutTexture.magFilter = THREE.NearestFilter;
  cutoutTexture.minFilter = THREE.NearestFilter;
  cutoutTexture.generateMipmaps = false;
  cutoutTexture.needsUpdate = true;

  return { atlasCanvas, opaqueTexture, cutoutTexture };
}

export function createCrackTexture(stage: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 16, 16);
  ctx.strokeStyle = `rgba(18, 18, 22, ${0.35 + stage * 0.06})`;
  ctx.lineWidth = 1.2;

  const lines = 2 + stage * 2;
  for (let i = 0; i < lines; i++) {
    const x1 = Math.floor(hashPx(i, stage, 91) * 16);
    const y1 = Math.floor(hashPx(i, stage, 92) * 16);
    const x2 = Math.max(0, Math.min(15, x1 + Math.floor((hashPx(i, stage, 93) - 0.5) * 10)));
    const y2 = Math.max(0, Math.min(15, y1 + Math.floor((hashPx(i, stage, 94) - 0.5) * 10)));
    ctx.beginPath();
    ctx.moveTo(x1 + 0.5, y1 + 0.5);
    ctx.lineTo(x2 + 0.5, y2 + 0.5);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

const iconCache = new Map<number, string>();

export function getItemIconDataUrl(itemId: number, atlasCanvas: HTMLCanvasElement): string {
  const cached = iconCache.get(itemId);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const blockDef = BLOCK_DEFS[itemId];
  if (blockDef) {
    if (blockDef.isTorch) {
      // Draw torch icon
      ctx.fillStyle = '#8b5e34';
      ctx.fillRect(14, 11, 4, 17);
      ctx.fillStyle = '#ffcf40';
      ctx.fillRect(13, 5, 6, 7);
      ctx.fillStyle = '#fff5b0';
      ctx.fillRect(14, 6, 4, 4);
    } else {
      // Draw isometric-style 2.5D block thumbnail using atlas top & side tiles
      const drawAtlasTile = (tileIdx: number, dx: number, dy: number, dw: number, dh: number) => {
        const sx = (tileIdx % ATLAS_GRID) * TILE_PX;
        const sy = Math.floor(tileIdx / ATLAS_GRID) * TILE_PX;
        ctx.drawImage(atlasCanvas, sx, sy, TILE_PX, TILE_PX, dx, dy, dw, dh);
      };
      drawAtlasTile(blockDef.tiles.side, 4, 8, 24, 20);
      // Top crown strip
      ctx.save();
      drawAtlasTile(blockDef.tiles.top, 4, 2, 24, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(4, 2, 24, 8);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(18, 10, 10, 18);
      ctx.restore();
    }
  } else {
    // Tools & materials pixel art
    const item = ITEM_DEFS[itemId];
    const col = item?.uiColor ?? '#cccccc';
    if (itemId === ItemId.STICK) {
      ctx.fillStyle = '#7c532c';
      for (let i = 0; i < 10; i++) ctx.fillRect(7 + i * 2, 23 - i * 2, 3, 3);
    } else if (
      itemId === ItemId.WOODEN_PICKAXE ||
      itemId === ItemId.STONE_PICKAXE ||
      itemId === ItemId.IRON_PICKAXE
    ) {
      ctx.fillStyle = '#7c532c';
      for (let i = 0; i < 8; i++) ctx.fillRect(6 + i * 2, 24 - i * 2, 3, 3);
      ctx.fillStyle = col;
      ctx.fillRect(10, 4, 14, 4);
      ctx.fillRect(22, 6, 4, 12);
      ctx.fillRect(7, 6, 4, 4);
    } else if (
      itemId === ItemId.WOODEN_SWORD ||
      itemId === ItemId.STONE_SWORD ||
      itemId === ItemId.IRON_SWORD
    ) {
      ctx.fillStyle = '#7c532c';
      ctx.fillRect(6, 22, 5, 5);
      ctx.fillStyle = '#4e351c';
      ctx.fillRect(9, 17, 8, 3);
      ctx.fillRect(12, 14, 3, 8);
      ctx.fillStyle = col;
      for (let i = 0; i < 7; i++) ctx.fillRect(13 + i * 2, 16 - i * 2, 4, 4);
    } else if (itemId === ItemId.WOODEN_AXE) {
      ctx.fillStyle = '#7c532c';
      for (let i = 0; i < 8; i++) ctx.fillRect(6 + i * 2, 24 - i * 2, 3, 3);
      ctx.fillStyle = col;
      ctx.fillRect(14, 5, 11, 8);
      ctx.fillRect(18, 13, 6, 4);
    } else if (itemId === ItemId.APPLE) {
      ctx.fillStyle = '#6b4222';
      ctx.fillRect(15, 4, 2, 5);
      ctx.fillStyle = '#4fa63a';
      ctx.fillRect(17, 5, 5, 3);
      ctx.fillStyle = '#d93838';
      ctx.fillRect(8, 9, 16, 15);
      ctx.fillStyle = '#f27878';
      ctx.fillRect(11, 11, 4, 5);
    } else if (itemId === ItemId.RAW_PORKCHOP || itemId === ItemId.COOKED_PORKCHOP) {
      ctx.fillStyle = col;
      ctx.fillRect(6, 10, 20, 12);
      ctx.fillStyle = '#f5d6c8';
      ctx.fillRect(9, 13, 6, 5);
    } else {
      // Gem / Ingot / Coal
      ctx.fillStyle = col;
      ctx.fillRect(8, 9, 16, 14);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(10, 11, 6, 4);
    }
  }

  const url = c.toDataURL();
  iconCache.set(itemId, url);
  return url;
}
