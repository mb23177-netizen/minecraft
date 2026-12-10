import * as THREE from 'three';
import { BlockId, ItemId, isBlockLiquid, isBlockSolid } from './blocks';

export type MobKind = 'sheep' | 'pig' | 'zombie' | 'skeleton' | 'creeper';

export interface MobEntity {
  id: number;
  kind: MobKind;
  hostile: boolean;
  group: THREE.Group;
  head: THREE.Object3D;
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  onGround: boolean;
  walkPhase: number;
  wanderTimer: number;
  wanderAngle: number;
  attackCooldown: number;
  windupTimer: number; // >0 while telegraphing attack / creeper fuse
  hitFlashTimer: number;
  koTimer: number; // >0 while toppling on death
  dead: boolean;
  fleeTimer: number;
  dropItem: number;
  dropCount: number;
  materials: THREE.MeshStandardMaterial[];
}

export interface ProjectileArrow {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

const mobGeoCache = new Map<string, THREE.BoxGeometry>();
function boxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
  const key = `${w}_${h}_${d}`;
  let g = mobGeoCache.get(key);
  if (!g) {
    g = new THREE.BoxGeometry(w, h, d);
    mobGeoCache.set(key, g);
  }
  return g;
}

function makePart(
  w: number,
  h: number,
  d: number,
  color: number,
  roughness: number,
  mats: THREE.MeshStandardMaterial[],
): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
  mats.push(mat);
  const m = new THREE.Mesh(boxGeo(w, h, d), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

let nextMobId = 1;

export function createMob(kind: MobKind, x: number, y: number, z: number): MobEntity {
  const group = new THREE.Group();
  const mats: THREE.MeshStandardMaterial[] = [];
  const legs: THREE.Object3D[] = [];
  const arms: THREE.Object3D[] = [];
  let head: THREE.Object3D = new THREE.Group();

  let maxHp = 10;
  let hostile = false;
  let dropItem: number = ItemId.RAW_PORKCHOP;
  let dropCount = 1;

  if (kind === 'sheep') {
    maxHp = 8;
    dropItem = BlockId.WOOL_WHITE;
    // Wool torso
    const body = makePart(0.75, 0.62, 1.05, 0xf2f0eb, 0.92, mats);
    body.position.set(0, 0.72, 0);
    group.add(body);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.96, 0.56);
    const skull = makePart(0.44, 0.42, 0.48, 0xd8c3aa, 0.72, mats);
    skull.position.set(0, 0, 0.12);
    const woolCap = makePart(0.48, 0.16, 0.36, 0xf2f0eb, 0.95, mats);
    woolCap.position.set(0, 0.18, 0.04);
    const eyeL = makePart(0.08, 0.08, 0.04, 0x1a1a1f, 0.3, mats);
    eyeL.position.set(-0.12, 0.04, 0.36);
    const eyeR = makePart(0.08, 0.08, 0.04, 0x1a1a1f, 0.3, mats);
    eyeR.position.set(0.12, 0.04, 0.36);
    headGroup.add(skull, woolCap, eyeL, eyeR);
    group.add(headGroup);
    head = headGroup;

    const legCoords: [number, number][] = [
      [-0.22, 0.34],
      [0.22, 0.34],
      [-0.22, -0.34],
      [0.22, -0.34],
    ];
    for (const [lx, lz] of legCoords) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0.42, lz);
      const leg = makePart(0.2, 0.42, 0.2, 0xcab296, 0.78, mats);
      leg.position.set(0, -0.21, 0);
      pivot.add(leg);
      group.add(pivot);
      legs.push(pivot);
    }
  } else if (kind === 'pig') {
    maxHp = 10;
    dropItem = ItemId.RAW_PORKCHOP;
    const body = makePart(0.7, 0.54, 0.98, 0xf09da0, 0.72, mats);
    body.position.set(0, 0.62, 0);
    group.add(body);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.78, 0.52);
    const skull = makePart(0.46, 0.44, 0.44, 0xf4a8ab, 0.7, mats);
    skull.position.set(0, 0, 0.12);
    const snout = makePart(0.24, 0.16, 0.1, 0xd9737a, 0.6, mats);
    snout.position.set(0, -0.06, 0.36);
    const eyeL = makePart(0.07, 0.07, 0.04, 0x18181c, 0.3, mats);
    eyeL.position.set(-0.14, 0.05, 0.34);
    const eyeR = makePart(0.07, 0.07, 0.04, 0x18181c, 0.3, mats);
    eyeR.position.set(0.14, 0.05, 0.34);
    headGroup.add(skull, snout, eyeL, eyeR);
    group.add(headGroup);
    head = headGroup;

    const legCoords: [number, number][] = [
      [-0.2, 0.32],
      [0.2, 0.32],
      [-0.2, -0.32],
      [0.2, -0.32],
    ];
    for (const [lx, lz] of legCoords) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0.35, lz);
      const leg = makePart(0.2, 0.35, 0.2, 0xe89094, 0.72, mats);
      leg.position.set(0, -0.175, 0);
      pivot.add(leg);
      group.add(pivot);
      legs.push(pivot);
    }
  } else if (kind === 'zombie') {
    hostile = true;
    maxHp = 18;
    dropItem = ItemId.IRON_INGOT;
    const torso = makePart(0.52, 0.72, 0.28, 0x2f9aa8, 0.78, mats);
    torso.position.set(0, 1.08, 0);
    group.add(torso);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.68, 0);
    const skull = makePart(0.48, 0.48, 0.48, 0x5c8f46, 0.72, mats);
    const eyeL = makePart(0.09, 0.07, 0.04, 0x1b2416, 0.35, mats);
    eyeL.position.set(-0.11, 0.02, 0.24);
    const eyeR = makePart(0.09, 0.07, 0.04, 0x1b2416, 0.35, mats);
    eyeR.position.set(0.11, 0.02, 0.24);
    headGroup.add(skull, eyeL, eyeR);
    group.add(headGroup);
    head = headGroup;

    for (const side of [-1, 1]) {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.14, 0.72, 0);
      const leg = makePart(0.24, 0.72, 0.24, 0x3b4891, 0.85, mats);
      leg.position.set(0, -0.36, 0);
      legPivot.add(leg);
      group.add(legPivot);
      legs.push(legPivot);

      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.38, 1.38, 0);
      const arm = makePart(0.22, 0.68, 0.22, 0x5c8f46, 0.75, mats);
      arm.position.set(0, -0.26, 0.28);
      arm.rotation.x = -Math.PI / 2.2; // Zombie outstretched arms
      armPivot.add(arm);
      group.add(armPivot);
      arms.push(armPivot);
    }
  } else if (kind === 'skeleton') {
    hostile = true;
    maxHp = 16;
    dropItem = ItemId.STICK;
    dropCount = 2;
    const torso = makePart(0.46, 0.7, 0.24, 0xd8dad6, 0.62, mats);
    torso.position.set(0, 1.07, 0);
    group.add(torso);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.66, 0);
    const skull = makePart(0.46, 0.46, 0.46, 0xe4e6e0, 0.6, mats);
    const eyeL = makePart(0.09, 0.08, 0.04, 0x161618, 0.25, mats);
    eyeL.position.set(-0.11, 0.02, 0.23);
    const eyeR = makePart(0.09, 0.08, 0.04, 0x161618, 0.25, mats);
    eyeR.position.set(0.11, 0.02, 0.23);
    headGroup.add(skull, eyeL, eyeR);
    group.add(headGroup);
    head = headGroup;

    for (const side of [-1, 1]) {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.13, 0.72, 0);
      const leg = makePart(0.14, 0.72, 0.14, 0xd2d4cf, 0.65, mats);
      leg.position.set(0, -0.36, 0);
      legPivot.add(leg);
      group.add(legPivot);
      legs.push(legPivot);

      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.32, 1.36, 0);
      const arm = makePart(0.14, 0.64, 0.14, 0xd8dad6, 0.65, mats);
      arm.position.set(0, -0.24, 0.22);
      arm.rotation.x = -Math.PI / 2.4;
      if (side === 1) {
        const bow = makePart(0.08, 0.56, 0.1, 0x7c532c, 0.8, mats);
        bow.position.set(0, -0.24, 0.52);
        armPivot.add(bow);
      }
      armPivot.add(arm);
      group.add(armPivot);
      arms.push(armPivot);
    }
  } else {
    // Creeper
    hostile = true;
    maxHp = 16;
    dropItem = ItemId.COAL;
    dropCount = 2;
    const torso = makePart(0.46, 0.86, 0.3, 0x4ca644, 0.8, mats);
    torso.position.set(0, 0.85, 0);
    group.add(torso);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.5, 0);
    const skull = makePart(0.48, 0.48, 0.48, 0x54b54b, 0.78, mats);
    const eyeL = makePart(0.1, 0.1, 0.04, 0x111510, 0.3, mats);
    eyeL.position.set(-0.11, 0.06, 0.24);
    const eyeR = makePart(0.1, 0.1, 0.04, 0x111510, 0.3, mats);
    eyeR.position.set(0.11, 0.06, 0.24);
    const mouth = makePart(0.18, 0.14, 0.04, 0x111510, 0.3, mats);
    mouth.position.set(0, -0.09, 0.24);
    headGroup.add(skull, eyeL, eyeR, mouth);
    group.add(headGroup);
    head = headGroup;

    const footCoords: [number, number][] = [
      [-0.14, 0.18],
      [0.14, 0.18],
      [-0.14, -0.18],
      [0.14, -0.18],
    ];
    for (const [lx, lz] of footCoords) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0.42, lz);
      const leg = makePart(0.22, 0.42, 0.22, 0x3e8c38, 0.82, mats);
      leg.position.set(0, -0.21, 0);
      pivot.add(leg);
      group.add(pivot);
      legs.push(pivot);
    }
  }

  group.position.set(x, y, z);

  return {
    id: nextMobId++,
    kind,
    hostile,
    group,
    head,
    legs,
    arms,
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.random() * Math.PI * 2,
    hp: maxHp,
    maxHp,
    onGround: false,
    walkPhase: 0,
    wanderTimer: 1 + Math.random() * 3,
    wanderAngle: Math.random() * Math.PI * 2,
    attackCooldown: 0,
    windupTimer: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    dead: false,
    fleeTimer: 0,
    dropItem,
    dropCount,
    materials: mats,
  };
}

