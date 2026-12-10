import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BLOCK_DEFS,
  BlockId,
  ITEM_DEFS,
  getAttackDamage,
  getBlockDrop,
  getMineDuration,
  isBlockSolid,
} from './blocks';
import { SoundSynth } from './audio';
import { buildChunkMesh } from './chunkMesher';
import {
  HOTBAR_SIZE,
  InventorySlot,
  addItemToInventory,
  consumeSlotOne,
  createStarterInventory,
} from './crafting';
import { MobEntity, MobKind, ProjectileArrow, createMob, disposeMob, stepMobs } from './mobs';
import {
  PLAYER_EYE_HEIGHT,
  PlayerPhysicsState,
  blockOverlapsPlayer,
  stepPlayerPhysics,
} from './physics';
import { ATLAS_GRID, createAtlasTextures, createCrackTexture, getItemIconDataUrl } from './textures';
import { VoxelHit, raycastVoxels } from './voxelRaycaster';
import { CHUNK_SIZE, VoxelWorld, chunkKey, worldToChunkCoord } from './worldGen';

export type GameModeState = 'title' | 'playing' | 'paused' | 'gameover';

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  hunger: number;
  maxHunger: number;
  xp: number;
  level: number;
  selectedSlot: number;
  slots: (InventorySlot | null)[];
  isCreative: boolean;
  muted: boolean;
  dayCount: number;
  timeOfDayLabel: string;
  isNight: boolean;
  coords: { x: number; y: number; z: number };
  targetBlockName: string | null;
  targetHint: string | null;
  mineProgress: number;
  hurtFlash: number;
  pointerLocked: boolean;
  blocksMined: number;
  blocksPlaced: number;
  mobsDefeated: number;
  inventoryOpen: boolean;
  usingCraftingTable: boolean;
}

interface ChunkMeshes {
  opaque: THREE.Mesh | null;
  cutout: THREE.Mesh | null;
  water: THREE.Mesh | null;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface DroppedItem {
  mesh: THREE.Mesh;
  itemId: number;
  count: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  age: number;
}

const STREAM_RADIUS = 3; // 7x7 chunks = 112x112 active blocks
const MAX_PARTICLES = 120;
const DAY_DURATION_SEC = 240; // 4-minute full day/night cycle

// Pre-allocated scratch objects (zero-GC inside render loop)
const _dummy = new THREE.Object3D();
const _rayDir = new THREE.Vector3();
const _skyDay = new THREE.Color(0x7cc0ff);
const _skySunset = new THREE.Color(0xe68854);
const _skyNight = new THREE.Color(0x0b1224);
const _skyCur = new THREE.Color();
const _sunColorDay = new THREE.Color(0xfff1d6);
const _sunColorSunset = new THREE.Color(0xff9b52);
const _sunColorNight = new THREE.Color(0x6e85c4);

export class VoxelEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private destroyed = false;

  public readonly audio = new SoundSynth();
  public atlasCanvas: HTMLCanvasElement;
  private opaqueMat: THREE.MeshStandardMaterial;
  private cutoutMat: THREE.MeshStandardMaterial;
  private waterMat: THREE.MeshStandardMaterial;

  private world: VoxelWorld;
  private chunkMeshes = new Map<string, ChunkMeshes>();

  // Sky & Lights
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private sunMesh: THREE.Mesh;
  private moonMesh: THREE.Mesh;
  private cloudGroup: THREE.Group;
  private torchLights: THREE.PointLight[] = [];

  // Selection & Breaking
  private highlightMesh: THREE.LineSegments;
  private crackMesh: THREE.Mesh;
  private crackTextures: THREE.CanvasTexture[] = [];
  private crackMat: THREE.MeshBasicMaterial;

  // First-person held hand / block viewmodel
  private handGroup: THREE.Group;
  private handMesh: THREE.Mesh;
  private heldBlockMesh: THREE.Mesh;
  private swingTimer = 0;

