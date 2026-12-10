export const BlockId = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  COBBLESTONE: 4,
  OAK_LOG: 5,
  OAK_PLANKS: 6,
  OAK_LEAVES: 7,
  SAND: 8,
  WATER: 9,
  COAL_ORE: 10,
  IRON_ORE: 11,
  GOLD_ORE: 12,
  DIAMOND_ORE: 13,
  CRAFTING_TABLE: 14,
  FURNACE: 15,
  TORCH: 16,
  GLASS: 17,
  BRICKS: 18,
  BEDROCK: 19,
  SNOW_GRASS: 20,
  WOOL_WHITE: 21,
  SANDSTONE: 22,
} as const;

export type BlockType = (typeof BlockId)[keyof typeof BlockId];

export const ItemId = {
  // Block items share IDs 1..22 directly with BlockId
  STICK: 100,
  COAL: 101,
  IRON_INGOT: 102,
  GOLD_INGOT: 103,
  DIAMOND: 104,
  WOODEN_PICKAXE: 105,
  STONE_PICKAXE: 106,
  IRON_PICKAXE: 107,
  WOODEN_SWORD: 108,
  STONE_SWORD: 109,
  IRON_SWORD: 110,
  WOODEN_AXE: 111,
  APPLE: 112,
  RAW_PORKCHOP: 113,
  COOKED_PORKCHOP: 114,
} as const;

export type ItemType = number;

export type ToolKind = 'none' | 'pickaxe' | 'axe' | 'shovel' | 'sword';

// Texture atlas tile indices (8x8 grid = 64 tiles of 16x16 px)
export const TileIndex = {
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  STONE: 3,
  COBBLESTONE: 4,
  OAK_LOG_SIDE: 5,
  OAK_LOG_TOP: 6,
  OAK_PLANKS: 7,
  OAK_LEAVES: 8,
  SAND: 9,
  WATER: 10,
  COAL_ORE: 11,
  IRON_ORE: 12,
  GOLD_ORE: 13,
  DIAMOND_ORE: 14,
  CRAFTING_TOP: 15,
  CRAFTING_SIDE: 16,
  FURNACE_FRONT: 17,
  FURNACE_SIDE: 18,
  FURNACE_TOP: 19,
  TORCH: 20,
  GLASS: 21,
  BRICKS: 22,
  BEDROCK: 23,
  SNOW_TOP: 24,
  SNOW_SIDE: 25,
  WOOL_WHITE: 26,
  SANDSTONE_TOP: 27,
  SANDSTONE_SIDE: 28,
} as const;

export interface BlockDef {
  id: number;
  name: string;
  solid: boolean;
  transparent: boolean;
  liquid: boolean;
  isTorch?: boolean;
  hardness: number; // seconds by hand (-1 = unbreakable)
  preferredTool: ToolKind;
  minToolTier?: number; // 0 = hand, 1 = wood, 2 = stone, 3 = iron
  dropItem: number;
  dropCount: number;
  tiles: {
    top: number;
    bottom: number;
    side: number;
    front?: number;
  };
  lightLevel?: number;
  uiColor: string;
}

export interface ItemDef {
  id: number;
  name: string;
  placeBlockId?: number;
  maxStack: number;
  toolKind?: ToolKind;
  toolTier?: number; // 1=wood, 2=stone, 3=iron
  toolSpeed?: number;
  attackDamage?: number;
  hungerRestore?: number;
  healthRestore?: number;
  uiColor: string;
  roleHint: string;
}

