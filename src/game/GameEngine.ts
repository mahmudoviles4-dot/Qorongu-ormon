import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GlbAssetBank, type GlbAssetKey, getWeaponGlbSpec } from './glbLoader';
import {
  AnimalState,
  BiomeType,
  BuildingType,
  CharacterAppearance,
  DEFAULT_APPEARANCE,
  DroppedItem,
  EnemyState,
  GameSettings,
  PlayerActionAnim,
  RemotePlayerState,
  Vec3,
  WeatherType,
  WorldBuilding,
  WorldResourceNode,
  WorldStateSnapshot,
} from '../shared/types';
import { BUILDINGS, ITEMS } from '../shared/items';
import {
  FROZEN_LAKE_CENTER,
  TROPICAL_LAKE_CENTER,
  WATER_LEVEL,
  WORLD_RADIUS,
  getAmbientTemperature,
  getBiomeAt,
  getSnowFactor,
  getWaterHeightAt,
  groundHeightAt,
  mulberry32,
} from '../shared/worldMath';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  MaterialBank,
  buildAnimalMesh,
  buildBuildingMesh,
  buildCaveArchway,
  buildCrashSite,
  buildEnemyMesh,
  buildHeldWeaponMesh,
  buildHut,
  buildPlayerRig,
  buildResearchFacility,
  buildResourceMesh,
  buildShipwreck,
  createMaterialBank,
} from './models';
import { GameAudio } from './audio';

export interface InteractionPrompt {
  id: string;
  label: string;
  sublabel?: string;
  kind: 'resource' | 'building' | 'drop' | 'animal' | 'enemy' | 'player' | 'water';
  distance: number;
  data?: any;
}

export interface PlayerHudMarker {
  id: string;
  nickname: string;
  screenX: number;
  screenY: number;
  distance: number;
  downed: boolean;
  health: number;
}

export interface GameEngineCallbacks {
  onBiomeChange?: (biome: BiomeType, ambientTemp: number) => void;
  onPromptChange?: (prompt: InteractionPrompt | null) => void;
  onFps?: (fps: number) => void;
  onMarkersUpdate?: (markers: PlayerHudMarker[]) => void;
  onLocalMove?: (pos: Vec3, yaw: number, pitch: number, anim: PlayerActionAnim) => void;
  onAttackHit?: (target: { kind: 'resource' | 'animal' | 'enemy' | 'player'; id: string }) => void;
  onInteract?: (prompt: InteractionPrompt) => void;
  onBuildConfirm?: (type: BuildingType, pos: Vec3, rotY: number) => void;
  onFlashlightToggle?: (on: boolean) => void;
  onFootstep?: (dt: number) => void;
  onFallDamage?: (amount: number) => void;
  onIntroStateChange?: (active: boolean, eyelid: number) => void;
  onPositionTick?: (pos: Vec3, yaw: number, speed: number, isRunning: boolean, isSwimming: boolean, isCrouching: boolean) => void;
}

