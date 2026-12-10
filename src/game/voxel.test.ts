import assert from 'node:assert/strict';
import test from 'node:test';
import { BlockId, ItemId, getBlockDrop, getMineDuration } from './blocks';
import { PLAYER_HEIGHT, PlayerPhysicsState, stepPlayerPhysics } from './physics';
import { raycastVoxels } from './voxelRaycaster';
import { VoxelWorld, chunkKey } from './worldGen';

test('VoxelWorld generates deterministic terrain with open spawn and starter landmark', () => {
  const world = new VoxelWorld(4219);
  world.ensureArea(0, 0, 2);

  // Spawn (0,0) has solid grass ground below and clear air above
  const spawnTopY = world.findSurfaceSolidY(0, 0);
  assert.ok(spawnTopY >= 16 && spawnTopY <= 28, `Expected spawn surfaceY in meadow range, got ${spawnTopY}`);
  assert.equal(world.getBlock(0, spawnTopY + 1, 0), BlockId.AIR);
  assert.equal(world.getBlock(0, spawnTopY + 2, 0), BlockId.AIR);

  // Starter cabin at (8, floorY, -14) contains crafting table and furnace
  const cabinFloorY = world.getTerrainHeight(8, -14);
  assert.equal(world.getBlock(6, cabinFloorY + 1, -16), BlockId.CRAFTING_TABLE);
  assert.equal(world.getBlock(7, cabinFloorY + 1, -16), BlockId.FURNACE);
});

test('VoxelWorld setBlock marks boundary neighbor chunks dirty', () => {
  const world = new VoxelWorld(1234);
  world.ensureArea(0, 0, 1);
  world.dirtyChunks.clear();

  // x=0 is local x=0 of chunk (0,0), should dirty (0,0) and (-1,0)
  const changed = world.setBlock(0, 25, 4, BlockId.COBBLESTONE);
  assert.equal(changed, true);
  assert.equal(world.getBlock(0, 25, 4), BlockId.COBBLESTONE);
  assert.equal(world.dirtyChunks.has(chunkKey(0, 0)), true);
  assert.equal(world.dirtyChunks.has(chunkKey(-1, 0)), true);
});

test('raycastVoxels returns exact block and face normal ignoring air and water', () => {
  const blocks = new Map<string, number>();
  blocks.set('0,20,-3', BlockId.WATER);
  blocks.set('0,20,-4', BlockId.STONE);

  const getBlock = (x: number, y: number, z: number) => blocks.get(`${x},${y},${z}`) ?? BlockId.AIR;
  const hit = raycastVoxels(0.5, 20.5, 0.5, 0, 0, -1, 6, getBlock);

  assert.equal(hit.hit, true);
  assert.equal(hit.bx, 0);
  assert.equal(hit.by, 20);
  assert.equal(hit.bz, -4);
  assert.equal(hit.nx, 0);
  assert.equal(hit.ny, 0);
  assert.equal(hit.nz, 1);
  assert.equal(hit.blockId, BlockId.STONE);
});

test('stepPlayerPhysics resolves gravity, ground landing, jump buffer, and fall damage', () => {
  const getBlock = (_x: number, y: number, _z: number) => (y <= 10 ? BlockId.STONE : BlockId.AIR);
  const state: PlayerPhysicsState = {
    x: 0.5,
    y: 12,
    z: 0.5,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    onGround: false,
    inWater: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    walkDistance: 0,
    peakFallVy: 0,
  };

  let landed = false;
  for (let i = 0; i < 40; i++) {
    const res = stepPlayerPhysics(
      0.03,
      state,
      { forward: 0, strafe: 0, jumpHeld: false, jumpJustPressed: false, sprint: false, sneak: false },
      getBlock,
      false,
    );
    if (res.landed) landed = true;
  }

  assert.equal(landed, true);
  assert.equal(state.onGround, true);
  assert.equal(state.y, 11);

  // Jump from ground
  stepPlayerPhysics(
    0.02,
    state,
    { forward: 0, strafe: 0, jumpHeld: true, jumpJustPressed: true, sprint: false, sneak: false },
    getBlock,
    false,
  );
  assert.ok(state.vy > 6, 'Expected upward jump velocity');
  assert.ok(PLAYER_HEIGHT > 1.5);
});

test('Mining duration and drops respect tool tiers', () => {
  const handStoneTime = getMineDuration(BlockId.STONE, null, false);
  const pickStoneTime = getMineDuration(BlockId.STONE, ItemId.WOODEN_PICKAXE, false);
  assert.ok(pickStoneTime < handStoneTime);

  assert.equal(getBlockDrop(BlockId.STONE, null), null);
  assert.deepEqual(getBlockDrop(BlockId.STONE, ItemId.WOODEN_PICKAXE), {
    itemId: BlockId.COBBLESTONE,
    count: 1,
  });
  assert.equal(getBlockDrop(BlockId.DIAMOND_ORE, ItemId.WOODEN_PICKAXE), null);
  assert.deepEqual(getBlockDrop(BlockId.DIAMOND_ORE, ItemId.STONE_PICKAXE), {
    itemId: ItemId.DIAMOND,
    count: 1,
  });
});