export const BLOCK_DEFS: Record<number, BlockDef> = {
  [BlockId.AIR]: {
    id: BlockId.AIR,
    name: 'Air',
    solid: false,
    transparent: true,
    liquid: false,
    hardness: 0,
    preferredTool: 'none',
    dropItem: 0,
    dropCount: 0,
    tiles: { top: 0, bottom: 0, side: 0 },
    uiColor: 'transparent',
  },
  [BlockId.GRASS]: {
    id: BlockId.GRASS,
    name: 'Grass Block',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 0.65,
    preferredTool: 'shovel',
    dropItem: BlockId.DIRT,
    dropCount: 1,
    tiles: { top: TileIndex.GRASS_TOP, bottom: TileIndex.DIRT, side: TileIndex.GRASS_SIDE },
    uiColor: '#5d9b3b',
  },
  [BlockId.DIRT]: {
    id: BlockId.DIRT,
    name: 'Dirt',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 0.55,
    preferredTool: 'shovel',
    dropItem: BlockId.DIRT,
    dropCount: 1,
    tiles: { top: TileIndex.DIRT, bottom: TileIndex.DIRT, side: TileIndex.DIRT },
    uiColor: '#8b5e3c',
  },
  [BlockId.STONE]: {
    id: BlockId.STONE,
    name: 'Stone',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 1.8,
    preferredTool: 'pickaxe',
    minToolTier: 1,
    dropItem: BlockId.COBBLESTONE,
    dropCount: 1,
    tiles: { top: TileIndex.STONE, bottom: TileIndex.STONE, side: TileIndex.STONE },
    uiColor: '#828588',
  },
  [BlockId.COBBLESTONE]: {
    id: BlockId.COBBLESTONE,
    name: 'Cobblestone',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 2.0,
    preferredTool: 'pickaxe',
    minToolTier: 1,
    dropItem: BlockId.COBBLESTONE,
    dropCount: 1,
    tiles: { top: TileIndex.COBBLESTONE, bottom: TileIndex.COBBLESTONE, side: TileIndex.COBBLESTONE },
    uiColor: '#6d7074',
  },
  [BlockId.OAK_LOG]: {
    id: BlockId.OAK_LOG,
    name: 'Oak Log',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 1.4,
    preferredTool: 'axe',
    dropItem: BlockId.OAK_LOG,
    dropCount: 1,
    tiles: { top: TileIndex.OAK_LOG_TOP, bottom: TileIndex.OAK_LOG_TOP, side: TileIndex.OAK_LOG_SIDE },
    uiColor: '#6f5133',
  },
  [BlockId.OAK_PLANKS]: {
    id: BlockId.OAK_PLANKS,
    name: 'Oak Planks',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 1.1,
    preferredTool: 'axe',
    dropItem: BlockId.OAK_PLANKS,
    dropCount: 1,
    tiles: { top: TileIndex.OAK_PLANKS, bottom: TileIndex.OAK_PLANKS, side: TileIndex.OAK_PLANKS },
    uiColor: '#b78d56',
  },
  [BlockId.OAK_LEAVES]: {
    id: BlockId.OAK_LEAVES,
    name: 'Oak Leaves',
    solid: true,
    transparent: true,
    liquid: false,
    hardness: 0.25,
    preferredTool: 'none',
    dropItem: ItemId.APPLE,
    dropCount: 1,
    tiles: { top: TileIndex.OAK_LEAVES, bottom: TileIndex.OAK_LEAVES, side: TileIndex.OAK_LEAVES },
    uiColor: '#3f7c2d',
  },
  [BlockId.SAND]: {
    id: BlockId.SAND,
    name: 'Sand',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 0.5,
    preferredTool: 'shovel',
    dropItem: BlockId.SAND,
    dropCount: 1,
    tiles: { top: TileIndex.SAND, bottom: TileIndex.SAND, side: TileIndex.SAND },
    uiColor: '#dfd19c',
  },
  [BlockId.WATER]: {
    id: BlockId.WATER,
    name: 'Water',
    solid: false,
    transparent: true,
    liquid: true,
    hardness: -1,
    preferredTool: 'none',
    dropItem: 0,
    dropCount: 0,
    tiles: { top: TileIndex.WATER, bottom: TileIndex.WATER, side: TileIndex.WATER },
    uiColor: '#2c72c9',
  },
  [BlockId.COAL_ORE]: {
    id: BlockId.COAL_ORE,
    name: 'Coal Ore',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 2.4,
    preferredTool: 'pickaxe',
    minToolTier: 1,
    dropItem: ItemId.COAL,
    dropCount: 1,
    tiles: { top: TileIndex.COAL_ORE, bottom: TileIndex.COAL_ORE, side: TileIndex.COAL_ORE },
    uiColor: '#45484c',
  },
  [BlockId.IRON_ORE]: {
    id: BlockId.IRON_ORE,
    name: 'Iron Ore',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 2.8,
    preferredTool: 'pickaxe',
    minToolTier: 2,
    dropItem: ItemId.IRON_INGOT,
    dropCount: 1,
    tiles: { top: TileIndex.IRON_ORE, bottom: TileIndex.IRON_ORE, side: TileIndex.IRON_ORE },
    uiColor: '#b38f73',
  },
  [BlockId.GOLD_ORE]: {
    id: BlockId.GOLD_ORE,
    name: 'Gold Ore',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 3.0,
    preferredTool: 'pickaxe',
    minToolTier: 2,
    dropItem: ItemId.GOLD_INGOT,
    dropCount: 1,
    tiles: { top: TileIndex.GOLD_ORE, bottom: TileIndex.GOLD_ORE, side: TileIndex.GOLD_ORE },
    uiColor: '#e6c138',
  },
  [BlockId.DIAMOND_ORE]: {
    id: BlockId.DIAMOND_ORE,
    name: 'Diamond Ore',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 3.4,
    preferredTool: 'pickaxe',
    minToolTier: 2,
    dropItem: ItemId.DIAMOND,
    dropCount: 1,
    tiles: { top: TileIndex.DIAMOND_ORE, bottom: TileIndex.DIAMOND_ORE, side: TileIndex.DIAMOND_ORE },
    uiColor: '#42d9d0',
  },
  [BlockId.CRAFTING_TABLE]: {
    id: BlockId.CRAFTING_TABLE,
    name: 'Crafting Table',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 1.2,
    preferredTool: 'axe',
    dropItem: BlockId.CRAFTING_TABLE,
    dropCount: 1,
    tiles: { top: TileIndex.CRAFTING_TOP, bottom: TileIndex.OAK_PLANKS, side: TileIndex.CRAFTING_SIDE },
    uiColor: '#9c6838',
  },
  [BlockId.FURNACE]: {
    id: BlockId.FURNACE,
    name: 'Furnace',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 2.2,
    preferredTool: 'pickaxe',
    dropItem: BlockId.FURNACE,
    dropCount: 1,
    tiles: { top: TileIndex.FURNACE_TOP, bottom: TileIndex.FURNACE_TOP, side: TileIndex.FURNACE_SIDE, front: TileIndex.FURNACE_FRONT },
    uiColor: '#66696e',
  },
  [BlockId.TORCH]: {
    id: BlockId.TORCH,
    name: 'Torch',
    solid: false,
    transparent: true,
    liquid: false,
    isTorch: true,
    hardness: 0.12,
    preferredTool: 'none',
    dropItem: BlockId.TORCH,
    dropCount: 1,
    tiles: { top: TileIndex.TORCH, bottom: TileIndex.TORCH, side: TileIndex.TORCH },
    lightLevel: 14,
    uiColor: '#f7b731',
  },
  [BlockId.GLASS]: {
    id: BlockId.GLASS,
    name: 'Glass',
    solid: true,
    transparent: true,
    liquid: false,
    hardness: 0.35,
    preferredTool: 'none',
    dropItem: BlockId.GLASS,
    dropCount: 1,
    tiles: { top: TileIndex.GLASS, bottom: TileIndex.GLASS, side: TileIndex.GLASS },
    uiColor: '#b4e5f5',
  },
  [BlockId.BRICKS]: {
    id: BlockId.BRICKS,
    name: 'Bricks',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 2.0,
    preferredTool: 'pickaxe',
    dropItem: BlockId.BRICKS,
    dropCount: 1,
    tiles: { top: TileIndex.BRICKS, bottom: TileIndex.BRICKS, side: TileIndex.BRICKS },
    uiColor: '#a84d3b',
  },
  [BlockId.BEDROCK]: {
    id: BlockId.BEDROCK,
    name: 'Bedrock',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: -1,
    preferredTool: 'none',
    dropItem: 0,
    dropCount: 0,
    tiles: { top: TileIndex.BEDROCK, bottom: TileIndex.BEDROCK, side: TileIndex.BEDROCK },
    uiColor: '#2b2b2f',
  },
  [BlockId.SNOW_GRASS]: {
    id: BlockId.SNOW_GRASS,
    name: 'Snowy Grass',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 0.65,
    preferredTool: 'shovel',
    dropItem: BlockId.DIRT,
    dropCount: 1,
    tiles: { top: TileIndex.SNOW_TOP, bottom: TileIndex.DIRT, side: TileIndex.SNOW_SIDE },
    uiColor: '#eef5f8',
  },
  [BlockId.WOOL_WHITE]: {
    id: BlockId.WOOL_WHITE,
    name: 'White Wool',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 0.6,
    preferredTool: 'none',
    dropItem: BlockId.WOOL_WHITE,
    dropCount: 1,
    tiles: { top: TileIndex.WOOL_WHITE, bottom: TileIndex.WOOL_WHITE, side: TileIndex.WOOL_WHITE },
    uiColor: '#eceef2',
  },
  [BlockId.SANDSTONE]: {
    id: BlockId.SANDSTONE,
    name: 'Sandstone',
    solid: true,
    transparent: false,
    liquid: false,
    hardness: 1.4,
    preferredTool: 'pickaxe',
    dropItem: BlockId.SANDSTONE,
    dropCount: 1,
    tiles: { top: TileIndex.SANDSTONE_TOP, bottom: TileIndex.SANDSTONE_TOP, side: TileIndex.SANDSTONE_SIDE },
    uiColor: '#d7c38a',
  },
};

