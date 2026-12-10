import assert from 'node:assert/strict';
import test from 'node:test';
import { BlockId, ItemId } from './blocks';
import {
  InventorySlot,
  RECIPES,
  addItemToInventory,
  canCraftRecipe,
  countItemInInventory,
  craftRecipe,
  createStarterInventory,
  matchCraftingGrid,
} from './crafting';

test('Inventory stacking and counting works properly', () => {
  const slots: (InventorySlot | null)[] = new Array(36).fill(null);
  addItemToInventory(slots, BlockId.OAK_LOG, 5);
  addItemToInventory(slots, BlockId.OAK_LOG, 10);

  assert.equal(countItemInInventory(slots, BlockId.OAK_LOG), 15);
  assert.equal(slots[0]?.count, 15);

  // Tools do not stack beyond 1
  addItemToInventory(slots, ItemId.WOODEN_PICKAXE, 2);
  assert.equal(slots[1]?.itemId, ItemId.WOODEN_PICKAXE);
  assert.equal(slots[1]?.count, 1);
  assert.equal(slots[2]?.itemId, ItemId.WOODEN_PICKAXE);
  assert.equal(slots[2]?.count, 1);
});

test('Crafting recipes respect 2x2 backpack vs 3x3 crafting table requirements', () => {
  const slots = createStarterInventory(false);
  addItemToInventory(slots, BlockId.OAK_LOG, 2);

  const planksRecipe = RECIPES.find((r) => r.id === 'planks_from_log')!;
  assert.equal(canCraftRecipe(slots, planksRecipe, false), true);
  assert.equal(craftRecipe(slots, planksRecipe, false), true);
  assert.equal(countItemInInventory(slots, BlockId.OAK_LOG), 1);

  const pickRecipe = RECIPES.find((r) => r.id === 'wooden_pickaxe')!;
  addItemToInventory(slots, ItemId.STICK, 4);
  // Requires 3x3 table
  assert.equal(canCraftRecipe(slots, pickRecipe, false), false);
  assert.equal(canCraftRecipe(slots, pickRecipe, true), true);
  assert.equal(craftRecipe(slots, pickRecipe, true), true);
  assert.equal(countItemInInventory(slots, ItemId.WOODEN_PICKAXE), 2); // 1 starter + 1 crafted
});

test('Shaped and shapeless grid matching works for 2x2 and 3x3 grids', () => {
  const grid2x2 = [BlockId.OAK_PLANKS, null, BlockId.OAK_PLANKS, null];
  const stickMatch = matchCraftingGrid(grid2x2, 2);
  assert.equal(stickMatch?.id, 'sticks_from_planks');

  const grid3x3 = [
    BlockId.COBBLESTONE,
    BlockId.COBBLESTONE,
    BlockId.COBBLESTONE,
    null,
    ItemId.STICK,
    null,
    null,
    ItemId.STICK,
    null,
  ];
  const stonePick = matchCraftingGrid(grid3x3, 3);
  assert.equal(stonePick?.id, 'stone_pickaxe');
});