  // Pooled particles (InstancedMesh)
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  // Dropped pickups
  private drops: DroppedItem[] = [];
  private dropGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);

  // Mobs & Arrows
  private mobs: MobEntity[] = [];
  private arrows: ProjectileArrow[] = [];
  private mobSpawnTimer = 2.0;

  // Player & Gameplay State
  private gameState: GameModeState = 'title';
  private isCreative = false;
  private inventoryOpen = false;
  private usingCraftingTable = false;

  private player: PlayerPhysicsState = {
    x: 0.5,
    y: 21,
    z: 0.5,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: -0.05,
    onGround: false,
    inWater: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    walkDistance: 0,
    peakFallVy: 0,
  };

  private health = 20;
  private maxHealth = 20;
  private hunger = 20;
  private maxHunger = 20;
  private hungerTimer = 0;
  private regenTimer = 0;
  private xp = 0;
  private level = 1;
  private hurtFlash = 0;
  private hitstopTimer = 0;
  private trauma = 0;

  private selectedSlot = 0;
  private slots: (InventorySlot | null)[] = createStarterInventory(false);

  private timeOfDay = 0.24; // 0.25 = bright morning/noon
  private dayCount = 1;
  private blocksMined = 0;
  private blocksPlaced = 0;
  private mobsDefeated = 0;

  // Mining state
  private miningBlockKey: string | null = null;
  private mineElapsed = 0;
  private mineTapTimer = 0;
  private attackCooldown = 0;
  private placeCooldown = 0;
  private lastStepDist = 0;

  // Input state
  private keysHeld = new Set<string>();
  private jumpJustPressed = false;
  private mouseLeftHeld = false;
  private mouseRightHeld = false;
  private draggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private pointerLocked = false;
  private lastChunkCx = 999;
  private lastChunkCz = 999;

  private titlePanTime = 0;
  private lastFrameMs = performance.now();
  private hudEmitAccum = 0;

  private onHudUpdate: (snap: HudSnapshot) => void;
  private onStateChange: (state: GameModeState) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onStateChange: (state: GameModeState) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onStateChange = onStateChange;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = _skyDay.clone();
    this.scene.fog = new THREE.Fog(_skyDay.getHex(), 26, 46);

    // Mandatory studio environment reflection (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(72, aspect, 0.1, 140);
    this.scene.add(this.camera);

    // Atlas & Chunk Materials
    const { atlasCanvas, opaqueTexture, cutoutTexture } = createAtlasTextures();
    this.atlasCanvas = atlasCanvas;
    this.opaqueMat = new THREE.MeshStandardMaterial({
      map: opaqueTexture,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
    });
    this.cutoutMat = new THREE.MeshStandardMaterial({
      map: cutoutTexture,
      vertexColors: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.02,
    });
    this.waterMat = new THREE.MeshStandardMaterial({
      map: cutoutTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      roughness: 0.18,
      metalness: 0.12,
      depthWrite: false,
    });

    // Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xa6d8ff, 0x524536, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
    this.sunLight.position.set(28, 46, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 95;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Torch PointLight pool (max 4 active)
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffb554, 0, 12, 1.8);
      this.scene.add(pl);
      this.torchLights.push(pl);
    }

    // Sun, Moon & Blocky Clouds
    this.sunMesh = new THREE.Mesh(
      new THREE.BoxGeometry(5, 5, 5),
      new THREE.MeshBasicMaterial({ color: 0xffe484, fog: false }),
    );
    this.moonMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4, 4, 4),
      new THREE.MeshBasicMaterial({ color: 0xdbe6ff, fog: false }),
    );
    this.scene.add(this.sunMesh, this.moonMesh);

    this.cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf7fbff, transparent: true, opacity: 0.88, fog: true });
    const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 16; i++) {
      const puff = new THREE.Group();
      const w = 6 + (i % 4) * 3;
      const len = 4 + (i % 3) * 2;
      const main = new THREE.Mesh(cloudGeo, cloudMat);
      main.scale.set(w, 1.1, len);
      const cap = new THREE.Mesh(cloudGeo, cloudMat);
      cap.scale.set(w * 0.6, 0.9, len * 0.7);
      cap.position.y = 0.7;
      puff.add(main, cap);
      puff.position.set(((i * 37) % 110) - 55, 44 + (i % 3) * 2, ((i * 53) % 110) - 55);
      this.cloudGroup.add(puff);
    }
    this.scene.add(this.cloudGroup);

    // Target block highlight wireframe
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006));
    this.highlightMesh = new THREE.LineSegments(
      boxEdges,
      new THREE.LineBasicMaterial({ color: 0x111116, transparent: true, opacity: 0.85 }),
    );
    this.highlightMesh.visible = false;
    this.scene.add(this.highlightMesh);

    // Progressive crack overlay
    for (let s = 0; s < 10; s++) this.crackTextures.push(createCrackTexture(s));
    this.crackMat = new THREE.MeshBasicMaterial({
      map: this.crackTextures[0],
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.crackMesh = new THREE.Mesh(new THREE.BoxGeometry(1.008, 1.008, 1.008), this.crackMat);
    this.crackMesh.visible = false;
    this.scene.add(this.crackMesh);

    // First-person held hand / block
    this.handGroup = new THREE.Group();
    this.handMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.52, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xd9a882, roughness: 0.75 }),
    );
    this.handMesh.position.set(0.42, -0.38, -0.58);
    this.handMesh.rotation.set(-0.45, -0.25, 0.15);

    this.heldBlockMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.26, 0.26),
      new THREE.MeshStandardMaterial({
        map: opaqueTexture,
        roughness: 0.85,
        metalness: 0.04,
      }),
    );
    this.heldBlockMesh.position.set(0.4, -0.28, -0.56);
    this.heldBlockMesh.rotation.set(0.2, 0.55, 0);
    this.handGroup.add(this.handMesh, this.heldBlockMesh);
    this.camera.add(this.handGroup);

    // Pooled InstancedMesh particles
    const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const pMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }
    this.scene.add(this.particleMesh);

    // Build initial world
    this.world = new VoxelWorld(4219);
    this.initWorldState(false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.scheduleNextTick();
  }

  private initWorldState(newSeed: boolean): void {
    // Clear existing chunks, mobs, drops, arrows
    for (const cm of this.chunkMeshes.values()) {
      if (cm.opaque) {
        this.scene.remove(cm.opaque);
        cm.opaque.geometry.dispose();
      }
      if (cm.cutout) {
        this.scene.remove(cm.cutout);
        cm.cutout.geometry.dispose();
      }
      if (cm.water) {
        this.scene.remove(cm.water);
        cm.water.geometry.dispose();
      }
    }
    this.chunkMeshes.clear();

    for (const m of this.mobs) {
      this.scene.remove(m.group);
      disposeMob(m);
    }
    this.mobs = [];

    for (const a of this.arrows) this.scene.remove(a.mesh);
    this.arrows = [];

    for (const d of this.drops) this.scene.remove(d.mesh);
    this.drops = [];

    if (newSeed) {
      this.world = new VoxelWorld(Math.floor(Math.random() * 90000) + 1000);
    }

    // Generate initial chunks around spawn (0, 0)
    this.world.ensureArea(0, 0, STREAM_RADIUS);
    this.rebuildDirtyChunks();

    const spawnY = this.world.findSurfaceSolidY(0, 0) + 1.05;
    this.player = {
      x: 0.5,
      y: spawnY,
      z: 0.5,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: -0.35, // Facing north-east toward the starter cabin & trees
      pitch: -0.06,
      onGround: true,
      inWater: false,
      coyoteTimer: 0.12,
      jumpBufferTimer: 0,
      walkDistance: 0,
      peakFallVy: 0,
    };

    this.health = 20;
    this.hunger = 20;
    this.xp = 0;
    this.level = 1;
    this.hurtFlash = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.blocksMined = 0;
    this.blocksPlaced = 0;
    this.mobsDefeated = 0;
    this.timeOfDay = 0.25;
    this.dayCount = 1;
    this.selectedSlot = 0;
    this.slots = createStarterInventory(this.isCreative);

    // Spawn initial passive meadow mobs around spawn & cabin
    const initialMobs: [MobKind, number, number][] = [
      ['sheep', -5, -7],
      ['sheep', 12, -4],
      ['pig', -8, 6],
      ['pig', 5, -22],
      ['sheep', 16, -15],
    ];
    for (const [kind, mx, mz] of initialMobs) {
      const my = this.world.findSurfaceSolidY(mx, mz) + 1;
      const mob = createMob(kind, mx + 0.5, my, mz + 0.5);
      this.scene.add(mob.group);
      this.mobs.push(mob);
    }

    this.syncHeldVisual();
    this.emitHud(true);
  }

  private rebuildDirtyChunks(): void {
    const cxPlayer = worldToChunkCoord(Math.floor(this.player.x));
    const czPlayer = worldToChunkCoord(Math.floor(this.player.z));

    if (cxPlayer !== this.lastChunkCx || czPlayer !== this.lastChunkCz) {
      this.lastChunkCx = cxPlayer;
      this.lastChunkCz = czPlayer;
      this.world.ensureArea(cxPlayer, czPlayer, STREAM_RADIUS);

      // Unload distant chunk meshes to bound memory & draw calls
      for (const [key, cm] of this.chunkMeshes.entries()) {
        const [sx, sz] = key.split(',').map(Number);
        if (Math.abs(sx - cxPlayer) > STREAM_RADIUS + 1 || Math.abs(sz - czPlayer) > STREAM_RADIUS + 1) {
          if (cm.opaque) {
            this.scene.remove(cm.opaque);
            cm.opaque.geometry.dispose();
          }
          if (cm.cutout) {
            this.scene.remove(cm.cutout);
            cm.cutout.geometry.dispose();
          }
          if (cm.water) {
            this.scene.remove(cm.water);
            cm.water.geometry.dispose();
          }
          this.chunkMeshes.delete(key);
        }
      }
    }

    if (this.world.dirtyChunks.size === 0) return;
    let built = 0;
    for (const key of Array.from(this.world.dirtyChunks)) {
      if (built >= 4 && this.chunkMeshes.size >= 16) break; // Spread streaming spikes
      this.world.dirtyChunks.delete(key);
      const [cx, cz] = key.split(',').map(Number);
      if (Math.abs(cx - cxPlayer) > STREAM_RADIUS || Math.abs(cz - czPlayer) > STREAM_RADIUS) continue;

      const prev = this.chunkMeshes.get(key);
      if (prev) {
        if (prev.opaque) {
          this.scene.remove(prev.opaque);
          prev.opaque.geometry.dispose();
        }
        if (prev.cutout) {
          this.scene.remove(prev.cutout);
          prev.cutout.geometry.dispose();
        }
        if (prev.water) {
          this.scene.remove(prev.water);
          prev.water.geometry.dispose();
        }
      }

      const builtGeo = buildChunkMesh(this.world, cx, cz);
      const next: ChunkMeshes = { opaque: null, cutout: null, water: null };

      if (builtGeo.opaque) {
        const m = new THREE.Mesh(builtGeo.opaque, this.opaqueMat);
        m.castShadow = true;
        m.receiveShadow = true;
        this.scene.add(m);
        next.opaque = m;
      }
      if (builtGeo.cutout) {
        const m = new THREE.Mesh(builtGeo.cutout, this.cutoutMat);
        m.castShadow = true;
        m.receiveShadow = true;
        this.scene.add(m);
        next.cutout = m;
      }
      if (builtGeo.water) {
        const m = new THREE.Mesh(builtGeo.water, this.waterMat);
        m.receiveShadow = true;
        m.renderOrder = 2;
        this.scene.add(m);
        next.water = m;
      }

      this.chunkMeshes.set(key, next);
      built++;
    }
  }

  private scheduleNextTick(): void {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.destroyed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.destroyed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastFrameMs) / 1000);
    this.lastFrameMs = now;
    const dt = Math.min(rawDt, 0.05);

    // Rebuild chunks incrementally
    this.rebuildDirtyChunks();

    // Update sky, clouds & day/night cycle
    this.updateSkyAndLights(dt);

    // Update particles regardless of hitstop
    this.updateParticles(dt);

    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.5);
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 1.9);

    if (this.gameState === 'title') {
      this.titlePanTime += dt;
      const angle = this.titlePanTime * 0.14;
      const centerX = 5;
      const centerZ = -8;
      const camX = centerX + Math.sin(angle) * 20;
      const camZ = centerZ + Math.cos(angle) * 20;
      const groundH = this.world.getTerrainHeight(Math.round(camX), Math.round(camZ));
      this.camera.position.set(camX, Math.max(groundH + 9, 29) + Math.sin(this.titlePanTime * 0.4) * 1.2, camZ);
      this.camera.lookAt(centerX, 21.5, centerZ);
      this.handGroup.visible = false;
      this.highlightMesh.visible = false;
      this.crackMesh.visible = false;

      // Keep meadow animals gently wandering on title screen
      stepMobs(dt, this.mobs, this.arrows, 999, 0, 999, true, false, (x, y, z) => this.world.getBlock(x, y, z), this.scene, {
        onPlayerHurt: () => {},
        onCreeperExplode: () => {},
        onMobRemoved: () => {},
      });
    } else if (this.gameState === 'playing') {
      this.handGroup.visible = !this.inventoryOpen;

      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      } else {
        this.stepGameplay(dt);
      }
      this.updatePlayerCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.12) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }

    this.scheduleNextTick();
  }

  private updateSkyAndLights(dt: number): void {
    if (this.gameState === 'playing') {
      this.timeOfDay += dt / DAY_DURATION_SEC;
      if (this.timeOfDay >= 1) {
        this.timeOfDay -= 1;
        this.dayCount += 1;
      }
    }

    // Drift clouds gently
    for (let i = 0; i < this.cloudGroup.children.length; i++) {
      const c = this.cloudGroup.children[i];
      c.position.x += dt * 0.9;
      if (c.position.x > 65) c.position.x = -65;
    }

    // Sun angle: 0.25 = high noon, 0.5 = sunset, 0.75 = midnight, 0 = sunrise
    const sunAngle = (this.timeOfDay - 0.0) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);

    const anchorX = this.gameState === 'title' ? 5 : this.player.x;
    const anchorZ = this.gameState === 'title' ? -8 : this.player.z;

    this.sunMesh.position.set(anchorX + sunX * 68, 20 + sunY * 68, anchorZ - 18);
    this.moonMesh.position.set(anchorX - sunX * 68, 20 - sunY * 68, anchorZ - 18);
    this.sunMesh.visible = sunY > -0.18;
    this.moonMesh.visible = -sunY > -0.18;

    const dayFactor = THREE.MathUtils.clamp((sunY + 0.12) / 0.45, 0, 1);
    const sunsetFactor = THREE.MathUtils.clamp(1 - Math.abs(sunY) / 0.22, 0, 1);

    _skyCur.copy(_skyNight).lerp(_skyDay, dayFactor).lerp(_skySunset, sunsetFactor * 0.65);
    (this.scene.background as THREE.Color).copy(_skyCur);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(_skyCur);
    }

    if (sunY > 0) {
      this.sunLight.position.set(anchorX + sunX * 36, 22 + sunY * 42, anchorZ + 18);
      this.sunLight.target.position.set(anchorX, 18, anchorZ);
      this.sunLight.color.copy(_sunColorDay).lerp(_sunColorSunset, sunsetFactor * 0.7);
      this.sunLight.intensity = 0.35 + dayFactor * 1.15;
    } else {
      this.sunLight.position.set(anchorX - sunX * 30, 22 + -sunY * 36, anchorZ + 14);
      this.sunLight.target.position.set(anchorX, 18, anchorZ);
      this.sunLight.color.copy(_sunColorNight);
      this.sunLight.intensity = 0.28;
    }
    this.sunLight.target.updateMatrixWorld();

    this.hemiLight.intensity = 0.26 + dayFactor * 0.54;
    this.hemiLight.color.copy(_skyCur).lerp(new THREE.Color(0xffffff), 0.35);

    // Position up to 4 nearest Torch PointLights around player
    let lightIdx = 0;
    const px = Math.floor(anchorX);
    const py = Math.floor(this.player.y);
    const pz = Math.floor(anchorZ);
    for (let dy = -4; dy <= 5 && lightIdx < 4; dy++) {
      for (let dz = -8; dz <= 8 && lightIdx < 4; dz++) {
        for (let dx = -8; dx <= 8 && lightIdx < 4; dx++) {
          if (this.world.getBlock(px + dx, py + dy, pz + dz) === BlockId.TORCH) {
            const pl = this.torchLights[lightIdx++];
            pl.position.set(px + dx + 0.5, py + dy + 0.72, pz + dz + 0.5);
            pl.intensity = 2.6 + Math.sin(this.titlePanTime * 9 + lightIdx * 2) * 0.2;
          }
        }
      }
    }
    while (lightIdx < 4) {
      this.torchLights[lightIdx++].intensity = 0;
    }
  }

  private stepGameplay(dt: number): void {
    // Arrow keys camera look fallback (works smoothly alongside mouse PointerLock)
    if (!this.inventoryOpen) {
      const turnSpeed = 2.1;
      if (this.keysHeld.has('ArrowLeft')) this.player.yaw += turnSpeed * dt;
      if (this.keysHeld.has('ArrowRight')) this.player.yaw -= turnSpeed * dt;
      if (this.keysHeld.has('ArrowUp')) this.player.pitch = Math.min(1.52, this.player.pitch + turnSpeed * 0.75 * dt);
      if (this.keysHeld.has('ArrowDown')) this.player.pitch = Math.max(-1.52, this.player.pitch - turnSpeed * 0.75 * dt);
    }

    const forward = this.inventoryOpen
      ? 0
      : (this.keysHeld.has('KeyW') ? 1 : 0) - (this.keysHeld.has('KeyS') ? 1 : 0);
    const strafe = this.inventoryOpen
      ? 0
      : (this.keysHeld.has('KeyD') ? 1 : 0) - (this.keysHeld.has('KeyA') ? 1 : 0);
    const jumpHeld = !this.inventoryOpen && this.keysHeld.has('Space');
    const sprint = !this.inventoryOpen && (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight'));
    const sneak = !this.inventoryOpen && (this.keysHeld.has('KeyC') || this.keysHeld.has('ControlLeft'));

    const prevOnGround = this.player.onGround;
    const physRes = stepPlayerPhysics(
      dt,
      this.player,
      {
        forward,
        strafe,
        jumpHeld,
        jumpJustPressed: !this.inventoryOpen && this.jumpJustPressed,
        sprint,
        sneak,
      },
      (x, y, z) => this.world.getBlock(x, y, z),
      this.isCreative,
    );
    if (!prevOnGround && this.player.onGround) {
      this.audio.playFootstep(this.player.inWater);
    }
    if (this.jumpJustPressed && !this.inventoryOpen && prevOnGround) {
      this.audio.playJump();
    }
    this.jumpJustPressed = false;

    if (physRes.fallDamage > 0) {
      this.damagePlayer(physRes.fallDamage, 0, 0);
    }

    // Footstep cadence synced to distance traveled
    if (this.player.walkDistance - this.lastStepDist >= 2.15) {
      this.lastStepDist = this.player.walkDistance;
      this.audio.playFootstep(this.player.inWater);
    }

    // Survival hunger & natural regeneration
    if (!this.isCreative) {
      const moving = Math.hypot(this.player.vx, this.player.vz) > 0.5;
      this.hungerTimer += dt * (sprint && moving ? 1.8 : moving ? 0.55 : 0.15);
      if (this.hungerTimer >= 22) {
        this.hungerTimer = 0;
        this.hunger = Math.max(0, this.hunger - 1);
      }
      if (this.hunger >= 16 && this.health < this.maxHealth) {
        this.regenTimer += dt;
        if (this.regenTimer >= 4.0) {
          this.regenTimer = 0;
          this.health = Math.min(this.maxHealth, this.health + 1);
        }
      } else if (this.hunger === 0) {
        this.regenTimer += dt;
        if (this.regenTimer >= 4.0) {
          this.regenTimer = 0;
          this.damagePlayer(1, 0, 0);
        }
      }
    }

    // Void safety
    if (this.player.y < -8) {
      this.player.y = 32;
      this.player.vy = 0;
      if (!this.isCreative) this.damagePlayer(4, 0, 0);
    }

    // Raycast from player eye
    this.getCameraLookDir(_rayDir);
    const eyeY = this.player.y + PLAYER_EYE_HEIGHT;
    const hit = raycastVoxels(
      this.player.x,
      eyeY,
      this.player.z,
      _rayDir.x,
      _rayDir.y,
      _rayDir.z,
      5.5,
      (x, y, z) => this.world.getBlock(x, y, z),
    );

    if (hit.hit && !this.inventoryOpen) {
      this.highlightMesh.visible = true;
      this.highlightMesh.position.set(hit.bx + 0.5, hit.by + 0.5, hit.bz + 0.5);
    } else {
      this.highlightMesh.visible = false;
    }

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.placeCooldown = Math.max(0, this.placeCooldown - dt);

    const minePressed = !this.inventoryOpen && (this.mouseLeftHeld || this.keysHeld.has('KeyF'));
    const placePressed = !this.inventoryOpen && (this.mouseRightHeld || this.keysHeld.has('KeyG'));

    if (minePressed) {
      this.handleMiningOrAttack(dt, hit, eyeY);
    } else {
      this.miningBlockKey = null;
      this.mineElapsed = 0;
      this.crackMesh.visible = false;
    }

    if (placePressed && this.placeCooldown <= 0) {
      this.placeCooldown = 0.22;
      this.handleRightClickAction(hit);
    }

    // Update dropped items & magnet pickup
    this.updateDrops(dt);

    // Spawn & update mobs
    this.updateMobs(dt);
  }

  private getCameraLookDir(out: THREE.Vector3): THREE.Vector3 {
    const cp = Math.cos(this.player.pitch);
    out.set(
      -Math.sin(this.player.yaw) * cp,
      Math.sin(this.player.pitch),
      -Math.cos(this.player.yaw) * cp,
    );
    return out.normalize();
  }

  private handleMiningOrAttack(dt: number, hit: VoxelHit, eyeY: number): void {
    // First check if a mob is within melee range along look ray
    if (this.attackCooldown <= 0) {
      this.getCameraLookDir(_rayDir);
      let bestMob: MobEntity | null = null;
      let bestDist = 3.6;

      for (const mob of this.mobs) {
        if (mob.dead) continue;
        const mx = mob.x - this.player.x;
        const my = mob.y + 0.9 - eyeY;
        const mz = mob.z - this.player.z;
        const proj = mx * _rayDir.x + my * _rayDir.y + mz * _rayDir.z;
        if (proj < 0.2 || proj > bestDist) continue;
        const perpSq = mx * mx + my * my + mz * mz - proj * proj;
        if (perpSq < 0.72) {
          bestDist = proj;
          bestMob = mob;
        }
      }

      if (bestMob) {
        this.attackCooldown = 0.35;
        this.swingTimer = 0.25;
        const held = this.slots[this.selectedSlot]?.itemId ?? null;
        const dmg = getAttackDamage(held);
        bestMob.hp -= dmg;
        bestMob.hitFlashTimer = 0.1;
        bestMob.fleeTimer = 3.5;
        const kbLen = Math.hypot(bestMob.x - this.player.x, bestMob.z - this.player.z) || 1;
        bestMob.vx = ((bestMob.x - this.player.x) / kbLen) * 6.5;
        bestMob.vz = ((bestMob.z - this.player.z) / kbLen) * 6.5;
        bestMob.vy = 4.2;
        this.hitstopTimer = 0.04;
        this.trauma = Math.min(1, this.trauma + 0.22);
        this.audio.playHitMob();
        this.spawnBurst(bestMob.x, bestMob.y + 0.9, bestMob.z, 0xd83b3b, 10);

        if (bestMob.hp <= 0) {
          bestMob.dead = true;
          this.mobsDefeated += 1;
          this.addXp(5);
        }
        return;
      }
    }

    // Otherwise mine targeted voxel
    if (!hit.hit) {
      this.miningBlockKey = null;
      this.mineElapsed = 0;
      this.crackMesh.visible = false;
      return;
    }

    const key = `${hit.bx},${hit.by},${hit.bz}`;
    if (key !== this.miningBlockKey) {
      this.miningBlockKey = key;
      this.mineElapsed = 0;
      this.mineTapTimer = 0;
    }

    const heldId = this.slots[this.selectedSlot]?.itemId ?? null;
    const duration = getMineDuration(hit.blockId, heldId, this.isCreative);
    if (!Number.isFinite(duration)) {
      this.crackMesh.visible = false;
      return;
    }

    this.mineElapsed += dt;
    this.swingTimer = Math.max(this.swingTimer, 0.16);
    this.mineTapTimer -= dt;
    const isStone =
      hit.blockId === BlockId.STONE ||
      hit.blockId === BlockId.COBBLESTONE ||
      hit.blockId === BlockId.COAL_ORE ||
      hit.blockId === BlockId.IRON_ORE ||
      hit.blockId === BlockId.GOLD_ORE ||
      hit.blockId === BlockId.DIAMOND_ORE;

    if (this.mineTapTimer <= 0) {
      this.mineTapTimer = 0.24;
      this.audio.playMineTap(isStone);
      const col = new THREE.Color(BLOCK_DEFS[hit.blockId]?.uiColor ?? '#888888').getHex();
      this.spawnBurst(hit.bx + 0.5, hit.by + 0.5, hit.bz + 0.5, col, 3);
    }

    const ratio = Math.min(1, this.mineElapsed / duration);
    const stage = Math.min(9, Math.floor(ratio * 10));
    this.crackMat.map = this.crackTextures[stage];
    this.crackMesh.position.set(hit.bx + 0.5, hit.by + 0.5, hit.bz + 0.5);
    this.crackMesh.visible = ratio > 0.05;

    if (this.mineElapsed >= duration) {
      const brokenId = hit.blockId;
      this.world.setBlock(hit.bx, hit.by, hit.bz, BlockId.AIR);
      this.blocksMined += 1;
      this.addXp(1);
      this.audio.playBlockBreak(isStone);
      this.trauma = Math.min(1, this.trauma + 0.14);
      const col = new THREE.Color(BLOCK_DEFS[brokenId]?.uiColor ?? '#888888').getHex();
      this.spawnBurst(hit.bx + 0.5, hit.by + 0.5, hit.bz + 0.5, col, 14);

      if (!this.isCreative) {
        const drop = getBlockDrop(brokenId, heldId);
        if (drop) {
          this.spawnDrop(drop.itemId, drop.count, hit.bx + 0.5, hit.by + 0.45, hit.bz + 0.5);
        }
      }

      this.miningBlockKey = null;
      this.mineElapsed = 0;
      this.crackMesh.visible = false;
      this.emitHud(true);
    }
  }

  private handleRightClickAction(hit: VoxelHit): void {
    // Interact with Crafting Table if looking directly at it
    if (hit.hit && hit.blockId === BlockId.CRAFTING_TABLE) {
      this.openInventory(true);
      return;
    }

    const slot = this.slots[this.selectedSlot];
    if (!slot) return;
    const item = ITEM_DEFS[slot.itemId];
    if (!item) return;

    // Eat food if held
    if (item.hungerRestore && !this.isCreative && (this.hunger < this.maxHunger || this.health < this.maxHealth)) {
      this.hunger = Math.min(this.maxHunger, this.hunger + item.hungerRestore);
      this.health = Math.min(this.maxHealth, this.health + (item.healthRestore ?? 0));
      consumeSlotOne(this.slots, this.selectedSlot);
      this.audio.playEat();
      this.swingTimer = 0.2;
      this.syncHeldVisual();
      this.emitHud(true);
      return;
    }

    // Place block adjacent to hit face
    if (!hit.hit || item.placeBlockId === undefined) return;
    const px = hit.bx + hit.nx;
    const py = hit.by + hit.ny;
    const pz = hit.bz + hit.nz;
    if (py <= 0 || py >= 63) return;

    // Do not trap player inside solid placed block
    if (
      isBlockSolid(item.placeBlockId) &&
      blockOverlapsPlayer(px, py, pz, this.player.x, this.player.y, this.player.z)
    ) {
      return;
    }

    if (this.world.setBlock(px, py, pz, item.placeBlockId)) {
      this.blocksPlaced += 1;
      this.swingTimer = 0.18;
      this.audio.playBlockPlace();
      if (!this.isCreative) {
        consumeSlotOne(this.slots, this.selectedSlot);
        this.syncHeldVisual();
      }
      this.emitHud(true);
    }
  }

  private spawnDrop(itemId: number, count: number, x: number, y: number, z: number): void {
    const col = ITEM_DEFS[itemId]?.uiColor ?? '#cccccc';
    const mesh = new THREE.Mesh(
      this.dropGeo,
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 }),
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.drops.push({ mesh, itemId, count, x, y, z, vy: 3.2, age: 0 });
  }

  private updateDrops(dt: number): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      d.vy = Math.max(-12, d.vy - 18 * dt);
      const nextY = d.y + d.vy * dt;
      if (isBlockSolid(this.world.getBlock(Math.floor(d.x), Math.floor(nextY - 0.14), Math.floor(d.z)))) {
        d.y = Math.floor(nextY - 0.14) + 1.16;
        d.vy = 0;
      } else {
        d.y = nextY;
      }

      const dx = this.player.x - d.x;
      const dy = this.player.y + 0.9 - d.y;
      const dz = this.player.z - d.z;
      const dist = Math.hypot(dx, dy, dz);

      if (dist < 2.6 && d.age > 0.25) {
        d.x += (dx / (dist || 1)) * 9 * dt;
        d.y += (dy / (dist || 1)) * 9 * dt;
        d.z += (dz / (dist || 1)) * 9 * dt;
      }

      d.mesh.position.set(d.x, d.y + Math.sin(d.age * 4) * 0.08, d.z);
      d.mesh.rotation.y += dt * 2.4;

      if (dist < 0.9 && d.age > 0.2) {
        const added = addItemToInventory(this.slots, d.itemId, d.count);
        if (added > 0) {
          this.audio.playPickup();
          this.syncHeldVisual();
          this.emitHud(true);
        }
        this.scene.remove(d.mesh);
        (d.mesh.material as THREE.Material).dispose();
        this.drops.splice(i, 1);
      } else if (d.age > 120) {
        this.scene.remove(d.mesh);
        (d.mesh.material as THREE.Material).dispose();
        this.drops.splice(i, 1);
      }
    }
  }

  private updateMobs(dt: number): void {
    const isNight = this.isNightTime();
    this.mobSpawnTimer -= dt;
    if (this.mobSpawnTimer <= 0 && this.mobs.length < 12) {
      this.mobSpawnTimer = isNight ? 4.5 : 8.5;
      const angle = Math.random() * Math.PI * 2;
      const dist = 14 + Math.random() * 14;
      const sx = Math.floor(this.player.x + Math.cos(angle) * dist);
      const sz = Math.floor(this.player.z + Math.sin(angle) * dist);
      const sy = this.world.findSurfaceSolidY(sx, sz) + 1;
      const ground = this.world.getBlock(sx, sy - 1, sz);
      if (ground !== BlockId.WATER && sy > 16) {
        const kind: MobKind = isNight
          ? Math.random() < 0.45
            ? 'zombie'
            : Math.random() < 0.55
              ? 'skeleton'
              : 'creeper'
          : Math.random() < 0.5
            ? 'sheep'
            : 'pig';
        const mob = createMob(kind, sx + 0.5, sy, sz + 0.5);
        this.scene.add(mob.group);
        this.mobs.push(mob);
      }
    }

    stepMobs(
      dt,
      this.mobs,
      this.arrows,
      this.player.x,
      this.player.y,
      this.player.z,
      this.isCreative,
      isNight,
      (x, y, z) => this.world.getBlock(x, y, z),
      this.scene,
      {
        onPlayerHurt: (dmg, kbX, kbZ) => this.damagePlayer(dmg, kbX, kbZ),
        onCreeperExplode: (ex, ey, ez) => this.handleCreeperExplosion(ex, ey, ez),
        onMobRemoved: (mob) => {
          this.spawnDrop(mob.dropItem, mob.dropCount, mob.x, mob.y + 0.4, mob.z);
        },
      },
    );
  }

  private handleCreeperExplosion(ex: number, ey: number, ez: number): void {
    this.audio.playExplosion();
    this.trauma = 1.0;
    this.hitstopTimer = 0.06;
    this.spawnBurst(ex, ey, ez, 0xffe49c, 28);

    // Carve voxel crater (radius 2.4)
    const r = 2;
    const bx0 = Math.floor(ex);
    const by0 = Math.floor(ey);
    const bz0 = Math.floor(ez);
    for (let dy = -r; dy <= r; dy++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy + dz * dz <= 5) {
            const b = this.world.getBlock(bx0 + dx, by0 + dy, bz0 + dz);
            if (b !== BlockId.BEDROCK && b !== BlockId.AIR && b !== BlockId.WATER) {
              this.world.setBlock(bx0 + dx, by0 + dy, bz0 + dz, BlockId.AIR);
            }
          }
        }
      }
    }

    const dist = Math.hypot(this.player.x - ex, this.player.y - ey, this.player.z - ez);
    if (!this.isCreative && dist < 5.2) {
      const dmg = Math.max(2, Math.round((1 - dist / 5.5) * 12));
      const len = Math.hypot(this.player.x - ex, this.player.z - ez) || 1;
      this.damagePlayer(dmg, ((this.player.x - ex) / len) * 9, ((this.player.z - ez) / len) * 9);
    }
  }

  private damagePlayer(dmg: number, kbX: number, kbZ: number): void {
    if (this.isCreative || this.gameState !== 'playing') return;
    this.health = Math.max(0, this.health - dmg);
    this.hurtFlash = 1.0;
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.hitstopTimer = 0.045;
    this.player.vx += kbX;
    this.player.vz += kbZ;
    this.player.vy = Math.max(this.player.vy, 3.8);
    this.audio.playHurt();

    if (this.health <= 0) {
      this.setGameState('gameover');
    }
    this.emitHud(true);
  }

  private addXp(amount: number): void {
    this.xp += amount;
    if (this.xp >= 15) {
      this.xp -= 15;
      this.level += 1;
    }
  }

  private spawnBurst(x: number, y: number, z: number, hexColor: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.45;
      p.y = y + (Math.random() - 0.5) * 0.45;
      p.z = z + (Math.random() - 0.5) * 0.45;
      p.vx = (Math.random() - 0.5) * 4.5;
      p.vy = 1.5 + Math.random() * 3.8;
      p.vz = (Math.random() - 0.5) * 4.5;
      p.maxLife = 0.35 + Math.random() * 0.28;
      p.life = p.maxLife;
      p.scale = 0.7 + Math.random() * 0.6;
      p.color.setHex(hexColor);
      this.particleMesh.setColorAt(this.particleCursor === 0 ? MAX_PARTICLES - 1 : this.particleCursor - 1, p.color);
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (p.life / p.maxLife);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updatePlayerCamera(dt: number): void {
    const shake = this.trauma * this.trauma * 0.04;
    const shakeX = (Math.random() - 0.5) * shake;
    const shakeY = (Math.random() - 0.5) * shake;

    const crouchDrop = this.keysHeld.has('KeyC') || this.keysHeld.has('ControlLeft') ? -0.18 : 0;
    const speed = Math.hypot(this.player.vx, this.player.vz);
    const bobAmp = this.player.onGround ? Math.min(0.055, speed * 0.011) : 0;
    const bobY = Math.sin(this.player.walkDistance * 2.2) * bobAmp;
    const bobX = Math.cos(this.player.walkDistance * 1.1) * bobAmp * 0.6;

    this.camera.position.set(
      this.player.x + bobX,
      this.player.y + PLAYER_EYE_HEIGHT + crouchDrop + bobY,
      this.player.z,
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.player.yaw + shakeX;
    this.camera.rotation.x = this.player.pitch + shakeY;
    this.camera.rotation.z = shakeX * 0.8;

    // Sprint FOV kick with exponential damping
    const sprinting =
      (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight')) &&
      this.keysHeld.has('KeyW') &&
      speed > 4.6;
    const targetFov = sprinting ? 79 : 72;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }

    // First-person hand swing & walk bob
    if (this.swingTimer > 0) this.swingTimer = Math.max(0, this.swingTimer - dt);
    const swingAngle = this.swingTimer > 0 ? Math.sin((this.swingTimer / 0.25) * Math.PI) * 0.75 : 0;
    this.handGroup.position.set(bobX * 0.45, bobY * 0.5 - swingAngle * 0.08, -swingAngle * 0.14);
    this.handGroup.rotation.set(-swingAngle * 0.85, swingAngle * 0.25, 0);
  }

  private syncHeldVisual(): void {
    const slot = this.slots[this.selectedSlot];
    if (!slot) {
      this.handMesh.visible = true;
      this.heldBlockMesh.visible = false;
      return;
    }

    const blockDef = BLOCK_DEFS[slot.itemId];
    const mat = this.heldBlockMesh.material as THREE.MeshStandardMaterial;

    if (blockDef && !blockDef.isTorch) {
      this.handMesh.visible = false;
      this.heldBlockMesh.visible = true;
      this.heldBlockMesh.scale.set(1, 1, 1);
      mat.map = this.opaqueMat.map;
      mat.color.setHex(0xffffff);
      mat.needsUpdate = true;

      // Update UV coordinates of BoxGeometry faces to match blockDef tiles (0:px,1:nx,2:py,3:ny,4:pz,5:nz)
      const uvAttr = this.heldBlockMesh.geometry.attributes.uv as THREE.BufferAttribute;
      const faceTiles = [
        blockDef.tiles.side,
        blockDef.tiles.side,
        blockDef.tiles.top,
        blockDef.tiles.bottom,
        blockDef.tiles.front ?? blockDef.tiles.side,
        blockDef.tiles.side,
      ];
      for (let f = 0; f < 6; f++) {
        const tile = faceTiles[f];
        const tx = tile % ATLAS_GRID;
        const ty = Math.floor(tile / ATLAS_GRID);
        const pad = 0.002;
        const u0 = tx / ATLAS_GRID + pad;
        const u1 = (tx + 1) / ATLAS_GRID - pad;
        const v1 = 1 - ty / ATLAS_GRID - pad;
        const v0 = 1 - (ty + 1) / ATLAS_GRID + pad;
        const base = f * 4;
        uvAttr.setXY(base + 0, u0, v1);
        uvAttr.setXY(base + 1, u1, v1);
        uvAttr.setXY(base + 2, u0, v0);
        uvAttr.setXY(base + 3, u1, v0);
      }
      uvAttr.needsUpdate = true;
    } else {
      // Tools / food / torch shown as sleek flat held item card
      this.handMesh.visible = true;
      this.heldBlockMesh.visible = true;
      this.heldBlockMesh.scale.set(0.85, 0.85, 0.14);
      const url = getItemIconDataUrl(slot.itemId, this.atlasCanvas);
      const img = new Image();
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.needsUpdate = true;
        mat.map = tex;
        mat.transparent = true;
        mat.alphaTest = 0.3;
        mat.color.setHex(0xffffff);
        mat.needsUpdate = true;
      };
      img.src = url;
    }
  }

  private isNightTime(): boolean {
    const sunY = Math.sin(this.timeOfDay * Math.PI * 2);
    return sunY < -0.05;
  }

  private getTimeLabel(): string {
    const sunY = Math.sin(this.timeOfDay * Math.PI * 2);
    if (sunY > 0.45) return 'Midday';
    if (sunY > 0.05) return this.timeOfDay < 0.3 ? 'Morning' : 'Afternoon';
    if (sunY > -0.15) return this.timeOfDay < 0.5 ? 'Sunrise' : 'Dusk';
    return 'Night';
  }

  private emitHud(force: boolean): void {
    if (!force && this.gameState === 'title') return;
    let targetName: string | null = null;
    let targetHint: string | null = null;
    let mineProgress = 0;

    if (this.gameState === 'playing' && !this.inventoryOpen) {
      this.getCameraLookDir(_rayDir);
      const hit = raycastVoxels(
        this.player.x,
        this.player.y + PLAYER_EYE_HEIGHT,
        this.player.z,
        _rayDir.x,
        _rayDir.y,
        _rayDir.z,
        5.5,
        (x, y, z) => this.world.getBlock(x, y, z),
      );
      if (hit.hit) {
        const def = BLOCK_DEFS[hit.blockId];
        targetName = def?.name ?? null;
        if (hit.blockId === BlockId.CRAFTING_TABLE) {
          targetHint = 'Right-Click / G · Open 3x3 Crafting';
        }
        const heldId = this.slots[this.selectedSlot]?.itemId ?? null;
        const dur = getMineDuration(hit.blockId, heldId, this.isCreative);
        if (Number.isFinite(dur) && dur > 0) {
          mineProgress = Math.min(1, this.mineElapsed / dur);
        }
      }
    }

    this.onHudUpdate({
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      hunger: Math.round(this.hunger),
      maxHunger: this.maxHunger,
      xp: this.xp,
      level: this.level,
      selectedSlot: this.selectedSlot,
      slots: this.slots.map((s) => (s ? { ...s } : null)),
      isCreative: this.isCreative,
      muted: this.audio.muted,
      dayCount: this.dayCount,
      timeOfDayLabel: this.getTimeLabel(),
      isNight: this.isNightTime(),
      coords: {
        x: Math.floor(this.player.x),
        y: Math.floor(this.player.y),
        z: Math.floor(this.player.z),
      },
      targetBlockName: targetName,
      targetHint,
      mineProgress,
      hurtFlash: this.hurtFlash,
      pointerLocked: this.pointerLocked,
      blocksMined: this.blocksMined,
      blocksPlaced: this.blocksPlaced,
      mobsDefeated: this.mobsDefeated,
      inventoryOpen: this.inventoryOpen,
      usingCraftingTable: this.usingCraftingTable,
    });
  }

  // Public API for React UI
  public startGame(creative?: boolean): void {
    if (creative !== undefined) {
      this.isCreative = creative;
      this.slots = createStarterInventory(creative);
      this.syncHeldVisual();
    }
    this.inventoryOpen = false;
    this.usingCraftingTable = false;
    this.clearInputs();
    this.setGameState('playing');
    this.emitHud(true);
  }

  public restartWorld(newSeed = false): void {
    this.initWorldState(newSeed);
    this.inventoryOpen = false;
    this.usingCraftingTable = false;
    this.clearInputs();
    this.setGameState('playing');
    this.emitHud(true);
  }

  public setMode(creative: boolean): void {
    this.isCreative = creative;
    this.slots = createStarterInventory(creative);
    this.health = this.maxHealth;
    this.hunger = this.maxHunger;
    this.syncHeldVisual();
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.muted = !this.audio.muted;
    this.emitHud(true);
  }

  public toggleTimePhase(): void {
    this.timeOfDay = this.isNightTime() ? 0.25 : 0.72;
    this.emitHud(true);
  }

  public selectHotbarSlot(index: number): void {
    if (index < 0 || index >= HOTBAR_SIZE) return;
    this.selectedSlot = index;
    this.syncHeldVisual();
    this.emitHud(true);
  }

  public openInventory(table = false): void {
    if (this.gameState !== 'playing') return;
    this.inventoryOpen = true;
    this.usingCraftingTable = table;
    this.clearInputs();
    document.exitPointerLock?.();
    this.emitHud(true);
  }

  public closeInventory(): void {
    this.inventoryOpen = false;
    this.usingCraftingTable = false;
    this.emitHud(true);
  }

  public getSlotsRef(): (InventorySlot | null)[] {
    return this.slots;
  }

  public notifyInventoryMutated(): void {
    this.audio.playCraft();
    this.syncHeldVisual();
    this.emitHud(true);
  }

  public setGameState(next: GameModeState): void {
    this.gameState = next;
    document.body.dataset.state = next;
    if (next !== 'playing') {
      this.inventoryOpen = false;
      this.clearInputs();
      document.exitPointerLock?.();
    }
    this.onStateChange(next);
    this.emitHud(true);
  }

  public requestLock(): void {
    if (this.gameState !== 'playing' || this.inventoryOpen) return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Headless browsers may reject PointerLock; drag/arrow fallback remains active
    }
  }

  private clearInputs(): void {
    this.keysHeld.clear();
    this.mouseLeftHeld = false;
    this.mouseRightHeld = false;
    this.draggingLook = false;
    this.jumpJustPressed = false;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.gameState === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.inventoryOpen) {
        this.closeInventory();
      } else if (this.gameState === 'playing') {
        this.setGameState('paused');
      } else if (this.gameState === 'paused') {
        this.setGameState('playing');
      }
      return;
    }

    if (this.gameState !== 'playing') return;

    if (e.code === 'KeyE') {
      e.preventDefault();
      if (this.inventoryOpen) this.closeInventory();
      else this.openInventory(false);
      return;
    }

    if (e.code === 'KeyT' && !this.inventoryOpen) {
      this.toggleTimePhase();
      return;
    }

    if (e.code.startsWith('Digit') && !this.inventoryOpen) {
      const idx = Number(e.code.slice(5)) - 1;
      if (idx >= 0 && idx < HOTBAR_SIZE) this.selectHotbarSlot(idx);
    }

    if (!this.keysHeld.has(e.code) && e.code === 'Space') {
      this.jumpJustPressed = true;
    }
    this.keysHeld.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.gameState !== 'playing' || this.inventoryOpen) return;
    if (e.target !== this.renderer.domElement) return;
    if (e.button === 0) {
      this.mouseLeftHeld = true;
      this.draggingLook = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      if (!this.pointerLocked) {
        this.requestLock();
      }
    } else if (e.button === 2) {
      this.mouseRightHeld = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseLeftHeld = false;
      this.draggingLook = false;
    } else if (e.button === 2) {
      this.mouseRightHeld = false;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.gameState !== 'playing' || this.inventoryOpen) return;
    const sens = 0.0023;
    if (this.pointerLocked) {
      this.player.yaw -= e.movementX * sens;
      this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - e.movementY * sens, -1.52, 1.52);
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.player.yaw -= dx * sens * 1.4;
      this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - dy * sens * 1.4, -1.52, 1.52);
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.gameState !== 'playing' || this.inventoryOpen) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    this.selectHotbarSlot((this.selectedSlot + dir + HOTBAR_SIZE) % HOTBAR_SIZE);
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud(true);
  };

  private onBlur = () => {
    this.clearInputs();
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextMenu = (e: MouseEvent) => {
    if (e.target === this.renderer.domElement) e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    for (const cm of this.chunkMeshes.values()) {
      cm.opaque?.geometry.dispose();
      cm.cutout?.geometry.dispose();
      cm.water?.geometry.dispose();
    }
    for (const m of this.mobs) disposeMob(m);
    for (const t of this.crackTextures) t.dispose();

    this.opaqueMat.dispose();
    this.cutoutMat.dispose();
    this.waterMat.dispose();
    this.crackMat.dispose();
    this.dropGeo.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