export const ITEM_DEFS: Record<number, ItemDef> = {};

// Populate block items automatically
for (const def of Object.values(BLOCK_DEFS)) {
  if (def.id === BlockId.AIR || def.id === BlockId.WATER || def.id === BlockId.BEDROCK) continue;
  ITEM_DEFS[def.id] = {
    id: def.id,
    name: def.name,
    placeBlockId: def.id,
    maxStack: 64,
    uiColor: def.uiColor,
    roleHint: def.isTorch ? 'Light · Illuminates caves & night' : 'Block · Place in world',
  };
}

// Non-block items & tools
ITEM_DEFS[ItemId.STICK] = {
  id: ItemId.STICK,
  name: 'Stick',
  maxStack: 64,
  uiColor: '#9c7344',
  roleHint: 'Material · Craft tools & torches',
};
ITEM_DEFS[ItemId.COAL] = {
  id: ItemId.COAL,
  name: 'Coal',
  maxStack: 64,
  uiColor: '#2a2c30',
  roleHint: 'Fuel · Craft torches',
};
ITEM_DEFS[ItemId.IRON_INGOT] = {
  id: ItemId.IRON_INGOT,
  name: 'Iron Ingot',
  maxStack: 64,
  uiColor: '#d4d8dd',
  roleHint: 'Material · Craft iron gear',
};
ITEM_DEFS[ItemId.GOLD_INGOT] = {
  id: ItemId.GOLD_INGOT,
  name: 'Gold Ingot',
  maxStack: 64,
  uiColor: '#f5cc38',
  roleHint: 'Treasure · Precious ore',
};
ITEM_DEFS[ItemId.DIAMOND] = {
  id: ItemId.DIAMOND,
  name: 'Diamond',
  maxStack: 64,
  uiColor: '#48ebe2',
  roleHint: 'Gem · Rare deep-cave crystal',
};
ITEM_DEFS[ItemId.WOODEN_PICKAXE] = {
  id: ItemId.WOODEN_PICKAXE,
  name: 'Wooden Pickaxe',
  maxStack: 1,
  toolKind: 'pickaxe',
  toolTier: 1,
  toolSpeed: 2.5,
  attackDamage: 2,
  uiColor: '#b78d56',
  roleHint: 'Tool · Mines stone & coal (2.5x)',
};
ITEM_DEFS[ItemId.STONE_PICKAXE] = {
  id: ItemId.STONE_PICKAXE,
  name: 'Stone Pickaxe',
  maxStack: 1,
  toolKind: 'pickaxe',
  toolTier: 2,
  toolSpeed: 4.5,
  attackDamage: 3,
  uiColor: '#8d9298',
  roleHint: 'Tool · Mines iron, gold & diamond (4.5x)',
};
ITEM_DEFS[ItemId.IRON_PICKAXE] = {
  id: ItemId.IRON_PICKAXE,
  name: 'Iron Pickaxe',
  maxStack: 1,
  toolKind: 'pickaxe',
  toolTier: 3,
  toolSpeed: 7.0,
  attackDamage: 4,
  uiColor: '#d8dee6',
  roleHint: 'Tool · Rapid mining (7x)',
};
ITEM_DEFS[ItemId.WOODEN_SWORD] = {
  id: ItemId.WOODEN_SWORD,
  name: 'Wooden Sword',
  maxStack: 1,
  toolKind: 'sword',
  toolTier: 1,
  toolSpeed: 1.5,
  attackDamage: 5,
  uiColor: '#b78d56',
  roleHint: 'Weapon · 5 melee damage',
};
ITEM_DEFS[ItemId.STONE_SWORD] = {
  id: ItemId.STONE_SWORD,
  name: 'Stone Sword',
  maxStack: 1,
  toolKind: 'sword',
  toolTier: 2,
  toolSpeed: 1.5,
  attackDamage: 6,
  uiColor: '#8d9298',
  roleHint: 'Weapon · 6 melee damage',
};
ITEM_DEFS[ItemId.IRON_SWORD] = {
  id: ItemId.IRON_SWORD,
  name: 'Iron Sword',
  maxStack: 1,
  toolKind: 'sword',
  toolTier: 3,
  toolSpeed: 1.5,
  attackDamage: 8,
  uiColor: '#d8dee6',
  roleHint: 'Weapon · 8 melee damage',
};
ITEM_DEFS[ItemId.WOODEN_AXE] = {
  id: ItemId.WOODEN_AXE,
  name: 'Wooden Axe',
  maxStack: 1,
  toolKind: 'axe',
  toolTier: 1,
  toolSpeed: 2.8,
  attackDamage: 4,
  uiColor: '#b78d56',
  roleHint: 'Tool · Chops wood faster (2.8x)',
};
ITEM_DEFS[ItemId.APPLE] = {
  id: ItemId.APPLE,
  name: 'Apple',
  maxStack: 64,
  hungerRestore: 4,
  healthRestore: 3,
  uiColor: '#d93838',
  roleHint: 'Food · +4 Hunger, +3 HP',
};
ITEM_DEFS[ItemId.RAW_PORKCHOP] = {
  id: ItemId.RAW_PORKCHOP,
  name: 'Raw Porkchop',
  maxStack: 64,
  hungerRestore: 3,
  healthRestore: 2,
  uiColor: '#e88b86',
  roleHint: 'Food · +3 Hunger, +2 HP',
};
ITEM_DEFS[ItemId.COOKED_PORKCHOP] = {
  id: ItemId.COOKED_PORKCHOP,
  name: 'Cooked Porkchop',
  maxStack: 64,
  hungerRestore: 8,
  healthRestore: 6,
  uiColor: '#c97652',
  roleHint: 'Food · +8 Hunger, +6 HP',
};

