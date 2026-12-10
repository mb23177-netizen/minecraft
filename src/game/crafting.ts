import { BlockId, ITEM_DEFS, ItemId } from './blocks';

export interface InventorySlot {
  itemId: number;
  count: number;
}

export const HOTBAR_SIZE = 9;
export const INVENTORY_SIZE = 36;

export interface RecipeDef {
  id: string;
  name: string;
  requiresTable: boolean; // false = fits in 2x2 inventory grid; true = needs 3x3
  ingredients: { itemId: number; count: number }[];
  pattern?: (number | null)[][]; // optional shaped pattern
  output: { itemId: number; count: number };
}

export const RECIPES: RecipeDef[] = [
  {
    id: 'planks_from_log',
    name: 'Oak Planks',
    requiresTable: false,
    ingredients: [{ itemId: BlockId.OAK_LOG, count: 1 }],
    pattern: [[BlockId.OAK_LOG]],
    output: { itemId: BlockId.OAK_PLANKS, count: 4 },
  },
  {
    id: 'sticks_from_planks',
    name: 'Sticks',
    requiresTable: false,
    ingredients: [{ itemId: BlockId.OAK_PLANKS, count: 2 }],
    pattern: [[BlockId.OAK_PLANKS], [BlockId.OAK_PLANKS]],
    output: { itemId: ItemId.STICK, count: 4 },
  },
  {
    id: 'crafting_table',
    name: 'Crafting Table',
    requiresTable: false,
    ingredients: [{ itemId: BlockId.OAK_PLANKS, count: 4 }],
    pattern: [
      [BlockId.OAK_PLANKS, BlockId.OAK_PLANKS],
      [BlockId.OAK_PLANKS, BlockId.OAK_PLANKS],
    ],
    output: { itemId: BlockId.CRAFTING_TABLE, count: 1 },
  },
  {
    id: 'torch',
    name: 'Torches',
    requiresTable: false,
    ingredients: [
      { itemId: ItemId.COAL, count: 1 },
      { itemId: ItemId.STICK, count: 1 },
    ],
    pattern: [[ItemId.COAL], [ItemId.STICK]],
    output: { itemId: BlockId.TORCH, count: 4 },
  },
  {
    id: 'sandstone',
    name: 'Sandstone',
    requiresTable: false,
    ingredients: [{ itemId: BlockId.SAND, count: 4 }],
    pattern: [
      [BlockId.SAND, BlockId.SAND],
      [BlockId.SAND, BlockId.SAND],
    ],
    output: { itemId: BlockId.SANDSTONE, count: 1 },
  },
  {
    id: 'wooden_pickaxe',
    name: 'Wooden Pickaxe',
    requiresTable: true,
    ingredients: [
      { itemId: BlockId.OAK_PLANKS, count: 3 },
      { itemId: ItemId.STICK, count: 2 },
    ],
    pattern: [
      [BlockId.OAK_PLANKS, BlockId.OAK_PLANKS, BlockId.OAK_PLANKS],
      [null, ItemId.STICK, null],
      [null, ItemId.STICK, null],
    ],
    output: { itemId: ItemId.WOODEN_PICKAXE, count: 1 },
  },
  {
    id: 'wooden_axe',
    name: 'Wooden Axe',
    requiresTable: true,
    ingredients: [
      { itemId: BlockId.OAK_PLANKS, count: 3 },
      { itemId: ItemId.STICK, count: 2 },
    ],
    pattern: [
      [BlockId.OAK_PLANKS, BlockId.OAK_PLANKS],
      [BlockId.OAK_PLANKS, ItemId.STICK],
      [null, ItemId.STICK],
    ],
    output: { itemId: ItemId.WOODEN_AXE, count: 1 },
  },
  {
    id: 'wooden_sword',
    name: 'Wooden Sword',
    requiresTable: true,
    ingredients: [
      { itemId: BlockId.OAK_PLANKS, count: 2 },
      { itemId: ItemId.STICK, count: 1 },
    ],
    pattern: [[BlockId.OAK_PLANKS], [BlockId.OAK_PLANKS], [ItemId.STICK]],
    output: { itemId: ItemId.WOODEN_SWORD, count: 1 },
  },
  {
    id: 'stone_pickaxe',
    name: 'Stone Pickaxe',
    requiresTable: true,
    ingredients: [
      { itemId: BlockId.COBBLESTONE, count: 3 },
      { itemId: ItemId.STICK, count: 2 },
    ],
    pattern: [
      [BlockId.COBBLESTONE, BlockId.COBBLESTONE, BlockId.COBBLESTONE],
      [null, ItemId.STICK, null],
      [null, ItemId.STICK, null],
    ],
    output: { itemId: ItemId.STONE_PICKAXE, count: 1 },
  },
  {
    id: 'stone_sword',
    name: 'Stone Sword',
    requiresTable: true,
    ingredients: [
      { itemId: BlockId.COBBLESTONE, count: 2 },
      { itemId: ItemId.STICK, count: 1 },
    ],
    pattern: [[BlockId.COBBLESTONE], [BlockId.COBBLESTONE], [ItemId.STICK]],
    output: { itemId: ItemId.STONE_SWORD, count: 1 },
  },
  {
    id: 'iron_pickaxe',
    name: 'Iron Pickaxe',
    requiresTable: true,
    ingredients: [
      { itemId: ItemId.IRON_INGOT, count: 3 },
      { itemId: ItemId.STICK, count: 2 },
    ],
    pattern: [
      [ItemId.IRON_INGOT, ItemId.IRON_INGOT, ItemId.IRON_INGOT],
      [null, ItemId.STICK, null],
      [null, ItemId.STICK, null],
    ],
    output: { itemId: ItemId.IRON_PICKAXE, count: 1 },
  },
  {
    id: 'iron_sword',
    name: 'Iron Sword',
    requiresTable: true,
    ingredients: [
      { itemId: ItemId.IRON_INGOT, count: 2 },
      { itemId: ItemId.STICK, count: 1 },
    ],
    pattern: [[ItemId.IRON_INGOT], [ItemId.IRON_INGOT], [ItemId.STICK]],
    output: { itemId: ItemId.IRON_SWORD, count: 1 },
  },
  {
    id: 'furnace',
    name: 'Furnace',
    requiresTable: true,
    ingredients: [{ itemId: BlockId.COBBLESTONE, count: 8 }],
    pattern: [
      [BlockId.COBBLESTONE, BlockId.COBBLESTONE, BlockId.COBBLESTONE],
      [BlockId.COBBLESTONE, null, BlockId.COBBLESTONE],
      [BlockId.COBBLESTONE, BlockId.COBBLESTONE, BlockId.COBBLESTONE],
    ],
    output: { itemId: BlockId.FURNACE, count: 1 },
  },
  {
    id: 'bricks',
    name: 'Bricks',
    requiresTable: false,
    ingredients: [
      { itemId: BlockId.DIRT, count: 2 },
      { itemId: BlockId.COBBLESTONE, count: 2 },
    ],
    pattern: [
      [BlockId.DIRT, BlockId.COBBLESTONE],
      [BlockId.COBBLESTONE, BlockId.DIRT],
    ],
    output: { itemId: BlockId.BRICKS, count: 4 },
  },
  {
    id: 'glass',
    name: 'Glass',
    requiresTable: false,
    ingredients: [
      { itemId: BlockId.SAND, count: 2 },
      { itemId: ItemId.COAL, count: 1 },
    ],
    output: { itemId: BlockId.GLASS, count: 2 },
  },
  {
    id: 'cooked_porkchop',
    name: 'Cooked Porkchop',
    requiresTable: false,
    ingredients: [
      { itemId: ItemId.RAW_PORKCHOP, count: 1 },
      { itemId: ItemId.COAL, count: 1 },
    ],
    output: { itemId: ItemId.COOKED_PORKCHOP, count: 1 },
  },
];

