import { isBlockLiquid, isBlockSolid } from './blocks';

export const PLAYER_HALF_W = 0.28;
export const PLAYER_HEIGHT = 1.78;
export const PLAYER_EYE_HEIGHT = 1.56;

export interface PlayerPhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  onGround: boolean;
  inWater: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  walkDistance: number;
  peakFallVy: number;
}

export interface PlayerMoveInput {
  forward: number; // -1..1
  strafe: number; // -1..1
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  sprint: boolean;
  sneak: boolean;
}

export interface PhysicsStepResult {
  landed: boolean;
  fallDamage: number;
}

function aabbIntersectsSolid(
  x: number,
  y: number,
  z: number,
  getBlock: (bx: number, by: number, bz: number) => number,
): boolean {
  const minX = Math.floor(x - PLAYER_HALF_W);
  const maxX = Math.floor(x + PLAYER_HALF_W);
  const minY = Math.floor(y + 0.001);
  const maxY = Math.floor(y + PLAYER_HEIGHT - 0.001);
  const minZ = Math.floor(z - PLAYER_HALF_W);
  const maxZ = Math.floor(z + PLAYER_HALF_W);

  for (let by = minY; by <= maxY; by++) {
    for (let bz = minZ; bz <= maxZ; bz++) {
      for (let bx = minX; bx <= maxX; bx++) {
        if (isBlockSolid(getBlock(bx, by, bz))) {
          return true;
        }
      }
    }
  }
  return false;
}

function hasSupportUnder(
  x: number,
  y: number,
  z: number,
  getBlock: (bx: number, by: number, bz: number) => number,
): boolean {
  return aabbIntersectsSolid(x, y - 0.05, z, getBlock);
}

export function blockOverlapsPlayer(
  bx: number,
  by: number,
  bz: number,
  px: number,
  py: number,
  pz: number,
): boolean {
  return (
    bx + 1 > px - PLAYER_HALF_W &&
    bx < px + PLAYER_HALF_W &&
    by + 1 > py &&
    by < py + PLAYER_HEIGHT &&
    bz + 1 > pz - PLAYER_HALF_W &&
    bz < pz + PLAYER_HALF_W
  );
}

export function stepPlayerPhysics(
  dt: number,
  state: PlayerPhysicsState,
  input: PlayerMoveInput,
  getBlock: (bx: number, by: number, bz: number) => number,
  isCreative: boolean,
): PhysicsStepResult {
  const clampedDt = Math.min(dt, 0.05);

  const feetBlock = getBlock(Math.floor(state.x), Math.floor(state.y + 0.2), Math.floor(state.z));
  const torsoBlock = getBlock(Math.floor(state.x), Math.floor(state.y + 1.0), Math.floor(state.z));
  state.inWater = isBlockLiquid(feetBlock) || isBlockLiquid(torsoBlock);

  if (state.onGround) {
    state.coyoteTimer = 0.12;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - clampedDt);
  }

  if (input.jumpJustPressed) {
    state.jumpBufferTimer = 0.12;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - clampedDt);
  }

  // Movement direction from yaw
  const sinYaw = Math.sin(state.yaw);
  const cosYaw = Math.cos(state.yaw);
  // Forward in Three.js (-Z when yaw=0): (-sinYaw, 0, -cosYaw)
  // Right: (cosYaw, 0, -sinYaw)
  let wishX = -sinYaw * input.forward + cosYaw * input.strafe;
  let wishZ = -cosYaw * input.forward - sinYaw * input.strafe;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  const baseSpeed = input.sneak ? 2.4 : input.sprint && input.forward > 0 ? 6.4 : 4.5;
  const maxSpeed = state.inWater ? 2.8 : baseSpeed;
  const accel = state.onGround ? 38 : state.inWater ? 14 : 16;

  const targetVx = wishX * maxSpeed;
  const targetVz = wishZ * maxSpeed;
  const blend = Math.min(1, accel * clampedDt);
  state.vx += (targetVx - state.vx) * blend;
  state.vz += (targetVz - state.vz) * blend;

  // Jump or swim
  if (state.inWater) {
    state.peakFallVy = 0;
    if (input.jumpHeld) {
      state.vy = Math.min(4.2, state.vy + 18 * clampedDt);
    } else {
      state.vy = Math.max(-2.2, state.vy - 6.5 * clampedDt);
    }
  } else {
    if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
      state.vy = 8.4;
      state.onGround = false;
      state.coyoteTimer = 0;
      state.jumpBufferTimer = 0;
      state.peakFallVy = 0;
    }
    state.vy = Math.max(-32, state.vy - 24.5 * clampedDt);
    if (state.vy < state.peakFallVy) {
      state.peakFallVy = state.vy;
    }
  }

  // Resolve X with optional sneak edge protection
  const nextX = state.x + state.vx * clampedDt;
  if (!aabbIntersectsSolid(nextX, state.y, state.z, getBlock)) {
    if (input.sneak && state.onGround && !hasSupportUnder(nextX, state.y, state.z, getBlock)) {
      state.vx = 0;
    } else {
      state.x = nextX;
    }
  } else {
    state.vx = 0;
  }

  // Resolve Z with optional sneak edge protection
  const nextZ = state.z + state.vz * clampedDt;
  if (!aabbIntersectsSolid(state.x, state.y, nextZ, getBlock)) {
    if (input.sneak && state.onGround && !hasSupportUnder(state.x, state.y, nextZ, getBlock)) {
      state.vz = 0;
    } else {
      state.z = nextZ;
    }
  } else {
    state.vz = 0;
  }

  // Resolve Y
  const prevOnGround = state.onGround;
  const nextY = state.y + state.vy * clampedDt;
  let landed = false;
  let fallDamage = 0;

  if (!aabbIntersectsSolid(state.x, nextY, state.z, getBlock)) {
    state.y = nextY;
    state.onGround = false;
  } else {
    if (state.vy < 0) {
      // Snap to top of block underneath
      const hitBlockY = Math.floor(nextY + 0.001);
      state.y = hitBlockY + 1;
      if (!prevOnGround) {
        landed = true;
        if (!isCreative && !state.inWater && state.peakFallVy < -13.5) {
          fallDamage = Math.floor((-state.peakFallVy - 12.5) * 1.15);
        }
      }
      state.onGround = true;
      state.peakFallVy = 0;
    } else {
      // Hit ceiling
      state.y = Math.floor(nextY + PLAYER_HEIGHT - 0.001) - PLAYER_HEIGHT - 0.001;
    }
    state.vy = 0;
  }

  if (state.onGround) {
    const horizSpeed = Math.hypot(state.vx, state.vz);
    state.walkDistance += horizSpeed * clampedDt;
  }

  return { landed, fallDamage };
}