const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private materials: MaterialBank;
  public audio = new GameAudio();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;
  private flashlight: THREE.SpotLight;
  private flashlightTarget = new THREE.Object3D();
  private fog: THREE.FogExp2;
  private skyDome!: THREE.Mesh;
  private skyUniforms!: {
    uSunDir: { value: THREE.Vector3 };
    uDayAmt: { value: number };
    uDuskAmt: { value: number };
    uStormAmt: { value: number };
    uTime: { value: number };
  };
  private terrainMat!: THREE.MeshStandardMaterial;
  private waterMesh!: THREE.Mesh;
  private lakeMesh!: THREE.Mesh;
  private waterfallMesh!: THREE.Mesh;
  private rainPoints!: THREE.Points;
  private snowPoints!: THREE.Points;
  private fireflyPoints!: THREE.Points;
  private cloudsGroup = new THREE.Group();
  private smokePoints?: THREE.Points;
  private smokeData: { ox: number; oz: number; life: number; speed: number; drift: number }[] = [];
  private wetness = 0;
  private wildlifeCallTimer = 14;
  private heartbeatTimer = 0;
  private grassWindUniform = { value: 0 };

  private glb!: GlbAssetBank;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private crashWreckAnchor: THREE.Group | null = null;
  private campTentAnchor: THREE.Group | null = null;
  private fernCarpetBuilt = false;
  private rockCarpetBuilt = false;
  private tpSoldierMixer: THREE.AnimationMixer | null = null;
  private tpSoldierActions: Record<string, THREE.AnimationAction> = {};
  private tpSoldierAnim = 'idle';

  private resourceMeshes = new Map<string, THREE.Group>();
  private buildingMeshes = new Map<string, THREE.Group>();
  private dropMeshes = new Map<string, THREE.Group>();
  private dropPhysics = new Map<string, { vy: number; vx: number; vz: number; settled: boolean }>();
  private animalMeshes = new Map<string, { group: THREE.Group; target: THREE.Vector3; yaw: number; state: string; species: string; kb: THREE.Vector3; hitFlash: number }>();
  private enemyMeshes = new Map<string, { group: THREE.Group; target: THREE.Vector3; yaw: number; state: string; species: string; kb: THREE.Vector3; hitFlash: number }>();
  private remotePlayers = new Map<string, { group: THREE.Group; state: RemotePlayerState; targetPos: THREE.Vector3; heldMesh?: THREE.Group; heldId?: string; flash?: THREE.SpotLight; mixer?: THREE.AnimationMixer; actions?: Record<string, THREE.AnimationAction>; activeAnim?: string }>();

  // The Forest-style physics FX pools
  private fallingTrees: { obj: THREE.Object3D; axis: THREE.Vector3; baseQuat: THREE.Quaternion; angle: number; angVel: number; bounced: boolean; life: number; kind: string; basePos: THREE.Vector3; fallDir: THREE.Vector3 }[] = [];
  private rollingLogs: { mesh: THREE.Mesh; vel: THREE.Vector3; radius: number; life: number }[] = [];
  private chopShakes = new Map<string, { amp: number; time: number; dirX: number; dirZ: number }>();
  private particles: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; maxLife: number; gravity: number; bounce: number }[] = [];
  private particleMats = new Map<number, THREE.MeshBasicMaterial>();
  private sharedParticleGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  private sharedLogGeo = new THREE.CylinderGeometry(0.22, 0.25, 2.35, 9);
  private landmarkColliders: { x: number; z: number; r: number }[] = [
    { x: 1.8, z: 120.4, r: 2.3 },
    { x: -0.5, z: 122.0, r: 2.2 },
    { x: -6.8, z: 119.5, r: 2.3 },
    { x: -128, z: 162, r: 4.5 },
    { x: -70, z: 66, r: 2.8 },
    { x: -58, z: 72, r: 2.8 },
    { x: -66, z: 78, r: 2.8 },
    { x: 108, z: -8, r: 7.4 },
    { x: 52, z: -98, r: 2.8 },
    { x: 62, z: -108, r: 2.8 },
  ];

  // Player physics state
  private playerPos = new THREE.Vector3(0, groundHeightAt(0, 122), 122);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI;
  private playerPitch = -0.05;
  private onGround = true;
  private coyoteTimer = 0;
  private peakFallVel = 0;
  private currentEyeH = 1.68;
  private landingDip = 0;
  private shakeAmp = 0;
  private shakeTime = 0;
  private hitstopTimer = 0;
  private emberTimer = 0;
  private windTime = 0;
  private isCrouching = false;
  private isRunning = false;
  private isSwimming = false;
  private wasSwimming = false;
  private isDowned = false;
  private flashlightOn = false;
  private cameraMode: 'first' | 'third' = 'first';
  private heldItemId = 'fists';
  private bobTimer = 0;
  private swingTimer = 0;
  private equipTimer = 0;
  private stepTimer = 0;
  private lastNetSend = 0;
  private lastMarkerSend = 0;
  private introActive = false;
  private introTime = 0;
  private introPlayed = false;
  private lastEyelidSent = -1;

  // Local player visual rigs (1st person arms/legs + 3rd person avatar)
  private fpRig = new THREE.Group();
  private fpRightArm = new THREE.Group();
  private fpLeftArm = new THREE.Group();
  private fpWeaponMount = new THREE.Group();
  private fpLegs = new THREE.Group();
  private tpAvatar: THREE.Group;

  // Build preview
  private buildModeType: BuildingType | null = null;
  private buildRotation = 0;
  private buildGhost: THREE.Group | null = null;
  private buildGhostValid = false;
  private buildGhostPos = new THREE.Vector3();

  // Environment state
  private mode: 'menu' | 'playing' = 'menu';
  private timeOfDay = 8.4;
  private weather: WeatherType = 'clear';
  private weatherIntensity = 0;
  private lightningCooldown = 9;
  private currentBiome: BiomeType = 'beach';
  private appearance: CharacterAppearance = { ...DEFAULT_APPEARANCE };
  private currentPrompt: InteractionPrompt | null = null;
  private latestSnapshot: WorldStateSnapshot | null = null;
  private selfSocketId = '';

  // Input state
  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private touchRun = false;
  private pointerLocked = false;
  private lookSensitivity = 1.0;
  private invertY = false;

  // Loop
  private frameId = 0;
  private disposed = false;
  private lastFrameTime = performance.now();
  private fpsAccum = 0;
  private fpsFrames = 0;
  private callbacks: GameEngineCallbacks;

  constructor(container: HTMLElement, callbacks: GameEngineCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.className = 'game-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#6f96ab');
    this.fog = new THREE.FogExp2('#88a8b8', 0.0052);
    this.scene.fog = this.fog;

    // Studio procedural PMREM environment for realistic metallic/water PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.materials = createMaterialBank(this.textures);

    this.camera = new THREE.PerspectiveCamera(
      72,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.12,
      1450,
    );
    this.scene.add(this.camera);

    // 3-point warm/cool outdoor rig
    this.hemiLight = new THREE.HemisphereLight(0xaad0ee, 0x3b4832, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe9c2, 2.35);
    this.sunLight.position.set(85, 110, 65);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowSize = this.isSoftwareGl ? 1024 : 2048;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    const d = 64;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight, this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0x7aa8cf, 0.52);
    this.fillLight.position.set(-70, 50, -90);
    this.scene.add(this.fillLight);

    // Subtle warm sunlit rim backlight for crisp realistic silhouettes
    const rimLight = new THREE.DirectionalLight(0xffdfb0, 0.36);
    rimLight.position.set(25, 38, -110);
    this.scene.add(rimLight);

    // Tactical Flashlight attached to camera
    this.flashlight = new THREE.SpotLight(0xfff1d6, 0, 48, Math.PI * 0.21, 0.48, 1.25);
    this.flashlight.castShadow = false;
    this.camera.add(this.flashlight);
    this.flashlight.position.set(0.18, -0.14, -0.1);
    this.camera.add(this.flashlightTarget);
    this.flashlightTarget.position.set(0, -0.05, -14);
    this.flashlight.target = this.flashlightTarget;

    // Build atmospheric sky dome, terrain, water, vegetation, POIs, weather & fireflies
    this.buildSkyDome();
    this.buildTerrain();
    this.buildWaterAndIce();
    this.buildGrassInstances();
    this.buildLandmarks();
    this.buildWeatherParticles();
    this.buildCloudsAndSmoke();
    this.buildFireflies();

    // Build first-person hands/arms/legs and 3rd-person avatar
    this.tpAvatar = buildPlayerRig(this.appearance, this.materials);
    this.tpAvatar.visible = false;
    this.scene.add(this.tpAvatar);
    this.buildFirstPersonRig();
    this.buildShowcaseProps();

    // Subtle GPU cinematic post-processing (ACES + gentle golden sunlight bloom)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(container.clientWidth || window.innerWidth, Math.max(1, container.clientHeight || window.innerHeight)),
        0.22,
        0.48,
        0.92,
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }

    // Progressive download & hot-swap of real internet-sourced CC0 GLB 3D models
    this.glb = new GlbAssetBank(maxAniso, !this.isSoftwareGl);
    void this.glb.preloadAll((key) => {
      if (!this.disposed) this.onGlbLoaded(key);
    });

    this.bindEvents();
    this.startLoop();
  }

  private buildTerrain() {
    const size = 1280;
    const segs = 208;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeightAt(x, z));
    }
    geo.computeVertexNormals();

    const norm = geo.attributes.normal;
    const colors = new Float32Array(pos.count * 3);
    const wetSand = new THREE.Color('#a48d66');
    const beachSand = new THREE.Color('#dcc89e');
    const lushGrass = new THREE.Color('#347425');
    const sunlitMeadow = new THREE.Color('#5b9a2f');
    const highlandGrass = new THREE.Color('#4c7d34');
    const mossPatch = new THREE.Color('#2d5f22');
    const cliffRock = new THREE.Color('#6b685f');
    const snowCol = new THREE.Color('#e8f0f4');
    const frozenCol = new THREE.Color('#b4d7e6');

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ny = norm.getY(i);
      const steepness = Math.max(0, Math.min(1, (1 - ny) * 3.4));
      const snow = getSnowFactor(x, z);
      const dFrozen = Math.hypot(x - FROZEN_LAKE_CENTER.x, z - FROZEN_LAKE_CENTER.z);

      if (y < WATER_LEVEL + 0.45) {
        _color.copy(wetSand);
      } else if (dFrozen < FROZEN_LAKE_CENTER.radius + 4.5) {
        _color.copy(frozenCol);
      } else if (y < 2.9 && snow < 0.25) {
        const blend = Math.max(0, Math.min(1, (y - (WATER_LEVEL + 0.45)) / 2.2));
        _color.copy(wetSand).lerp(beachSand, blend);
      } else {
        const elev = Math.max(0, Math.min(1, (y - 16) / 26));
        const meadowMix = 0.5 + 0.5 * Math.sin(x * 0.045) * Math.cos(z * 0.045);
        _color.copy(lushGrass).lerp(sunlitMeadow, meadowMix * 0.65).lerp(highlandGrass, elev);
        // Subtle mossy damp hollows & organic patch variation
        const mossWave = Math.sin(x * 0.095 + 1.1) * Math.cos(z * 0.088);
        if (mossWave > 0.28) _color.lerp(mossPatch, (mossWave - 0.28) * 0.55);
        // Blend soft sandy edge right at shoreline transition
        if (y < 4.2 && snow < 0.2) {
          _color.lerp(beachSand, Math.max(0, (4.2 - y) / 1.5) * 0.55);
        }
        // Exposed rocky cliffs on steep slopes & high peaks
        const rockMix = Math.max(steepness * 0.92, Math.max(0, (y - 28) / 20) * 0.65);
        _color.lerp(cliffRock, Math.min(1, rockMix));
        // Smooth snow coverage favoring flatter surfaces & high elevations
        const snowCoverage = Math.min(1, snow * (0.85 + elev * 0.25) * (1 - steepness * 0.35));
        _color.lerp(snowCol, snowCoverage);
      }

      colors[i * 3] = _color.r;
      colors[i * 3 + 1] = _color.g;
      colors[i * 3 + 2] = _color.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.terrainMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrainDetailAlbedo,
      vertexColors: true,
      bumpMap: this.textures.terrainBump,
      bumpScale: 0.44,
      roughnessMap: this.textures.terrainRough,
      roughness: 0.88,
      metalness: 0.02,
    });

    const terrain = new THREE.Mesh(geo, this.terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);
  }

  private buildWaterAndIce() {
    // Ocean extending smoothly into horizon fog
    const oceanGeo = new THREE.PlaneGeometry(2800, 2800, 28, 28);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshPhysicalMaterial({
      color: 0x11586d,
      roughness: 0.14,
      metalness: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      bumpMap: this.textures.waterNormal,
      bumpScale: 0.24,
      transparent: true,
      opacity: 0.9,
    });
    this.waterMesh = new THREE.Mesh(oceanGeo, oceanMat);
    this.waterMesh.position.y = WATER_LEVEL;
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // Tropical Emerald Lake
    const lakeGeo = new THREE.CircleGeometry(TROPICAL_LAKE_CENTER.radius + 1, 32);
    lakeGeo.rotateX(-Math.PI / 2);
    const lakeMat = new THREE.MeshPhysicalMaterial({
      color: 0x18858b,
      roughness: 0.1,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      bumpMap: this.textures.waterNormal,
      bumpScale: 0.16,
      transparent: true,
      opacity: 0.88,
    });
    this.lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
    this.lakeMesh.position.set(TROPICAL_LAKE_CENTER.x, TROPICAL_LAKE_CENTER.level, TROPICAL_LAKE_CENTER.z);
    this.scene.add(this.lakeMesh);

    // Cascading Waterfall pouring into Emerald Lake with scrolling foam streaks
    const wfGeo = new THREE.PlaneGeometry(6.5, 13.5, 1, 8);
    const wfMat = new THREE.MeshStandardMaterial({
      map: this.textures.waterfallAlbedo,
      color: 0xdff8ff,
      emissive: 0x3b8ea5,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    });
    this.waterfallMesh = new THREE.Mesh(wfGeo, wfMat);
    this.waterfallMesh.position.set(TROPICAL_LAKE_CENTER.x - 1, TROPICAL_LAKE_CENTER.level + 6.2, TROPICAL_LAKE_CENTER.z - TROPICAL_LAKE_CENTER.radius + 3);
    this.waterfallMesh.rotation.x = -0.22;
    this.scene.add(this.waterfallMesh);

    // Frozen Alpine Lake sheet (walkable solid ice)
    const iceGeo = new THREE.CircleGeometry(FROZEN_LAKE_CENTER.radius + 2, 32);
    iceGeo.rotateX(-Math.PI / 2);
    const iceMat = new THREE.MeshStandardMaterial({
      map: this.textures.iceAlbedo,
      roughness: 0.16,
      metalness: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const ice = new THREE.Mesh(iceGeo, iceMat);
    ice.position.set(FROZEN_LAKE_CENTER.x, FROZEN_LAKE_CENTER.level + 0.06, FROZEN_LAKE_CENTER.z);
    ice.receiveShadow = true;
    this.scene.add(ice);
  }

  private buildSkyDome() {
    this.skyUniforms = {
      uSunDir: { value: new THREE.Vector3(0.4, 0.55, 0.35).normalize() },
      uDayAmt: { value: 1.0 },
      uDuskAmt: { value: 0.0 },
      uStormAmt: { value: 0.0 },
      uTime: { value: 0.0 },
    };
    const skyGeo = new THREE.SphereGeometry(1150, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform float uDayAmt;
        uniform float uDuskAmt;
        uniform float uStormAmt;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);

          vec3 dayZenith = vec3(0.24, 0.54, 0.86);
          vec3 dayHorizon = vec3(0.80, 0.89, 0.96);
          vec3 duskZenith = vec3(0.16, 0.21, 0.38);
          vec3 duskHorizon = vec3(0.95, 0.54, 0.32);
          vec3 nightZenith = vec3(0.02, 0.04, 0.09);
          vec3 nightHorizon = vec3(0.06, 0.10, 0.16);

          vec3 zenith = mix(nightZenith, dayZenith, uDayAmt);
          vec3 horizon = mix(nightHorizon, dayHorizon, uDayAmt);
          zenith = mix(zenith, duskZenith, uDuskAmt * 0.85);
          horizon = mix(horizon, duskHorizon, uDuskAmt * 0.85);

          vec3 stormTint = vec3(0.16, 0.20, 0.23);
          zenith = mix(zenith, stormTint, uStormAmt * 0.65);
          horizon = mix(horizon, stormTint * 1.3, uStormAmt * 0.65);

          vec3 col = mix(horizon, zenith, pow(h, 0.55));

          // Sun disc & Mie atmospheric scattering glow
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          float sunHalo = pow(sunDot, 12.0) * (0.35 + uDuskAmt * 0.5) * (1.0 - uStormAmt * 0.8);
          float sunDisc = smoothstep(0.9978, 0.9992, sunDot) * (1.0 - uStormAmt * 0.9);
          vec3 sunCol = mix(vec3(1.0, 0.95, 0.82), vec3(1.0, 0.58, 0.30), uDuskAmt);
          col += sunCol * (sunHalo * 0.55 + sunDisc * 2.2) * clamp(uDayAmt * 1.4, 0.0, 1.0);

          // Subtle night moon & twinkling stars
          float nightMask = (1.0 - uDayAmt) * (1.0 - uStormAmt * 0.85) * smoothstep(0.04, 0.25, d.y);
          vec3 moonDir = normalize(-uSunDir);
          float moonDot = max(dot(d, moonDir), 0.0);
          col += vec3(0.75, 0.86, 1.0) * (smoothstep(0.998, 0.9992, moonDot) * 1.4 + pow(moonDot, 22.0) * 0.18) * nightMask;

          vec3 starGrid = floor(d * 210.0);
          float starVal = hash(starGrid);
          if (starVal > 0.995) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + starVal * 100.0);
            col += vec3(0.92, 0.96, 1.0) * twinkle * nightMask * 0.95;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);
  }

  private buildGrassInstances() {
    // Volumetric 3-plane crossed curved grass clump (lush from every 360° angle in 1 draw call!)
    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const bladeAngles = [0, Math.PI / 3, (Math.PI * 2) / 3];
    const segsY = 3;
    const h = 0.92;
    const halfW = 0.22;

    bladeAngles.forEach((ang, bi) => {
      const baseIdx = bi * (segsY + 1) * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      for (let iy = 0; iy <= segsY; iy++) {
        const t = iy / segsY;
        const w = halfW * (1 - t * 0.88);
        const curve = t * t * 0.16;
        const y = t * h;
        // left & right vertex rotated around Y
        verts.push(-w * ca - curve * sa, y, -w * sa + curve * ca);
        verts.push(w * ca - curve * sa, y, w * sa + curve * ca);
        uvs.push(0, t, 1, t);
      }
      for (let iy = 0; iy < segsY; iy++) {
        const a = baseIdx + iy * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    });
    const clumpGeo = new THREE.BufferGeometry();
    clumpGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    clumpGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    clumpGeo.setIndex(indices);
    clumpGeo.computeVertexNormals();

    // Live GPU wind-swaying shader hook on grass clumps (smooth 60 FPS waving meadow!)
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.68,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    bladeMat.customProgramCacheKey = () => 'wild-island-grass-wind-v1';
    bladeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uGrassTime = this.grassWindUniform;
      shader.vertexShader = 'uniform float uGrassTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float tipMask = clamp(position.y / 0.92, 0.0, 1.0);
        #ifdef USE_INSTANCING
        vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
        vec3 instOrigin = vec3(0.0);
        #endif
        float wave = sin(uGrassTime * 1.65 + instOrigin.x * 0.22 + instOrigin.z * 0.18) * 0.16;
        float flutter = cos(uGrassTime * 2.9 + instOrigin.z * 0.35) * 0.05;
        transformed.x += (wave + flutter) * tipMask * tipMask;
        transformed.z += wave * 0.55 * tipMask * tipMask;`,
      );
    };

    const count = 6000;
    const inst = new THREE.InstancedMesh(clumpGeo, bladeMat, count);
    const rng = mulberry32(9911);
    let placed = 0;

    for (let i = 0; i < count * 2 && placed < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = placed < 2400 ? 2.5 + Math.sqrt(rng()) * 118 : 10 + Math.sqrt(rng()) * (WORLD_RADIUS - 28);
      const x = Math.cos(a) * r;
      const z = placed < 2400 ? 105 + Math.sin(a) * r * 0.85 : Math.sin(a) * r;
      const y = groundHeightAt(x, z);
      if (y < WATER_LEVEL + 0.9) continue;
      if (Math.hypot(x - FROZEN_LAKE_CENTER.x, z - FROZEN_LAKE_CENTER.z) < FROZEN_LAKE_CENTER.radius + 3) continue;
      if (Math.hypot(x - TROPICAL_LAKE_CENTER.x, z - TROPICAL_LAKE_CENTER.z) < TROPICAL_LAKE_CENTER.radius + 2) continue;

      const s = 0.72 + rng() * 0.92;
      _euler.set((rng() - 0.5) * 0.16, rng() * Math.PI * 2, (rng() - 0.5) * 0.16);
      _quat.setFromEuler(_euler);
      _v3A.set(x, y - 0.05, z);
      _scale.set(s * (0.9 + rng() * 0.35), s * (0.78 + rng() * 0.55), s * (0.9 + rng() * 0.35));
      _mat4.compose(_v3A, _quat, _scale);
      inst.setMatrixAt(placed, _mat4);

      const snow = getSnowFactor(x, z);
      _color.set('#3d8024').lerp(new THREE.Color('#7cb838'), rng() * 0.65).lerp(new THREE.Color('#d2dee3'), snow * 0.88);
      _color.offsetHSL((rng() - 0.5) * 0.03, 0.04, (rng() - 0.5) * 0.08);
      inst.setColorAt(placed, _color);
      placed++;
    }
    inst.count = placed;
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    this.scene.add(inst);

    // Sunlit wildflower blossoms scattered across green forest meadows (1 draw call!)
    const flowerGeo = new THREE.OctahedronGeometry(0.11, 0);
    flowerGeo.scale(1.2, 0.5, 1.2);
    flowerGeo.translate(0, 0.38, 0);
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0 });
    const fCount = 480;
    const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, fCount);
    const palette = [new THREE.Color('#f7f4e8'), new THREE.Color('#f5d04a'), new THREE.Color('#d8b4fe'), new THREE.Color('#fda4af')];
    let fPlaced = 0;
    for (let i = 0; i < fCount * 3 && fPlaced < fCount; i++) {
      const a = rng() * Math.PI * 2;
      const r = 6 + Math.sqrt(rng()) * 165;
      const x = Math.cos(a) * r;
      const z = 80 + Math.sin(a) * r * 0.9;
      const y = groundHeightAt(x, z);
      if (y < WATER_LEVEL + 1.8 || getSnowFactor(x, z) > 0.25) continue;
      if (Math.hypot(x - TROPICAL_LAKE_CENTER.x, z - TROPICAL_LAKE_CENTER.z) < TROPICAL_LAKE_CENTER.radius + 2) continue;
      _euler.set(0, rng() * Math.PI * 2, 0);
      _quat.setFromEuler(_euler);
      _v3A.set(x, y, z);
      const fs = 0.75 + rng() * 0.7;
      _scale.set(fs, fs, fs);
      _mat4.compose(_v3A, _quat, _scale);
      flowers.setMatrixAt(fPlaced, _mat4);
      flowers.setColorAt(fPlaced, palette[Math.floor(rng() * palette.length)]);
      fPlaced++;
    }
    flowers.count = fPlaced;
    flowers.computeBoundingSphere();
    this.scene.add(flowers);
  }

  private buildLandmarks() {
    const place = (obj: THREE.Object3D, x: number, z: number, rotY = 0, yOffset = 0) => {
      obj.position.set(x, groundHeightAt(x, z) + yOffset, z);
      obj.rotation.y = rotY;
      this.scene.add(obj);
    };

    // Tropical POIs (kept as anchors so real CC0 airliner.glb hot-swaps seamlessly!)
    const crashGroup = buildCrashSite(this.materials);
    this.crashWreckAnchor = crashGroup;
    place(crashGroup, 0, 122, 0.25);
    place(buildShipwreck(this.materials), -128, 162, 0.85, -0.35);
    place(buildHut(this.materials, false), -70, 66, 0.6);
    place(buildHut(this.materials, false), -58, 72, -1.1);
    place(buildHut(this.materials, false), -66, 78, 2.3);
    place(buildResearchFacility(this.materials), 108, -8, -0.35);
    place(buildCaveArchway(this.materials, false), 158, 86, -0.9);

    // Hostile Camp stakes & ridge-pole canvas A-frame tent
    const camp = new THREE.Group();
    const tentLen = 3.8;
    const tentW = 2.6;
    const tentH = 2.25;
    const tarpShape = new THREE.Shape();
    tarpShape.moveTo(-tentW / 2, 0);
    tarpShape.lineTo(0, tentH);
    tarpShape.lineTo(tentW / 2, 0);
    tarpShape.lineTo(tentW / 2 - 0.14, 0);
    tarpShape.lineTo(0, tentH - 0.16);
    tarpShape.lineTo(-tentW / 2 + 0.14, 0);
    tarpShape.closePath();
    const tentGeo = new THREE.ExtrudeGeometry(tarpShape, { depth: tentLen, bevelEnabled: false });
    tentGeo.translate(0, 0, -tentLen / 2);
    const tent = new THREE.Mesh(tentGeo, this.materials.fabric);
    tent.castShadow = true;
    tent.receiveShadow = true;
    const ridgePole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, tentLen + 0.6, 8), this.materials.woodDark);
    ridgePole.rotation.x = Math.PI / 2;
    ridgePole.position.y = tentH;
    camp.add(tent, ridgePole);
    for (const sz of [-tentLen / 2, tentLen / 2]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, tentH + 0.15, 8), this.materials.woodDark);
      pole.position.set(0, tentH / 2, sz);
      camp.add(pole);
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      if (i === 2) continue;
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 2.4, 8), this.materials.woodDark);
      stake.position.set(Math.cos(a) * 6.5, 1.2, Math.sin(a) * 6.5);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.45, 8), this.materials.wood);
      tip.position.set(Math.cos(a) * 6.5, 2.55, Math.sin(a) * 6.5);
      camp.add(stake, tip);
    }
    const campFire = buildBuildingMesh('campfire', this.materials);
    campFire.userData.type = 'campfire';
    this.campTentAnchor = camp;
    camp.add(campFire);
    place(camp, 18, 22, 0);

    // Snowy POIs
    place(buildHut(this.materials, true), 52, -98, 0.4);
    place(buildHut(this.materials, true), 62, -108, -1.4);
    place(buildCaveArchway(this.materials, true), -148, -96, 1.0);
  }

  private buildShowcaseProps() {
    // Immediate lush world preview even before joining a room so the animated main menu looks alive
    const rng = mulberry32(408);
    const previewGroup = new THREE.Group();
    previewGroup.name = 'menu_preview_trees';
    for (let i = 0; i < 38; i++) {
      const a = rng() * Math.PI * 2;
      const r = 14 + rng() * 68;
      const x = Math.cos(a) * r;
      const z = 110 + Math.sin(a) * r * 0.85;
      const y = groundHeightAt(x, z);
      if (y < WATER_LEVEL + 0.6) continue;
      if (Math.hypot(x, z - 122) < 12) continue;
      const kind = i % 3 === 0 ? 'palm_tree' : i % 3 === 1 ? 'pine_tree' : 'jungle_tree';
      const t = buildResourceMesh(kind, this.materials);
      t.userData.kind = kind;
      t.position.set(x, y, z);
      t.rotation.y = rng() * Math.PI * 2;
      t.scale.setScalar(0.95 + rng() * 0.55);
      previewGroup.add(t);
    }
    const starterFire = buildBuildingMesh('campfire', this.materials);
    starterFire.userData.type = 'campfire';
    starterFire.position.set(0, groundHeightAt(0, 118), 118);
    previewGroup.add(starterFire);
    this.scene.add(previewGroup);
  }

  private buildWeatherParticles() {
    const mk = (count: number, color: number, size: number, spread: number) => {
      const geo = new THREE.BufferGeometry();
      const arr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        arr[i * 3] = (Math.random() - 0.5) * spread;
        arr[i * 3 + 1] = Math.random() * 26;
        arr[i * 3 + 2] = (Math.random() - 0.5) * spread;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.72, depthWrite: false });
      const pts = new THREE.Points(geo, mat);
      pts.visible = false;
      this.scene.add(pts);
      return pts;
    };
    this.rainPoints = mk(650, 0xbfdcf0, 0.14, 58);
    this.snowPoints = mk(550, 0xffffff, 0.24, 58);
  }

  private buildCloudsAndSmoke() {
    // Drifting multi-puff volumetric-style clouds high over the island
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7fa,
      roughness: 0.98,
      metalness: 0,
      transparent: true,
      opacity: 0.78,
    });
    const puffGeo = new THREE.SphereGeometry(1, 10, 8);
    const rng = mulberry32(7331);
    this.cloudsGroup.clear();
    for (let i = 0; i < 24; i++) {
      const cluster = new THREE.Group();
      const puffs = 4 + Math.floor(rng() * 4);
      for (let p = 0; p < puffs; p++) {
        const mesh = new THREE.Mesh(puffGeo, cloudMat);
        const sx = 9 + rng() * 14;
        const sy = 3.2 + rng() * 4.2;
        const sz = 7 + rng() * 10;
        mesh.scale.set(sx, sy, sz);
        mesh.position.set((p - puffs * 0.5) * 9 + (rng() - 0.5) * 5, (rng() - 0.5) * 2.4, (rng() - 0.5) * 9);
        cluster.add(mesh);
      }
      cluster.position.set((rng() - 0.5) * 1180, 96 + rng() * 34, (rng() - 0.5) * 1180);
      cluster.userData.speed = 1.6 + rng() * 2.2;
      this.cloudsGroup.add(cluster);
    }
    this.scene.add(this.cloudsGroup);

    // Rising dark smoke plume from burning Flight 408 turbine engine
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      g.addColorStop(0, 'rgba(38, 36, 34, 0.78)');
      g.addColorStop(0.55, 'rgba(48, 46, 44, 0.36)');
      g.addColorStop(1, 'rgba(48, 46, 44, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    }
    const smokeTex = new THREE.CanvasTexture(canvas);
    const count = 80;
    const arr = new Float32Array(count * 3);
    this.smokeData = [];
    const baseY = groundHeightAt(0, 122) + 2.3;
    for (let i = 0; i < count; i++) {
      const life = i / count;
      const d = {
        ox: (rng() - 0.5) * 1.4,
        oz: (rng() - 0.5) * 1.4,
        life,
        speed: 0.08 + rng() * 0.06,
        drift: 0.6 + rng() * 1.1,
      };
      this.smokeData.push(d);
      arr[i * 3] = 5.4 + d.ox + life * 8.5 * d.drift;
      arr[i * 3 + 1] = baseY + life * 34;
      arr[i * 3 + 2] = 123.5 + d.oz + life * 3.5;
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const smokeMat = new THREE.PointsMaterial({
      map: smokeTex,
      size: 6.5,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.smokePoints = new THREE.Points(smokeGeo, smokeMat);
    this.scene.add(this.smokePoints);
  }

  private buildFireflies() {
    // Subtle sunlit dust motes by day / glowing warm fireflies in jungle at night
    const count = 120;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 44;
      arr[i * 3 + 1] = 0.6 + Math.random() * 5.2;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xe6f08c,
      size: 0.18,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.fireflyPoints = new THREE.Points(geo, mat);
    this.scene.add(this.fireflyPoints);
  }

  private buildFirstPersonRig() {
    this.fpRig.clear();
    const skinMat = new THREE.MeshPhysicalMaterial({
      color: this.appearance.skinColor,
      map: this.textures.skinAlbedo,
      bumpMap: this.textures.skinBump,
      bumpScale: 0.018,
      roughness: 0.55,
      sheen: 0.28,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xffbfa0),
      clearcoat: 0.1,
      clearcoatRoughness: 0.56,
    });
    const sleeveMat = new THREE.MeshPhysicalMaterial({
      color: this.appearance.outfitColor,
      map: this.textures.clothAlbedo,
      bumpMap: this.textures.clothBump,
      bumpScale: 0.04,
      roughness: 0.88,
      sheen: 0.45,
      sheenRoughness: 0.8,
      sheenColor: new THREE.Color(0xdcdad2),
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: this.appearance.gloves,
      map: this.textures.leatherAlbedo,
      bumpMap: this.textures.leatherBump,
      bumpScale: 0.036,
      roughness: 0.68,
    });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.4, metalness: 0.65 });

    const buildHand = (side: -1 | 1) => {
      const hand = new THREE.Group();
      const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.055, 6, 12), gloveMat);
      palm.scale.set(1.22, 1.0, 0.62);
      palm.rotation.x = Math.PI * 0.5;
      hand.add(palm);

      const knuckleGuard = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.056, 4, 8), cuffMat);
      knuckleGuard.rotation.z = Math.PI / 2;
      knuckleGuard.position.set(0, 0.022, -0.022);
      hand.add(knuckleGuard);

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.036, 4, 8), gloveMat);
      thumb.position.set(side * -0.044, 0.01, -0.012);
      thumb.rotation.set(0.45, 0, side * 0.65);
      hand.add(thumb);

      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * 0.02;
        const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0102, 0.024 - Math.abs(f - 1.2) * 0.002, 4, 8), gloveMat);
        seg1.position.set(fx, -0.004, -0.048);
        seg1.rotation.x = Math.PI * 0.4;
        const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0088, 0.02, 4, 6), skinMat);
        seg2.position.set(fx, -0.02, -0.072);
        seg2.rotation.x = Math.PI * 0.28;
        hand.add(seg1, seg2);
      }
      return hand;
    };

    // Sculpted Right Arm + Weapon Mount
    this.fpRightArm = new THREE.Group();
    this.fpRightArm.position.set(0.32, -0.33, -0.44);
    const rForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.36, 8, 12), sleeveMat);
    rForearm.rotation.x = Math.PI * 0.44;
    const rCuff = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.01, 6, 14), cuffMat);
    rCuff.position.set(0, 0.03, -0.17);
    const rWrist = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.05, 6, 10), skinMat);
    rWrist.rotation.x = Math.PI * 0.45;
    rWrist.position.set(0, 0.034, -0.2);
    const rHand = buildHand(1);
    rHand.position.set(0, 0.038, -0.245);
    this.fpWeaponMount = new THREE.Group();
    this.fpWeaponMount.position.set(0, 0.045, -0.25);
    this.fpWeaponMount.rotation.x = -0.35;
    this.fpRightArm.add(rForearm, rCuff, rWrist, rHand, this.fpWeaponMount);

    // Sculpted Left Arm + Expedition Watch
    this.fpLeftArm = new THREE.Group();
    this.fpLeftArm.position.set(-0.34, -0.35, -0.42);
    const lForearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.34, 8, 12), sleeveMat);
    lForearm.rotation.x = Math.PI * 0.44;
    const lWatch = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.011, 6, 14), cuffMat);
    lWatch.position.set(0, 0.028, -0.155);
    const watchDial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.021, 0.021, 0.01, 16),
      new THREE.MeshStandardMaterial({
        map: this.textures.watchDialAlbedo,
        roughness: 0.14,
        metalness: 0.15,
        emissive: 0x0f766e,
        emissiveIntensity: 0.38,
      }),
    );
    watchDial.position.set(0.025, 0.068, -0.155);
    watchDial.rotation.z = -0.5;
    const lWrist = new THREE.Mesh(new THREE.CapsuleGeometry(0.039, 0.05, 6, 10), skinMat);
    lWrist.rotation.x = Math.PI * 0.45;
    lWrist.position.set(0, 0.034, -0.19);
    const lHand = buildHand(-1);
    lHand.position.set(0, 0.038, -0.235);
    this.fpLeftArm.add(lForearm, lWatch, watchDial, lWrist, lHand);

    this.fpRig.add(this.fpRightArm, this.fpLeftArm);
    this.camera.add(this.fpRig);

    // Visible full human lower + upper torso (chest, belly, jacket, belt, pouch, knife sheath, legs & boots)
    this.fpLegs.clear();
    const jacketMat = new THREE.MeshPhysicalMaterial({
      color: this.appearance.outfitColor || '#4a5543',
      map: this.textures.clothAlbedo,
      bumpMap: this.textures.clothBump,
      bumpScale: 0.04,
      roughness: 0.88,
      metalness: 0.02,
      sheen: 0.5,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#c8d4d0'),
    });
    const innerShirtMat = new THREE.MeshStandardMaterial({
      color: 0x262a2d,
      map: this.textures.clothAlbedo,
      roughness: 0.92,
    });
    const pantMat = new THREE.MeshStandardMaterial({
      color: 0x2b3136,
      map: this.textures.clothAlbedo,
      bumpMap: this.textures.clothBump,
      bumpScale: 0.035,
      roughness: 0.9,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x3b2a1e,
      map: this.textures.leatherAlbedo,
      bumpMap: this.textures.leatherBump,
      bumpScale: 0.038,
      roughness: 0.74,
    });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xb7bcc2, metalness: 0.86, roughness: 0.28 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x222526, roughness: 0.88 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.95 });

    // Sculpted upper & lower torso (chest + belly + waist)
    const fpTorso = new THREE.Group();
    fpTorso.name = 'fp_torso';
    const torsoPts = [
      new THREE.Vector2(0.0, 0.80),
      new THREE.Vector2(0.185, 0.82),
      new THREE.Vector2(0.195, 0.90),
      new THREE.Vector2(0.182, 1.04), // natural belly/waist curve
      new THREE.Vector2(0.196, 1.18), // lower ribcage
      new THREE.Vector2(0.228, 1.32), // chest breadth
      new THREE.Vector2(0.215, 1.44), // upper chest
      new THREE.Vector2(0.115, 1.49), // collar opening
      new THREE.Vector2(0.095, 1.44),
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoPts, 18);
    torsoGeo.scale(1.06, 1.0, 0.72); // realistic human chest width vs depth
    const torsoMesh = new THREE.Mesh(torsoGeo, jacketMat);
    torsoMesh.castShadow = false;
    fpTorso.add(torsoMesh);

    // Inner collar shirt visible right beneath chin
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.022, 8, 18), innerShirtMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(0, 1.47, -0.008);
    fpTorso.add(collar);

    // Front jacket zipper strip (facing -Z, clearly visible when looking down at chest & belly)
    const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.58, 0.012), metalMat);
    zipper.position.set(0, 1.16, -0.142);
    zipper.rotation.x = -0.05;
    fpTorso.add(zipper);
    const zipPull = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.016), metalMat);
    zipPull.position.set(0, 1.40, -0.155);
    fpTorso.add(zipPull);

    // Tactical chest pockets
    for (const s of [-1, 1]) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.095, 0.02), jacketMat);
      pocket.position.set(s * 0.095, 1.24, -0.148);
      pocket.rotation.y = s * -0.18;
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.028, 0.024), leatherMat);
      flap.position.set(s * 0.095, 1.28, -0.15);
      flap.rotation.y = s * -0.18;
      // Shoulder harness webbing strap running down chest
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.56, 0.018), strapMat);
      strap.position.set(s * 0.125, 1.18, -0.132);
      strap.rotation.set(-0.08, s * -0.16, s * -0.08);
      fpTorso.add(pocket, flap, strap);
    }

    // Pebbled leather utility belt, brass buckle, waist pouch & knife sheath
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.184, 0.026, 8, 22), leatherMat);
    belt.rotation.x = Math.PI * 0.5;
    belt.scale.set(1.06, 0.78, 1.0);
    belt.position.set(0, 0.90, 0);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044, 0.022), new THREE.MeshStandardMaterial({ color: 0xc2a266, metalness: 0.85, roughness: 0.3 }));
    buckle.position.set(0, 0.90, -0.15);
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.11, 0.055), leatherMat);
    pouch.position.set(-0.175, 0.87, -0.075);
    pouch.rotation.y = 0.48;
    const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.22, 8), leatherMat);
    sheath.position.set(0.185, 0.82, -0.065);
    sheath.rotation.set(0.22, 0, -0.25);
    const knifeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.1, 8), strapMat);
    knifeHandle.position.set(0.205, 0.96, -0.092);
    knifeHandle.rotation.set(0.22, 0, -0.25);
    fpTorso.add(belt, buckle, pouch, sheath, knifeHandle);

    // Subtle hip pelvis connecting torso seamlessly into thighs
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), pantMat);
    pelvis.scale.set(1.12, 0.65, 0.74);
    pelvis.position.set(0, 0.81, 0);
    fpTorso.add(pelvis);
    this.fpLegs.add(fpTorso);

    // Articulated sculpted legs with cargo pockets, knee pads, calves & laced boots
    for (const s of [-1, 1]) {
      const legGroup = new THREE.Group();
      legGroup.position.set(s * 0.138, 0.78, 0);
      legGroup.name = s < 0 ? 'fp_leg_l' : 'fp_leg_r';

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.28, 8, 12), pantMat);
      thigh.position.y = -0.18;
      const cargoPocket = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.15, 0.115), pantMat);
      cargoPocket.position.set(s * 0.088, -0.2, -0.01);
      const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), strapMat);
      kneePad.scale.set(0.95, 1.05, 0.6);
      kneePad.position.set(0, -0.37, -0.068);
      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.26, 8, 12), pantMat);
      calf.position.y = -0.51;
      const bootBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.12, 8, 10), leatherMat);
      bootBody.rotation.x = Math.PI * 0.5;
      bootBody.scale.set(0.95, 1.0, 0.72);
      bootBody.position.set(0, -0.72, -0.048);
      const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.072, 0.08, 10), leatherMat);
      bootCuff.position.set(0, -0.66, 0);
      const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.071, 0.125, 6, 10), soleMat);
      sole.rotation.x = Math.PI * 0.5;
      sole.scale.set(0.98, 1.0, 0.24);
      sole.position.set(0, -0.76, -0.048);

      legGroup.add(thigh, cargoPocket, kneePad, calf, bootCuff, bootBody, sole);
      this.fpLegs.add(legGroup);
    }
    this.scene.add(this.fpLegs);
    this.updateHeldWeaponVisual(this.heldItemId);
  }

  public setMode(mode: 'menu' | 'playing') {
    this.mode = mode;
    const preview = this.scene.getObjectByName('menu_preview_trees');
    if (preview) preview.visible = mode === 'menu';
    this.fpRig.visible = mode === 'playing' && this.cameraMode === 'first';
    this.fpLegs.visible = mode === 'playing' && this.cameraMode === 'first';
    this.tpAvatar.visible = mode === 'playing' && this.cameraMode === 'third';
    if (mode === 'playing' && !this.introPlayed) {
      this.introPlayed = true;
      this.introActive = true;
      this.introTime = 0;
      this.lastEyelidSent = 1.0;
      this.playerPos.set(-3.2, groundHeightAt(-3.2, 128.5), 128.5);
      this.playerVel.set(0, 0, 0);
      this.playerYaw = Math.PI + 0.35;
      this.playerPitch = 0.28;
      this.audio.unlock();
      this.audio.playCrashWakeup();
      this.callbacks.onIntroStateChange?.(true, 1.0);
    } else if (mode === 'menu') {
      this.introActive = false;
      this.introPlayed = false;
      this.callbacks.onIntroStateChange?.(false, 0);
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
  }

  public skipIntro() {
    if (!this.introActive) return;
    this.introActive = false;
    this.playerPitch = -0.08;
    this.currentEyeH = 1.68;
    this.camera.rotation.z = 0;
    this.callbacks.onIntroStateChange?.(false, 0);
  }

  public setSelfSocketId(id: string) {
    this.selfSocketId = id;
  }

  public applyAppearance(app: CharacterAppearance) {
    this.appearance = { ...app };
    this.scene.remove(this.tpAvatar);
    this.tpAvatar = buildPlayerRig(this.appearance, this.materials);
    this.tpAvatar.visible = this.mode === 'playing' && this.cameraMode === 'third';
    this.scene.add(this.tpAvatar);
    this.buildFirstPersonRig();
  }

  public applySettings(settings: GameSettings) {
    this.cameraMode = settings.cameraMode;
    this.lookSensitivity = settings.mobileControls.lookSensitivity;
    this.invertY = settings.mobileControls.invertY;
    this.audio.setVolumes(settings.masterVolume, settings.musicVolume, settings.ambientVolume, settings.sfxVolume);
    this.fpRig.visible = this.mode === 'playing' && this.cameraMode === 'first';
    this.fpLegs.visible = this.mode === 'playing' && this.cameraMode === 'first';
    this.tpAvatar.visible = this.mode === 'playing' && this.cameraMode === 'third';

    if (!this.isSoftwareGl) {
      const prMap = { low: 0.75, medium: 1.0, high: Math.min(window.devicePixelRatio || 1, 1.5), ultra: Math.min(window.devicePixelRatio || 1, 2) };
      this.renderer.setPixelRatio(prMap[settings.graphics]);
      this.sunLight.castShadow = settings.graphics !== 'low';
      const sm = settings.graphics === 'ultra' ? 2048 : settings.graphics === 'high' ? 1024 : 512;
      if (this.sunLight.shadow.mapSize.width !== sm) {
        this.sunLight.shadow.mapSize.set(sm, sm);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }
  }

  public setHeldItem(itemId: string) {
    const next = itemId || 'fists';
    if (next !== this.heldItemId && this.mode === 'playing') {
      this.equipTimer = 0.28;
      this.audio.playEquip();
    }
    this.heldItemId = next;
    this.updateHeldWeaponVisual(this.heldItemId);
  }

  private updateHeldWeaponVisual(itemId: string) {
    this.fpWeaponMount.clear();
    if (!itemId || itemId === 'fists') return;
    const spec = getWeaponGlbSpec(itemId);
    const glbWeapon = spec ? this.glb?.instantiateNormalized(spec.key, spec.targetSize, {
      rotX: spec.rotX,
      rotY: spec.rotY,
      rotZ: spec.rotZ,
      centerAll: true,
      useTargetMaxDim: true,
      castShadow: false,
      receiveShadow: true,
    }) : null;
    if (glbWeapon && spec) {
      if (spec.pos) glbWeapon.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      if (itemId === 'torch') {
        const fl = new THREE.PointLight(0xff9a36, 3.6, 16);
        fl.position.set(0, 0.14, 0);
        glbWeapon.add(fl);
      }
      this.fpWeaponMount.add(glbWeapon);
    } else {
      this.fpWeaponMount.add(buildHeldWeaponMesh(itemId, this.materials));
    }
  }

  private onGlbLoaded(key: GlbAssetKey) {
    // 1. Hot-swap resources (trees, rocks, bushes)
    if (key === 'pine_tree' || key === 'spruce_tree' || key === 'palm_tree' || key === 'mossy_boulder' || key === 'fern_bush') {
      const swapGroup = (grp: THREE.Group) => {
        const kind = grp.userData.kind as string | undefined;
        if (!kind) return;
        const target = this.getResourceGlbTarget(kind);
        if (!target || target.key !== key) return;
        const replacement = this.glb.instantiateNormalized(target.key, target.height, {
          yOffset: target.yOffset,
          useTargetMaxDim: target.useMaxDim,
        });
        if (!replacement) return;
        grp.clear();
        grp.add(replacement);
        grp.userData.hasGlb = true;
      };
      for (const m of this.resourceMeshes.values()) swapGroup(m);
      const preview = this.scene.getObjectByName('menu_preview_trees');
      if (preview) {
        for (const child of preview.children) {
          if (child instanceof THREE.Group) swapGroup(child);
        }
      }
      if (key === 'fern_bush' && !this.fernCarpetBuilt) this.buildFernCarpet();
      if (key === 'mossy_boulder' && !this.rockCarpetBuilt) this.buildBoulderCarpet();
    }

    // 2. Hot-swap held weapon / tool in first person & remote players
    if (['hatchet', 'wood_axe', 'pickaxe', 'knife', 'spear', 'bow', 'lantern', 'flashlight'].includes(key)) {
      this.updateHeldWeaponVisual(this.heldItemId);
      for (const rp of this.remotePlayers.values()) {
        if (rp.heldId) this.attachRemoteHeldWeapon(rp, rp.heldId);
      }
    }

    // 3. Hot-swap Flight 408 crash wreck airliner & camp tent
    if (key === 'airliner' && this.crashWreckAnchor) {
      const plane = this.glb.instantiateNormalized('airliner', 22, {
        useTargetMaxDim: true,
        rotY: Math.PI * 0.15,
        rotZ: 0.16,
        rotX: 0.06,
        yOffset: 0.35,
      });
      if (plane) {
        const fireLight = new THREE.PointLight(0xff7b24, 5.2, 20);
        fireLight.position.set(5.4, 2.2, 1.8);
        this.crashWreckAnchor.clear();
        this.crashWreckAnchor.add(plane, fireLight);
      }
    }
    if (key === 'tent' && this.campTentAnchor) {
      const tent = this.glb.instantiateNormalized('tent', 2.85, { yOffset: -0.04 });
      if (tent) this.campTentAnchor.add(tent);
    }

    // 4. Hot-swap campfire buildings
    if (key === 'campfire') {
      const upgradeFire = (grp: THREE.Group) => {
        if (grp.userData.type !== 'campfire' || grp.userData.hasGlb) return;
        const cf = this.glb.instantiateNormalized('campfire', 1.25, { yOffset: -0.04 });
        if (!cf) return;
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.28, 0.78, 10),
          new THREE.MeshBasicMaterial({ color: 0xff9a2e, transparent: true, opacity: 0.52 }),
        );
        flame.name = 'campfire_flame';
        flame.position.y = 0.52;
        const light = new THREE.PointLight(0xff8e2e, 5.8, 22);
        light.name = 'campfire_light';
        light.position.y = 0.85;
        grp.clear();
        grp.add(cf, flame, light);
        grp.userData.hasGlb = true;
      };
      for (const b of this.buildingMeshes.values()) upgradeFire(b);
      const preview = this.scene.getObjectByName('menu_preview_trees');
      if (preview) {
        for (const child of preview.children) {
          if (child instanceof THREE.Group) upgradeFire(child);
        }
      }
    }

    // 5. Hot-swap wildlife
    if (key === 'wolf' || key === 'bear' || key === 'deer' || key === 'eagle') {
      for (const a of this.animalMeshes.values()) {
        if (this.getAnimalGlbKey(a.species) === key && !a.group.userData.hasGlb) {
          this.applyAnimalGlb(a.group, a.species);
        }
      }
    }

    // 6. Hot-swap horror mutants
    if (key === 'mutant' || key === 'bigfoot') {
      for (const e of this.enemyMeshes.values()) {
        if (this.getEnemyGlbKey(e.species) === key && !e.group.userData.hasGlb) {
          this.applyEnemyGlb(e.group, e.species);
        }
      }
    }

    // 7. Hot-swap rigged animated Soldier for local 3rd-person avatar & remote players!
    if (key === 'soldier') {
      const soldier = this.glb.instantiateAnimatedSoldier(1.78);
      if (soldier) {
        this.scene.remove(this.tpAvatar);
        this.tpAvatar = soldier.root;
        this.tpAvatar.visible = this.mode === 'playing' && this.cameraMode === 'third';
        this.tpSoldierMixer = soldier.mixer;
        this.tpSoldierActions = soldier.actions;
        this.tpSoldierAnim = 'idle';
        this.scene.add(this.tpAvatar);
      }
      for (const rp of this.remotePlayers.values()) {
        if (!rp.mixer) this.applySoldierGlbToRemote(rp);
      }
    }
  }

  private getResourceGlbTarget(kind: string): { key: GlbAssetKey; height: number; yOffset: number; useMaxDim?: boolean } | null {
    switch (kind) {
      case 'pine_tree':
        return { key: 'spruce_tree', height: 11.8, yOffset: -0.25 };
      case 'jungle_tree':
        return { key: 'pine_tree', height: 13.5, yOffset: -0.25 };
      case 'palm_tree':
        return { key: 'palm_tree', height: 10.6, yOffset: -0.2 };
      case 'rock':
      case 'iron_rock':
        return { key: 'mossy_boulder', height: 2.35, yOffset: -0.22, useMaxDim: true };
      case 'berry_bush':
      case 'poison_bush':
      case 'herb':
        return { key: 'fern_bush', height: 1.45, yOffset: -0.06 };
      default:
        return null;
    }
  }

  private getAnimalGlbKey(species: string): GlbAssetKey | null {
    if (species === 'wolf' || species === 'boar') return 'wolf';
    if (species === 'bear') return 'bear';
    if (species === 'deer' || species === 'rabbit') return 'deer';
    if (species === 'bird') return 'eagle';
    return null;
  }

  private getEnemyGlbKey(species: string): GlbAssetKey {
    return species === 'watcher' || species === 'hunter' || species === 'cave_dweller' ? 'bigfoot' : 'mutant';
  }

  private applyAnimalGlb(group: THREE.Group, species: string) {
    const key = this.getAnimalGlbKey(species);
    if (!key) return;
    const h = species === 'bear' ? 1.55 : species === 'rabbit' ? 0.55 : species === 'boar' ? 0.95 : species === 'bird' ? 0.65 : species === 'deer' ? 1.45 : 1.02;
    const inst = this.glb.instantiateNormalized(key, h, { rotY: 0, yOffset: species === 'bird' ? 0.55 : 0.06 });
    if (!inst) return;
    group.clear();
    group.add(inst);
    group.userData.hasGlb = true;
  }

  private applyEnemyGlb(group: THREE.Group, species: string) {
    const key = this.getEnemyGlbKey(species);
    const h = key === 'bigfoot' ? 2.45 : 1.35;
    const inst = this.glb.instantiateNormalized(key, h, { yOffset: 0.05 });
    if (!inst) return;
    group.clear();
    group.add(inst);
    group.userData.hasGlb = true;
  }

  private applySoldierGlbToRemote(rp: { group: THREE.Group; state: RemotePlayerState; heldMesh?: THREE.Group; heldId?: string; flash?: THREE.SpotLight; mixer?: THREE.AnimationMixer; actions?: Record<string, THREE.AnimationAction>; activeAnim?: string }) {
    const s = this.glb.instantiateAnimatedSoldier(1.78);
    if (!s) return;
    const pos = rp.group.position.clone();
    const rotY = rp.group.rotation.y;
    const oldFlash = rp.flash;
    this.scene.remove(rp.group);
    rp.group = s.root;
    rp.group.position.copy(pos);
    rp.group.rotation.y = rotY;
    rp.mixer = s.mixer;
    rp.actions = s.actions;
    rp.activeAnim = 'idle';
    if (oldFlash) {
      oldFlash.position.set(0, 1.45, 0.2);
      const ft = new THREE.Object3D();
      ft.position.set(0, 1.2, 10);
      rp.group.add(oldFlash, ft);
      oldFlash.target = ft;
    }
    this.scene.add(rp.group);
    if (rp.heldId) this.attachRemoteHeldWeapon(rp, rp.heldId);
  }

  private attachRemoteHeldWeapon(rp: { group: THREE.Group; heldMesh?: THREE.Group; heldId?: string }, itemId: string) {
    if (rp.heldMesh && rp.heldMesh.parent) rp.heldMesh.parent.remove(rp.heldMesh);
    rp.heldMesh = undefined;
    if (!itemId || itemId === 'fists') return;
    const spec = getWeaponGlbSpec(itemId);
    const glbW = spec ? this.glb?.instantiateNormalized(spec.key, spec.targetSize, {
      rotX: spec.rotX, rotY: spec.rotY, rotZ: spec.rotZ, centerAll: true, useTargetMaxDim: true,
    }) : null;
    const armR = rp.group.getObjectByName('arm_r') || rp.group.getObjectByName('mixamorigRightHand') || rp.group;
    const mesh = glbW || buildHeldWeaponMesh(itemId, this.materials);
    mesh.position.set(0, armR === rp.group ? 1.15 : -0.3, armR === rp.group ? 0.35 : 0.14);
    armR.add(mesh);
    rp.heldMesh = mesh;
  }

  private buildFernCarpet() {
    const templates = this.glb.getNormalizedTemplates('fern_bush');
    if (!templates) return;
    this.fernCarpetBuilt = true;
    const count = 210;
    const rng = mulberry32(4421);
    const matrices: THREE.Matrix4[] = [];
    for (let i = 0; i < count * 2 && matrices.length < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = matrices.length < 95 ? 5 + Math.sqrt(rng()) * 58 : 22 + Math.sqrt(rng()) * 210;
      const x = Math.cos(a) * r;
      const z = matrices.length < 95 ? 112 + Math.sin(a) * r * 0.85 : Math.sin(a) * r;
      const y = groundHeightAt(x, z);
      if (y < WATER_LEVEL + 0.9) continue;
      if (getSnowFactor(x, z) > 0.55) continue;
      if (Math.hypot(x - TROPICAL_LAKE_CENTER.x, z - TROPICAL_LAKE_CENTER.z) < TROPICAL_LAKE_CENTER.radius + 1) continue;
      if (Math.hypot(x, z - 122) < 9.5) continue;
      const s = 0.95 + rng() * 1.15;
      _euler.set((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.12);
      _quat.setFromEuler(_euler);
      _v3A.set(x, y - 0.08, z);
      _scale.set(s * (0.9 + rng() * 0.3), s * (0.75 + rng() * 0.35), s * (0.9 + rng() * 0.3));
      const mat = new THREE.Matrix4().compose(_v3A, _quat, _scale);
      matrices.push(mat);
    }
    for (const tpl of templates) {
      const inst = new THREE.InstancedMesh(tpl.geometry, tpl.material, matrices.length);
      inst.receiveShadow = true;
      inst.castShadow = false;
      matrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
      inst.computeBoundingSphere();
      this.scene.add(inst);
    }
  }

  private buildBoulderCarpet() {
    const templates = this.glb.getNormalizedTemplates('mossy_boulder');
    if (!templates) return;
    this.rockCarpetBuilt = true;
    const count = 82;
    const rng = mulberry32(8832);
    const matrices: THREE.Matrix4[] = [];
    for (let i = 0; i < count * 2 && matrices.length < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = 16 + Math.sqrt(rng()) * 260;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = groundHeightAt(x, z);
      if (y < WATER_LEVEL + 0.4) continue;
      if (Math.hypot(x, z - 122) < 12) continue;
      const s = 0.9 + rng() * 2.1;
      _euler.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
      _quat.setFromEuler(_euler);
      _v3A.set(x, y - s * 0.24, z);
      _scale.set(s * (0.85 + rng() * 0.4), s * (0.65 + rng() * 0.35), s * (0.85 + rng() * 0.4));
      matrices.push(new THREE.Matrix4().compose(_v3A, _quat, _scale));
    }
    for (const tpl of templates) {
      const inst = new THREE.InstancedMesh(tpl.geometry, tpl.material, matrices.length);
      inst.receiveShadow = true;
      inst.castShadow = !this.isSoftwareGl;
      matrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
      inst.computeBoundingSphere();
      this.scene.add(inst);
    }
  }

  public setFlashlight(on: boolean) {
    if (this.flashlightOn !== on) this.audio.playFlashlightClick();
    this.flashlightOn = on;
    this.flashlight.intensity = on ? 6.8 : 0;
  }

  public setDowned(downed: boolean) {
    this.isDowned = downed;
  }

  public respawnAtCrashSite() {
    this.playerPos.set(0, groundHeightAt(0, 122), 122);
    this.playerVel.set(0, 0, 0);
    this.peakFallVel = 0;
    this.landingDip = 0;
    this.isDowned = false;
  }

  public triggerDamageShake(intensity = 0.22) {
    this.shakeAmp = Math.min(0.45, this.shakeAmp + intensity);
    this.playerPitch = Math.max(-1.42, Math.min(1.42, this.playerPitch + (Math.random() - 0.35) * intensity * 0.45));
    this.landingDip = Math.min(0.32, this.landingDip + intensity * 0.55);
  }

  public setBuildMode(type: BuildingType | null) {
    this.buildModeType = type;
    if (this.buildGhost) {
      this.scene.remove(this.buildGhost);
      this.buildGhost = null;
    }
    if (type) {
      this.buildGhost = buildBuildingMesh(type, this.materials);
      this.buildGhost.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = (child as THREE.Mesh).material;
          const clone = Array.isArray(m) ? m[0].clone() : m.clone();
          clone.transparent = true;
          clone.opacity = 0.52;
          (child as THREE.Mesh).material = clone;
          (child as THREE.Mesh).castShadow = false;
        }
      });
      this.scene.add(this.buildGhost);
    }
  }

  public rotateBuildPreview() {
    this.buildRotation += Math.PI / 4;
  }

  public confirmBuild() {
    if (!this.buildModeType || !this.buildGhostValid) return false;
    this.callbacks.onBuildConfirm?.(
      this.buildModeType,
      { x: this.buildGhostPos.x, y: this.buildGhostPos.y, z: this.buildGhostPos.z },
      this.buildRotation,
    );
    this.audio.playHit('build');
    return true;
  }

  public setTouchMove(x: number, y: number) {
    this.touchMove.x = x;
    this.touchMove.y = y;
  }

  public setTouchRun(run: boolean) {
    this.touchRun = run;
  }

  public addLookDelta(dx: number, dy: number) {
    const sens = 0.0042 * this.lookSensitivity;
    this.playerYaw -= dx * sens;
    this.playerPitch = Math.max(-1.42, Math.min(1.42, this.playerPitch - dy * sens * (this.invertY ? -1 : 1)));
  }

  public triggerJump() {
    if (this.isDowned) return;
    if (this.onGround || this.coyoteTimer > 0 || this.isSwimming) {
      this.playerVel.y = this.isSwimming ? 5.6 : 8.6;
      this.onGround = false;
      this.coyoteTimer = 0;
      if (!this.isSwimming) {
        this.audio.playJump();
        this.spawnBurst(this.playerPos.x, this.playerPos.y + 0.15, this.playerPos.z, 0x9b8e73, 5, 2.4, 9.5, 0.25);
      }
    }
  }

  public toggleCrouch() {
    this.isCrouching = !this.isCrouching;
  }

  public triggerAttack() {
    if (this.isDowned) return;
    this.audio.unlock();
    this.swingTimer = 0.34;
    if (!this.buildModeType) this.audio.playSwing();

    if (this.buildModeType) {
      this.confirmBuild();
      return;
    }

    // Check nearest target in front of camera
    const fwd = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    const reach = this.heldItemId === 'bow' ? 42 : ITEMS[this.heldItemId]?.range || 4.0;
    let best: { kind: 'resource' | 'animal' | 'enemy' | 'player'; id: string; dist: number } | null = null;

    const consider = (kind: 'resource' | 'animal' | 'enemy' | 'player', id: string, pos: Vec3, maxDist: number) => {
      const dx = pos.x - this.playerPos.x;
      const dz = pos.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist || dist < 0.05) return;
      const dot = (dx * fwd.x + dz * fwd.z) / dist;
      if (dot < 0.35 && dist > 1.8) return;
      if (!best || dist < best.dist) best = { kind, id, dist };
    };

    for (const [id, data] of this.enemyMeshes) {
      if (data.state !== 'dead') consider('enemy', id, data.group.position, reach);
    }
    for (const [id, data] of this.animalMeshes) {
      if (data.state !== 'dead') consider('animal', id, data.group.position, reach);
    }
    for (const [id, rp] of this.remotePlayers) {
      consider('player', id, rp.group.position, Math.min(reach, 6));
    }
    if (!best && this.latestSnapshot) {
      for (const r of this.latestSnapshot.resources) {
        if (r.depletedUntil === 0) consider('resource', r.id, r.pos, 4.8);
      }
    }

    if (best) {
      const hitTarget = best as { kind: 'resource' | 'animal' | 'enemy' | 'player'; id: string };
      const isResource = hitTarget.kind === 'resource';
      const hitRes = isResource ? this.latestSnapshot?.resources.find((r) => r.id === hitTarget.id) : undefined;
      const isRockHit = hitRes?.kind === 'rock' || hitRes?.kind === 'iron_rock';
      this.audio.playHit(isResource ? (isRockHit ? 'stone' : 'wood') : 'flesh');
      this.hitstopTimer = 0.036; // tactile The Forest impact freeze frame
      this.shakeAmp = Math.min(0.32, this.shakeAmp + (isResource ? 0.075 : 0.11));

      if (isResource) {
        const resNode = this.latestSnapshot?.resources.find((r) => r.id === hitTarget.id);
        if (resNode) {
          const dx = resNode.pos.x - this.playerPos.x;
          const dz = resNode.pos.z - this.playerPos.z;
          const dl = Math.hypot(dx, dz) || 1;
          this.chopShakes.set(hitTarget.id, { amp: 0.085, time: 0, dirX: dx / dl, dirZ: dz / dl });
          const isRock = resNode.kind === 'rock' || resNode.kind === 'iron_rock';
          const burstColor = isRock ? (resNode.kind === 'iron_rock' ? 0x9ab0bd : 0x7a7e80) : resNode.kind === 'berry_bush' || resNode.kind === 'poison_bush' ? 0x3b7a38 : 0x8b623b;
          this.spawnBurst(resNode.pos.x - (dx / dl) * 0.45, groundHeightAt(resNode.pos.x, resNode.pos.z) + (isRock ? 0.7 : 1.35), resNode.pos.z - (dz / dl) * 0.45, burstColor, isRock ? 10 : 12, 4.5, 16, 0.35);
          if (isRock) {
            this.spawnBurst(resNode.pos.x - (dx / dl) * 0.45, groundHeightAt(resNode.pos.x, resNode.pos.z) + 0.8, resNode.pos.z - (dz / dl) * 0.45, 0xffd27a, 5, 5.8, 11, 0.25);
          }
        }
      } else if (hitTarget.kind === 'enemy') {
        const em = this.enemyMeshes.get(hitTarget.id);
        if (em) {
          const dx = em.group.position.x - this.playerPos.x;
          const dz = em.group.position.z - this.playerPos.z;
          const dl = Math.hypot(dx, dz) || 1;
          em.kb.set((dx / dl) * 7.5, 0, (dz / dl) * 7.5);
          em.hitFlash = 0.22;
          this.spawnBurst(em.group.position.x, em.group.position.y + 1.35, em.group.position.z, 0x8a1118, 12, 4.8, 14, 0.2);
        }
      } else if (hitTarget.kind === 'animal') {
        const am = this.animalMeshes.get(hitTarget.id);
        if (am) {
          const dx = am.group.position.x - this.playerPos.x;
          const dz = am.group.position.z - this.playerPos.z;
          const dl = Math.hypot(dx, dz) || 1;
          am.kb.set((dx / dl) * 6.5, 0, (dz / dl) * 6.5);
          am.hitFlash = 0.2;
          this.spawnBurst(am.group.position.x, am.group.position.y + 0.85, am.group.position.z, 0x9c181e, 9, 4.2, 14, 0.2);
        }
      }

      this.callbacks.onAttackHit?.(hitTarget);
    } else {
      this.audio.playHit('wood');
    }
  }

  public triggerInteract() {
    this.audio.unlock();
    if (this.buildModeType) {
      this.confirmBuild();
      return;
    }
    if (this.currentPrompt) {
      this.audio.playHit('pickup');
      this.callbacks.onInteract?.(this.currentPrompt);
    }
  }

  public getPlayerPosition(): Vec3 {
    return { x: +this.playerPos.x.toFixed(2), y: +this.playerPos.y.toFixed(2), z: +this.playerPos.z.toFixed(2) };
  }

  // ===========================================================================
  // WORLD SNAPSHOT & REAL-TIME MULTIPLAYER SYNC
  // ===========================================================================

  public syncSnapshot(snap: WorldStateSnapshot) {
    this.latestSnapshot = snap;
    this.timeOfDay = snap.timeOfDay;
    this.weather = snap.weather;
    this.weatherIntensity = snap.weatherIntensity;

    // Resources (idempotent diff)
    const activeResIds = new Set<string>();
    for (const r of snap.resources) {
      activeResIds.add(r.id);
      let mesh = this.resourceMeshes.get(r.id);
      if (!mesh) {
        mesh = buildResourceMesh(r.kind, this.materials);
        mesh.userData.kind = r.kind;
        const target = this.getResourceGlbTarget(r.kind);
        if (target && this.glb) {
          const glbInst = this.glb.instantiateNormalized(target.key, target.height, {
            yOffset: target.yOffset,
            useTargetMaxDim: target.useMaxDim,
          });
          if (glbInst) {
            mesh.clear();
            mesh.add(glbInst);
            mesh.userData.hasGlb = true;
          }
        }
        mesh.position.set(r.pos.x, r.pos.y, r.pos.z);
        mesh.rotation.y = r.rotY;
        mesh.scale.setScalar(r.scale);
        this.resourceMeshes.set(r.id, mesh);
        this.scene.add(mesh);
      }
      mesh.visible = r.depletedUntil === 0;
    }

    // Buildings
    const bIds = new Set<string>();
    for (const b of snap.buildings) {
      bIds.add(b.id);
      this.upsertBuilding(b);
    }
    for (const [id, mesh] of this.buildingMeshes) {
      if (!bIds.has(id)) {
        this.scene.remove(mesh);
        this.buildingMeshes.delete(id);
      }
    }

    // Dropped Items
    const dIds = new Set<string>();
    for (const d of snap.droppedItems) {
      dIds.add(d.id);
      this.upsertDrop(d);
    }
    for (const [id, mesh] of this.dropMeshes) {
      if (!dIds.has(id)) {
        this.scene.remove(mesh);
        this.dropMeshes.delete(id);
      }
    }

    // Animals
    for (const a of snap.animals) this.upsertAnimal(a);
    // Enemies
    for (const e of snap.enemies) this.upsertEnemy(e);
    // Other Players
    const pIds = new Set<string>();
    for (const p of snap.players) {
      if (p.id === this.selfSocketId) {
        // Place self at assigned spawn on initial sync
        if (this.mode === 'playing' && Math.hypot(this.playerPos.x - 0, this.playerPos.z - 122) < 0.2) {
          this.playerPos.set(p.pos.x, Math.max(WATER_LEVEL + 0.5, groundHeightAt(p.pos.x, p.pos.z)), p.pos.z);
        }
        continue;
      }
      pIds.add(p.id);
      this.upsertRemotePlayer(p);
    }
    for (const [id, rp] of this.remotePlayers) {
      if (!pIds.has(id)) {
        this.scene.remove(rp.group);
        this.remotePlayers.delete(id);
      }
    }
  }

  public upsertResource(node: WorldResourceNode) {
    const prev = this.latestSnapshot?.resources.find((r) => r.id === node.id);
    const wasVisible = prev ? prev.depletedUntil === 0 : false;
    if (this.latestSnapshot) {
      const idx = this.latestSnapshot.resources.findIndex((r) => r.id === node.id);
      if (idx >= 0) this.latestSnapshot.resources[idx] = node;
    }
    const mesh = this.resourceMeshes.get(node.id);
    if (mesh) {
      // Trigger dramatic The Forest tree-felling physics when a tree depletes!
      const isTree = node.kind === 'palm_tree' || node.kind === 'jungle_tree' || node.kind === 'pine_tree';
      if (wasVisible && node.depletedUntil > 0 && isTree) {
        this.audio.playTreeFall();
        this.spawnFallingTree(mesh, node);
      } else if (wasVisible && node.depletedUntil > 0) {
        this.spawnBurst(node.pos.x, groundHeightAt(node.pos.x, node.pos.z) + 0.8, node.pos.z, node.kind === 'rock' || node.kind === 'iron_rock' ? 0x707476 : 0x5d8242, 16, 5.2, 15, 0.3);
      }
      mesh.visible = node.depletedUntil === 0;
      if (mesh.visible) {
        mesh.rotation.x = 0;
        mesh.rotation.z = 0;
      }
    }
  }

  public upsertBuilding(b: WorldBuilding) {
    let mesh = this.buildingMeshes.get(b.id);
    if (!mesh) {
      mesh = buildBuildingMesh(b.type, this.materials);
      mesh.userData.type = b.type;
      if (b.type === 'campfire' && this.glb) {
        const cf = this.glb.instantiateNormalized('campfire', 1.25, { yOffset: -0.04 });
        if (cf) {
          const flame = new THREE.Mesh(
            new THREE.ConeGeometry(0.28, 0.78, 10),
            new THREE.MeshBasicMaterial({ color: 0xff9a2e, transparent: true, opacity: 0.52 }),
          );
          flame.name = 'campfire_flame';
          flame.position.y = 0.52;
          const light = new THREE.PointLight(0xff8e2e, 5.8, 22);
          light.name = 'campfire_light';
          light.position.y = 0.85;
          mesh.clear();
          mesh.add(cf, flame, light);
          mesh.userData.hasGlb = true;
        }
      }
      mesh.position.set(b.pos.x, b.pos.y, b.pos.z);
      mesh.rotation.y = b.rotY;
      this.buildingMeshes.set(b.id, mesh);
      this.scene.add(mesh);
    }
    if (b.type === 'door') {
      const pivot = mesh.getObjectByName('door_pivot');
      if (pivot) pivot.rotation.y = b.isOpen ? Math.PI * 0.48 : 0;
    }
    if (this.latestSnapshot) {
      const idx = this.latestSnapshot.buildings.findIndex((x) => x.id === b.id);
      if (idx >= 0) this.latestSnapshot.buildings[idx] = b;
      else this.latestSnapshot.buildings.push(b);
    }
  }

  public removeBuilding(id: string) {
    const mesh = this.buildingMeshes.get(id);
    if (mesh) {
      this.scene.remove(mesh);
      this.buildingMeshes.delete(id);
    }
    if (this.latestSnapshot) {
      this.latestSnapshot.buildings = this.latestSnapshot.buildings.filter((b) => b.id !== id);
    }
  }

  public upsertDrop(d: DroppedItem) {
    if (this.dropMeshes.has(d.id)) return;
    const col = ITEMS[d.itemId]?.color || '#f59e0b';
    const grp = new THREE.Group();
    const sackMat = new THREE.MeshStandardMaterial({
      color: col,
      map: this.textures.leatherAlbedo,
      bumpMap: this.textures.leatherBump,
      bumpScale: 0.03,
      emissive: col,
      emissiveIntensity: 0.16,
      roughness: 0.65,
    });
    const pouch = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.24, 6, 10), sackMat);
    pouch.rotation.z = Math.PI / 2;
    pouch.scale.set(0.82, 1.0, 0.92);
    pouch.castShadow = true;
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 12), this.materials.woodDark);
    strap.rotation.y = Math.PI / 2;
    grp.add(pouch, strap);

    const gy = Math.max(WATER_LEVEL + 0.15, groundHeightAt(d.pos.x, d.pos.z));
    grp.position.set(d.pos.x, gy + 1.15, d.pos.z);
    this.dropMeshes.set(d.id, grp);
    this.dropPhysics.set(d.id, {
      vx: (Math.random() - 0.5) * 2.6,
      vy: 3.4 + Math.random() * 1.4,
      vz: (Math.random() - 0.5) * 2.6,
      settled: false,
    });
    this.scene.add(grp);
  }

  public removeDrop(id: string) {
    const m = this.dropMeshes.get(id);
    if (m) {
      this.scene.remove(m);
      this.dropMeshes.delete(id);
      this.dropPhysics.delete(id);
    }
  }

  private upsertAnimal(a: AnimalState) {
    let entry = this.animalMeshes.get(a.id);
    if (!entry) {
      const group = buildAnimalMesh(a.species, this.materials);
      group.position.set(a.pos.x, a.pos.y, a.pos.z);
      if (this.glb) this.applyAnimalGlb(group, a.species);
      this.scene.add(group);
      entry = { group, target: new THREE.Vector3(a.pos.x, a.pos.y, a.pos.z), yaw: a.yaw, state: a.state, species: a.species, kb: new THREE.Vector3(), hitFlash: 0 };
      this.animalMeshes.set(a.id, entry);
    }
    entry.target.set(a.pos.x, a.pos.y, a.pos.z);
    entry.yaw = a.yaw;
    entry.state = a.state;
    entry.group.visible = a.state !== 'dead';
  }

  private upsertEnemy(e: EnemyState) {
    let entry = this.enemyMeshes.get(e.id);
    if (!entry) {
      const group = buildEnemyMesh(e.species, this.materials);
      group.position.set(e.pos.x, e.pos.y, e.pos.z);
      if (this.glb) this.applyEnemyGlb(group, e.species);
      this.scene.add(group);
      entry = { group, target: new THREE.Vector3(e.pos.x, e.pos.y, e.pos.z), yaw: e.yaw, state: e.state, species: e.species, kb: new THREE.Vector3(), hitFlash: 0 };
      this.enemyMeshes.set(e.id, entry);
    }
    entry.target.set(e.pos.x, e.pos.y, e.pos.z);
    entry.yaw = e.yaw;
    entry.state = e.state;
    entry.group.visible = e.state !== 'dead';
  }

  public applyWorldTick(tick: {
    timeOfDay: number;
    dayCount: number;
    weather: WeatherType;
    weatherIntensity: number;
    animals: [string, number, number, number, number, number, string][];
    enemies: [string, number, number, number, number, number, string][];
  }) {
    this.timeOfDay = tick.timeOfDay;
    this.weather = tick.weather;
    this.weatherIntensity = tick.weatherIntensity;

    for (const [id, x, y, z, yaw, _hp, state] of tick.animals) {
      const a = this.animalMeshes.get(id);
      if (!a) continue;
      a.target.set(x, y, z);
      a.yaw = yaw;
      a.state = state;
      a.group.visible = state !== 'dead';
    }
    for (const [id, x, y, z, yaw, _hp, state] of tick.enemies) {
      const e = this.enemyMeshes.get(id);
      if (!e) continue;
      e.target.set(x, y, z);
      e.yaw = yaw;
      e.state = state;
      e.group.visible = state !== 'dead';
    }
  }

  public upsertRemotePlayer(p: RemotePlayerState) {
    if (p.id === this.selfSocketId) return;
    let entry = this.remotePlayers.get(p.id);
    if (!entry) {
      const group = buildPlayerRig(p.appearance || DEFAULT_APPEARANCE, this.materials);
      group.position.set(p.pos.x, p.pos.y, p.pos.z);
      const flash = new THREE.SpotLight(0xfff1d6, 0, 26, Math.PI * 0.22, 0.5, 1.4);
      flash.position.set(0, 1.45, 0.2);
      const ft = new THREE.Object3D();
      ft.position.set(0, 1.2, 10);
      group.add(flash, ft);
      flash.target = ft;
      this.scene.add(group);
      entry = { group, state: p, targetPos: new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z), flash };
      this.remotePlayers.set(p.id, entry);
      if (this.glb?.get('soldier')) this.applySoldierGlbToRemote(entry);
    } else {
      entry.state = { ...entry.state, ...p };
      entry.targetPos.set(p.pos.x, p.pos.y, p.pos.z);
    }
    if (entry.flash) entry.flash.intensity = p.flashlightOn ? 4.2 : 0;
    if (entry.heldId !== p.heldItemId) {
      entry.heldId = p.heldItemId;
      this.attachRemoteHeldWeapon(entry, p.heldItemId);
    }
  }

  public removeRemotePlayer(id: string) {
    const entry = this.remotePlayers.get(id);
    if (entry) {
      this.scene.remove(entry.group);
      this.remotePlayers.delete(id);
    }
  }

  public updateRemotePlayerAppearance(id: string, appearance: CharacterAppearance) {
    const entry = this.remotePlayers.get(id);
    if (!entry) return;
    const oldPos = entry.group.position.clone();
    const state = { ...entry.state, appearance };
    this.scene.remove(entry.group);
    this.remotePlayers.delete(id);
    this.upsertRemotePlayer(state);
    const ne = this.remotePlayers.get(id);
    if (ne) ne.group.position.copy(oldPos);
  }

  // ===========================================================================
  // INPUT & LIFECYCLE
  // ===========================================================================

  private onKeyDown = (e: KeyboardEvent) => {
    if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
    this.keys.add(e.code);
    if (this.mode !== 'playing') return;
    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'KeyC') {
      this.toggleCrouch();
    } else if (e.code === 'KeyE') {
      this.triggerInteract();
    } else if (e.code === 'KeyF') {
      this.callbacks.onFlashlightToggle?.(!this.flashlightOn);
    } else if (e.code === 'KeyR' && this.buildModeType) {
      this.rotateBuildPreview();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.mode !== 'playing' || !this.pointerLocked) return;
    this.addLookDelta(e.movementX, e.movementY);
  };

  private onPointerDown = (e: MouseEvent) => {
    if (this.mode !== 'playing') return;
    this.audio.unlock();
    if (e.target === this.renderer.domElement && e.button === 0) {
      if (!this.pointerLocked && !('ontouchstart' in window)) {
        this.renderer.domElement.requestPointerLock?.();
      } else {
        this.triggerAttack();
      }
    }
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('mousedown', this.onPointerDown);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  private startLoop() {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;

      this.update(dt, now);
      if (this.composer) this.composer.render();
      else this.renderer.render(this.scene, this.camera);

      this.fpsAccum += dt;
      this.fpsFrames++;
      if (this.fpsAccum >= 0.6) {
        this.callbacks.onFps?.(Math.round(this.fpsFrames / this.fpsAccum));
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }

      if (this.isSoftwareGl) afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };
    tick();
  }

  private update(dt: number, nowMs: number) {
    // Animate ocean water ripples and waterfall flow
    this.textures.waterNormal.offset.x += dt * 0.035;
    this.textures.waterNormal.offset.y += dt * 0.022;
    this.waterMesh.position.y = WATER_LEVEL + Math.sin(nowMs * 0.0012) * 0.08;

    // Flicker campfire flames & lights
    const flicker = 0.88 + Math.sin(nowMs * 0.017) * 0.14 + Math.cos(nowMs * 0.031) * 0.08;
    for (const bMesh of this.buildingMeshes.values()) {
      const f = bMesh.getObjectByName('campfire_flame');
      const l = bMesh.getObjectByName('campfire_light') as THREE.PointLight | undefined;
      if (f) f.scale.set(1, flicker, 1);
      if (l) l.intensity = 5.5 * flicker;
    }

    // Dynamic 24-hour sky & lighting cycle
    const sunAngle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const dayAmt = Math.max(0, Math.min(1, sunY * 1.45 + 0.25));
    const duskAmt = Math.max(0, 1 - Math.abs(sunY) * 3.4);

    this.sunLight.position.set(
      this.playerPos.x + Math.cos(sunAngle) * 115,
      Math.max(12, sunY * 135),
      this.playerPos.z + 55,
    );
    this.sunLight.target.position.copy(this.playerPos);
    this.sunLight.intensity = 0.25 + dayAmt * 2.85;
    this.sunLight.color.set('#fff2d6').lerp(new THREE.Color('#ff9a5c'), duskAmt * 0.68).lerp(new THREE.Color('#7ca3cc'), 1 - dayAmt);

    const snowHere = getSnowFactor(this.playerPos.x, this.playerPos.z);
    const skyDay = snowHere > 0.5 ? '#b4cce0' : '#8cb9dc';
    const skyDusk = '#d48d65';
    const skyNight = '#0a121a';
    _color.set(skyNight).lerp(new THREE.Color(skyDay), dayAmt).lerp(new THREE.Color(skyDusk), duskAmt * 0.65);

    if (this.weather === 'storm' || this.weather === 'snowstorm') {
      _color.lerp(new THREE.Color('#28333a'), 0.45 * this.weatherIntensity);
      if (this.weather === 'storm') {
        this.lightningCooldown -= dt;
        if (this.lightningCooldown <= 0) {
          this.lightningCooldown = 6 + Math.random() * 11;
          this.sunLight.intensity += 4.2;
          this.audio.playThunder();
        }
      }
    }
    this.scene.background = _color.clone();
    this.fog.color.copy(_color);
    const inCave = this.currentBiome === 'cave';
    const stormAmt = this.weather === 'storm' || this.weather === 'snowstorm' ? this.weatherIntensity : this.weather === 'rain' ? 0.45 * this.weatherIntensity : 0;
    this.fog.density = inCave ? 0.028 : 0.0032 + (this.weather === 'fog' ? 0.009 : this.weather === 'snowstorm' ? 0.011 : this.weather === 'rain' || this.weather === 'storm' ? 0.0055 : 0) * this.weatherIntensity;
    this.hemiLight.intensity = inCave ? 0.24 : 0.28 + dayAmt * 0.88;

    // Update Rayleigh/Mie Sky Dome shader anchored around camera
    if (this.skyDome && this.skyUniforms) {
      this.skyDome.position.copy(this.camera.position);
      this.skyUniforms.uSunDir.value.set(Math.cos(sunAngle), Math.max(-0.2, sunY), 0.48).normalize();
      this.skyUniforms.uDayAmt.value = dayAmt;
      this.skyUniforms.uDuskAmt.value = duskAmt;
      this.skyUniforms.uStormAmt.value = stormAmt;
      this.skyUniforms.uTime.value = nowMs * 0.001;
    }

    // Animated scrolling water ripples & cascading waterfall foam
    this.textures.waterNormal.offset.x += dt * 0.032;
    this.textures.waterNormal.offset.y += dt * 0.021;
    this.textures.waterfallAlbedo.offset.y += dt * 0.65;

    // Realistic surface wetness during and after rain
    const isRainingNow = this.weather === 'rain' || this.weather === 'storm';
    this.wetness = isRainingNow ? Math.min(1, this.wetness + dt * 0.15) : Math.max(0, this.wetness - dt * 0.035);
    if (this.terrainMat) {
      this.terrainMat.roughness = 0.9 - this.wetness * 0.42;
    }
    this.materials.stone.roughness = 0.9 - this.wetness * 0.38;
    this.materials.wood.roughness = 0.86 - this.wetness * 0.35;

    // Drift subtle fireflies / golden dust motes near player
    if (this.fireflyPoints) {
      this.fireflyPoints.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      const fm = this.fireflyPoints.material as THREE.PointsMaterial;
      fm.opacity = inCave ? 0.42 : dayAmt < 0.45 ? 0.85 : 0.24;
      const fa = this.fireflyPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fa.count; i++) {
        fa.setY(i, fa.getY(i) + Math.sin(nowMs * 0.0015 + i) * dt * 0.28);
      }
      fa.needsUpdate = true;
    }

    // Rain / Snow particles anchored around camera
    const showSnow = this.weather === 'snowstorm' || (snowHere > 0.5 && (this.weather === 'rain' || this.weather === 'storm'));
    const showRain = !showSnow && (this.weather === 'rain' || this.weather === 'storm');
    this.rainPoints.visible = showRain;
    this.snowPoints.visible = showSnow;
    if (showRain) {
      this.rainPoints.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      const arr = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < arr.count; i++) {
        let y = arr.getY(i) - dt * 26;
        if (y < -2) y = 24;
        arr.setY(i, y);
      }
      arr.needsUpdate = true;
    }
    if (showSnow) {
      this.snowPoints.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      const arr = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < arr.count; i++) {
        let y = arr.getY(i) - dt * 4.5;
        let x = arr.getX(i) + Math.sin(nowMs * 0.001 + i) * dt * 1.4;
        if (y < -2) y = 24;
        arr.setXY(i, x, y);
      }
      arr.needsUpdate = true;
    }

    // Drift sky clouds gently across horizon
    for (const child of this.cloudsGroup.children) {
      child.position.x += (child.userData.speed || 2.0) * dt;
      if (child.position.x > 640) child.position.x = -640;
    }

    // Animate rising smoke plume over Flight 408 burning turbine engine
    if (this.smokePoints) {
      const baseY = groundHeightAt(0, 122) + 2.3;
      const posAttr = this.smokePoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.smokeData.length; i++) {
        const d = this.smokeData[i];
        d.life += dt * d.speed;
        if (d.life >= 1) d.life -= 1;
        const swirl = Math.sin(nowMs * 0.0011 + i * 0.7) * 0.9 * d.life;
        posAttr.setXYZ(
          i,
          5.4 + d.ox + d.life * 9.5 * d.drift + swirl,
          baseY + d.life * 36,
          123.5 + d.oz + d.life * 3.8,
        );
      }
      posAttr.needsUpdate = true;
    }

    if (this.mode === 'menu') {
      // Dramatic cinematic orbit showcasing the sculpted Flight 408 airliner wreck, smoke plume & island peaks
      const t = nowMs * 0.00016;
      const cx = Math.sin(t) * 26;
      const cz = 122 + Math.cos(t) * 22;
      this.camera.position.set(cx, groundHeightAt(cx, cz) + 8.6, cz);
      this.camera.lookAt(0, groundHeightAt(0, 120) + 2.8, 120);
      this.timeOfDay = 17.4; // rich golden hour highlighting hull reflections and clouds
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      dt *= 0.14; // brief heavy impact freeze-frame feel
    }

    // Subtle realistic campfire flame flicker & warm dancing firelight
    for (const bm of this.buildingMeshes.values()) {
      const fl = bm.getObjectByName('campfire_flame');
      const lt = bm.getObjectByName('campfire_light') as THREE.PointLight | undefined;
      if (fl) {
        const flicker = Math.sin(nowMs * 0.017 + bm.position.x) * 0.14 + Math.cos(nowMs * 0.029 + bm.position.z) * 0.09;
        fl.scale.set(1 - flicker * 0.35, 1 + flicker * 1.15, 1 - flicker * 0.35);
        fl.rotation.z = flicker * 0.45;
      }
      if (lt) {
        lt.intensity = 4.0 + Math.sin(nowMs * 0.014 + bm.position.x) * 0.75 + Math.cos(nowMs * 0.031) * 0.35;
      }
    }

    this.windTime += dt * (this.weather === 'storm' || this.weather === 'snowstorm' ? 2.6 : this.weather === 'rain' ? 1.7 : 1.0);
    this.grassWindUniform.value = this.windTime;
    this.updatePhysicsFX(dt, nowMs);
    this.updatePlayer(dt, nowMs);
    this.updateEntities(dt, nowMs);
    this.updateBuildPreview();
    this.updateInteractionPrompt();
    // Calculate spatial proximity to ocean shore & nearest campfire for realistic soundscape
    const distFromOrigin = Math.hypot(this.playerPos.x, this.playerPos.z);
    const oceanProx = Math.max(0, Math.min(1, (distFromOrigin - (WORLD_RADIUS - 150)) / 140));
    let fireProx = 0;
    for (const [id, bm] of this.buildingMeshes) {
      const b = this.latestSnapshot?.buildings.find((x) => x.id === id);
      if (b?.type === 'campfire') {
        const d = Math.hypot(bm.position.x - this.playerPos.x, bm.position.z - this.playerPos.z);
        fireProx = Math.max(fireProx, Math.max(0, 1 - d / 18));
      }
    }
    this.audio.updateAmbience(dayAmt < 0.28, snowHere > 0.5, inCave, showRain ? this.weatherIntensity : 0, oceanProx, fireProx, dt);

    // Subtle heartbeat when downed & occasional distant wildlife calls
    if (this.isDowned) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = 1.05;
        this.audio.playHeartbeat();
      }
    }
    this.wildlifeCallTimer -= dt;
    if (this.wildlifeCallTimer <= 0 && !inCave) {
      this.wildlifeCallTimer = 18 + Math.random() * 24;
      for (const a of this.animalMeshes.values()) {
        if ((a.species === 'wolf' || a.species === 'bear') && a.state !== 'dead') {
          const d = a.group.position.distanceTo(this.playerPos);
          if (d < 85) {
            this.audio.playAnimalCall(a.species);
            break;
          }
        }
      }
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number, speed: number, gravity: number, bounce: number) {
    let mat = this.particleMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.particleMats.set(colorHex, mat);
    }
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 140) {
        const old = this.particles.shift();
        if (old) this.scene.remove(old.mesh);
      }
      const mesh = new THREE.Mesh(this.sharedParticleGeo, mat);
      const s = 0.65 + Math.random() * 1.15;
      mesh.scale.setScalar(s);
      mesh.position.set(x + (Math.random() - 0.5) * 0.25, y + (Math.random() - 0.5) * 0.25, z + (Math.random() - 0.5) * 0.25);
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const vel = new THREE.Vector3(Math.cos(ang) * spd, (0.4 + Math.random() * 0.9) * spd, Math.sin(ang) * spd);
      this.scene.add(mesh);
      this.particles.push({ mesh, vel, life: 0, maxLife: 0.45 + Math.random() * 0.65, gravity, bounce });
    }
  }

  private spawnFallingTree(sourceMesh: THREE.Group, node: WorldResourceNode) {
    const clone = sourceMesh.clone(true);
    clone.visible = true;
    const basePos = new THREE.Vector3(node.pos.x, groundHeightAt(node.pos.x, node.pos.z), node.pos.z);
    clone.position.copy(basePos);
    clone.rotation.set(0, node.rotY, 0);
    clone.scale.setScalar(node.scale);
    this.scene.add(clone);

    // Fall away from the player like The Forest
    const dx = node.pos.x - this.playerPos.x;
    const dz = node.pos.z - this.playerPos.z;
    const dl = Math.hypot(dx, dz) || 1;
    const fallDir = new THREE.Vector3(dx / dl, 0, dz / dl);
    // Rotation axis perpendicular to fall direction (up x fallDir)
    const axis = new THREE.Vector3(0, 1, 0).cross(fallDir).normalize();

    this.fallingTrees.push({
      obj: clone,
      axis,
      baseQuat: clone.quaternion.clone(),
      angle: 0.04,
      angVel: 0.55,
      bounced: false,
      life: 0,
      kind: node.kind,
      basePos,
      fallDir,
    });
    this.shakeAmp = Math.min(0.35, this.shakeAmp + 0.09);
  }

  private resolveCollisions() {
    const playerR = 0.55;
    const pushOut = (cx: number, cz: number, r: number) => {
      const dx = this.playerPos.x - cx;
      const dz = this.playerPos.z - cz;
      const minD = playerR + r;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.00001) {
        const d = Math.sqrt(dSq);
        const push = minD - d;
        this.playerPos.x += (dx / d) * push;
        this.playerPos.z += (dz / d) * push;
      }
    };

    // Static world landmarks
    for (const lc of this.landmarkColliders) {
      pushOut(lc.x, lc.z, lc.r);
    }

    // Active trees, rocks, generators & bunker door
    if (this.latestSnapshot) {
      for (const r of this.latestSnapshot.resources) {
        if (r.depletedUntil > 0) continue;
        const rad =
          r.kind === 'palm_tree' || r.kind === 'jungle_tree' || r.kind === 'pine_tree'
            ? 0.42 * r.scale
            : r.kind === 'rock' || r.kind === 'iron_rock'
              ? 1.05 * r.scale
              : r.kind === 'generator'
                ? 1.45
                : r.kind === 'bunker_door'
                  ? 2.2
                  : 0;
        if (rad > 0 && Math.abs(this.playerPos.x - r.pos.x) < 4 && Math.abs(this.playerPos.z - r.pos.z) < 4) {
          pushOut(r.pos.x, r.pos.z, rad);
        }
      }

      // Player-built structures (walls, fences, closed doors, storage, watchtowers)
      for (const b of this.latestSnapshot.buildings) {
        if (Math.abs(this.playerPos.x - b.pos.x) > 4.2 || Math.abs(this.playerPos.z - b.pos.z) > 4.2) continue;
        if (b.type === 'foundation' || b.type === 'roof' || b.type === 'stairs' || b.type === 'trap' || b.type === 'campfire') continue;
        if (b.type === 'door' && b.isOpen) continue; // open door lets you pass freely!
        if (b.type === 'storage' || b.type === 'water_collector') {
          pushOut(b.pos.x, b.pos.z, 0.72);
          continue;
        }
        if (b.type === 'wall' || b.type === 'window' || b.type === 'fence' || b.type === 'door') {
          // Oriented line-segment collision along wall plane
          const dx = this.playerPos.x - b.pos.x;
          const dz = this.playerPos.z - b.pos.z;
          const c = Math.cos(-b.rotY);
          const s = Math.sin(-b.rotY);
          const lx = dx * c - dz * s;
          const lz = dx * s + dz * c;
          if (Math.abs(lx) < 2.05 && Math.abs(lz) < 0.78) {
            const sign = lz >= 0 ? 1 : -1;
            const push = (0.78 - Math.abs(lz)) * sign;
            const wc = Math.cos(b.rotY);
            const ws = Math.sin(b.rotY);
            this.playerPos.x += -ws * push;
            this.playerPos.z += wc * push;
          }
        }
      }
    }
  }

  private updatePhysicsFX(dt: number, nowMs: number) {
    // 1) Dynamic wind sway + chop wobble recoil on nearby trees
    const windStrength = this.weather === 'storm' || this.weather === 'snowstorm' ? 0.068 : this.weather === 'rain' ? 0.036 : 0.015;
    if (this.latestSnapshot) {
      for (const r of this.latestSnapshot.resources) {
        if (r.depletedUntil > 0) continue;
        if (r.kind !== 'palm_tree' && r.kind !== 'jungle_tree' && r.kind !== 'pine_tree') continue;
        const mesh = this.resourceMeshes.get(r.id);
        if (!mesh || !mesh.visible) continue;
        const dist = Math.hypot(r.pos.x - this.playerPos.x, r.pos.z - this.playerPos.z);
        if (dist > 95) continue;
        const swayX = Math.sin(this.windTime * 1.15 + r.pos.x * 0.17) * windStrength;
        const swayZ = Math.cos(this.windTime * 0.92 + r.pos.z * 0.19) * windStrength * 0.75;
        let chopX = 0;
        let chopZ = 0;
        const cs = this.chopShakes.get(r.id);
        if (cs) {
          cs.time += dt;
          cs.amp = Math.max(0, cs.amp - dt * 0.24);
          const osc = Math.sin(cs.time * 42) * cs.amp;
          chopX = cs.dirZ * osc;
          chopZ = -cs.dirX * osc;
          if (cs.amp <= 0.002) this.chopShakes.delete(r.id);
        }
        mesh.rotation.x = swayX + chopX;
        mesh.rotation.z = swayZ + chopZ;
      }
    }

    // 2) The Forest Tree-Felling Rigid Physics -> Crash -> Rolling Logs!
    for (let i = this.fallingTrees.length - 1; i >= 0; i--) {
      const ft = this.fallingTrees[i];
      ft.life += dt;
      if (ft.angle < Math.PI * 0.49) {
        ft.angVel += 11.5 * Math.sin(Math.max(0.16, ft.angle)) * dt;
        ft.angle += ft.angVel * dt;
        if (ft.angle >= Math.PI * 0.49) {
          ft.angle = Math.PI * 0.49;
          if (!ft.bounced) {
            ft.bounced = true;
            ft.angVel = -ft.angVel * 0.22;
            const impactX = ft.basePos.x + ft.fallDir.x * 4.8;
            const impactZ = ft.basePos.z + ft.fallDir.z * 4.8;
            const impactY = groundHeightAt(impactX, impactZ);
            this.audio.playHit('wood');
            this.shakeAmp = Math.min(0.48, this.shakeAmp + 0.26);
            // Leaf & dust slam explosion!
            this.spawnBurst(impactX, impactY + 0.6, impactZ, ft.kind === 'pine_tree' ? 0x1e4a38 : 0x3b7a38, 18, 6.2, 12, 0.25);
            this.spawnBurst(impactX, impactY + 0.3, impactZ, 0x8f7a5a, 10, 4.5, 11, 0.2);

            // Break trunk into 3 bouncing rolling logs down the slope!
            for (let l = 0; l < 3; l++) {
              const log = new THREE.Mesh(this.sharedLogGeo, ft.kind === 'palm_tree' ? this.materials.palmBark : this.materials.bark);
              log.castShadow = true;
              log.receiveShadow = true;
              const d = 1.6 + l * 2.1;
              const lx = ft.basePos.x + ft.fallDir.x * d;
              const lz = ft.basePos.z + ft.fallDir.z * d;
              log.position.set(lx, groundHeightAt(lx, lz) + 0.55 + l * 0.12, lz);
              log.rotation.order = 'YXZ';
              log.rotation.z = Math.PI / 2;
              log.rotation.y = Math.atan2(ft.fallDir.x, ft.fallDir.z) + (Math.random() - 0.5) * 0.4;
              this.scene.add(log);
              this.rollingLogs.push({
                mesh: log,
                vel: new THREE.Vector3(ft.fallDir.x * (1.5 + Math.random()) + (Math.random() - 0.5) * 1.4, 2.4 + Math.random() * 1.8, ft.fallDir.z * (1.5 + Math.random()) + (Math.random() - 0.5) * 1.4),
                radius: 0.24,
                life: 0,
              });
            }
          }
        }
      }
      const q = new THREE.Quaternion().setFromAxisAngle(ft.axis, ft.angle);
      ft.obj.quaternion.copy(q).multiply(ft.baseQuat);
      if (ft.bounced && ft.life > 1.35) {
        this.scene.remove(ft.obj);
        this.fallingTrees.splice(i, 1);
      }
    }

    // 3) Rolling Physics Logs settling along terrain slope
    for (let i = this.rollingLogs.length - 1; i >= 0; i--) {
      const rl = this.rollingLogs[i];
      rl.life += dt;
      const gx = groundHeightAt(rl.mesh.position.x + 0.4, rl.mesh.position.z) - groundHeightAt(rl.mesh.position.x - 0.4, rl.mesh.position.z);
      const gz = groundHeightAt(rl.mesh.position.x, rl.mesh.position.z + 0.4) - groundHeightAt(rl.mesh.position.x, rl.mesh.position.z - 0.4);
      // Downhill gravity acceleration along slope
      rl.vel.x -= gx * 9.2 * dt;
      rl.vel.z -= gz * 9.2 * dt;
      rl.vel.y -= 18 * dt;
      rl.mesh.position.addScaledVector(rl.vel, dt);

      const floorY = groundHeightAt(rl.mesh.position.x, rl.mesh.position.z) + rl.radius;
      if (rl.mesh.position.y < floorY) {
        rl.mesh.position.y = floorY;
        if (rl.vel.y < -1.0) {
          rl.vel.y = -rl.vel.y * 0.34;
        } else {
          rl.vel.y = 0;
        }
        rl.vel.x *= Math.max(0, 1 - dt * 2.8);
        rl.vel.z *= Math.max(0, 1 - dt * 2.8);
        rl.mesh.rotation.x += (Math.hypot(rl.vel.x, rl.vel.z) * dt) / rl.radius;
      }
      if (rl.life > 18) {
        this.scene.remove(rl.mesh);
        this.rollingLogs.splice(i, 1);
      }
    }

    // 4) Dropped Item Satchel Bounce Physics
    for (const [id, mesh] of this.dropMeshes) {
      const phys = this.dropPhysics.get(id);
      if (!phys) continue;
      if (!phys.settled) {
        phys.vy -= 17 * dt;
        mesh.position.x += phys.vx * dt;
        mesh.position.y += phys.vy * dt;
        mesh.position.z += phys.vz * dt;
        const gy = Math.max(WATER_LEVEL + 0.15, groundHeightAt(mesh.position.x, mesh.position.z)) + 0.18;
        if (mesh.position.y <= gy) {
          mesh.position.y = gy;
          if (Math.abs(phys.vy) > 1.2) {
            phys.vy = -phys.vy * 0.38;
            phys.vx *= 0.6;
            phys.vz *= 0.6;
          } else {
            phys.vy = 0;
            phys.vx = 0;
            phys.vz = 0;
            phys.settled = true;
          }
        }
        mesh.rotation.y += dt * 1.8;
      } else {
        const gy = Math.max(WATER_LEVEL + 0.15, groundHeightAt(mesh.position.x, mesh.position.z)) + 0.18;
        mesh.position.y = gy + Math.sin(nowMs * 0.0025 + mesh.position.x) * 0.04;
      }
    }

    // 5) Dynamic Particle Pool (chips, sparks, blood, leaves, dust, splashes, embers)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 5;
      const gy = groundHeightAt(p.mesh.position.x, p.mesh.position.z) + 0.05;
      if (p.gravity > 0 && p.mesh.position.y < gy) {
        p.mesh.position.y = gy;
        p.vel.y = -p.vel.y * p.bounce;
        p.vel.x *= 0.68;
        p.vel.z *= 0.68;
      }
      const fade = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(fade * 1.1);
    }

    // 6) Rising Campfire Embers drifting in the wind
    this.emberTimer += dt;
    if (this.emberTimer > 0.24 && this.latestSnapshot) {
      this.emberTimer = 0;
      for (const b of this.latestSnapshot.buildings) {
        if (b.type !== 'campfire') continue;
        if (Math.hypot(b.pos.x - this.playerPos.x, b.pos.z - this.playerPos.z) > 45) continue;
        this.spawnBurst(b.pos.x, b.pos.y + 0.7, b.pos.z, 0xff9f2e, 1, 1.4, -2.6, 0);
      }
    }

    // Decay screen shake & hard landing compression
    this.shakeTime += dt * 36;
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 1.45);
    this.landingDip = THREE.MathUtils.damp(this.landingDip, 0, 9, dt);
  }

  private updatePlayer(dt: number, nowMs: number) {
    // The Forest-style crash awakening sequence (lying on sand, blinking open, glancing at wreckage & belly, pushing up)
    if (this.introActive) {
      this.introTime += dt;
      const t = this.introTime;
      const smooth = (a: number, b: number) => {
        const u = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
        return u * u * (3 - 2 * u);
      };

      // Eyelid blink curve (1 = closed black, 0 = fully open)
      let eyelid = 0;
      if (t < 0.7) eyelid = 1.0;
      else if (t < 1.4) eyelid = THREE.MathUtils.lerp(1.0, 0.24, smooth(0.7, 1.4));
      else if (t < 1.85) eyelid = THREE.MathUtils.lerp(0.24, 0.88, smooth(1.4, 1.85));
      else if (t < 2.95) eyelid = THREE.MathUtils.lerp(0.88, 0.0, smooth(1.85, 2.95));

      if (Math.abs(eyelid - this.lastEyelidSent) > 0.015) {
        this.lastEyelidSent = eyelid;
        this.callbacks.onIntroStateChange?.(true, eyelid);
      }

      const groundY = groundHeightAt(this.playerPos.x, this.playerPos.z);
      this.playerPos.y = groundY;

      // Head orientation: wake up gazing sideways at sky & Flight 408, glance down at belly/hands, then rise up
      let eyeY = 0.36;
      let roll = 0.42;
      let yaw = Math.PI + 0.35;
      let pitch = 0.32;

      if (t < 2.0) {
        yaw = Math.PI + 0.35 - smooth(1.0, 2.0) * 0.55;
        pitch = 0.32 + Math.sin(t * 2.1) * 0.04;
      } else if (t < 3.4) {
        // Glance down at burning engine & own bruised chest/belly
        const k = smooth(2.0, 3.0);
        yaw = Math.PI - 0.20 + smooth(2.5, 3.4) * 0.12;
        pitch = THREE.MathUtils.lerp(0.32, -0.58, k);
        roll = THREE.MathUtils.lerp(0.42, 0.18, k);
      } else {
        // Push up off the sand into standing survival stance
        const k = smooth(3.4, 5.6);
        eyeY = THREE.MathUtils.lerp(0.36, 1.68, k);
        pitch = THREE.MathUtils.lerp(-0.58, -0.06, k);
        yaw = THREE.MathUtils.lerp(Math.PI - 0.08, Math.PI, k);
        roll = THREE.MathUtils.lerp(0.18, 0, k) + Math.sin(k * Math.PI) * 0.06;
      }

      this.playerYaw = yaw;
      this.playerPitch = pitch;
      this.currentEyeH = eyeY;

      const shake = (1 - smooth(0, 4.5)) * 0.015;
      this.camera.position.set(
        this.playerPos.x + Math.sin(t * 14) * shake,
        groundY + eyeY + Math.cos(t * 11) * shake,
        this.playerPos.z,
      );
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = yaw;
      this.camera.rotation.x = pitch;
      this.camera.rotation.z = roll;

      // Keep sculpted torso & legs anchored underneath player so looking down shows chest/belly/legs
      const torsoOff = 0.12;
      this.fpLegs.visible = this.cameraMode === 'first';
      this.fpLegs.position.set(
        this.playerPos.x + Math.sin(yaw) * torsoOff,
        groundY - Math.max(0, 1.25 - eyeY) * 0.42,
        this.playerPos.z + Math.cos(yaw) * torsoOff,
      );
      this.fpLegs.rotation.y = yaw;

      // Hands braced out in front during push-up
      const brace = smooth(2.6, 3.8) * (1 - smooth(4.5, 5.6));
      this.fpLeftArm.position.set(-0.34 + brace * 0.08, -0.35 + brace * 0.12, -0.42 + brace * 0.08);
      this.fpLeftArm.rotation.x = brace * -0.55;
      this.fpRightArm.position.set(0.32 - brace * 0.08, -0.33 + brace * 0.12, -0.44 + brace * 0.08);
      this.fpRightArm.rotation.x = brace * -0.55;

      if (t >= 5.8) {
        this.introActive = false;
        this.lastEyelidSent = 0;
        this.callbacks.onIntroStateChange?.(false, 0);
      }
      return;
    }

    let moveX = this.touchMove.x;
    let moveZ = this.touchMove.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;

    const inputLen = Math.hypot(moveX, moveZ);
    if (inputLen > 1) {
      moveX /= inputLen;
      moveZ /= inputLen;
    }

    this.isRunning = !this.isDowned && !this.isCrouching && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchRun) && inputLen > 0.1;

    // Terrain slope normal calculation for realistic uphill drag & steep cliff sliding
    const eps = 0.65;
    const hL = groundHeightAt(this.playerPos.x - eps, this.playerPos.z);
    const hR = groundHeightAt(this.playerPos.x + eps, this.playerPos.z);
    const hD = groundHeightAt(this.playerPos.x, this.playerPos.z - eps);
    const hU = groundHeightAt(this.playerPos.x, this.playerPos.z + eps);
    const gradX = (hR - hL) / (eps * 2);
    const gradZ = (hU - hD) / (eps * 2);
    const slope = Math.hypot(gradX, gradZ);

    const sin = Math.sin(this.playerYaw);
    const cos = Math.cos(this.playerYaw);
    const worldDx = moveX * cos + moveZ * sin;
    const worldDz = -moveX * sin + moveZ * cos;

    // Uphill speed penalty like The Forest
    const uphillDot = worldDx * gradX + worldDz * gradZ;
    const slopeFactor = uphillDot > 0 ? Math.max(0.58, 1 - uphillDot * 0.42) : 1.0 + Math.min(0.18, -uphillDot * 0.15);
    const targetSpeed = (this.isDowned ? 1.2 : this.isSwimming ? 4.4 : this.isCrouching ? 3.2 : this.isRunning ? 10.6 : 6.2) * slopeFactor;

    // Smooth horizontal inertia & damping (snappy grounded, floaty airborne, heavy drag in water)
    const accel = this.isSwimming ? 4.8 : this.onGround ? 11.5 : 3.2;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, worldDx * targetSpeed, accel, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, worldDz * targetSpeed, accel, dt);

    // Steep rocky cliff sliding downhill!
    if (this.onGround && !this.isSwimming && slope > 0.62) {
      const slideForce = (slope - 0.52) * 14;
      this.playerVel.x -= (gradX / slope) * slideForce * dt;
      this.playerVel.z -= (gradZ / slope) * slideForce * dt;
      if (Math.random() < 0.25) {
        this.spawnBurst(this.playerPos.x, this.playerPos.y + 0.12, this.playerPos.z, 0x9b8e73, 1, 1.8, 12, 0.2);
      }
    }

    const nx = this.playerPos.x + this.playerVel.x * dt;
    const nz = this.playerPos.z + this.playerVel.z * dt;
    if (Math.hypot(nx, nz) < WORLD_RADIUS + 26) {
      this.playerPos.x = nx;
      this.playerPos.z = nz;
    }

    // Solid cylinder/box collisions against trees, rocks, landmarks & buildings
    this.resolveCollisions();

    const groundY = groundHeightAt(this.playerPos.x, this.playerPos.z);
    const waterY = getWaterHeightAt(this.playerPos.x, this.playerPos.z);
    this.wasSwimming = this.isSwimming;
    this.isSwimming = groundY < waterY - 0.9;

    // Splash burst & audio entering water!
    if (this.isSwimming && !this.wasSwimming) {
      this.audio.playWaterSplash(Math.min(1.2, Math.max(0.55, -this.peakFallVel / 12)));
      this.spawnBurst(this.playerPos.x, waterY + 0.15, this.playerPos.z, 0xc7ecf7, 14, 4.2, 11, 0.1);
      this.peakFallVel = 0; // water cushions falls safely!
    }

    const waveBob = this.isSwimming ? Math.sin(nowMs * 0.0028) * 0.09 : 0;
    const floorY = this.isSwimming ? waterY - 0.62 + waveBob : groundY;
    if (!this.isSwimming) {
      if (this.onGround) {
        this.coyoteTimer = 0.14;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
        this.peakFallVel = Math.min(this.peakFallVel, this.playerVel.y);
      }
      this.playerVel.y -= 21.5 * dt;
      this.playerPos.y += this.playerVel.y * dt;
      if (this.playerPos.y <= floorY) {
        if (!this.onGround && this.peakFallVel < -10.5) {
          const impactMag = Math.min(1, (-this.peakFallVel - 10) / 10);
          this.landingDip = Math.min(0.42, this.landingDip + 0.18 + impactMag * 0.25);
          this.shakeAmp = Math.min(0.35, this.shakeAmp + 0.08 + impactMag * 0.2);
          this.audio.playLand(impactMag);
          this.spawnBurst(this.playerPos.x, floorY + 0.1, this.playerPos.z, 0x9b8e73, 7, 3.0, 11, 0.2);
          if (this.peakFallVel < -14.8 && !this.isDowned) {
            const dmg = Math.min(60, Math.round((-this.peakFallVel - 13.5) * 4.5));
            this.callbacks.onFallDamage?.(dmg);
          }
        }
        this.playerPos.y = floorY;
        this.playerVel.y = 0;
        this.onGround = true;
        this.peakFallVel = 0;
      } else if (this.playerPos.y > floorY + 0.35) {
        this.onGround = false;
      }
    } else {
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, floorY, 6, dt);
      this.playerVel.y = 0;
      this.onGround = true;
    }

    // Update biome + ambient temp
    const biome = getBiomeAt(this.playerPos.x, this.playerPos.z);
    if (biome !== this.currentBiome) {
      this.currentBiome = biome;
    }
    this.callbacks.onBiomeChange?.(biome, getAmbientTemperature(this.playerPos.x, this.playerPos.z, this.timeOfDay, this.weather));

    // Footstep sound & head bob scaled by actual physical speed
    const moveMag = Math.min(1.2, Math.hypot(this.playerVel.x, this.playerVel.z) / 6.2);
    if (moveMag > 0.12 && this.onGround && !this.isDowned) {
      const rate = this.isRunning ? 13 : 8.5;
      this.bobTimer += dt * rate;
      this.stepTimer += dt * (this.isRunning ? 1.6 : 1.0);
      if (this.stepTimer > 0.44 && !this.isSwimming) {
        this.stepTimer = 0;
        const shallowWater = groundY < waterY + 0.22;
        this.audio.playFootstep(shallowWater ? 'water' : biome === 'snow' ? 'snow' : biome === 'beach' ? 'sand' : biome === 'cave' ? 'stone' : 'grass');
      }
    } else {
      this.bobTimer = THREE.MathUtils.damp(this.bobTimer, 0, 6, dt);
    }

    // Smooth camera positioning with crouch interpolation, landing dip & screen shake
    const targetEyeH = this.isDowned ? 0.65 : this.isCrouching ? 1.05 : 1.68;
    this.currentEyeH = THREE.MathUtils.damp(this.currentEyeH, targetEyeH, 10, dt);
    const bobOffset = Math.sin(this.bobTimer) * (this.isRunning ? 0.08 : 0.04) * moveMag;
    const shakeX = Math.sin(this.shakeTime * 1.13) * this.shakeAmp * 0.16;
    const shakeY = Math.cos(this.shakeTime * 1.47) * this.shakeAmp * 0.14;
    const shakeRot = Math.sin(this.shakeTime * 0.91) * this.shakeAmp * 0.08;

    if (this.cameraMode === 'first') {
      this.camera.position.set(this.playerPos.x + shakeX, this.playerPos.y + this.currentEyeH + bobOffset - this.landingDip + shakeY, this.playerPos.z);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.playerYaw + shakeX * 0.06;
      this.camera.rotation.x = this.playerPitch + shakeY * 0.05;
      this.camera.rotation.z = Math.cos(this.bobTimer * 0.5) * 0.008 * moveMag + shakeRot;

      // Keep full sculpted torso, belly, belt & legs anchored slightly behind eye center
      const backOff = this.isCrouching ? 0.15 : 0.115;
      this.fpLegs.position.set(
        this.playerPos.x + Math.sin(this.playerYaw) * backOff,
        this.playerPos.y - (this.isCrouching ? 0.24 : 0.0) - this.landingDip * 0.35,
        this.playerPos.z + Math.cos(this.playerYaw) * backOff,
      );
      this.fpLegs.rotation.y = this.playerYaw;
      const fpTorso = this.fpLegs.getObjectByName('fp_torso');
      const fpBreath = Math.sin(nowMs * 0.0022);
      if (fpTorso) {
        fpTorso.scale.set(1 + fpBreath * 0.012, 1 + fpBreath * 0.007, 1 + fpBreath * 0.024);
        fpTorso.rotation.x = this.isCrouching ? -0.22 : this.isRunning ? -0.09 : 0;
      }
      const legL = this.fpLegs.getObjectByName('fp_leg_l');
      const legR = this.fpLegs.getObjectByName('fp_leg_r');
      if (legL && legR) {
        if (this.isSwimming) {
          const kick = Math.sin(nowMs * 0.0075) * 0.42;
          legL.rotation.x = 0.55 + kick;
          legR.rotation.x = 0.55 - kick;
        } else {
          legL.rotation.x = Math.sin(this.bobTimer) * 0.44 * moveMag;
          legR.rotation.x = -Math.sin(this.bobTimer) * 0.44 * moveMag;
        }
      }
    } else {
      const dist = 4.6;
      const camX = this.playerPos.x + Math.sin(this.playerYaw) * Math.cos(this.playerPitch * 0.5) * dist;
      const camZ = this.playerPos.z + Math.cos(this.playerYaw) * Math.cos(this.playerPitch * 0.5) * dist;
      const camY = Math.max(groundHeightAt(camX, camZ) + 0.8, this.playerPos.y + 2.5 - Math.sin(this.playerPitch) * 2.2);
      this.camera.position.lerp(_v3A.set(camX, camY, camZ), Math.min(1, dt * 12));
      this.camera.lookAt(this.playerPos.x, this.playerPos.y + 1.45, this.playerPos.z);
      this.tpAvatar.position.copy(this.playerPos);
      this.tpAvatar.rotation.y = this.playerYaw + Math.PI;
      const tSw = Math.sin(this.bobTimer) * 0.58 * moveMag;
      const tLL = this.tpAvatar.getObjectByName('leg_l');
      const tLR = this.tpAvatar.getObjectByName('leg_r');
      const tAL = this.tpAvatar.getObjectByName('arm_l');
      const tAR = this.tpAvatar.getObjectByName('arm_r');
      if (this.isSwimming) {
        const stroke = Math.sin(nowMs * 0.0046);
        this.tpAvatar.rotation.x = -0.95;
        if (tLL) tLL.rotation.x = stroke * 0.42;
        if (tLR) tLR.rotation.x = -stroke * 0.42;
        if (tAL) {
          tAL.rotation.x = -0.65 + stroke * 0.7;
          tAL.rotation.z = 0.42 + Math.cos(nowMs * 0.0046) * 0.25;
        }
        if (tAR) {
          tAR.rotation.x = -0.65 - stroke * 0.7;
          tAR.rotation.z = -0.42 - Math.cos(nowMs * 0.0046) * 0.25;
        }
      } else {
        this.tpAvatar.rotation.x = this.isDowned ? -1.45 : this.isRunning ? -0.14 : this.isCrouching ? -0.24 : 0;
        if (tLL) tLL.rotation.x = tSw;
        if (tLR) tLR.rotation.x = -tSw;
        if (tAL) {
          tAL.rotation.x = -tSw * 0.78;
          tAL.rotation.z = 0;
        }
        if (tAR) {
          tAR.rotation.x = this.swingTimer > 0 ? -Math.sin((this.swingTimer / 0.34) * Math.PI) * 1.45 : tSw * 0.78;
          tAR.rotation.z = 0;
        }
      }
      // Subtle lifelike chest breathing & gentle head pitch tracking
      const breath = Math.sin(nowMs * 0.0022);
      const tTorso = this.tpAvatar.getObjectByName('torso');
      if (tTorso) tTorso.scale.set(1 + breath * 0.012, 1 + breath * 0.008, 1 + breath * 0.022);
      const tHead = this.tpAvatar.getObjectByName('head');
      if (tHead) tHead.rotation.x = THREE.MathUtils.clamp(-this.playerPitch * 0.55, -0.5, 0.5) + breath * 0.018;
    }

    // Equip weapon draw raise timer
    if (this.equipTimer > 0) this.equipTimer = Math.max(0, this.equipTimer - dt);
    const equipDrop = Math.pow(this.equipTimer / 0.28, 2) * 0.28;
    const armBreath = Math.sin(nowMs * 0.0022) * 0.007;

    // First-person 3-phase melee swing (windup -> fast slash -> follow-through) & swim/sprint arm animations
    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
      const p = 1 - this.swingTimer / 0.34;
      let rx = 0;
      let ry = 0;
      let rz = 0;
      if (p < 0.28) {
        const w = p / 0.28;
        rx = w * 0.42; // wind up slightly back/up
        ry = -w * 0.26;
        rz = -w * 0.18;
      } else if (p < 0.62) {
        const s = (p - 0.28) / 0.34;
        rx = THREE.MathUtils.lerp(0.42, -1.28, s); // crisp fast chop
        ry = THREE.MathUtils.lerp(-0.26, 0.52, s);
        rz = THREE.MathUtils.lerp(-0.18, 0.22, s);
      } else {
        const r = (p - 0.62) / 0.38;
        rx = THREE.MathUtils.lerp(-1.28, 0, r);
        ry = THREE.MathUtils.lerp(0.52, 0, r);
        rz = THREE.MathUtils.lerp(0.22, 0, r);
      }
      this.fpRightArm.rotation.set(rx, ry, rz);
      this.fpRightArm.position.set(0.32, -0.33 + armBreath - equipDrop, -0.44);
      this.fpLeftArm.position.set(-0.34, -0.35 + armBreath, -0.42);
      this.fpLeftArm.rotation.x = THREE.MathUtils.damp(this.fpLeftArm.rotation.x, 0.12, 10, dt);
    } else if (this.isSwimming) {
      const stroke = nowMs * 0.0044;
      const sx = Math.sin(stroke) * 0.14;
      const sz = Math.cos(stroke) * 0.12;
      this.fpRightArm.position.set(0.28 + Math.abs(sz) * 0.45, -0.31 + sx * 0.4, -0.45 - sz * 0.5);
      this.fpLeftArm.position.set(-0.28 - Math.abs(sz) * 0.45, -0.31 + sx * 0.4, -0.45 - sz * 0.5);
      this.fpRightArm.rotation.set(0.18 + sx, -sz * 1.4, -0.22);
      this.fpLeftArm.rotation.set(0.18 + sx, sz * 1.4, 0.22);
    } else {
      const pump = Math.sin(this.bobTimer) * (this.isRunning ? 0.11 : 0.045) * moveMag;
      this.fpRightArm.position.set(0.32, -0.33 + armBreath - equipDrop - Math.abs(pump) * 0.22, -0.44 + pump * 0.25);
      this.fpRightArm.rotation.x = THREE.MathUtils.damp(this.fpRightArm.rotation.x, pump * 0.9 - equipDrop * 1.4, 10, dt);
      this.fpRightArm.rotation.y = THREE.MathUtils.damp(this.fpRightArm.rotation.y, 0, 10, dt);
      this.fpRightArm.rotation.z = THREE.MathUtils.damp(this.fpRightArm.rotation.z, 0, 10, dt);

      this.fpLeftArm.position.set(-0.34, -0.35 + armBreath - Math.abs(pump) * 0.22, -0.42 - pump * 0.25);
      this.fpLeftArm.rotation.x = THREE.MathUtils.damp(this.fpLeftArm.rotation.x, -pump * 0.95, 10, dt);
      this.fpLeftArm.rotation.y = THREE.MathUtils.damp(this.fpLeftArm.rotation.y, 0, 10, dt);
      this.fpLeftArm.rotation.z = THREE.MathUtils.damp(this.fpLeftArm.rotation.z, 0, 10, dt);
    }

    // Determine anim state
    let anim: PlayerActionAnim = 'idle';
    if (this.isDowned) anim = 'downed';
    else if (this.swingTimer > 0) anim = 'attack';
    else if (this.isSwimming) anim = 'swim';
    else if (!this.onGround) anim = 'jump';
    else if (this.isCrouching) anim = 'crouch';
    else if (moveMag > 0.1) anim = this.isRunning ? 'run' : 'walk';

    // Drive real rigged Soldier.glb AnimationMixer on local 3rd-person avatar
    if (this.tpSoldierMixer) {
      const targetClip = anim === 'run' ? 'run' : anim === 'walk' || anim === 'crouch' || anim === 'swim' ? 'walk' : 'idle';
      if (targetClip !== this.tpSoldierAnim && this.tpSoldierActions[targetClip]) {
        this.tpSoldierActions[this.tpSoldierAnim]?.fadeOut(0.2);
        this.tpSoldierActions[targetClip].reset().fadeIn(0.2).play();
        this.tpSoldierAnim = targetClip;
      }
      this.tpSoldierMixer.update(dt * (anim === 'run' ? 1.15 : 1.0));
    }

    // Throttle network position emission (16Hz)
    if (nowMs - this.lastNetSend > 62) {
      this.lastNetSend = nowMs;
      this.callbacks.onLocalMove?.(this.getPlayerPosition(), this.playerYaw, this.playerPitch, anim);
    }
    this.callbacks.onPositionTick?.(this.getPlayerPosition(), this.playerYaw, moveMag, this.isRunning, this.isSwimming, this.isCrouching);
  }

  private updateEntities(dt: number, nowMs: number) {
    // Interpolate wildlife with EXACT continuous ground clamping (never sinks into hills!) + slope alignment & lifelike animations
    for (const a of this.animalMeshes.values()) {
      if (!a.group.visible) continue;
      if (a.kb.lengthSq() > 0.02) {
        a.group.position.addScaledVector(a.kb, dt);
        a.kb.multiplyScalar(Math.max(0, 1 - dt * 8.5));
      } else {
        a.group.position.lerp(a.target, Math.min(1, dt * 6));
      }
      a.hitFlash = Math.max(0, a.hitFlash - dt);
      const ax = a.group.position.x;
      const az = a.group.position.z;
      const gY = groundHeightAt(ax, az);

      if (a.species === 'bird') {
        const soarBob = Math.sin(nowMs * 0.0024 + a.yaw) * 0.45;
        a.group.position.y = Math.max(gY + 4.5, a.group.position.y) + soarBob * dt * 2;
        a.group.rotation.y = THREE.MathUtils.damp(a.group.rotation.y, a.yaw, 5, dt);
        a.group.rotation.z = Math.sin(nowMs * 0.0018 + a.target.x) * 0.24; // soaring bank
        a.group.rotation.x = Math.cos(nowMs * 0.0018) * 0.06;
        const wl = a.group.getObjectByName('wing_l');
        const wr = a.group.getObjectByName('wing_r');
        const flap = Math.sin(nowMs * 0.015) * 0.55;
        if (wl) wl.rotation.z = flap;
        if (wr) wr.rotation.z = -flap;
      } else if (a.species === 'fish') {
        const wY = getWaterHeightAt(ax, az);
        a.group.position.y = Math.min(wY - 0.35, Math.max(gY + 0.15, a.group.position.y));
        a.group.rotation.y = THREE.MathUtils.damp(a.group.rotation.y, a.yaw, 6, dt);
        a.group.rotation.z = Math.sin(nowMs * 0.009 + ax) * 0.14;
      } else {
        const moving = a.state !== 'idle' && a.state !== 'dead';
        const isFast = a.state === 'chase' || a.state === 'flee';
        const phase = nowMs * (isFast ? 0.014 : 0.0085) + a.target.x * 0.3;
        // Strict upward-only stride bounce above exact terrain height so paws/hooves NEVER clip under ground!
        const strideLift = moving ? Math.abs(Math.sin(phase)) * (isFast ? 0.16 : 0.07) : 0;
        a.group.position.y = Math.max(gY + 0.04, a.target.y + 0.02) + strideLift;

        // Align animal pitch naturally with hill slope
        const sinY = Math.sin(a.yaw);
        const cosY = Math.cos(a.yaw);
        const slopeFront = groundHeightAt(ax + sinY * 0.8, az + cosY * 0.8);
        const slopeBack = groundHeightAt(ax - sinY * 0.8, az - cosY * 0.8);
        const slopePitch = THREE.MathUtils.clamp(Math.atan2(slopeBack - slopeFront, 1.6), -0.45, 0.45);

        // Idle alert look-around subtle head sway
        const idleLook = !moving ? Math.sin(nowMs * 0.0009 + a.target.z) * 0.18 : 0;
        a.group.rotation.y = THREE.MathUtils.damp(a.group.rotation.y, a.yaw + idleLook, 6, dt);

        if (a.group.userData.hasGlb) {
          a.group.rotation.x = slopePitch + (moving ? Math.sin(phase) * (isFast ? 0.11 : 0.05) : 0) + a.hitFlash * 0.9;
          a.group.rotation.z = moving ? Math.cos(phase * 0.5) * (isFast ? 0.06 : 0.03) : Math.sin(nowMs * 0.0018 + a.target.x) * 0.015;
        } else {
          const gait = moving ? Math.sin(phase) * (isFast ? 0.62 : 0.46) : 0;
          const l0 = a.group.getObjectByName('leg_0');
          const l1 = a.group.getObjectByName('leg_1');
          const l2 = a.group.getObjectByName('leg_2');
          const l3 = a.group.getObjectByName('leg_3');
          if (l0) l0.rotation.x = gait;
          if (l1) l1.rotation.x = -gait;
          if (l2) l2.rotation.x = -gait;
          if (l3) l3.rotation.x = gait;
          a.group.rotation.x = slopePitch + a.hitFlash * 0.9;
        }
        const breathA = Math.sin(nowMs * 0.0032 + a.target.x) * 0.028;
        a.group.scale.y = 1 + breathA;
      }
    }

    // Interpolate horror enemies with exact ground clamping, eerie twitching gait, lunge lean + knockback & hit recoil
    for (const e of this.enemyMeshes.values()) {
      if (!e.group.visible) continue;
      if (e.kb.lengthSq() > 0.02) {
        e.group.position.addScaledVector(e.kb, dt);
        e.kb.multiplyScalar(Math.max(0, 1 - dt * 7.8));
      } else {
        e.group.position.lerp(e.target, Math.min(1, dt * 7));
      }
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      const isChase = e.state === 'chase';
      const moveAmt = isChase ? 1.0 : e.state === 'patrol' || e.state === 'investigate' ? 0.48 : 0;
      const ePhase = nowMs * (isChase ? 0.013 : 0.0055) + e.target.z * 0.2;
      const egY = groundHeightAt(e.group.position.x, e.group.position.z);
      e.group.position.y = Math.max(egY + 0.04, e.target.y + 0.02) + Math.abs(Math.sin(ePhase)) * 0.09 * moveAmt;

      const twitch = Math.sin(nowMs * 0.009 + e.target.x) * 0.06 + (Math.sin(nowMs * 0.037) > 0.96 ? 0.14 : 0);
      e.group.rotation.x = (isChase ? -0.18 : 0) - e.hitFlash * 1.1;
      e.group.rotation.z = twitch * (isChase ? 0.65 : 1.0) + Math.sin(ePhase * 0.5) * 0.04 * moveAmt;
      e.group.rotation.y = e.yaw;
      e.group.scale.y = 1 + Math.sin(nowMs * 0.0028 + e.target.x) * 0.022;
      const swing = Math.sin(ePhase) * 0.68 * moveAmt;
      const al = e.group.getObjectByName('arm_l');
      const ar = e.group.getObjectByName('arm_r');
      const ll = e.group.getObjectByName('leg_l');
      const lr = e.group.getObjectByName('leg_r');
      if (al) al.rotation.x = (isChase ? -0.82 : -0.32) + swing;
      if (ar) ar.rotation.x = (isChase ? -0.82 : -0.32) - swing;
      if (ll) ll.rotation.x = -swing * 0.85;
      if (lr) lr.rotation.x = swing * 0.85;
    }

    // Interpolate real multiplayer players with full pose & breathing animations
    const markers: PlayerHudMarker[] = [];
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    for (const [id, rp] of this.remotePlayers) {
      rp.group.position.lerp(rp.targetPos, Math.min(1, dt * 11));
      rp.group.rotation.y = rp.state.yaw + Math.PI;
      const anim = rp.state.anim;
      const moving = anim === 'walk' || anim === 'run';
      const sw = moving ? Math.sin(nowMs * (anim === 'run' ? 0.014 : 0.008)) * (anim === 'run' ? 0.72 : 0.55) : 0;
      const ll = rp.group.getObjectByName('leg_l');
      const lr = rp.group.getObjectByName('leg_r');
      const al = rp.group.getObjectByName('arm_l');
      const ar = rp.group.getObjectByName('arm_r');
      const rpTorso = rp.group.getObjectByName('torso');
      const rpHead = rp.group.getObjectByName('head');
      const rpBreath = Math.sin(nowMs * 0.0024 + rp.state.yaw);

      if (rp.mixer && rp.actions) {
        const targetClip = anim === 'run' ? 'run' : anim === 'walk' || anim === 'crouch' || anim === 'swim' ? 'walk' : 'idle';
        if (targetClip !== rp.activeAnim && rp.actions[targetClip]) {
          if (rp.activeAnim) rp.actions[rp.activeAnim]?.fadeOut(0.2);
          rp.actions[targetClip].reset().fadeIn(0.2).play();
          rp.activeAnim = targetClip;
        }
        rp.mixer.update(dt * (anim === 'run' ? 1.15 : 1.0));
        rp.group.rotation.x = anim === 'swim' ? -0.95 : rp.state.downed || anim === 'downed' ? -1.45 : 0;
      } else {
        if (anim === 'swim') {
          const stroke = Math.sin(nowMs * 0.0046);
          rp.group.rotation.x = -0.95;
          if (ll) ll.rotation.x = stroke * 0.42;
          if (lr) lr.rotation.x = -stroke * 0.42;
          if (al) al.rotation.x = -0.65 + stroke * 0.65;
          if (ar) ar.rotation.x = -0.65 - stroke * 0.65;
        } else if (rp.state.downed || anim === 'downed') {
          rp.group.rotation.x = -1.45;
        } else {
          rp.group.rotation.x = anim === 'run' ? -0.14 : anim === 'crouch' ? -0.24 : 0;
          if (ll) ll.rotation.x = sw;
          if (lr) lr.rotation.x = -sw;
          if (al) al.rotation.x = -sw * 0.78;
          if (ar) ar.rotation.x = anim === 'attack' ? -1.35 + Math.sin(nowMs * 0.025) * 0.45 : sw * 0.78;
        }
        if (rpTorso) rpTorso.scale.set(1 + rpBreath * 0.012, 1 + rpBreath * 0.008, 1 + rpBreath * 0.022);
        if (rpHead) rpHead.rotation.x = THREE.MathUtils.clamp(-(rp.state.pitch || 0) * 0.55, -0.5, 0.5) + rpBreath * 0.018;
      }

      // Project floating teammate markers (friendly ID!)
      _v3B.copy(rp.group.position).add(new THREE.Vector3(0, 2.15, 0));
      const dist = _v3B.distanceTo(this.camera.position);
      _v3B.project(this.camera);
      if (_v3B.z < 1 && dist < 240) {
        markers.push({
          id,
          nickname: rp.state.nickname,
          screenX: (_v3B.x * 0.5 + 0.5) * w,
          screenY: (-_v3B.y * 0.5 + 0.5) * h,
          distance: Math.round(dist),
          downed: rp.state.downed,
          health: rp.state.health,
        });
      }
    }
    if (nowMs - this.lastMarkerSend > 80) {
      this.lastMarkerSend = nowMs;
      this.callbacks.onMarkersUpdate?.(markers);
    }
  }

  private updateBuildPreview() {
    if (!this.buildModeType || !this.buildGhost) return;
    const dist = 5.4;
    const tx = this.playerPos.x - Math.sin(this.playerYaw) * dist;
    const tz = this.playerPos.z - Math.cos(this.playerYaw) * dist;
    const ty = groundHeightAt(tx, tz);
    this.buildGhostPos.set(tx, ty, tz);
    this.buildGhost.position.copy(this.buildGhostPos);
    this.buildGhost.rotation.y = this.buildRotation;

    const valid = ty >= WATER_LEVEL - 0.3 && Math.hypot(tx, tz) < WORLD_RADIUS - 6;
    this.buildGhostValid = valid;
    const tint = valid ? 0x34d399 : 0xef4444;
    this.buildGhost.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat.color) mat.emissive?.setHex(tint);
        if (mat.emissiveIntensity !== undefined) mat.emissiveIntensity = 0.55;
      }
    });
  }

  private updateInteractionPrompt() {
    if (!this.latestSnapshot || this.buildModeType) {
      if (this.currentPrompt) {
        this.currentPrompt = null;
        this.callbacks.onPromptChange?.(null);
      }
      return;
    }

    let best: InteractionPrompt | null = null;
    const check = (p: InteractionPrompt) => {
      if (!best || p.distance < best.distance) best = p;
    };

    // Downed teammates (Revive)
    for (const [id, rp] of this.remotePlayers) {
      const d = rp.group.position.distanceTo(this.playerPos);
      if (rp.state.downed && d < 4.5) {
        check({ id, label: `Revive ${rp.state.nickname}`, sublabel: 'Hold or tap Use', kind: 'player', distance: d });
      }
    }

    // Dropped items
    for (const d of this.latestSnapshot.droppedItems) {
      const dist = Math.hypot(d.pos.x - this.playerPos.x, d.pos.z - this.playerPos.z);
      if (dist < 4.0) {
        check({ id: d.id, label: `Pick up ${ITEMS[d.itemId]?.name || d.itemId} ×${d.quantity}`, kind: 'drop', distance: dist, data: d });
      }
    }

    // Resources & Story Interactables
    for (const r of this.latestSnapshot.resources) {
      if (r.depletedUntil > 0) continue;
      const dist = Math.hypot(r.pos.x - this.playerPos.x, r.pos.z - this.playerPos.z);
      if (dist < 4.8) {
        const labels: Record<string, string> = {
          palm_tree: 'Chop Palm Tree',
          jungle_tree: 'Chop Jungle Tree',
          pine_tree: 'Chop Snow Pine',
          rock: 'Mine Stone',
          iron_rock: 'Mine Iron Ore',
          berry_bush: 'Pick Island Berries',
          poison_bush: 'Inspect Purple Berries (Toxic)',
          herb: 'Harvest Medicinal Herb',
          scrap_pile: 'Salvage Scrap Pile',
          loot_crate: 'Open Supply Crate',
          clue_note: 'Read Clue Log',
          keycard: 'Take Security Keycard',
          generator: 'Restore Power Grid',
          bunker_door: 'Open Vault Door',
          fresh_water: 'Drink / Fill Clean Water',
        };
        check({ id: r.id, label: labels[r.kind] || 'Interact', kind: 'resource', distance: dist, data: r });
      }
    }

    // Buildings (door / campfire / shelter / storage)
    for (const b of this.latestSnapshot.buildings) {
      const dist = Math.hypot(b.pos.x - this.playerPos.x, b.pos.z - this.playerPos.z);
      if (dist < 4.4) {
        if (b.type === 'door') check({ id: b.id, label: b.isOpen ? 'Close Door' : 'Open Door', kind: 'building', distance: dist, data: b });
        else if (b.type === 'campfire') check({ id: b.id, label: 'Cook / Warm at Campfire', kind: 'building', distance: dist, data: b });
        else if (b.type === 'shelter') check({ id: b.id, label: 'Sleep in Shelter', kind: 'building', distance: dist, data: b });
        else if (b.type === 'storage') check({ id: b.id, label: 'Open Shared Storage', kind: 'building', distance: dist, data: b });
        else if (b.type === 'water_collector') check({ id: b.id, label: 'Collect Clean Water', kind: 'building', distance: dist, data: b });
      }
    }

    const resolved = best as InteractionPrompt | null;
    if (resolved?.id !== this.currentPrompt?.id || resolved?.label !== this.currentPrompt?.label) {
      this.currentPrompt = resolved;
      this.callbacks.onPromptChange?.(resolved);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('mousedown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.glb?.dispose();
    this.composer?.dispose();
    this.textures.dispose();
    this.materials.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
