import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

export type GlbAssetKey =
  | 'soldier'
  | 'hiker'
  | 'hatchet'
  | 'wood_axe'
  | 'pickaxe'
  | 'knife'
  | 'spear'
  | 'bow'
  | 'flashlight'
  | 'lantern'
  | 'pine_tree'
  | 'spruce_tree'
  | 'palm_tree'
  | 'fern_bush'
  | 'mossy_boulder'
  | 'wolf'
  | 'bear'
  | 'deer'
  | 'eagle'
  | 'mutant'
  | 'bigfoot'
  | 'campfire'
  | 'tent'
  | 'airliner';

interface NormalizedMeshTemplate {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
}

export class GlbAssetBank {
  private loader = new GLTFLoader();
  private cache = new Map<GlbAssetKey, GLTF>();
  private loading = new Map<GlbAssetKey, Promise<GLTF | null>>();
  private templates = new Map<GlbAssetKey, NormalizedMeshTemplate[]>();
  private maxAniso: number;
  private castShadows: boolean;
  private disposed = false;

  constructor(maxAniso = 4, castShadows = true) {
    this.maxAniso = maxAniso;
    this.castShadows = castShadows;
  }

  public get(key: GlbAssetKey): GLTF | undefined {
    return this.cache.get(key);
  }

  public load(key: GlbAssetKey): Promise<GLTF | null> {
    if (this.disposed) return Promise.resolve(null);
    const cached = this.cache.get(key);
    if (cached) return Promise.resolve(cached);
    const inflight = this.loading.get(key);
    if (inflight) return inflight;

    const url = `/models/${key}.glb`;
    const p = new Promise<GLTF | null>((resolve) => {
      this.loader.load(
        url,
        (gltf) => {
          if (this.disposed) {
            resolve(null);
            return;
          }
          this.enhanceMaterials(gltf.scene, key);
          this.cache.set(key, gltf);
          this.loading.delete(key);
          resolve(gltf);
        },
        undefined,
        () => {
          this.loading.delete(key);
          resolve(null);
        },
      );
    });
    this.loading.set(key, p);
    return p;
  }

  public preloadAll(onEachLoaded?: (key: GlbAssetKey) => void): Promise<void> {
    // Load high-impact assets first for instant visual upgrade
    const priority: GlbAssetKey[] = [
      'pine_tree',
      'spruce_tree',
      'palm_tree',
      'fern_bush',
      'mossy_boulder',
      'hatchet',
      'wood_axe',
      'pickaxe',
      'knife',
      'spear',
      'bow',
      'flashlight',
      'lantern',
      'airliner',
      'campfire',
      'tent',
      'soldier',
      'wolf',
      'bear',
      'deer',
      'eagle',
      'mutant',
      'bigfoot',
      'hiker',
    ];

    const workers = priority.map((key) =>
      this.load(key).then((res) => {
        if (res && !this.disposed) onEachLoaded?.(key);
      }),
    );
    return Promise.all(workers).then(() => undefined);
  }

  private enhanceMaterials(root: THREE.Object3D, key: GlbAssetKey) {
    const isFoliage = key === 'pine_tree' || key === 'spruce_tree' || key === 'palm_tree' || key === 'fern_bush';
    const isMetallic = key === 'wood_axe' || key === 'hatchet' || key === 'pickaxe' || key === 'knife' || key === 'airliner' || key === 'lantern' || key === 'flashlight';

    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = this.castShadows && key !== 'fern_bush';
      obj.receiveShadow = true;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!(m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial)) continue;
        if (m.map) {
          m.map.colorSpace = THREE.SRGBColorSpace;
          m.map.anisotropy = this.maxAniso;
          m.map.needsUpdate = true;
        }
        if (m.normalMap) m.normalMap.anisotropy = this.maxAniso;
        if (m.roughnessMap) m.roughnessMap.anisotropy = this.maxAniso;
        if (m.metalnessMap) m.metalnessMap.anisotropy = this.maxAniso;