export function createStarterInventory(isCreative: boolean): (InventorySlot | null)[] {
  const slots: (InventorySlot | null)[] = new Array(INVENTORY_SIZE).fill(null);
  if (isCreative) {
    const creativeItems = [
      BlockId.GRASS,
      BlockId.DIRT,
      BlockId.COBBLESTONE,
      BlockId.OAK_PLANKS,
      BlockId.OAK_LOG,
      BlockId.BRICKS,
      BlockId.GLASS,
      BlockId.TORCH,
      ItemId.IRON_SWORD,
      BlockId.STONE,
      BlockId.SAND,
      BlockId.SANDSTONE,
      BlockId.OAK_LEAVES,
      BlockId.WOOL_WHITE,
      BlockId.CRAFTING_TABLE,
      BlockId.FURNACE,
      BlockId.SNOW_GRASS,
      ItemId.IRON_PICKAXE,
    ];
    creativeItems.forEach((id, i) => {
      slots[i] = { itemId: id, count: ITEM_DEFS[id]?.maxStack ?? 64 };
    });
  } else {
    slots[0] = { itemId: ItemId.WOODEN_PICKAXE, count: 1 };
    slots[1] = { itemId: ItemId.WOODEN_SWORD, count: 1 };
    slots[2] = { itemId: BlockId.TORCH, count: 8 };
    slots[3] = { itemId: BlockId.OAK_PLANKS, count: 12 };
    slots[4] = { itemId: BlockId.COBBLESTONE, count: 12 };
    slots[5] = { itemId: ItemId.APPLE, count: 4 };
  }
  return slots;
}