export function isBlockSolid(blockId: number): boolean {
  return BLOCK_DEFS[blockId]?.solid ?? false;
}

export function isBlockTransparent(blockId: number): boolean {
  return BLOCK_DEFS[blockId]?.transparent ?? true;
}

export function isBlockLiquid(blockId: number): boolean {
  return BLOCK_DEFS[blockId]?.liquid ?? false;
}

export function getMineDuration(
  blockId: number,
  heldItemId: number | null,
  isCreative: boolean,
): number {
  const def = BLOCK_DEFS[blockId];
  if (!def || def.hardness < 0) return Infinity;
  if (isCreative) return 0.05;
  const item = heldItemId ? ITEM_DEFS[heldItemId] : undefined;
  let mult = 1.0;
  if (item?.toolKind && item.toolKind === def.preferredTool) {
    mult = item.toolSpeed ?? 2.0;
  } else if (def.minToolTier && (!item?.toolTier || item.toolKind !== def.preferredTool)) {
    // Mining stone/ores without a pickaxe is much slower
    mult = 0.38;
  }
  return Math.max(0.08, def.hardness / mult);
}

export function getBlockDrop(
  blockId: number,
  heldItemId: number | null,
): { itemId: number; count: number } | null {
  const def = BLOCK_DEFS[blockId];
  if (!def || def.dropItem === 0 || def.dropCount <= 0) return null;
  if (blockId === BlockId.OAK_LEAVES) {
    // Leaves occasionally drop apples or nothing
    return Math.random() < 0.18 ? { itemId: ItemId.APPLE, count: 1 } : null;
  }
  if (def.minToolTier && def.minToolTier > 0) {
    const item = heldItemId ? ITEM_DEFS[heldItemId] : undefined;
    if (!item || item.toolKind !== def.preferredTool || (item.toolTier ?? 0) < def.minToolTier) {
      return null;
    }
  }
  return { itemId: def.dropItem, count: def.dropCount };
}

export function getAttackDamage(heldItemId: number | null): number {
  if (!heldItemId) return 2;
  return ITEM_DEFS[heldItemId]?.attackDamage ?? 2;
}