        if (isFoliage) {
          m.side = THREE.DoubleSide;
          m.envMapIntensity = 0.72;
          if (m.transparent) {
            m.alphaTest = 0.35;
            m.transparent = false;
            m.depthWrite = true;
          }
          // Slightly brighten foliage to catch dappled sunlight cleanly
          m.roughness = Math.min(m.roughness, 0.78);
        } else if (isMetallic) {
          m.envMapIntensity = 1.18;
        } else {
          m.envMapIntensity = 0.85;
        }
        m.needsUpdate = true;
      }
    });
  }

  /**
   * Returns a normalized, bottom-centered cloned Group scaled to `targetHeight` meters.
   * Reuses geometry & material buffers from the cached GLTF for blazing FPS.
   */
  public instantiateNormalized(
    key: GlbAssetKey,
    targetHeight: number,
    options?: {
      rotX?: number;
      rotY?: number;
      rotZ?: number;
      yOffset?: number;
      centerAll?: boolean;
      useTargetMaxDim?: boolean;
      castShadow?: boolean;
      receiveShadow?: boolean;
    },
  ): THREE.Group | null {
    const gltf = this.cache.get(key);
    if (!gltf) return null;

    const wrapper = new THREE.Group();
    wrapper.name = `glb_${key}`;
    const inner = gltf.scene.clone(true);

    if (options?.rotX) inner.rotation.x = options.rotX;
    if (options?.rotY) inner.rotation.y = options.rotY;
    if (options?.rotZ) inner.rotation.z = options.rotZ;
    inner.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(inner);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const refDim = options?.useTargetMaxDim ? Math.max(size.x, size.y, size.z) : size.y;
    const scale = refDim > 0.0001 ? targetHeight / refDim : 1;
    inner.scale.multiplyScalar(scale);

    inner.position.x -= center.x * scale;
    inner.position.z -= center.z * scale;
    if (options?.centerAll) {
      inner.position.y -= center.y * scale;
    } else {
      inner.position.y -= box.min.y * scale;
    }
    if (options?.yOffset) inner.position.y += options.yOffset;

    inner.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (options?.castShadow !== undefined) obj.castShadow = options.castShadow;
      if (options?.receiveShadow !== undefined) obj.receiveShadow = options.receiveShadow;
    });

    wrapper.add(inner);
    return wrapper;
  }

  /**
   * Returns a single merged geometry + material template centered at bottom (y=0)
   * normalized to height=1.0 for ultra-fast THREE.InstancedMesh forest & fern carpets!
   */
  public getNormalizedTemplates(key: GlbAssetKey): NormalizedMeshTemplate[] | null {
    const existing = this.templates.get(key);
    if (existing) return existing;
    const gltf = this.cache.get(key);
    if (!gltf) return null;

    const tempScene = gltf.scene.clone(true);
    tempScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(tempScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const s = size.y > 0.0001 ? 1 / size.y : 1;

    const out: NormalizedMeshTemplate[] = [];
    tempScene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const g = obj.geometry.clone();
      g.applyMatrix4(obj.matrixWorld);
      g.translate(-center.x, -box.min.y, -center.z);
      g.scale(s, s, s);
      g.computeBoundingSphere();
      out.push({ geometry: g, material: obj.material });
    });

    if (out.length === 0) return null;
    this.templates.set(key, out);
    return out;
  }

  /**
   * Clones the rigged animated `soldier.glb` human character with an AnimationMixer
   * ready to crossfade smoothly between `Idle`, `Walk`, and `Run`.
   */
  public instantiateAnimatedSoldier(targetHeight = 1.78): {
    root: THREE.Group;
    mixer: THREE.AnimationMixer;
    actions: Record<string, THREE.AnimationAction>;
  } | null {
    const gltf = this.cache.get('soldier');
    if (!gltf) return null;

    const root = new THREE.Group();
    root.name = 'glb_soldier_rig';
    const cloned = cloneSkinned(gltf.scene);

    // Three.js Soldier.glb is ~184 units tall facing +Z/Z-up mix; normalize cleanly
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const scale = size.y > 0.001 ? targetHeight / size.y : 0.01;
    cloned.scale.setScalar(scale);
    cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    cloned.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = this.castShadows;
        obj.receiveShadow = true;
      }
    });
    root.add(cloned);

    const mixer = new THREE.AnimationMixer(cloned);
    const actions: Record<string, THREE.AnimationAction> = {};
    for (const clip of gltf.animations) {
      actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
    }
    if (actions.idle) actions.idle.play();
    return { root, mixer, actions };
  }

  public dispose() {
    this.disposed = true;
    for (const list of this.templates.values()) {
      for (const t of list) t.geometry.dispose();
    }
    this.templates.clear();
    this.cache.clear();
    this.loading.clear();
  }
}

export function getWeaponGlbSpec(itemId: string): {
  key: GlbAssetKey;
  targetSize: number;
  rotX?: number;
  rotY?: number;
  rotZ?: number;
  pos?: [number, number, number];
} | null {
  switch (itemId) {
    case 'wooden_axe':
      return { key: 'hatchet', targetSize: 0.56, rotX: 0.15, rotY: Math.PI * 0.5, pos: [0, -0.14, -0.02] };
    case 'stone_axe':
      return { key: 'wood_axe', targetSize: 0.72, rotX: 0.14, rotY: Math.PI * 0.5, pos: [0, -0.18, -0.02] };
    case 'wooden_club':
      return { key: 'pickaxe', targetSize: 0.68, rotX: 0.14, rotY: Math.PI * 0.5, pos: [0, -0.16, -0.02] };
    case 'hunting_knife':
      return { key: 'knife', targetSize: 0.34, rotX: -Math.PI * 0.35, rotY: Math.PI * 0.5, pos: [0, 0.02, -0.04] };
    case 'spear':
      return { key: 'spear', targetSize: 1.55, rotX: 0.12, rotY: 0, pos: [0, -0.58, -0.02] };
    case 'bow':
      return { key: 'bow', targetSize: 0.92, rotX: 0.05, rotY: 0, rotZ: 0.12, pos: [-0.04, -0.35, -0.06] };
    case 'torch':
      return { key: 'lantern', targetSize: 0.36, rotX: 0.32, pos: [0, -0.06, -0.04] };
    case 'flashlight':
      return { key: 'flashlight', targetSize: 0.28, rotX: Math.PI * 0.5, pos: [0, -0.02, -0.06] };
    default:
      return null;
  }
}