export function countItemInInventory(
  slots: (InventorySlot | null)[],
  itemId: number,
): number {
  let total = 0;
  for (const s of slots) {
    if (s && s.itemId === itemId) total += s.count;
  }
  return total;
}

export function addItemToInventory(
  slots: (InventorySlot | null)[],
  itemId: number,
  amount: number,
): number {
  const def = ITEM_DEFS[itemId];
  const maxStack = def?.maxStack ?? 64;
  let remaining = amount;

  // Stack into existing matching slots first
  if (maxStack > 1) {
    for (let i = 0; i < slots.length && remaining > 0; i++) {
      const s = slots[i];
      if (s && s.itemId === itemId && s.count < maxStack) {
        const add = Math.min(remaining, maxStack - s.count);
        s.count += add;
        remaining -= add;
      }
    }
  }

  // Place into empty slots
  for (let i = 0; i < slots.length && remaining > 0; i++) {
    if (!slots[i]) {
      const add = Math.min(remaining, maxStack);
      slots[i] = { itemId, count: add };
      remaining -= add;
    }
  }

  return amount - remaining;
}

export function consumeItemFromInventory(
  slots: (InventorySlot | null)[],
  itemId: number,
  amount: number,
): boolean {
  if (countItemInInventory(slots, itemId) < amount) return false;
  let remaining = amount;
  for (let i = 0; i < slots.length && remaining > 0; i++) {
    const s = slots[i];
    if (s && s.itemId === itemId) {
      const take = Math.min(remaining, s.count);
      s.count -= take;
      remaining -= take;
      if (s.count <= 0) slots[i] = null;
    }
  }
  return true;
}

export function consumeSlotOne(slots: (InventorySlot | null)[], slotIndex: number): number | null {
  const s = slots[slotIndex];
  if (!s) return null;
  const id = s.itemId;
  s.count -= 1;
  if (s.count <= 0) slots[slotIndex] = null;
  return id;
}

export function canCraftRecipe(
  slots: (InventorySlot | null)[],
  recipe: RecipeDef,
  hasTable: boolean,
): boolean {
  if (recipe.requiresTable && !hasTable) return false;
  return recipe.ingredients.every((ing) => countItemInInventory(slots, ing.itemId) >= ing.count);
}

export function craftRecipe(
  slots: (InventorySlot | null)[],
  recipe: RecipeDef,
  hasTable: boolean,
): boolean {
  if (!canCraftRecipe(slots, recipe, hasTable)) return false;
  for (const ing of recipe.ingredients) {
    consumeItemFromInventory(slots, ing.itemId, ing.count);
  }
  addItemToInventory(slots, recipe.output.itemId, recipe.output.count);
  return true;
}

/**
 * Trim empty outer rows/columns from a 2x2 or 3x3 crafting grid and match against shaped or shapeless recipes.
 */
export function matchCraftingGrid(
  grid: (number | null)[],
  gridWidth: number,
): RecipeDef | null {
  let minR = gridWidth;
  let maxR = -1;
  let minC = gridWidth;
  let maxC = -1;
  const counts = new Map<number, number>();

  for (let r = 0; r < gridWidth; r++) {
    for (let c = 0; c < gridWidth; c++) {
      const id = grid[r * gridWidth + c];
      if (id !== null) {
        minR = Math.min(minR, r);
        maxR = Math.max(maxR, r);
        minC = Math.min(minC, c);
        maxC = Math.max(maxC, c);
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
  }

  if (maxR < minR) return null;
  const h = maxR - minR + 1;
  const w = maxC - minC + 1;

  for (const recipe of RECIPES) {
    if (recipe.requiresTable && gridWidth < 3) continue;
    if (recipe.pattern) {
      const ph = recipe.pattern.length;
      const pw = recipe.pattern[0].length;
      if (ph !== h || pw !== w) continue;
      let match = true;
      for (let r = 0; r < h && match; r++) {
        for (let c = 0; c < w; c++) {
          if (grid[(minR + r) * gridWidth + (minC + c)] !== recipe.pattern[r][c]) {
            match = false;
            break;
          }
        }
      }
      if (match) return recipe;
    } else {
      // Shapeless ingredient count match
      if (counts.size !== recipe.ingredients.length) continue;
      const match = recipe.ingredients.every((ing) => counts.get(ing.itemId) === ing.count);
      if (match) return recipe;
    }
  }
  return null;
}