export function disposeMob(mob: MobEntity): void {
  for (const m of mob.materials) m.dispose();
}

export function stepMobs(
  dt: number,
  mobs: MobEntity[],
  arrows: ProjectileArrow[],
  playerX: number,
  playerY: number,
  playerZ: number,
  isCreative: boolean,
  isNight: boolean,
  getBlock: (bx: number, by: number, bz: number) => number,
  scene: THREE.Scene,
  callbacks: {
    onPlayerHurt: (dmg: number, kbX: number, kbZ: number) => void;
    onCreeperExplode: (x: number, y: number, z: number) => void;
    onMobRemoved: (mob: MobEntity) => void;
  },
): void {
  let activeAttackers = 0;
  for (const m of mobs) {
    if (!m.dead && m.windupTimer > 0) activeAttackers++;
  }

  for (let i = mobs.length - 1; i >= 0; i--) {
    const mob = mobs[i];

    // Hit flash decay
    if (mob.hitFlashTimer > 0) {
      mob.hitFlashTimer = Math.max(0, mob.hitFlashTimer - dt);
      const flash = mob.hitFlashTimer > 0 ? 0xff4444 : 0x000000;
      for (const mat of mob.materials) {
        mat.emissive.setHex(flash);
        mat.emissiveIntensity = mob.hitFlashTimer > 0 ? 0.65 : 0;
      }
    }

    // KO topple transition
    if (mob.dead) {
      mob.koTimer += dt;
      const t = Math.min(1, mob.koTimer / 0.35);
      mob.group.rotation.z = t * (Math.PI * 0.48);
      mob.group.scale.setScalar(1 - t * 0.18);
      if (mob.koTimer >= 0.35) {
        scene.remove(mob.group);
        disposeMob(mob);
        mobs.splice(i, 1);
        callbacks.onMobRemoved(mob);
      }
      continue;
    }

    // Daylight burn on zombies & skeletons
    if ((mob.kind === 'zombie' || mob.kind === 'skeleton') && !isNight) {
      mob.hp -= dt * 1.4;
      for (const mat of mob.materials) {
        mat.emissive.setHex(0xff6b1a);
        mat.emissiveIntensity = 0.35;
      }
      if (mob.hp <= 0) {
        mob.dead = true;
        continue;
      }
    }

    mob.attackCooldown = Math.max(0, mob.attackCooldown - dt);
    mob.fleeTimer = Math.max(0, mob.fleeTimer - dt);

    const dx = playerX - mob.x;
    const dy = playerY - mob.y;
    const dz = playerZ - mob.z;
    const dist = Math.hypot(dx, dz);

    let desiredVx = 0;
    let desiredVz = 0;

    if (mob.hostile && !isCreative && dist < 20) {
      const targetYaw = Math.atan2(dx, dz);
      mob.yaw = targetYaw;

      if (mob.kind === 'creeper') {
        if (dist < 2.9) {
          // Telegraph fuse swell & flash
          mob.windupTimer += dt;
          const pulse = Math.sin(mob.windupTimer * 26) > 0 ? 1 : 0;
          const swell = 1 + Math.min(0.28, mob.windupTimer * 0.22);
          mob.group.scale.set(swell, 1 / Math.sqrt(swell), swell);
          for (const mat of mob.materials) {
            mat.emissive.setHex(0xffffff);
            mat.emissiveIntensity = pulse * 0.8;
          }
          if (mob.windupTimer >= 1.2) {
            scene.remove(mob.group);
            disposeMob(mob);
            mobs.splice(i, 1);
            callbacks.onCreeperExplode(mob.x, mob.y + 0.5, mob.z);
            continue;
          }
        } else {
          mob.windupTimer = Math.max(0, mob.windupTimer - dt * 2);
          mob.group.scale.set(1, 1, 1);
          for (const mat of mob.materials) mat.emissiveIntensity = 0;
          desiredVx = (dx / dist) * 2.5;
          desiredVz = (dz / dist) * 2.5;
        }
      } else if (mob.kind === 'skeleton') {
        // Kiter/ranged policy
        if (dist < 6.5) {
          desiredVx = -(dx / dist) * 2.1;
          desiredVz = -(dz / dist) * 2.1;
        } else if (dist > 11) {
          desiredVx = (dx / dist) * 2.4;
          desiredVz = (dz / dist) * 2.4;
        } else {
          // Strafe
          desiredVx = (-dz / dist) * 1.4;
          desiredVz = (dx / dist) * 1.4;
        }

        if (mob.attackCooldown <= 0 && dist < 16 && (mob.windupTimer > 0 || activeAttackers < 3)) {
          if (mob.windupTimer === 0) activeAttackers++;
          mob.windupTimer += dt;
          if (mob.arms[1]) mob.arms[1].rotation.x = -0.35;
          if (mob.windupTimer >= 0.65) {
            mob.windupTimer = 0;
            mob.attackCooldown = 2.2;
            const arrowGroup = new THREE.Group();
            const shaft = new THREE.Mesh(
              boxGeo(0.06, 0.06, 0.55),
              new THREE.MeshStandardMaterial({ color: 0x8b5e34, roughness: 0.7 }),
            );
            arrowGroup.add(shaft);
            arrowGroup.position.set(mob.x, mob.y + 1.35, mob.z);
            const adx = playerX - mob.x;
            const ady = playerY + 1.0 - (mob.y + 1.35);
            const adz = playerZ - mob.z;
            const alen = Math.hypot(adx, ady, adz) || 1;
            const speed = 15;
            arrowGroup.lookAt(playerX, playerY + 1.0, playerZ);
            scene.add(arrowGroup);
            arrows.push({
              mesh: arrowGroup,
              x: mob.x,
              y: mob.y + 1.35,
              z: mob.z,
              vx: (adx / alen) * speed,
              vy: (ady / alen) * speed + 1.8,
              vz: (adz / alen) * speed,
              life: 3.5,
            });
          }
        }
      } else {
        // Zombie melee chaser with windup lunge telegraph
        if (dist > 1.35) {
          desiredVx = (dx / dist) * 2.45;
          desiredVz = (dz / dist) * 2.45;
          mob.windupTimer = 0;
        } else if (mob.attackCooldown <= 0 && Math.abs(dy) < 2 && (mob.windupTimer > 0 || activeAttackers < 3)) {
          if (mob.windupTimer === 0) activeAttackers++;
          mob.windupTimer += dt;
          for (const arm of mob.arms) arm.rotation.x = -0.6;
          if (mob.windupTimer >= 0.38) {
            mob.windupTimer = 0;
            mob.attackCooldown = 1.15;
            for (const arm of mob.arms) arm.rotation.x = 0;
            callbacks.onPlayerHurt(3, (dx / (dist || 1)) * 5.5, (dz / (dist || 1)) * 5.5);
          }
        }
      }
    } else {
      // Passive wander or flee
      mob.windupTimer = 0;
      mob.wanderTimer -= dt;
      if (mob.wanderTimer <= 0) {
        mob.wanderTimer = 2 + Math.random() * 4;
        mob.wanderAngle = Math.random() * Math.PI * 2;
      }
      const speed = mob.fleeTimer > 0 ? 3.2 : 1.1;
      if (mob.fleeTimer > 0 && dist > 0.1) {
        mob.wanderAngle = Math.atan2(-dx, -dz);
      }
      if (mob.wanderTimer > 1.2 || mob.fleeTimer > 0) {
        desiredVx = Math.sin(mob.wanderAngle) * speed;
        desiredVz = Math.cos(mob.wanderAngle) * speed;
        mob.yaw = mob.wanderAngle;
      }
    }

    mob.vx += (desiredVx - mob.vx) * Math.min(1, 8 * dt);
    mob.vz += (desiredVz - mob.vz) * Math.min(1, 8 * dt);

    // Water buoyancy & gravity
    const inWater = isBlockLiquid(getBlock(Math.floor(mob.x), Math.floor(mob.y + 0.3), Math.floor(mob.z)));
    if (inWater) {
      mob.vy = Math.min(2.5, mob.vy + 14 * dt);
    } else {
      mob.vy = Math.max(-24, mob.vy - 22 * dt);
    }

    // Horizontal collision + auto-jump 1-block ledge
    const nextX = mob.x + mob.vx * dt;
    const nextZ = mob.z + mob.vz * dt;
    const blockedX =
      isBlockSolid(getBlock(Math.floor(nextX + Math.sign(mob.vx) * 0.35), Math.floor(mob.y + 0.3), Math.floor(mob.z))) ||
      isBlockSolid(getBlock(Math.floor(nextX + Math.sign(mob.vx) * 0.35), Math.floor(mob.y + 1.1), Math.floor(mob.z)));
    if (!blockedX) {
      mob.x = nextX;
    } else {
      if (mob.onGround && !isBlockSolid(getBlock(Math.floor(nextX + Math.sign(mob.vx) * 0.35), Math.floor(mob.y + 1.35), Math.floor(mob.z)))) {
        mob.vy = 6.8;
        mob.onGround = false;
      } else {
        mob.wanderAngle += Math.PI * 0.7;
      }
      mob.vx = 0;
    }

    const blockedZ =
      isBlockSolid(getBlock(Math.floor(mob.x), Math.floor(mob.y + 0.3), Math.floor(nextZ + Math.sign(mob.vz) * 0.35))) ||
      isBlockSolid(getBlock(Math.floor(mob.x), Math.floor(mob.y + 1.1), Math.floor(nextZ + Math.sign(mob.vz) * 0.35)));
    if (!blockedZ) {
      mob.z = nextZ;
    } else {
      if (mob.onGround && !isBlockSolid(getBlock(Math.floor(mob.x), Math.floor(mob.y + 1.35), Math.floor(nextZ + Math.sign(mob.vz) * 0.35)))) {
        mob.vy = 6.8;
        mob.onGround = false;
      } else {
        mob.wanderAngle += Math.PI * 0.7;
      }
      mob.vz = 0;
    }

    // Vertical collision
    const nextY = mob.y + mob.vy * dt;
    if (mob.vy <= 0 && isBlockSolid(getBlock(Math.floor(mob.x), Math.floor(nextY), Math.floor(mob.z)))) {
      mob.y = Math.floor(nextY) + 1;
      mob.vy = 0;
      mob.onGround = true;
    } else {
      mob.y = nextY;
      mob.onGround = false;
    }

    // Distance-synced gait
    const hSpeed = Math.hypot(mob.vx, mob.vz);
    mob.walkPhase += hSpeed * dt * 3.4;
    const swing = Math.sin(mob.walkPhase) * Math.min(0.65, hSpeed * 0.28);
    if (mob.legs.length >= 4) {
      mob.legs[0].rotation.x = swing;
      mob.legs[1].rotation.x = -swing;
      mob.legs[2].rotation.x = -swing;
      mob.legs[3].rotation.x = swing;
    } else if (mob.legs.length === 2) {
      mob.legs[0].rotation.x = swing;
      mob.legs[1].rotation.x = -swing;
    }

    mob.group.position.set(mob.x, mob.y, mob.z);
    mob.group.rotation.y = mob.yaw;
  }

  // Update skeleton arrows
  for (let i = arrows.length - 1; i >= 0; i--) {
    const a = arrows[i];
    a.life -= dt;
    a.vy -= 14 * dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.z += a.vz * dt;
    a.mesh.position.set(a.x, a.y, a.z);
    a.mesh.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz);

    const hitPlayer =
      !isCreative &&
      Math.hypot(a.x - playerX, a.z - playerZ) < 0.55 &&
      a.y >= playerY &&
      a.y <= playerY + 1.8;

    const hitSolid = isBlockSolid(getBlock(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z)));

    if (hitPlayer) {
      const len = Math.hypot(a.vx, a.vz) || 1;
      callbacks.onPlayerHurt(2, (a.vx / len) * 4, (a.vz / len) * 4);
      scene.remove(a.mesh);
      arrows.splice(i, 1);
    } else if (hitSolid || a.life <= 0) {
      scene.remove(a.mesh);
      arrows.splice(i, 1);
    }
  }
}
