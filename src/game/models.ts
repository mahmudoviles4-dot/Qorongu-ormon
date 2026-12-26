import * as THREE from 'three';
import { AnimalSpecies, BuildingType, CharacterAppearance, EnemySpecies, ResourceKind } from '../shared/types';
import { ProceduralTextureSet } from './textures';

export interface MaterialBank {
  textures: ProceduralTextureSet;
  wood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  palmBark: THREE.MeshStandardMaterial;
  palmLeaf: THREE.MeshStandardMaterial;
  jungleLeaf: THREE.MeshStandardMaterial;
  pineLeaf: THREE.MeshStandardMaterial;
  snow: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  ironStone: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  aircraftHull: THREE.MeshStandardMaterial;
  aircraftScorch: THREE.MeshStandardMaterial;
  aircraftAccent: THREE.MeshStandardMaterial;
  aircraftGold: THREE.MeshStandardMaterial;
  aircraftGlass: THREE.MeshPhysicalMaterial;
  rubber: THREE.MeshStandardMaterial;
  rust: THREE.MeshStandardMaterial;
  thatch: THREE.MeshStandardMaterial;
  fabric: THREE.MeshStandardMaterial;
  bone: THREE.MeshStandardMaterial;
  mutantFlesh: THREE.MeshStandardMaterial;
  wolfFur: THREE.MeshStandardMaterial;
  wolfFurLight: THREE.MeshStandardMaterial;
  bearFur: THREE.MeshStandardMaterial;
  bearMuzzle: THREE.MeshStandardMaterial;
  deerFur: THREE.MeshStandardMaterial;
  deerBelly: THREE.MeshStandardMaterial;
  boarFur: THREE.MeshStandardMaterial;
  rabbitFur: THREE.MeshStandardMaterial;
  beaconRed: THREE.MeshStandardMaterial;
  beaconAmber: THREE.MeshStandardMaterial;
  beaconCyan: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterialBank(tex: ProceduralTextureSet): MaterialBank {
  const mats: Record<string, THREE.Material> = {
    wood: new THREE.MeshStandardMaterial({ map: tex.woodAlbedo, bumpMap: tex.woodBump, bumpScale: 0.08, roughness: 0.86, metalness: 0.04 }),
    woodDark: new THREE.MeshStandardMaterial({ map: tex.woodAlbedo, color: 0x6c513b, bumpMap: tex.woodBump, bumpScale: 0.12, roughness: 0.9, metalness: 0.04 }),
    bark: new THREE.MeshStandardMaterial({ map: tex.barkAlbedo, roughness: 0.95, metalness: 0.0 }),
    palmBark: new THREE.MeshStandardMaterial({ map: tex.barkAlbedo, color: 0xb69571, roughness: 0.92, metalness: 0.0 }),
    palmLeaf: new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.65, metalness: 0.0, side: THREE.DoubleSide }),
    jungleLeaf: new THREE.MeshStandardMaterial({ color: 0x265c2b, roughness: 0.72, metalness: 0.0 }),
    pineLeaf: new THREE.MeshStandardMaterial({ color: 0x1c3f31, roughness: 0.8, metalness: 0.0 }),
    snow: new THREE.MeshStandardMaterial({ color: 0xe6eff4, roughness: 0.82, metalness: 0.02 }),
    stone: new THREE.MeshStandardMaterial({ map: tex.stoneAlbedo, roughness: 0.9, metalness: 0.06 }),
    ironStone: new THREE.MeshStandardMaterial({ map: tex.stoneAlbedo, color: 0x727e88, roughness: 0.52, metalness: 0.52 }),
    concrete: new THREE.MeshStandardMaterial({ map: tex.concreteAlbedo, roughness: 0.92, metalness: 0.04 }),
    metal: new THREE.MeshStandardMaterial({ map: tex.metalAlbedo, roughness: 0.34, metalness: 0.86 }),
    aircraftHull: new THREE.MeshStandardMaterial({
      map: tex.aircraftFuselageAlbedo,
      bumpMap: tex.aircraftFuselageBump,
      bumpScale: 0.06,
      roughnessMap: tex.aircraftFuselageRough,
      roughness: 0.48,
      metalness: 0.62,
    }),
    aircraftScorch: new THREE.MeshStandardMaterial({
      map: tex.aircraftScorchAlbedo,
      bumpMap: tex.aircraftFuselageBump,
      bumpScale: 0.09,
      roughness: 0.82,
      metalness: 0.38,
    }),
    aircraftAccent: new THREE.MeshStandardMaterial({ color: 0x174469, roughness: 0.36, metalness: 0.28 }),
    aircraftGold: new THREE.MeshStandardMaterial({ color: 0xd48c20, roughness: 0.32, metalness: 0.42 }),
    aircraftGlass: new THREE.MeshPhysicalMaterial({ color: 0x0b1822, roughness: 0.08, metalness: 0.38, clearcoat: 1.0, clearcoatRoughness: 0.06 }),
    rubber: new THREE.MeshStandardMaterial({ map: tex.terrainRough, color: 0x1b1d1f, roughness: 0.94, metalness: 0.03 }),
    rust: new THREE.MeshStandardMaterial({ map: tex.metalAlbedo, color: 0x7d4c33, roughness: 0.78, metalness: 0.45 }),
    thatch: new THREE.MeshStandardMaterial({ color: 0x9c8248, roughness: 0.96, metalness: 0.0 }),
    fabric: new THREE.MeshStandardMaterial({ map: tex.clothAlbedo, bumpMap: tex.clothBump, bumpScale: 0.04, color: 0x8a7d66, roughness: 0.94, metalness: 0.0, side: THREE.DoubleSide }),
    bone: new THREE.MeshStandardMaterial({ map: tex.boneAlbedo, bumpMap: tex.boneBump, bumpScale: 0.05, roughness: 0.72, metalness: 0.02 }),
    mutantFlesh: new THREE.MeshStandardMaterial({
      map: tex.mutantFleshAlbedo,
      bumpMap: tex.mutantFleshBump,
      bumpScale: 0.08,
      roughnessMap: tex.mutantFleshRough,
      color: 0x6f2728,
      roughness: 0.44,
      metalness: 0.06,
    }),
    wolfFur: new THREE.MeshStandardMaterial({
      map: tex.furAlbedo,
      bumpMap: tex.furBump,
      bumpScale: 0.07,
      roughnessMap: tex.furRough,
      color: 0x676d73,
      roughness: 0.88,
    }),
    wolfFurLight: new THREE.MeshStandardMaterial({
      map: tex.furAlbedo,
      bumpMap: tex.furBump,
      bumpScale: 0.06,
      roughnessMap: tex.furRough,
      color: 0xbec1c2,
      roughness: 0.9,
    }),
    bearFur: new THREE.MeshStandardMaterial({
      map: tex.furAlbedo,
      bumpMap: tex.furBump,
      bumpScale: 0.09,
      roughnessMap: tex.furRough,
      color: 0x452d1f,
      roughness: 0.92,
    }),
    bearMuzzle: new THREE.MeshStandardMaterial({
      map: tex.furAlbedo,
      bumpMap: tex.furBump,
      bumpScale: 0.04,
      color: 0x7b5b44,
      roughness: 0.86,
    }),
    deerFur: new THREE.MeshStandardMaterial({
      map: tex.furAlbedo,
      bumpMap: tex.furBump,
      bumpScale: 0.05,
      roughnessMap: tex.furRough,
      color: 0xa67448,
      roughness: 0.88,
    }),
    deerBelly: new THREE.MeshStandardMaterial({
      map: tex.furAlbedo,
      bumpMap: tex.furBump,
      bumpScale: 0.04,
      color: 0xe3d6c2,
      roughness: 0.92,
    }),
    boarFur: new THREE.MeshStandardMaterial({
      map: tex.furAlbedo,
      bumpMap: tex.furBump,
      bumpScale: 0.08,
      color: 0x4a392d,
      roughness: 0.94,
    }),
    rabbitFur: new THREE.MeshStandardMaterial({
      map: tex.furAlbedo,
      bumpMap: tex.furBump,
      bumpScale: 0.05,
      color: 0xcfc4b5,
      roughness: 0.94,
    }),
    beaconRed: new THREE.MeshStandardMaterial({ color: 0xd9382d, emissive: 0xff3b2f, emissiveIntensity: 2.2, roughness: 0.3 }),
    beaconAmber: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xff9f0a, emissiveIntensity: 2.0, roughness: 0.3 }),
    beaconCyan: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x22d3ee, emissiveIntensity: 1.8, roughness: 0.25 }),
  };

  return {
    ...(mats as any),
    textures: tex,
    dispose: () => Object.values(mats).forEach((m) => m.dispose()),
  };
}

function addShadow<T extends THREE.Mesh>(mesh: T, cast = true, receive = true): T {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function sculptOrganic<T extends THREE.BufferGeometry>(geo: T, seed: number, amp = 0.08, freq = 5.5): T {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const d =
      Math.sin(x * freq + seed) * Math.cos(y * freq * 0.9 - seed * 0.7) * 0.6 +
      Math.sin(z * freq * 1.15 + x * freq * 0.6 + seed * 1.3) * 0.4;
    const s = 1 + d * amp;
    pos.setXYZ(i, x * s, y * s, z * s);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeRoundedRock(radius: number, stretchX: number, stretchY: number, stretchZ: number, seed: number, mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 12, 9);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 1 + Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 - seed) * 0.16 + Math.sin(y * 4.3 + x * 2.1) * 0.08;
    pos.setXYZ(i, x * stretchX * n, Math.max(-radius * 0.3, y * stretchY * n), z * stretchZ * n);
  }
  geo.computeVertexNormals();
  return addShadow(new THREE.Mesh(geo, mat));
}

function makeCurvedFrond(length: number, width: number, mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, length, 3, 7);
  geo.translate(0, length / 2, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / length;
    const arch = Math.sin(t * Math.PI * 0.78) * 1.1 - t * t * 1.85;
    const taper = 1 - Math.pow(Math.max(0, t - 0.15) / 0.85, 1.45);
    const vFold = Math.abs(x) * 0.32;
    pos.setXYZ(i, x * Math.max(0.06, taper), arch + vFold, y);
  }
  geo.computeVertexNormals();
  return addShadow(new THREE.Mesh(geo, mat), true, false);
}

// =============================================================================
// NATURAL FLORA & RESOURCES
// =============================================================================

export function buildPalmTree(m: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.42, 2.3, 0.22),
    new THREE.Vector3(1.05, 5.1, -0.14),
    new THREE.Vector3(1.62, 7.65, -0.35),
  ]);
  const trunkGeo = new THREE.TubeGeometry(curve, 16, 0.25, 10, false);
  const posAttr = trunkGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    const t = Math.max(0, Math.min(1, y / 7.8));
    const pt = curve.getPoint(t);
    const ringBump = 1 + Math.sin(t * 58) * 0.06;
    const taper = (1.28 - t * 0.56) * ringBump;
    posAttr.setX(i, pt.x + (posAttr.getX(i) - pt.x) * taper);
    posAttr.setZ(i, pt.z + (posAttr.getZ(i) - pt.z) * taper);
  }
  trunkGeo.computeVertexNormals();
  g.add(addShadow(new THREE.Mesh(trunkGeo, m.palmBark)));

  const top = new THREE.Vector3(1.62, 7.55, -0.35);
  const nutMat = new THREE.MeshStandardMaterial({ color: 0x5d3d22, roughness: 0.78 });
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), nutMat);
    nut.scale.set(0.95, 1.15, 0.95);
    nut.position.set(top.x + Math.cos(a) * 0.24, top.y - 0.12, top.z + Math.sin(a) * 0.24);
    g.add(nut);
  }

  for (let i = 0; i < 9; i++) {
    const frond = makeCurvedFrond(3.8 + (i % 2) * 0.65, 1.05, m.palmLeaf);
    frond.position.copy(top);
    frond.rotation.y = (i / 9) * Math.PI * 2;
    frond.rotation.x = i < 3 ? -0.25 : 0.12;
    g.add(frond);
  }
  return g;
}

export function buildJungleTree(m: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const trunkPts = [
    new THREE.Vector2(0.72, 0),
    new THREE.Vector2(0.52, 0.9),
    new THREE.Vector2(0.38, 2.8),
    new THREE.Vector2(0.28, 5.4),
    new THREE.Vector2(0.14, 6.8),
  ];
  const trunkGeo = new THREE.LatheGeometry(trunkPts, 10);
  g.add(addShadow(new THREE.Mesh(trunkGeo, m.bark)));

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 4.4, 0),
      new THREE.Vector3(Math.cos(a) * 1.1, 5.4, Math.sin(a) * 1.1),
      new THREE.Vector3(Math.cos(a) * 2.1, 6.1, Math.sin(a) * 2.1),
    ]);
    g.add(addShadow(new THREE.Mesh(new THREE.TubeGeometry(branchCurve, 6, 0.12, 6, false), m.bark)));
    const leaf = makeRoundedRock(1.75, 1.35, 0.62, 1.25, i * 2.1, m.jungleLeaf);
    leaf.position.set(Math.cos(a) * 2.0, 6.3, Math.sin(a) * 2.0);
    g.add(leaf);
  }

  const crownTop = makeRoundedRock(2.1, 1.3, 0.7, 1.25, 7.2, m.jungleLeaf);
  crownTop.position.set(0, 7.35, 0);
  g.add(crownTop);
  return g;
}

export function buildPineTree(m: MaterialBank, snowy = true): THREE.Group {
  const g = new THREE.Group();
  const trunk = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.38, 5.4, 10), m.bark));
  trunk.position.y = 2.7;
  g.add(trunk);

  const tiers: [number, number, number][] = [
    [2.6, 2.35, 2.6],
    [4.0, 1.95, 2.45],
    [5.35, 1.5, 2.2],
    [6.6, 1.05, 1.9],
    [7.65, 0.62, 1.4],
  ];
  for (let i = 0; i < tiers.length; i++) {
    const [y, rad, h] = tiers[i];
    const geo = new THREE.ConeGeometry(rad, h, 10, 2);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      if (pos.getY(v) < 0) {
        const ang = Math.atan2(pos.getZ(v), pos.getX(v));
        const droop = 1 + Math.sin(ang * 5 + i) * 0.14;
        pos.setX(v, pos.getX(v) * droop);
        pos.setZ(v, pos.getZ(v) * droop);
        pos.setY(v, pos.getY(v) - Math.abs(Math.sin(ang * 5)) * 0.22);
      }
    }
    geo.computeVertexNormals();
    const cone = addShadow(new THREE.Mesh(geo, m.pineLeaf));
    cone.position.y = y;
    g.add(cone);
    if (snowy) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.86, h * 0.38, 10), m.snow);
      cap.position.y = y + h * 0.34;
      g.add(cap);
    }
  }
  return g;
}

export function buildRockNode(m: MaterialBank, isIron = false): THREE.Group {
  const g = new THREE.Group();
  const main = makeRoundedRock(1.15, 1.25, 0.72, 1.05, 1.3, isIron ? m.ironStone : m.stone);
  main.position.y = 0.45;
  const sub = makeRoundedRock(0.68, 1.15, 0.65, 0.95, 4.7, isIron ? m.metal : m.stone);
  sub.position.set(0.82, 0.28, 0.42);
  g.add(main, sub);
  if (isIron) {
    const vein = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), m.beaconCyan);
    vein.position.set(-0.22, 0.95, 0.52);
    g.add(vein);
  }
  return g;
}

export function buildResourceMesh(kind: ResourceKind, m: MaterialBank): THREE.Group {
  if (kind === 'palm_tree') return buildPalmTree(m);
  if (kind === 'jungle_tree') return buildJungleTree(m);
  if (kind === 'pine_tree') return buildPineTree(m, true);
  if (kind === 'rock') return buildRockNode(m, false);
  if (kind === 'iron_rock') return buildRockNode(m, true);

  const g = new THREE.Group();
  if (kind === 'berry_bush' || kind === 'poison_bush') {
    const bushMat = kind === 'poison_bush' ? new THREE.MeshStandardMaterial({ color: 0x37473a, roughness: 0.85 }) : m.jungleLeaf;
    const berryMat = new THREE.MeshStandardMaterial({
      color: kind === 'poison_bush' ? 0x9333ea : 0xe11d48,
      emissive: kind === 'poison_bush' ? 0x581c87 : 0x520a1a,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    for (let i = 0; i < 4; i++) {
      const lobe = makeRoundedRock(0.45 + (i === 0 ? 0.14 : 0), 1.15, 0.85, 1.1, i * 2.5, bushMat);
      lobe.position.set((i - 1.5) * 0.28, 0.38 + (i % 2) * 0.14, i % 2 === 0 ? 0.18 : -0.14);
      g.add(lobe);
    }
    for (let b = 0; b < 9; b++) {
      const a = (b / 9) * Math.PI * 2;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), berryMat);
      dot.position.set(Math.cos(a) * 0.54, 0.44 + (b % 3) * 0.16, Math.sin(a) * 0.48);
      g.add(dot);
    }
    return g;
  }

  if (kind === 'herb') {
    const mat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x166534, emissiveIntensity: 0.28, roughness: 0.62, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const leaf = makeCurvedFrond(0.75, 0.28, mat);
      leaf.rotation.y = (i / 6) * Math.PI * 2;
      leaf.rotation.x = -0.35;
      leaf.position.y = 0.08;
      g.add(leaf);
    }
    return g;
  }

  if (kind === 'scrap_pile') {
    const wheel = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 10, 18), m.rubber));
    wheel.rotation.x = Math.PI / 2 - 0.18;
    wheel.position.set(-0.35, 0.18, 0.15);
    const pipe = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.8, 10), m.rust));
    pipe.rotation.z = 1.32;
    pipe.position.set(0.25, 0.24, -0.15);
    const drum = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.72, 12), m.metal));
    drum.position.set(0.42, 0.36, 0.28);
    g.add(wheel, pipe, drum);
    return g;
  }

  if (kind === 'loot_crate') {
    const body = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.92, 8), m.woodDark));
    body.rotation.z = Math.PI / 2;
    body.scale.set(0.7, 1, 0.75);
    body.position.y = 0.34;
    const strap1 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 6, 12), m.metal);
    strap1.rotation.y = Math.PI / 2;
    strap1.position.set(-0.24, 0.34, 0);
    const strap2 = strap1.clone();
    strap2.position.x = 0.24;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), m.beaconAmber);
    beacon.position.set(0, 0.68, 0);
    g.add(body, strap1, strap2, beacon);
    return g;
  }

  if (kind === 'clue_note') {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.56, 10), m.woodDark);
    ped.position.y = 0.28;
    const paper = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xf4ead2, emissive: 0xd9a04b, emissiveIntensity: 0.45, roughness: 0.8 }),
    );
    paper.rotation.x = -Math.PI / 2 + 0.16;
    paper.position.y = 0.58;
    const glow = new THREE.PointLight(0xf59e0b, 1.4, 6);
    glow.position.y = 0.95;
    g.add(ped, paper, glow);
    return g;
  }

  if (kind === 'keycard') {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.92, 12), m.concrete);
    ped.position.y = 0.46;
    const card = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.24, 4, 8), m.beaconCyan);
    card.rotation.z = Math.PI / 2;
    card.position.y = 1.02;
    const glow = new THREE.PointLight(0x38bdf8, 2.5, 9);
    glow.position.y = 1.4;
    g.add(ped, card, glow);
    return g;
  }

  if (kind === 'generator') {
    const tank = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 1.8, 8, 14), m.rust));
    tank.rotation.z = Math.PI / 2;
    tank.position.set(0, 0.95, 0);
    const engine = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 1.1, 10), m.metal));
    engine.position.set(-0.9, 1.35, 0);
    const panel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), m.beaconAmber);
    panel.rotation.x = Math.PI / 2;
    panel.position.set(0.3, 1.15, 0.72);
    const pipe = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([new THREE.Vector3(0.9, 1.2, 0), new THREE.Vector3(1.1, 2.2, 0), new THREE.Vector3(1.3, 2.9, -0.2)]),
        8,
        0.09,
        8,
        false,
      ),
      m.metal,
    );
    g.add(tank, engine, panel, pipe);
    return g;
  }

  if (kind === 'bunker_door') {
    const arch = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 3.2, 16, 1, false, 0, Math.PI), m.concrete));
    arch.rotation.z = Math.PI / 2;
    arch.rotation.y = Math.PI / 2;
    arch.position.y = 0.2;
    const blast = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.45, 20), m.metal));
    blast.rotation.x = Math.PI / 2;
    blast.position.set(0, 1.9, 1.5);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 16), m.beaconRed);
    wheel.position.set(0, 1.9, 1.82);
    const light = new THREE.PointLight(0xff4438, 3.2, 16);
    light.position.set(0, 4.1, 2.2);
    g.add(arch, blast, wheel, light);
    return g;
  }

  if (kind === 'radio_tower') {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.22, 15, 8), m.rust);
      leg.position.set(Math.cos(a) * 1.35, 7.5, Math.sin(a) * 1.35);
      leg.rotation.z = Math.cos(a) * 0.11;
      leg.rotation.x = -Math.sin(a) * 0.11;
      g.add(leg);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), m.beaconRed);
    beacon.position.y = 15.2;
    const l = new THREE.PointLight(0xff3b2f, 3.2, 24);
    l.position.y = 15.4;
    g.add(beacon, l);
    return g;
  }

  if (kind === 'fresh_water') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 8, 24), m.beaconCyan);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    g.add(ring);
    return g;
  }

  return g;
}

// =============================================================================
// FLIGHT 408 COMMERCIAL AIRLINER WRECK (PBR riveted aluminum, torn interior,
// framed cockpit mullions, curved turbofan airfoil blades, scorch decals)
// =============================================================================

export function buildCrashSite(m: MaterialBank): THREE.Group {
  const g = new THREE.Group();

  // Scorched impact sand decals beneath the fuselage break & burning turbine
  const scorchMat = new THREE.MeshBasicMaterial({
    map: m.textures.scorchDecal,
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });
  const mainScorch = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), scorchMat);
  mainScorch.rotation.x = -Math.PI / 2;
  mainScorch.position.set(-1.5, 0.06, -1.6);
  const engScorch = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 8.5), scorchMat);
  engScorch.rotation.x = -Math.PI / 2;
  engScorch.position.set(5.4, 0.07, 1.8);
  g.add(mainScorch, engScorch);

  // Forward fuselage (contoured radome -> flight deck -> cabin -> torn break)
  const fwdPts = [
    new THREE.Vector2(0.02, 7.25),
    new THREE.Vector2(0.45, 7.05),
    new THREE.Vector2(0.98, 6.45),
    new THREE.Vector2(1.48, 5.45),
    new THREE.Vector2(1.78, 4.1),
    new THREE.Vector2(1.88, 2.2),
    new THREE.Vector2(1.88, -4.4),
  ];
  const fwdFuselageGeo = new THREE.LatheGeometry(fwdPts, 28);
  fwdFuselageGeo.rotateX(Math.PI / 2);
  const fwdGroup = new THREE.Group();
  fwdGroup.position.set(1.8, 1.78, -1.6);
  fwdGroup.rotation.set(0.06, -0.45, -0.09);

  const fwdHull = addShadow(new THREE.Mesh(fwdFuselageGeo, m.aircraftHull));
  fwdGroup.add(fwdHull);

  // Dark matte anti-glare radome tip cap
  const radome = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), m.rubber);
  radome.rotation.x = Math.PI / 2;
  radome.scale.set(1.0, 1.0, 1.25);
  radome.position.set(0, -0.08, 6.48);
  fwdGroup.add(radome);

  // Navy & Gold airline cheatline livery bands wrapping fuselage
  const stripeGeo = new THREE.CylinderGeometry(1.9, 1.9, 6.9, 28, 1, true);
  stripeGeo.rotateX(Math.PI / 2);
  const stripe = new THREE.Mesh(stripeGeo, m.aircraftAccent);
  stripe.position.set(0, -0.05, -0.9);
  stripe.scale.set(1, 0.24, 1);
  const goldTrim = new THREE.Mesh(stripeGeo, m.aircraftGold);
  goldTrim.position.set(0, -0.22, -0.9);
  goldTrim.scale.set(1.005, 0.06, 1);
  fwdGroup.add(stripe, goldTrim);

  // Multi-pane curved cockpit windshield with aluminum frame mullions
  const cockpitWrap = new THREE.Mesh(
    new THREE.SphereGeometry(1.56, 20, 12, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.16, Math.PI * 0.21),
    m.aircraftGlass,
  );
  cockpitWrap.position.set(0, 0.36, 4.78);
  cockpitWrap.rotation.y = Math.PI * 0.5;
  fwdGroup.add(cockpitWrap);

  for (let mp = -2; mp <= 2; mp++) {
    const a = mp * 0.36;
    const mullion = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.72, 6), m.aircraftHull);
    mullion.position.set(Math.sin(a) * 1.44, 0.88, 5.2 + Math.cos(a) * 0.82);
    mullion.rotation.set(0.55, 0, -a * 0.45);
    fwdGroup.add(mullion);
  }

  // Recessed oval cabin windows with brushed aluminum bezel frames
  const winGlassGeo = new THREE.CapsuleGeometry(0.105, 0.14, 4, 10);
  const winFrameGeo = new THREE.TorusGeometry(0.145, 0.025, 6, 14);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const wz = 2.45 - i * 0.84;
      const wGlass = new THREE.Mesh(winGlassGeo, m.aircraftGlass);
      wGlass.position.set(side * 1.84, 0.42, wz);
      wGlass.rotation.z = side * Math.PI * 0.5;
      const wFrame = new THREE.Mesh(winFrameGeo, m.metal);
      wFrame.position.set(side * 1.855, 0.42, wz);
      wFrame.rotation.y = side * Math.PI * 0.5;
      wFrame.scale.set(0.84, 1.18, 1);
      fwdGroup.add(wGlass, wFrame);
    }
    // Over-wing emergency exit seam outline
    const doorFrame = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.022, 6, 12), m.aircraftScorch);
    doorFrame.position.set(side * 1.86, 0.2, 3.3);
    doorFrame.rotation.y = side * Math.PI * 0.5;
    doorFrame.scale.set(0.68, 1.42, 1);
    fwdGroup.add(doorFrame);
  }

  // Open torn cabin interior at fuselage break (ribs, deck floor, crooked seats, dangling cables)
  const tearRing = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.11, 10, 24), m.aircraftScorch);
  tearRing.position.z = -4.4;
  fwdGroup.add(tearRing);

  const innerShell = new THREE.Mesh(
    new THREE.CylinderGeometry(1.74, 1.74, 3.4, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x26292b, roughness: 0.9, side: THREE.BackSide }),
  );
  innerShell.rotation.x = Math.PI / 2;
  innerShell.position.z = -2.7;
  fwdGroup.add(innerShell);

  for (let r = 0; r < 3; r++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(1.71, 0.06, 6, 22), m.metal);
    rib.position.z = -4.15 + r * 0.95;
    fwdGroup.add(rib);
  }

  const floorDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 3.4, 12, 1, false, 0, Math.PI), m.aircraftScorch);
  floorDeck.rotation.x = Math.PI / 2;
  floorDeck.scale.set(1, 1, 0.08);
  floorDeck.position.set(0, -0.55, -2.7);
  fwdGroup.add(floorDeck);

  // Torn blue passenger seats peeking out of the open cabin
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 });
  for (let row = 0; row < 2; row++) {
    for (const sx of [-0.88, -0.35, 0.42, 0.92]) {
      const seatBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.42, 4, 8), seatMat);
      seatBack.scale.set(1.0, 1.0, 0.35);
      seatBack.position.set(sx, -0.1, -3.95 + row * 1.05);
      seatBack.rotation.set(0.22 + (row + sx) * 0.09, 0, (sx * 0.14));
      fwdGroup.add(seatBack);
    }
  }

  // Dangling torn overhead cables
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x181818, roughness: 0.7 });
  for (let c = 0; c < 5; c++) {
    const cx = -0.8 + c * 0.4;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, 1.48, -3.7),
      new THREE.Vector3(cx + (c % 2 ? 0.18 : -0.16), 0.75, -4.15),
      new THREE.Vector3(cx + (c % 2 ? -0.1 : 0.22), 0.05 + (c % 3) * 0.18, -4.55),
    ]);
    fwdGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.024, 6, false), cableMat));
  }

  // Articulated nose landing gear strut + torque links + dual treaded rubber tires + wheel hubs
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.45, 10), m.metal);
  strut.position.set(0, -1.28, 4.2);
  strut.rotation.x = 0.25;
  const torque = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.65, 6), m.metal);
  torque.position.set(0, -1.12, 4.02);
  torque.rotation.x = -0.58;
  fwdGroup.add(strut, torque);
  for (const s of [-0.24, 0.24]) {
    const tire = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.11, 10, 18), m.rubber));
    tire.rotation.y = Math.PI / 2;
    tire.position.set(s, -1.72, 4.38);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.18, 12), m.metal);
    hub.rotation.z = Math.PI / 2;
    hub.position.copy(tire.position);
    fwdGroup.add(tire, hub);
  }
  g.add(fwdGroup);

  // Separated Rear Tail Section resting tilted in the sand
  const tailPts = [
    new THREE.Vector2(1.86, 3.2),
    new THREE.Vector2(1.78, 1.2),
    new THREE.Vector2(1.36, -1.6),
    new THREE.Vector2(0.76, -4.4),
    new THREE.Vector2(0.24, -5.85),
  ];
  const tailGeo = new THREE.LatheGeometry(tailPts, 26);
  tailGeo.rotateX(Math.PI / 2);
  const tailGroup = new THREE.Group();
  tailGroup.position.set(-6.8, 1.65, -2.5);
  tailGroup.rotation.set(-0.08, -0.78, 0.26);
  tailGroup.add(addShadow(new THREE.Mesh(tailGeo, m.aircraftHull)));

  // Scorched torn edge ring & internal ribs on tail break
  const tailTear = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.12, 8, 22), m.aircraftScorch);
  tailTear.position.z = 3.2;
  tailGroup.add(tailTear);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(winGlassGeo, m.aircraftGlass);
      w.position.set(side * 1.72, 0.4, 2.2 - i * 0.85);
      w.rotation.z = side * Math.PI * 0.5;
      tailGroup.add(w);
    }
  }

  // Swept beveled airfoil vertical stabilizer with painted gold chevron & rudder
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(-2.7, 0);
  finShape.lineTo(-4.95, 5.4);
  finShape.lineTo(-3.25, 5.4);
  finShape.lineTo(0.22, 0.85);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.08, bevelSegments: 3 });
  finGeo.translate(0, 0, -0.13);
  finGeo.rotateY(Math.PI / 2);
  const fin = addShadow(new THREE.Mesh(finGeo, m.aircraftAccent));
  fin.position.set(0, 0.95, -2.2);
  tailGroup.add(fin);

  const finStripe = new THREE.Mesh(
    new THREE.ExtrudeGeometry(
      new THREE.Shape([
        new THREE.Vector2(-1.1, 1.5),
        new THREE.Vector2(-3.2, 2.8),
        new THREE.Vector2(-3.6, 3.35),
        new THREE.Vector2(-1.5, 2.05),
      ]),
      { depth: 0.34, bevelEnabled: false },
    ),
    m.aircraftGold,
  );
  finStripe.geometry.translate(0, 0, -0.17);
  finStripe.geometry.rotateY(Math.PI / 2);
  finStripe.position.set(0, 0.95, -2.2);
  tailGroup.add(finStripe);

  // Horizontal tailplane stabilizers
  const hStabShape = new THREE.Shape();
  hStabShape.moveTo(0, 0);
  hStabShape.lineTo(4.7, -1.65);
  hStabShape.lineTo(4.25, -2.45);
  hStabShape.lineTo(0, -1.4);
  hStabShape.closePath();
  const hStabGeo = new THREE.ExtrudeGeometry(hStabShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
  hStabGeo.rotateX(Math.PI / 2);
  const hLeft = addShadow(new THREE.Mesh(hStabGeo, m.aircraftHull));
  hLeft.position.set(0.4, 0.45, -3.5);
  const hRight = hLeft.clone();
  hRight.scale.x = -1;
  tailGroup.add(hLeft, hRight);
  g.add(tailGroup);

  // Swept Airfoil Main Wing with upturned winglet & flap-track fairings
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(11.0, -3.6);
  wingShape.lineTo(10.5, -4.75);
  wingShape.lineTo(0, -3.25);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 3 });
  wingGeo.rotateX(Math.PI / 2);
  const wingGroup = new THREE.Group();
  wingGroup.position.set(2.2, 0.95, 1.4);
  wingGroup.rotation.set(0.14, 0.55, -0.09);
  wingGroup.add(addShadow(new THREE.Mesh(wingGeo, m.aircraftHull)));

  // Upturned blended winglet
  const wlShape = new THREE.Shape();
  wlShape.moveTo(0, 0);
  wlShape.lineTo(-0.8, 0);
  wlShape.lineTo(-1.35, 1.45);
  wlShape.lineTo(-0.88, 1.45);
  wlShape.closePath();
  const wlGeo = new THREE.ExtrudeGeometry(wlShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03 });
  wlGeo.rotateY(Math.PI / 2);
  const winglet = addShadow(new THREE.Mesh(wlGeo, m.aircraftAccent));
  winglet.position.set(10.65, 0.08, 3.85);
  wingGroup.add(winglet);

  // Under-wing aerodynamic flap-track fairings
  for (let f = 0; f < 3; f++) {
    const fairing = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.95, 4, 8), m.aircraftScorch);
    fairing.rotation.x = Math.PI / 2;
    fairing.position.set(2.6 + f * 2.5, -0.24, 1.85 + f * 0.72);
    wingGroup.add(fairing);
  }
  g.add(wingGroup);

  // Detailed Charred Turbofan Engine Nacelle with 16 twisted airfoil fan blades
  const engGroup = new THREE.Group();
  engGroup.position.set(5.4, 1.0, 1.8);
  engGroup.rotation.set(0.08, 0.48, 0.18);
  const cowlPts = [
    new THREE.Vector2(0.84, -1.45),
    new THREE.Vector2(0.96, -0.6),
    new THREE.Vector2(1.02, 0.5),
    new THREE.Vector2(0.95, 1.4),
    new THREE.Vector2(0.85, 1.45),
  ];
  const cowlGeo = new THREE.LatheGeometry(cowlPts, 28);
  cowlGeo.rotateX(Math.PI / 2);
  const cowl = addShadow(new THREE.Mesh(cowlGeo, m.aircraftScorch));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.11, 12, 26), m.metal);
  lip.position.z = 1.42;
  const spinnerPts = [
    new THREE.Vector2(0.02, 0.48),
    new THREE.Vector2(0.18, 0.34),
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.32, -0.1),
  ];
  const spinnerGeo = new THREE.LatheGeometry(spinnerPts, 16);
  spinnerGeo.rotateX(Math.PI / 2);
  const spinner = new THREE.Mesh(spinnerGeo, m.aircraftAccent);
  spinner.position.z = 1.02;
  const coreDark = new THREE.Mesh(new THREE.CircleGeometry(0.87, 20), m.rubber);
  coreDark.position.z = 0.85;
  const exhaustCone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 16), m.aircraftScorch);
  exhaustCone.rotation.x = -Math.PI / 2;
  exhaustCone.position.z = -1.65;
  engGroup.add(cowl, lip, spinner, coreDark, exhaustCone);

  // 16 curved airfoil fan blades (ExtrudeGeometry, zero BoxGeometry!)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.04, 0);
  bladeShape.quadraticCurveTo(0.06, 0.25, 0.08, 0.56);
  bladeShape.lineTo(-0.06, 0.56);
  bladeShape.quadraticCurveTo(-0.09, 0.28, -0.04, 0);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.022, bevelEnabled: false });
  bladeGeo.translate(0, 0.28, -0.011);
  for (let b = 0; b < 16; b++) {
    const blade = new THREE.Mesh(bladeGeo, m.metal);
    const a = (b / 16) * Math.PI * 2;
    blade.position.set(Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0.94);
    blade.rotation.z = a - Math.PI / 2;
    blade.rotation.y = 0.42;
    engGroup.add(blade);
  }
  g.add(engGroup);

  // Emergency strobe light & turbine fire glow + subtle flame tongues
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), m.beaconRed);
  strobe.position.set(-4.2, 5.9, -4.4);
  const strobeLight = new THREE.PointLight(0xff382e, 3.2, 18);
  strobeLight.position.copy(strobe.position);
  g.add(strobe, strobeLight);

  const fireLight = new THREE.PointLight(0xff7b24, 4.8, 16);
  fireLight.position.set(5.4, 2.0, 1.8);
  g.add(fireLight);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a24, transparent: true, opacity: 0.85 });
  for (let fl = 0; fl < 3; fl++) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28 + fl * 0.08, 0.95 + fl * 0.22, 8), flameMat);
    flame.position.set(5.1 + fl * 0.28, 1.75 + fl * 0.14, 1.55 + (fl % 2) * 0.35);
    flame.rotation.z = (fl - 1) * 0.22;
    g.add(flame);
  }

  // Ribbed hard-shell luggage suitcases with handles & leather corners
  const caseColors = [0x8b4513, 0x2f4858, 0x7c2d2d, 0x4c5b48];
  caseColors.forEach((col, i) => {
    const lg = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ map: m.textures.leatherAlbedo, bumpMap: m.textures.leatherBump, bumpScale: 0.03, color: col, roughness: 0.62 });
    const body = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 5, 10), mat));
    body.rotation.z = Math.PI / 2;
    body.scale.set(0.65, 1, 1.15);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 6, 10, Math.PI), m.metal);
    handle.position.set(0, 0.18, 0.22);
    handle.rotation.x = Math.PI / 2;
    lg.add(body, handle);
    lg.position.set(4.1 + i * 1.48, 0.16, 3.6 - (i % 2) * 2.0);
    lg.rotation.y = i * 0.9;
    g.add(lg);
  });

  return g;
}

// =============================================================================
// SHIPWRECK, HUTS, RESEARCH DOME & CAVES
// =============================================================================

export function buildShipwreck(m: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const hullPts = [
    new THREE.Vector2(0.1, 11.2),
    new THREE.Vector2(2.2, 8.2),
    new THREE.Vector2(3.6, 3.0),
    new THREE.Vector2(3.8, -5.0),
    new THREE.Vector2(3.2, -9.2),
    new THREE.Vector2(0.2, -9.8),
  ];
  const hullGeo = new THREE.LatheGeometry(hullPts, 14, 0, Math.PI);
  hullGeo.rotateZ(Math.PI);
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.scale(1.0, 0.92, 1.0);
  const hull = addShadow(new THREE.Mesh(hullGeo, m.rust));
  hull.position.y = 3.2;
  hull.rotation.z = 0.24;
  g.add(hull);

  const deck = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.1, 15.2, 12), m.woodDark));
  deck.rotation.x = Math.PI / 2;
  deck.scale.set(1.0, 1.0, 0.16);
  deck.position.set(0, 2.8, -0.5);
  deck.rotation.z = 0.24;
  g.add(deck);

  const bridge = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 3.6, 8), m.metal));
  bridge.position.set(-0.8, 4.9, 3.6);
  bridge.rotation.z = 0.24;
  g.add(bridge);

  const mast = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 12, 10), m.rust));
  mast.position.set(-1.6, 7.6, -2.5);
  mast.rotation.z = 0.36;
  const lamp = new THREE.PointLight(0xf59e0b, 3.0, 18);
  lamp.position.set(-0.6, 6.4, 1.2);
  g.add(mast, lamp);
  return g;
}

export function buildHut(m: MaterialBank, snowy = false): THREE.Group {
  const g = new THREE.Group();
  const deck = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.3, 0.38, 12), m.wood));
  deck.position.y = 0.85;
  g.add(deck);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const post = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.2, 8), m.woodDark));
    post.position.set(Math.cos(a) * 2.55, 0.45, Math.sin(a) * 2.55);
    g.add(post);
  }
  const wall = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.8, 2.8, 14, 1, true, 0.55, Math.PI * 1.65), m.woodDark));
  wall.material = m.woodDark.clone();
  (wall.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  wall.position.y = 2.35;
  g.add(wall);

  const roof = addShadow(new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.9, 14), snowy ? m.snow : m.thatch));
  roof.position.y = 4.9;
  g.add(roof);

  if (snowy) {
    const glow = new THREE.PointLight(0xffa94d, 2.4, 12);
    glow.position.set(0, 2.5, 0);
    g.add(glow);
  }
  return g;
}

export function buildResearchFacility(m: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const dome = addShadow(new THREE.Mesh(new THREE.SphereGeometry(7.2, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), m.concrete));
  dome.scale.set(1.15, 0.88, 1.0);
  g.add(dome);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(7.3, 0.35, 8, 24), m.metal);
  ring.rotation.x = Math.PI / 2;
  ring.scale.set(1.14, 1.0, 1.0);
  ring.position.y = 0.25;
  g.add(ring);

  const airlock = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 4.8, 12, 1, false, 0, Math.PI), m.concrete));
  airlock.rotation.x = Math.PI / 2;
  airlock.rotation.z = Math.PI;
  airlock.position.set(0, 0.1, 7.6);
  g.add(airlock);

  const glowBand = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.14, 8, 24), m.beaconCyan);
  glowBand.rotation.x = Math.PI / 2;
  glowBand.position.y = 3.8;
  g.add(glowBand);

  const dish = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.44), m.metal);
  dish.position.set(-4.2, 7.4, -1.6);
  dish.rotation.x = Math.PI * 0.32;
  const light = new THREE.PointLight(0x38bdf8, 4.2, 24);
  light.position.set(0, 3.6, 8.8);
  g.add(dish, light);
  return g;
}

export function buildCaveArchway(m: MaterialBank, snowy = false): THREE.Group {
  const g = new THREE.Group();
  const rockMat = snowy ? m.snow : m.stone;
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const a = Math.PI * t;
    const rock = makeRoundedRock(2.6 + (i % 2) * 0.65, 1.15, 1.0, 2.35, i * 1.9, i % 3 === 0 ? rockMat : m.stone);
    rock.position.set(Math.cos(a) * 6.8, Math.sin(a) * 5.6 + 0.8, 0);
    g.add(rock);
  }
  const back = makeRoundedRock(7.4, 1.25, 0.88, 0.72, 9.1, m.stone);
  back.position.set(0, 3.2, -8.8);
  g.add(back);

  for (let s = -2; s <= 2; s++) {
    const stal = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.8 + Math.abs(s) * 0.3, 8), m.stone);
    stal.rotation.x = Math.PI;
    stal.position.set(s * 1.8, 5.2, -2.5);
    g.add(stal);
  }

  const glow = new THREE.PointLight(snowy ? 0x67b2d6 : 0x22d3ee, 3.4, 20);
  glow.position.set(0, 2.6, -3.5);
  g.add(glow);

  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(4.0, 24),
    new THREE.MeshStandardMaterial({ color: 0x0b3948, roughness: 0.1, metalness: 0.45, emissive: 0x0a2e38, emissiveIntensity: 0.5 }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.18, -3.4);
  g.add(pool);
  return g;
}

// =============================================================================
// MODULAR 3D BUILDINGS
// =============================================================================

export function buildBuildingMesh(type: BuildingType, m: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  if (type === 'foundation') {
    const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(4, 0.38, 4), m.wood));
    base.position.y = 0.2;
    g.add(base);
    for (const sx of [-1.72, 1.72])
      for (const sz of [-1.72, 1.72]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.2, 8), m.woodDark);
        leg.position.set(sx, -0.35, sz);
        g.add(leg);
      }
    return g;
  }
  if (type === 'wall') {
    for (let i = 0; i < 10; i++) {
      const log = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 4.0, 8), m.wood));
      log.rotation.z = Math.PI / 2;
      log.position.y = 0.2 + i * 0.31;
      g.add(log);
    }
    return g;
  }
  if (type === 'door') {
    const left = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.2, 0.32), m.wood));
    left.position.set(-1.42, 1.6, 0);
    const right = left.clone();
    right.position.x = 1.42;
    const top = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.72, 0.32), m.wood));
    top.position.set(0, 2.84, 0);
    const pivot = new THREE.Group();
    pivot.name = 'door_pivot';
    pivot.position.set(-0.82, 1.25, 0);
    const leaf = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.62, 2.45, 0.16), m.woodDark));
    leaf.position.x = 0.81;
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), m.metal);
    handle.position.set(1.38, 0, 0.12);
    pivot.add(leaf, handle);
    g.add(left, right, top, pivot);
    return g;
  }
  if (type === 'window') {
    const bottom = addShadow(new THREE.Mesh(new THREE.BoxGeometry(4, 1.15, 0.32), m.wood));
    bottom.position.y = 0.58;
    const top = addShadow(new THREE.Mesh(new THREE.BoxGeometry(4, 0.85, 0.32), m.wood));
    top.position.y = 2.78;
    const left = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 0.32), m.wood));
    left.position.set(-1.5, 1.75, 0);
    const right = left.clone();
    right.position.x = 1.5;
    g.add(bottom, top, left, right);
    return g;
  }
  if (type === 'roof') {
    const slab = addShadow(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 4.2), m.thatch));
    slab.position.y = 0.14;
    g.add(slab);
    return g;
  }
  if (type === 'stairs') {
    for (let i = 0; i < 8; i++) {
      const step = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.8, 8), m.wood));
      step.rotation.z = Math.PI / 2;
      step.position.set(0, 0.2 + i * 0.38, -1.7 + i * 0.48);
      g.add(step);
    }
    return g;
  }
  if (type === 'fence') {
    for (let i = 0; i < 7; i++) {
      const stake = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 2.25, 8), m.woodDark));
      stake.position.set(-1.8 + i * 0.6, 1.12, 0);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 8), m.wood);
      tip.position.set(-1.8 + i * 0.6, 2.38, 0);
      g.add(stake, tip);
    }
    return g;
  }
  if (type === 'watchtower') {
    for (const sx of [-1.45, 1.45])
      for (const sz of [-1.45, 1.45]) {
        const leg = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 6.2, 8), m.woodDark));
        leg.position.set(sx, 3.1, sz);
        g.add(leg);
      }
    const deck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.3, 3.7), m.wood));
    deck.position.y = 4.2;
    const roof = addShadow(new THREE.Mesh(new THREE.ConeGeometry(2.95, 1.7, 10), m.thatch));
    roof.position.y = 6.9;
    g.add(deck, roof);
    return g;
  }
  if (type === 'storage') {
    const chest = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 1.0, 6, 10), m.woodDark));
    chest.rotation.z = Math.PI / 2;
    chest.position.y = 0.48;
    const lock = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), m.beaconAmber);
    lock.position.set(0, 0.56, 0.52);
    g.add(chest, lock);
    return g;
  }
  if (type === 'campfire') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const rock = makeRoundedRock(0.22, 1.2, 0.72, 1.0, i, m.stone);
      rock.position.set(Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72);
      g.add(rock);
    }
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.15, 8), m.woodDark);
      log.position.y = 0.18;
      log.rotation.z = Math.PI / 2 - 0.35;
      log.rotation.y = (i / 4) * Math.PI;
      g.add(log);
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.95, 10), new THREE.MeshBasicMaterial({ color: 0xff8c24 }));
    flame.name = 'campfire_flame';
    flame.position.y = 0.62;
    const light = new THREE.PointLight(0xff7b1f, 6.5, 19, 1.4);
    light.name = 'campfire_light';
    light.position.y = 1.25;
    g.add(flame, light);
    return g;
  }
  if (type === 'shelter') {
    const tarp = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 3.0, 3), m.fabric));
    tarp.rotation.x = Math.PI / 2;
    tarp.rotation.z = Math.PI / 6;
    tarp.position.y = 0.78;
    const bed = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.2, 4, 8), m.thatch);
    bed.rotation.x = Math.PI / 2;
    bed.scale.set(1.1, 1, 0.3);
    bed.position.y = 0.14;
    g.add(tarp, bed);
    return g;
  }
  if (type === 'water_collector') {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const post = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.75, 6), m.woodDark));
      post.position.set(Math.cos(a) * 0.72, 0.88, Math.sin(a) * 0.72);
      g.add(post);
    }
    const tarp = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.6, 12), m.fabric);
    tarp.rotation.x = Math.PI;
    tarp.position.y = 1.48;
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.45, 12), m.beaconCyan);
    bucket.position.y = 0.25;
    g.add(tarp, bucket);
    return g;
  }
  if (type === 'trap') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.15, 0.14, 12), m.woodDark);
    base.position.y = 0.07;
    g.add(base);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.62, 6), m.wood);
      spike.position.set(Math.cos(a) * 0.56, 0.4, Math.sin(a) * 0.56);
      g.add(spike);
    }
    return g;
  }
  return g;
}

// =============================================================================
// HYPER-REALISTIC PROCEDURAL HUMAN SURVIVOR (Subsurface skin sheen, fibrous
// glossy eyes, sculpted orbital face/nose/lips/eyelids, layered hair locks,
// textile-sheen ripstop jacket, knife sheath, paracord pack & articulated hands)
// =============================================================================

export function buildPlayerRig(app: CharacterAppearance, m?: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const tex = m?.textures;

  // Physical skin material with warm subsurface sheen & natural dermal clearcoat
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: app.skinColor,
    map: tex?.skinAlbedo,
    bumpMap: tex?.skinBump,
    bumpScale: 0.016,
    roughness: 0.56,
    sheen: 0.28,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xffbfa0),
    clearcoat: 0.1,
    clearcoatRoughness: 0.58,
  });
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: app.skinColor,
    map: tex?.faceAlbedo ?? tex?.skinAlbedo,
    bumpMap: tex?.skinBump,
    bumpScale: 0.018,
    roughness: 0.54,
    sheen: 0.3,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xffb89a),
    clearcoat: 0.12,
    clearcoatRoughness: 0.55,
  });
  // Physical ripstop fabric with micro-fiber velvet/canvas sheen
  const outfitMat = new THREE.MeshPhysicalMaterial({
    color: app.outfitColor,
    map: tex?.clothAlbedo,
    bumpMap: tex?.clothBump,
    bumpScale: 0.04,
    roughness: 0.88,
    sheen: 0.48,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color(0xdcdad2),
  });
  const pantsMat = new THREE.MeshPhysicalMaterial({
    color: '#2a3136',
    map: tex?.clothAlbedo,
    bumpMap: tex?.clothBump,
    bumpScale: 0.045,
    roughness: 0.9,
    sheen: 0.38,
    sheenRoughness: 0.84,
    sheenColor: new THREE.Color(0xa6aeb4),
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: app.hairColor,
    map: tex?.furAlbedo,
    bumpMap: tex?.furBump,
    bumpScale: 0.042,
    roughness: 0.68,
    sheen: 0.55,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(app.hairColor).offsetHSL(0, 0, 0.2),
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: app.shoes,
    map: tex?.leatherAlbedo,
    bumpMap: tex?.leatherBump,
    bumpScale: 0.04,
    roughness: 0.66,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: app.gloves,
    map: tex?.leatherAlbedo,
    bumpMap: tex?.leatherBump,
    bumpScale: 0.035,
    roughness: 0.72,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: '#2b1e15',
    map: tex?.leatherAlbedo,
    bumpMap: tex?.leatherBump,
    bumpScale: 0.035,
    roughness: 0.54,
    metalness: 0.16,
  });
  const metalMat = m?.metal ?? new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.28, metalness: 0.88 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x1a1d21, map: tex?.leatherAlbedo, roughness: 0.78, metalness: 0.08 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xb89660, map: tex?.clothAlbedo, roughness: 0.92 });

  // Sculpted torso group (named for subtle breathing expansion animation)
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'torso';
  const torsoPts = [
    new THREE.Vector2(0.148, 0.84),
    new THREE.Vector2(0.198, 0.94),
    new THREE.Vector2(0.166, 1.1),
    new THREE.Vector2(0.205, 1.26),
    new THREE.Vector2(0.24, 1.4),
    new THREE.Vector2(0.206, 1.5),
    new THREE.Vector2(0.092, 1.565),
  ];
  const torsoGeo = sculptOrganic(new THREE.LatheGeometry(torsoPts, 28), 1.7, 0.022, 12);
  torsoGeo.scale(1.13, 1.0, 0.75);
  torsoGroup.add(addShadow(new THREE.Mesh(torsoGeo, outfitMat)));

  // Soft pectoral / ribcage fullness + folded collar + metallic zipper & pull tab
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.03, 10, 20), outfitMat);
  collar.rotation.x = Math.PI * 0.44;
  collar.position.set(0, 1.52, 0.01);
  const innerShirt = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.1, 0.11, 14), new THREE.MeshStandardMaterial({ color: 0x3b4042, roughness: 0.92 }));
  innerShirt.position.set(0, 1.515, 0.015);
  const zipper = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.56, 6), metalMat);
  zipper.position.set(0, 1.24, 0.159);
  const zipPull = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.024, 3, 6), metalMat);
  zipPull.position.set(0, 1.44, 0.168);
  torsoGroup.add(collar, innerShirt, zipper, zipPull);

  // Subtle undershirt shoulders + tactical chest pockets + harness straps + metal D-rings
  for (const s of [-1, 1]) {
    const chestTone = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), outfitMat);
    chestTone.scale.set(1.05, 0.78, 0.6);
    chestTone.position.set(s * 0.092, 1.35, 0.115);
    const pocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.042, 4, 8), outfitMat);
    pocket.scale.set(1.12, 1.0, 0.34);
    pocket.position.set(s * 0.108, 1.31, 0.158);
    const flap = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.056, 3, 6), outfitMat);
    flap.rotation.z = Math.PI / 2;
    flap.scale.set(0.6, 1.0, 0.38);
    flap.position.set(s * 0.108, 1.345, 0.166);
    const dRing = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0035, 6, 10), metalMat);
    dRing.position.set(s * 0.128, 1.38, 0.165);

    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.138, 1.485, -0.09),
      new THREE.Vector3(s * 0.132, 1.495, 0.075),
      new THREE.Vector3(s * 0.126, 1.22, 0.162),
      new THREE.Vector3(s * 0.152, 0.96, 0.118),
      new THREE.Vector3(s * 0.152, 0.98, -0.145),
    ]);
    torsoGroup.add(chestTone, pocket, flap, dRing, new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 14, 0.018, 8, false), beltMat));
  }
  const chestBuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.036, 4, 6), padMat);
  chestBuckle.rotation.z = Math.PI / 2;
  chestBuckle.position.set(0, 1.28, 0.172);
  torsoGroup.add(chestBuckle);

  // Heavy utility belt + metal buckle + loops + survival knife sheath on left hip
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.171, 0.027, 8, 26), beltMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.13, 0.77, 1);
  belt.position.y = 0.95;
  const buckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.026, 4, 8), metalMat);
  buckle.scale.set(1.42, 0.85, 0.44);
  buckle.position.set(0, 0.95, 0.14);
  const pouch = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.056, 5, 8), beltMat);
  pouch.position.set(0.19, 0.93, 0.025);
  const sheath = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.16, 4, 8), beltMat);
  sheath.position.set(-0.195, 0.88, -0.02);
  sheath.rotation.z = -0.12;
  const knifeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.085, 8), padMat);
  knifeHandle.position.set(-0.205, 0.99, -0.02);
  knifeHandle.rotation.z = -0.12;
  torsoGroup.add(belt, buckle, pouch, sheath, knifeHandle);
  g.add(torsoGroup);

  // Head pivot group (allows lifelike breathing/look tilt)
  const headGroup = new THREE.Group();
  headGroup.name = 'head';
  headGroup.position.set(0, 1.56, 0);

  // Anatomical neck with soft trapezius transition into shoulders
  const neckPts = [
    new THREE.Vector2(0.105, -0.03),
    new THREE.Vector2(0.072, 0.04),
    new THREE.Vector2(0.068, 0.11),
    new THREE.Vector2(0.076, 0.15),
  ];
  const neck = addShadow(new THREE.Mesh(new THREE.LatheGeometry(neckPts, 18), skinMat));
  headGroup.add(neck);

  // High-resolution anatomically sculpted human skull & face
  const headGeo = new THREE.SphereGeometry(0.156, 30, 24);
  const hp = headGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i);
    let y = hp.getY(i);
    let z = hp.getZ(i);
    // Taper jawline & sculpt chin
    if (y < 0) {
      const jt = Math.min(1, -y / 0.156);
      x *= 1 - jt * 0.3;
      if (z > 0) z += jt * 0.026 * (1 - Math.abs(x) * 3.5);
      // Slight jaw angle corner
      if (y > -0.075 && Math.abs(x) > 0.08 && z < 0.06) x *= 1.04;
    }
    // Slight cranial fullness at back of skull
    if (z < -0.04 && y > 0.01) z -= 0.016;
    // Recessed eye orbital sockets
    if (y > 0.002 && y < 0.044 && z > 0.095) {
      const eyeD = Math.min(Math.hypot(x - 0.046, y - 0.022), Math.hypot(x + 0.046, y - 0.022));
      if (eyeD < 0.032) z -= (0.032 - eyeD) * 0.42;
    }
    // Cheekbone flare & natural brow shelf
    if (y > -0.015 && y < 0.025 && Math.abs(x) > 0.045 && z > 0.04) x *= 1.06;
    if (y > 0.036 && y < 0.072 && z > 0.085) z += 0.016;
    hp.setXYZ(i, x * 0.87, y * 1.15, z * 0.96);
  }
  headGeo.computeVertexNormals();
  const skull = addShadow(new THREE.Mesh(headGeo, faceMat));
  skull.position.y = 0.165;
  headGroup.add(skull);

  // Sculpted nasal bridge, tip & nostrils (alar wings)
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.052, 5, 10), skinMat);
  noseBridge.rotation.x = -0.34;
  noseBridge.position.set(0, 0.155, 0.146);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), skinMat);
  noseTip.scale.set(1.05, 0.82, 0.95);
  noseTip.position.set(0, 0.132, 0.159);
  headGroup.add(noseBridge, noseTip);
  for (const s of [-1, 1]) {
    const alar = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 6), skinMat);
    alar.position.set(s * 0.015, 0.128, 0.149);
    headGroup.add(alar);
  }

  // Realistic upper & lower curved lips
  const lipMat = new THREE.MeshPhysicalMaterial({ color: 0xa45e58, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.45 });
  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, 0.034, 4, 8), lipMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.set(0, 0.098, 0.138);
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0078, 0.028, 4, 8), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, 0.088, 0.135);
  headGroup.add(upperLip, lowerLip);

  // Wet corneal MeshPhysicalMaterial eyes using fibrous radial iris texture + eyelids + brows + ears
  const eyeMat = new THREE.MeshPhysicalMaterial({
    map: tex?.eyeAlbedo,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), skinMat);
    ear.scale.set(0.42, 1.2, 0.8);
    ear.position.set(s * 0.13, 0.155, -0.008);
    const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshStandardMaterial({ color: 0x8f6256, roughness: 0.78 }));
    earInner.scale.set(0.38, 0.9, 0.6);
    earInner.position.set(s * 0.135, 0.153, -0.006);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0195, 14, 12), eyeMat);
    eye.position.set(s * 0.046, 0.184, 0.123);
    // Align texture center forward (+Z)
    eye.rotation.y = -Math.PI * 0.5;
    // Upper eyelid arch framing eye naturally
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.44), skinMat);
    lid.position.copy(eye.position);
    lid.rotation.x = -0.32;
    const lowerLid = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0032, 6, 12, Math.PI * 0.8), skinMat);
    lowerLid.position.set(s * 0.046, 0.172, 0.131);
    lowerLid.rotation.z = Math.PI + 0.3;

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, 0.042, 4, 8), hairMat);
    brow.rotation.z = Math.PI / 2 - s * 0.12;
    brow.position.set(s * 0.048, 0.214, 0.139);
    headGroup.add(ear, earInner, eye, lid, lowerLid, brow);
  }

  // Layered realistic sculpted hair cap + flowing organic hair locks!
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairCap.scale.set(0.91, 1.13, 0.99);
  hairCap.position.set(0, 0.188, -0.012);
  headGroup.add(hairCap);
  for (let h = 0; h < 11; h++) {
    const a = (h / 11) * Math.PI * 2;
    const frontFactor = Math.max(0, Math.sin(a));
    const lock = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.035, 0.34, Math.sin(a) * 0.03 - 0.015),
      new THREE.Vector3(Math.cos(a) * 0.132, 0.29 - frontFactor * 0.025, Math.sin(a) * 0.128 - 0.01),
      new THREE.Vector3(Math.cos(a) * 0.142, frontFactor > 0.5 ? 0.238 : 0.145, Math.sin(a) * 0.145 - 0.012),
    ]);
    headGroup.add(new THREE.Mesh(new THREE.TubeGeometry(lock, 7, 0.028, 6, false), hairMat));
  }

  if (app.headwear === 'cap' || app.headwear === 'beanie' || app.headwear === 'hood') {
    const hc = app.headwear === 'beanie' ? 0x99332a : app.headwear === 'hood' ? app.outfitColor : 0x2a332f;
    const hatMat = new THREE.MeshPhysicalMaterial({ color: hc, map: tex?.clothAlbedo, bumpMap: tex?.clothBump, bumpScale: 0.032, roughness: 0.88, sheen: 0.45 });
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.175, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hatMat);
    hat.scale.set(0.94, 1.11, 1.01);
    hat.position.set(0, 0.195, -0.006);
    headGroup.add(hat);
    if (app.headwear === 'cap') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.148, 0.022, 18, 1, false, -0.82, 1.64), hatMat);
      brim.position.set(0, 0.186, 0.146);
      brim.rotation.x = 0.09;
      headGroup.add(brim);
    }
  }
  g.add(headGroup);

  // Contoured expedition backpack with pockets, sleeping roll, steel canteen, carabiner & coiled rope
  if (app.backpack !== 'none') {
    const pc = app.backpack === 'tactical' ? 0x353b33 : app.backpack === 'expedition' ? 0x854e2c : 0x675c46;
    const pMat = new THREE.MeshPhysicalMaterial({ color: pc, map: tex?.clothAlbedo, bumpMap: tex?.clothBump, bumpScale: 0.042, roughness: 0.88, sheen: 0.35 });
    const pack = addShadow(new THREE.Mesh(sculptOrganic(new THREE.CapsuleGeometry(0.142, 0.255, 8, 14), 3.3, 0.038, 10), pMat));
    pack.scale.set(1.18, 1.0, 0.7);
    pack.position.set(0, 1.24, -0.198);
    const frontPouch = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.145, 5, 10), pMat));
    frontPouch.scale.set(1.12, 1.0, 0.56);
    frontPouch.position.set(0, 1.16, -0.28);
    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.36, 14),
      new THREE.MeshPhysicalMaterial({ color: 0x3b493c, map: tex?.clothAlbedo, bumpMap: tex?.clothBump, bumpScale: 0.032, roughness: 0.92, sheen: 0.32 }),
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 1.468, -0.188);
    const canteen = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.095, 5, 10), metalMat);
    canteen.position.set(-0.188, 1.16, -0.192);
    const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.015, 7, 14), ropeMat);
    ropeCoil.rotation.y = Math.PI / 2;
    ropeCoil.position.set(0.188, 1.17, -0.205);
    const carabiner = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 6, 10), metalMat);
    carabiner.position.set(0.135, 1.29, -0.285);
    torsoGroup.add(pack, frontPouch, bedroll, canteen, ropeCoil, carabiner);
  }

  // Articulated anatomical arms (deltoids, rolled sleeves, forearms, watch & two-joint fingers)
  const watchDialMat = new THREE.MeshStandardMaterial({
    map: tex?.watchDialAlbedo,
    roughness: 0.16,
    metalness: 0.1,
    emissive: 0x115e59,
    emissiveIntensity: 0.35,
  });
  const mkArm = (side: number, name: string) => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(side * 0.268, 1.415, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 12), outfitMat);
    const upper = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.059, 0.23, 8, 14), outfitMat));
    upper.position.y = -0.16;
    const rolledCuff = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 7, 14), outfitMat);
    rolledCuff.rotation.x = Math.PI / 2 - 0.1;
    rolledCuff.position.set(0, -0.285, 0.008);
    const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), padMat);
    elbowPad.scale.set(1, 0.92, 0.65);
    elbowPad.position.set(0, -0.295, -0.024);
    const fore = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.215, 8, 14), skinMat));
    fore.position.set(0, -0.4, 0.036);
    fore.rotation.x = -0.21;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.009, 6, 12), beltMat);
    cuff.rotation.x = Math.PI / 2 - 0.21;
    cuff.position.set(0, -0.5, 0.058);

    if (side < 0) {
      const watchCase = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.012, 14), metalMat);
      watchCase.position.set(-0.032, -0.495, 0.068);
      watchCase.rotation.z = Math.PI * 0.42;
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.018, 14), watchDialMat);
      dial.position.set(-0.039, -0.495, 0.068);
      dial.rotation.y = -Math.PI * 0.5;
      pivot.add(watchCase, dial);
    }

    const hand = new THREE.Group();
    hand.position.set(0, -0.562, 0.072);
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.045, 5, 10), gloveMat);
    palm.scale.set(1.16, 1.0, 0.62);
    const knuckleBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.052, 4, 8), padMat);
    knuckleBar.rotation.z = Math.PI / 2;
    knuckleBar.position.set(0, -0.02, 0.02);
    hand.add(palm, knuckleBar);
    for (let f = 0; f < 4; f++) {
      const fx = (f - 1.5) * 0.0175;
      const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0088, 0.022, 4, 6), gloveMat);
      seg1.position.set(fx, -0.04, 0.01);
      seg1.rotation.x = 0.25;
      const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0078, 0.02, 4, 6), skinMat);
      seg2.position.set(fx, -0.062, 0.022);
      seg2.rotation.x = 0.55;
      hand.add(seg1, seg2);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.028, 4, 6), gloveMat);
    thumb.position.set(-side * 0.037, -0.015, 0.016);
    thumb.rotation.z = side * 0.55;
    hand.add(thumb);

    pivot.add(shoulder, upper, rolledCuff, elbowPad, fore, cuff, hand);
    return pivot;
  };
  g.add(mkArm(-1, 'arm_l'), mkArm(1, 'arm_r'));

  // Articulated legs with cargo pockets, knee pads, tapered calves & treaded laced boots
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x131516, roughness: 0.96 });
  const mkLeg = (side: number, name: string) => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(side * 0.118, 0.88, 0);
    const thigh = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.086, 0.29, 8, 16), pantsMat));
    thigh.position.y = -0.2;
    const cargoPocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.076, 4, 8), pantsMat);
    cargoPocket.scale.set(0.56, 1, 1.15);
    cargoPocket.position.set(side * 0.076, -0.22, 0.012);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), padMat);
    knee.scale.set(0.96, 1.05, 0.72);
    knee.position.set(0, -0.39, 0.048);
    const calf = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.3, 8, 14), pantsMat));
    calf.position.set(0, -0.57, -0.01);
    const bootCollar = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 6, 12), padMat);
    bootCollar.rotation.x = Math.PI / 2;
    bootCollar.position.set(0, -0.74, 0.0);
    const boot = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.138, 8, 14), shoeMat));
    boot.rotation.x = Math.PI / 2;
    boot.scale.set(0.96, 1.0, 0.75);
    boot.position.set(0, -0.815, 0.056);
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.144, 6, 12), soleMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(0.98, 1.0, 0.25);
    sole.position.set(0, -0.855, 0.056);
    pivot.add(thigh, cargoPocket, knee, calf, bootCollar, boot, sole);
    return pivot;
  };
  g.add(mkLeg(-1, 'leg_l'), mkLeg(1, 'leg_r'));

  return g;
}

// =============================================================================
// SPECIES-SPECIFIC PBR WILDLIFE (Distinct Wolf, Bear, Deer, Boar, Rabbit anatomy)
// =============================================================================

export function buildAnimalMesh(species: AnimalSpecies, m?: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const tex = m?.textures;
  const glossyBlack = new THREE.MeshStandardMaterial({ color: 0x0e0f10, roughness: 0.14, metalness: 0.2 });
  const amberEye = new THREE.MeshStandardMaterial({ color: 0xe6a122, emissive: 0x5c3605, emissiveIntensity: 0.35, roughness: 0.1 });
  const boneMat = m?.bone ?? new THREE.MeshStandardMaterial({ color: 0xd9cfb8, roughness: 0.72 });

  if (species === 'bird') {
    const mat = new THREE.MeshStandardMaterial({ color: 0x3b3532, map: tex?.furAlbedo, roughness: 0.78 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.34, 6, 12), mat);
    body.rotation.x = Math.PI / 2;
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.12, 6), new THREE.MeshStandardMaterial({ color: 0xc99636, roughness: 0.5 }));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.04, 0.28);
    const tailFan = makeCurvedFrond(0.28, 0.18, mat);
    tailFan.rotation.x = Math.PI;
    tailFan.position.set(0, 0.02, -0.2);
    const wl = makeCurvedFrond(0.58, 0.22, mat);
    wl.rotation.z = Math.PI / 2;
    wl.rotation.x = -Math.PI / 2;
    wl.name = 'wing_l';
    const wr = makeCurvedFrond(0.58, 0.22, mat);
    wr.rotation.z = -Math.PI / 2;
    wr.rotation.x = -Math.PI / 2;
    wr.name = 'wing_r';
    g.add(body, beak, tailFan, wl, wr);
    return g;
  }

  if (species === 'fish') {
    const mat = new THREE.MeshStandardMaterial({ color: 0x4ca1b5, roughness: 0.22, metalness: 0.45 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), mat);
    body.scale.set(0.42, 0.76, 1.62);
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 6), mat);
    dorsal.position.set(0, 0.2, -0.02);
    dorsal.rotation.x = -0.35;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, 8), mat);
    tail.scale.set(0.3, 1, 1);
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -0.44;
    g.add(body, dorsal, tail);
    return g;
  }

  // ---- TIMBER WOLF (Sleek predator, thick neck ruff, pointed snout, bushy tail) ----
  if (species === 'wolf') {
    const fur = m?.wolfFur ?? new THREE.MeshStandardMaterial({ color: 0x676d73, roughness: 0.88 });
    const lightFur = m?.wolfFurLight ?? new THREE.MeshStandardMaterial({ color: 0xbec1c2, roughness: 0.9 });

    // Deep narrow ribcage + tucked waist abdomen
    const chest = addShadow(new THREE.Mesh(sculptOrganic(new THREE.SphereGeometry(0.28, 16, 14), 2.1, 0.05, 8), fur));
    chest.scale.set(0.84, 1.0, 1.45);
    chest.position.set(0, 0.74, 0.24);
    const belly = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.48, 8, 14), lightFur));
    belly.rotation.x = Math.PI / 2;
    belly.position.set(0, 0.69, -0.14);
    const rump = addShadow(new THREE.Mesh(sculptOrganic(new THREE.SphereGeometry(0.22, 14, 12), 4.2, 0.04, 7), fur));
    rump.scale.set(0.86, 0.96, 1.25);
    rump.position.set(0, 0.72, -0.38);
    g.add(chest, belly, rump);

    // Layered thick shoulder mane/ruff
    const ruff = addShadow(new THREE.Mesh(sculptOrganic(new THREE.SphereGeometry(0.24, 14, 12), 6.1, 0.08, 10), lightFur));
    ruff.scale.set(0.92, 1.05, 0.92);
    ruff.position.set(0, 0.85, 0.48);
    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.26, 8, 12), fur);
    neck.position.set(0, 0.92, 0.56);
    neck.rotation.x = 0.72;
    g.add(ruff, neck);

    // Angled wedge skull + long pointed snout + jaw + glossy black nose
    const skull = addShadow(new THREE.Mesh(sculptOrganic(new THREE.SphereGeometry(0.165, 16, 14), 3.1, 0.03, 9), fur));
    skull.scale.set(0.88, 0.82, 1.18);
    skull.position.set(0, 1.02, 0.74);
    const snout = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.1, 0.28, 10), fur));
    snout.rotation.x = Math.PI / 2 + 0.12;
    snout.position.set(0, 0.99, 0.94);
    const lowerJaw = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.075, 0.24, 8), lightFur);
    lowerJaw.rotation.x = Math.PI / 2 + 0.16;
    lowerJaw.position.set(0, 0.935, 0.91);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), glossyBlack);
    nose.scale.set(1.15, 0.85, 0.95);
    nose.position.set(0, 0.995, 1.08);
    g.add(skull, snout, lowerJaw, nose);

    // Alert forward-facing pointed ears + glowing amber eyes
    for (const s of [-1, 1]) {
      const ear = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.18, 8), fur));
      ear.position.set(s * 0.095, 1.19, 0.69);
      ear.rotation.set(0.18, 0, -s * 0.2);
      const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), lightFur);
      innerEar.position.set(s * 0.092, 1.175, 0.715);
      innerEar.rotation.copy(ear.rotation);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), amberEye);
      eye.position.set(s * 0.072, 1.06, 0.86);
      g.add(ear, innerEar, eye);
    }

    // Bushy curved multi-segment wolf tail
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.76, -0.52),
      new THREE.Vector3(0, 0.66, -0.82),
      new THREE.Vector3(0, 0.44, -1.04),
    ]);
    const tailGeo = new THREE.TubeGeometry(tailCurve, 12, 0.078, 10, false);
    const tp = tailGeo.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const z = tp.getZ(i);
      const t = Math.max(0, Math.min(1, (-z - 0.52) / 0.52));
      const swell = 1.0 + Math.sin(t * Math.PI) * 0.35 - t * 0.55;
      const pt = tailCurve.getPoint(t);
      tp.setXYZ(i, pt.x + (tp.getX(i) - pt.x) * swell, pt.y + (tp.getY(i) - pt.y) * swell, z);
    }
    tailGeo.computeVertexNormals();
    g.add(addShadow(new THREE.Mesh(tailGeo, fur)));

    // Slender athletic legs + paws
    const legs: [number, number, boolean][] = [
      [-0.16, 0.36, true],
      [0.16, 0.36, true],
      [-0.16, -0.36, false],
      [0.16, -0.36, false],
    ];
    legs.forEach(([lx, lz, isFront], idx) => {
      const legGroup = new THREE.Group();
      legGroup.name = `leg_${idx}`;
      legGroup.position.set(lx, 0.66, lz);
      const upper = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(isFront ? 0.068 : 0.088, 0.28, 6, 10), fur));
      upper.position.set(0, -0.14, isFront ? 0.01 : -0.04);
      upper.rotation.x = isFront ? 0.08 : -0.25;
      const lower = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.32, 6, 10), fur));
      lower.position.set(0, -0.42, isFront ? 0.02 : -0.03);
      lower.rotation.x = isFront ? -0.04 : 0.14;
      const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.055, 4, 8), lightFur);
      paw.rotation.x = Math.PI / 2;
      paw.scale.set(1.0, 1.0, 0.58);
      paw.position.set(0, -0.62, 0.03);
      legGroup.add(upper, lower, paw);
      g.add(legGroup);
    });

    g.scale.setScalar(0.96);
    return g;
  }

  // ---- GRIZZLY BEAR (Massive barrel torso, muscular hump, broad head, clawed paws) ----
  if (species === 'bear') {
    const fur = m?.bearFur ?? new THREE.MeshStandardMaterial({ color: 0x452d1f, roughness: 0.92 });
    const muzzleMat = m?.bearMuzzle ?? new THREE.MeshStandardMaterial({ color: 0x7b5b44, roughness: 0.86 });

    // Heavy barrel torso + iconic muscular shoulder hump + broad rump
    const torso = addShadow(new THREE.Mesh(sculptOrganic(new THREE.CapsuleGeometry(0.42, 0.78, 10, 18), 5.5, 0.06, 6), fur));
    torso.rotation.x = Math.PI / 2;
    torso.scale.set(1.05, 1.0, 1.02);
    torso.position.set(0, 0.82, 0.02);

    const hump = addShadow(new THREE.Mesh(sculptOrganic(new THREE.SphereGeometry(0.38, 16, 14), 8.2, 0.07, 7), fur));
    hump.scale.set(1.1, 0.94, 1.12);
    hump.position.set(0, 1.08, 0.36);

    const rump = addShadow(new THREE.Mesh(sculptOrganic(new THREE.SphereGeometry(0.4, 16, 12), 1.9, 0.05, 6), fur));
    rump.scale.set(1.08, 0.96, 0.98);
    rump.position.set(0, 0.86, -0.45);
    g.add(torso, hump, rump);

    // Thick heavy neck + broad bear skull + rounded ears + stout tan muzzle
    const neck = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.2, 8, 14), fur));
    neck.rotation.x = 0.85;
    neck.position.set(0, 0.98, 0.62);

    const head = addShadow(new THREE.Mesh(sculptOrganic(new THREE.SphereGeometry(0.26, 16, 14), 9.1, 0.04, 8), fur));
    head.scale.set(1.06, 0.94, 1.12);
    head.position.set(0, 1.04, 0.84);

    const muzzle = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.145, 0.24, 12), muzzleMat));
    muzzle.rotation.x = Math.PI / 2 + 0.08;
    muzzle.position.set(0, 0.99, 1.08);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), glossyBlack);
    nose.scale.set(1.25, 0.85, 0.9);
    nose.position.set(0, 1.01, 1.2);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), fur);
    tail.position.set(0, 0.84, -0.82);
    g.add(neck, head, muzzle, nose, tail);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), fur);
      ear.scale.set(0.85, 1.0, 0.55);
      ear.position.set(s * 0.2, 1.26, 0.78);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), glossyBlack);
      eye.position.set(s * 0.115, 1.09, 1.04);
      g.add(ear, eye);
    }

    // Thick pillar legs with wide clawed paws (4 curved bone claws per foot)
    const legs: [number, number][] = [
      [-0.29, 0.42],
      [0.29, 0.42],
      [-0.29, -0.44],
      [0.29, -0.44],
    ];
    legs.forEach(([lx, lz], idx) => {
      const legGroup = new THREE.Group();
      legGroup.name = `leg_${idx}`;
      legGroup.position.set(lx, 0.68, lz);
      const upper = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.26, 8, 14), fur));
      upper.position.y = -0.18;
      const lower = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.28, 8, 12), fur));
      lower.position.y = -0.44;
      const paw = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.12, 6, 10), fur));
      paw.rotation.x = Math.PI / 2;
      paw.scale.set(1.12, 1.0, 0.6);
      paw.position.set(0, -0.62, 0.06);
      for (let c = -1.5; c <= 1.5; c += 1) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.095, 5), boneMat);
        claw.rotation.x = Math.PI * 0.56;
        claw.position.set(c * 0.052, -0.64, 0.18);
        legGroup.add(claw);
      }
      legGroup.add(upper, lower, paw);
      g.add(legGroup);
    });

    g.scale.setScalar(1.24);
    return g;
  }

  // ---- DEER (Graceful arched neck, white belly, branching multi-tine antlers) ----
  if (species === 'deer') {
    const fur = m?.deerFur ?? new THREE.MeshStandardMaterial({ color: 0xa67448, roughness: 0.88 });
    const belly = m?.deerBelly ?? new THREE.MeshStandardMaterial({ color: 0xe3d6c2, roughness: 0.92 });

    const body = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.68, 8, 14), fur));
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.86;
    const under = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.56, 6, 10), belly);
    under.rotation.x = Math.PI / 2;
    under.position.set(0, 0.78, 0);
    const neck = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.38, 8, 12), fur));
    neck.position.set(0, 1.14, 0.44);
    neck.rotation.x = 0.42;
    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), fur));
    head.scale.set(0.82, 0.86, 1.42);
    head.position.set(0, 1.38, 0.62);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), glossyBlack);
    nose.position.set(0, 1.36, 0.82);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.14, 4, 8), belly);
    tail.position.set(0, 0.9, -0.54);
    tail.rotation.x = -0.65;
    g.add(body, under, neck, head, nose, tail);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), fur);
      ear.scale.set(0.45, 1.35, 0.72);
      ear.position.set(s * 0.12, 1.5, 0.55);
      ear.rotation.z = -s * 0.55;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), glossyBlack);
      eye.position.set(s * 0.085, 1.41, 0.68);
      // Branching antler main beam + brow tine + upper fork
      const beam = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.07, 1.48, 0.56),
        new THREE.Vector3(s * 0.22, 1.72, 0.52),
        new THREE.Vector3(s * 0.34, 1.94, 0.62),
        new THREE.Vector3(s * 0.26, 2.08, 0.72),
      ]);
      const tine1 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.16, 1.62, 0.55),
        new THREE.Vector3(s * 0.18, 1.74, 0.72),
      ]);
      const tine2 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.28, 1.84, 0.56),
        new THREE.Vector3(s * 0.42, 1.96, 0.48),
      ]);
      g.add(
        ear,
        eye,
        new THREE.Mesh(new THREE.TubeGeometry(beam, 10, 0.022, 6, false), boneMat),
        new THREE.Mesh(new THREE.TubeGeometry(tine1, 6, 0.015, 5, false), boneMat),
        new THREE.Mesh(new THREE.TubeGeometry(tine2, 6, 0.015, 5, false), boneMat),
      );
    }

    const legs: [number, number][] = [
      [-0.14, 0.36],
      [0.14, 0.36],
      [-0.14, -0.36],
      [0.14, -0.36],
    ];
    legs.forEach(([lx, lz], idx) => {
      const lg = new THREE.Group();
      lg.name = `leg_${idx}`;
      lg.position.set(lx, 0.76, lz);
      const upper = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.3, 6, 10), fur));
      upper.position.y = -0.18;
      const lower = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.34, 6, 8), fur));
      lower.position.y = -0.48;
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.08, 8), glossyBlack);
      hoof.position.y = -0.7;
      lg.add(upper, lower, hoof);
      g.add(lg);
    });
    g.scale.setScalar(1.08);
    return g;
  }

  // ---- BOAR (Hunched bristled mane, disc snout, upward tusks) ----
  if (species === 'boar') {
    const fur = m?.boarFur ?? new THREE.MeshStandardMaterial({ color: 0x4a392d, roughness: 0.94 });
    const body = addShadow(new THREE.Mesh(sculptOrganic(new THREE.CapsuleGeometry(0.32, 0.62, 8, 14), 11, 0.06, 8), fur));
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.56, 0);
    // Bristled dorsal ridge mane
    for (let i = 0; i < 6; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 5), fur);
      tuft.position.set(0, 0.88 - i * 0.02, 0.35 - i * 0.14);
      g.add(tuft);
    }
    const head = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.48, 12), fur));
    head.rotation.x = Math.PI / 2 + 0.15;
    head.position.set(0, 0.56, 0.56);
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0x8f6659, roughness: 0.65 }));
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.51, 0.78);
    g.add(body, head, snout);
    for (const s of [-1, 1]) {
      const tusk = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.1, 0.46, 0.66), new THREE.Vector3(s * 0.16, 0.56, 0.76), new THREE.Vector3(s * 0.14, 0.68, 0.74)]), 6, 0.02, 5, false),
        boneMat,
      );
      g.add(tusk);
    }
    [[-0.18, 0.28], [0.18, 0.28], [-0.18, -0.32], [0.18, -0.32]].forEach(([lx, lz], idx) => {
      const leg = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.32, 6, 8), fur));
      leg.position.set(lx, 0.28, lz);
      leg.name = `leg_${idx}`;
      g.add(leg);
    });
    g.scale.setScalar(0.95);
    return g;
  }

  // ---- RABBIT ----
  const fur = m?.rabbitFur ?? new THREE.MeshStandardMaterial({ color: 0xcfc4b5, roughness: 0.94 });
  const body = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), fur));
  body.scale.set(0.9, 0.92, 1.32);
  body.position.set(0, 0.28, 0);
  const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), fur));
  head.position.set(0, 0.44, 0.28);
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), new THREE.MeshStandardMaterial({ color: 0xf4f0ea, roughness: 0.98 }));
  tail.position.set(0, 0.28, -0.36);
  g.add(body, head, tail);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.24, 4, 8), fur);
    ear.position.set(s * 0.08, 0.66, 0.2);
    ear.rotation.x = -0.38;
    const hind = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.14, 4, 8), fur);
    hind.position.set(s * 0.16, 0.15, -0.14);
    hind.rotation.x = Math.PI / 2;
    hind.name = s < 0 ? 'leg_2' : 'leg_3';
    g.add(ear, hind);
  }
  g.scale.setScalar(0.62);
  return g;
}

// =============================================================================
// TERRIFYING PBR HORROR CREATURES (Veined flesh, exposed ribs, fangs, bio-tumors)
// =============================================================================

export function buildEnemyMesh(species: EnemySpecies, m?: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const tex = m?.textures;
  const eyeColor = species === 'watcher' ? 0xf8fafc : species === 'cave_dweller' ? 0x38bdf8 : 0xff3b2f;
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });

  const skinColor =
    species === 'watcher' ? 0x1c2024
    : species === 'hunter' ? 0x4b302d
    : species === 'screamer' ? 0x9aa39f
    : species === 'mutant' ? 0x6b3233
    : 0xaabcc2;
  const skin = new THREE.MeshStandardMaterial({
    color: skinColor,
    map: tex?.mutantFleshAlbedo,
    bumpMap: tex?.mutantFleshBump,
    bumpScale: 0.085,
    roughnessMap: tex?.mutantFleshRough,
    roughness: species === 'cave_dweller' ? 0.32 : 0.48,
    metalness: 0.06,
  });
  const bone = m?.bone ?? new THREE.MeshStandardMaterial({ color: 0xd4cab7, roughness: 0.72 });
  const flesh = new THREE.MeshStandardMaterial({
    color: 0x7a1c22,
    map: tex?.mutantFleshAlbedo,
    bumpMap: tex?.mutantFleshBump,
    bumpScale: 0.1,
    emissive: 0x3b080c,
    emissiveIntensity: 0.42,
    roughness: 0.3,
  });

  // ---- WATCHER (Towering tattered shroud + cracked bone mask + gnarled reaching arms) ----
  if (species === 'watcher') {
    const shroudMat = m?.fabric
      ? m.fabric.clone()
      : new THREE.MeshStandardMaterial({ color: 0x191d21, roughness: 0.96, side: THREE.DoubleSide });
    shroudMat.color.set(0x181c20);

    const bodyPts = [
      new THREE.Vector2(0.18, 0.72),
      new THREE.Vector2(0.13, 1.48),
      new THREE.Vector2(0.32, 2.38),
      new THREE.Vector2(0.1, 2.7),
    ];
    g.add(addShadow(new THREE.Mesh(sculptOrganic(new THREE.LatheGeometry(bodyPts, 16), 2.2, 0.07, 6), shroudMat)));

    // Hanging tattered cloak strips
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const strip = makeCurvedFrond(1.65, 0.34, shroudMat);
      strip.position.set(Math.cos(a) * 0.25, 2.15, Math.sin(a) * 0.2);
      strip.rotation.y = a;
      strip.rotation.x = Math.PI * 0.92;
      g.add(strip);
    }

    // Elongated cracked bone mask with dark sunken eye sockets
    const mask = addShadow(new THREE.Mesh(sculptOrganic(new THREE.SphereGeometry(0.24, 16, 14), 7.1, 0.05, 8), bone));
    mask.scale.set(0.76, 1.46, 0.8);
    mask.position.set(0, 2.98, 0.08);
    const socketMat = new THREE.MeshBasicMaterial({ color: 0x060708 });
    g.add(mask);

    for (const s of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), socketMat);
      socket.scale.set(1.0, 1.25, 0.5);
      socket.position.set(s * 0.072, 3.04, 0.22);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), eyeMat);
      eye.position.set(s * 0.072, 3.04, 0.245);
      const armGroup = new THREE.Group();
      armGroup.name = s < 0 ? 'arm_l' : 'arm_r';
      armGroup.position.set(s * 0.26, 2.35, 0);
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(s * 0.22, -0.93, 0.14),
        new THREE.Vector3(s * 0.1, -1.87, 0.3),
      ]);
      const arm = addShadow(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.048, 8, false), skin));
      armGroup.add(arm);
      // Long grasping twig-fingers attached to hand pivot
      for (let f = -1; f <= 1; f++) {
        const finger = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.28, 5), bone);
        finger.position.set(s * 0.1 + f * 0.036, -1.99, 0.34);
        finger.rotation.x = Math.PI * 0.72;
        armGroup.add(finger);
      }

      const legGroup = new THREE.Group();
      legGroup.name = s < 0 ? 'leg_l' : 'leg_r';
      legGroup.position.set(s * 0.13, 1.1, 0);
      const leg = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 1.05, 6, 8), skin));
      leg.position.set(0, -0.52, 0);
      legGroup.add(leg);
      g.add(socket, eye, armGroup, legGroup);
    }
    return g;
  }

  // ---- MUTANT / SCREAMER / HUNTER / CAVE DWELLER ----
  const hScale = species === 'mutant' ? 1.54 : species === 'cave_dweller' ? 0.94 : species === 'hunter' ? 1.12 : 1.08;
  const torsoPts = [
    new THREE.Vector2(0.18, 0.82),
    new THREE.Vector2(species === 'screamer' ? 0.17 : 0.24, 1.15),
    new THREE.Vector2(species === 'mutant' ? 0.48 : 0.34, 1.56),
    new THREE.Vector2(0.15, 1.88),
  ];
  const torsoGeo = sculptOrganic(new THREE.LatheGeometry(torsoPts, 18), species === 'mutant' ? 4.4 : 2.1, species === 'mutant' ? 0.08 : 0.05, 7);
  const torso = addShadow(new THREE.Mesh(torsoGeo, skin));
  torso.scale.set(species === 'mutant' ? 1.18 : 1.0, 1.0, species === 'mutant' ? 0.88 : 0.82);
  torso.rotation.x = species === 'cave_dweller' ? 0.52 : species === 'hunter' ? 0.34 : 0.24;
  g.add(torso);

  // Exposed curved bone ribcage arches protruding through torn flesh chest
  if (species === 'mutant' || species === 'screamer' || species === 'hunter') {
    for (let r = 0; r < 4; r++) {
      for (const s of [-1, 1]) {
        const ribCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 1.18 + r * 0.11, 0.04),
          new THREE.Vector3(s * (0.22 + (species === 'mutant' ? 0.08 : 0)), 1.19 + r * 0.11, 0.18),
          new THREE.Vector3(s * 0.09, 1.16 + r * 0.11, species === 'mutant' ? 0.38 : 0.28),
        ]);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 7, 0.022, 5, false), bone));
      }
    }
  }

  // Sculpted horrific skull head with brow ridge, protruding jaw & sharp bone fangs
  const head = addShadow(new THREE.Mesh(sculptOrganic(new THREE.SphereGeometry(0.23, 16, 14), 6.2, 0.06, 8), skin));
  head.scale.set(0.88, 1.05, 1.18);
  head.position.set(0, 1.98, 0.24);
  g.add(head);

  const browRidge = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 4, 8), bone);
  browRidge.rotation.z = Math.PI / 2;
  browRidge.position.set(0, 2.09, 0.39);
  const jaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.18, 4, 8), species === 'screamer' ? flesh : skin);
  jaw.rotation.z = Math.PI / 2;
  jaw.position.set(0, species === 'screamer' ? 1.72 : 1.81, 0.36);
  g.add(browRidge, jaw);

  // Jagged bone teeth/fangs
  for (let t = -2; t <= 2; t++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.075, 4), bone);
    tooth.position.set(t * 0.042, species === 'screamer' ? 1.8 : 1.86, 0.45);
    tooth.rotation.x = Math.PI;
    g.add(tooth);
  }

  if (species === 'screamer') {
    // Massive distended crimson vocal throat sac
    const sac = new THREE.Mesh(sculptOrganic(new THREE.SphereGeometry(0.2, 14, 12), 1.9, 0.08, 8), flesh);
    sac.scale.set(0.92, 1.48, 1.02);
    sac.position.set(0, 1.66, 0.36);
    g.add(sac);
  }

  if (species === 'mutant') {
    // Asymmetrical pulsing bio-growth mass with bioluminescent crimson pustules
    const hump = makeRoundedRock(0.45, 1.08, 1.18, 0.96, 2.3, flesh);
    hump.position.set(0.32, 1.72, -0.02);
    g.add(hump);
    for (let p = 0; p < 5; p++) {
      const pustule = new THREE.Mesh(new THREE.SphereGeometry(0.08 + (p % 2) * 0.03, 10, 8), eyeMat);
      pustule.position.set(0.22 + (p % 3) * 0.14, 1.56 + Math.floor(p / 2) * 0.18, 0.18 - (p % 2) * 0.14);
      g.add(pustule);
    }
  }

  // Curved dorsal spine vertebrae / blades running down the back
  for (let i = 0; i < 5; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.42 - Math.abs(i - 2) * 0.05, 8), bone);
    spike.position.set(0, 1.08 + i * 0.2, -0.22 - i * 0.015);
    spike.rotation.x = -1.08;
    g.add(spike);
  }

  // Articulated arms (veiny thick biceps, elbow spurs, 4 curved bone talons) & bent muscular legs
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eyeMat);
    eye.position.set(s * 0.095, 2.02, 0.45);

    const shX = s * (species === 'mutant' ? 0.44 : 0.34);
    const armGroup = new THREE.Group();
    armGroup.name = s < 0 ? 'arm_l' : 'arm_r';
    armGroup.position.set(shX, 1.62, 0.08);
    const shoulder = addShadow(new THREE.Mesh(sculptOrganic(new THREE.SphereGeometry(species === 'mutant' ? 0.18 : 0.12, 12, 10), s * 3.1, 0.08, 7), skin));
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(s * (species === 'mutant' ? 0.24 : 0.22), -0.5, 0.24),
      new THREE.Vector3(s * 0.1, -0.98, 0.48),
    ]);
    const armTube = addShadow(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 10, species === 'mutant' ? 0.115 : 0.072, 10, false), skin));
    armGroup.add(shoulder, armTube);
    // 4 curved razor bone claws relative to hand
    for (let c = -1.5; c <= 1.5; c += 1) {
      const clawCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.1 + c * 0.04, -0.98, 0.48),
        new THREE.Vector3(s * 0.1 + c * 0.048, -1.1, 0.64),
        new THREE.Vector3(s * 0.1 + c * 0.042, -1.24, 0.68),
      ]);
      armGroup.add(new THREE.Mesh(new THREE.TubeGeometry(clawCurve, 5, 0.018, 5, false), bone));
    }

    const legGroup = new THREE.Group();
    legGroup.name = s < 0 ? 'leg_l' : 'leg_r';
    legGroup.position.set(s * 0.2, 0.88, 0);
    const legUpper = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.36, 6, 10), skin));
    legUpper.position.set(0, -0.2, 0.06);
    legUpper.rotation.x = 0.28;
    const kneeSpur = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.16, 6), bone);
    kneeSpur.position.set(0, -0.36, 0.22);
    kneeSpur.rotation.x = Math.PI * 0.45;
    const legLower = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.38, 6, 10), skin));
    legLower.position.set(0, -0.58, -0.02);
    legLower.rotation.x = -0.18;
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.16, 4, 8), skin);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(1.15, 1.0, 0.55);
    foot.position.set(0, -0.82, 0.08);
    legGroup.add(legUpper, kneeSpur, legLower, foot);

    g.add(eye, armGroup, legGroup);
  }
  g.scale.setScalar(hScale);
  return g;
}

export function buildHeldWeaponMesh(itemId: string, m: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  if (itemId === 'wooden_axe' || itemId === 'stone_axe') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.85, 10), m.wood);
    shaft.position.y = 0.28;
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, -0.08);
    bladeShape.lineTo(0.24, -0.14);
    bladeShape.quadraticCurveTo(0.28, 0, 0.24, 0.14);
    bladeShape.lineTo(0, 0.08);
    bladeShape.closePath();
    const head = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bladeShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.01 }),
      itemId === 'stone_axe' ? m.stone : m.woodDark,
    );
    head.position.set(0.01, 0.62, -0.02);
    g.add(shaft, head);
  } else if (itemId === 'spear') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 1.55, 8), m.wood);
    shaft.position.y = 0.4;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.3, 8), m.stone);
    tip.position.y = 1.28;
    g.add(shaft, tip);
  } else if (itemId === 'hunting_knife') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.2, 8), m.woodDark);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.38, 4), m.metal);
    blade.scale.set(1.2, 1, 0.35);
    blade.position.y = 0.28;
    g.add(hilt, blade);
  } else if (itemId === 'wooden_club') {
    const club = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.66, 6, 10), m.woodDark);
    club.position.y = 0.28;
    g.add(club);
  } else if (itemId === 'bow') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.024, 8, 20, Math.PI), m.wood);
    arc.rotation.z = -Math.PI / 2;
    arc.position.y = 0.22;
    g.add(arc);
  } else if (itemId === 'torch') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.68, 8), m.woodDark);
    stick.position.y = 0.24;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 10), new THREE.MeshBasicMaterial({ color: 0xff8c24 }));
    flame.position.y = 0.68;
    const light = new THREE.PointLight(0xff8a24, 4.0, 14, 1.5);
    light.position.y = 0.8;
    g.add(stick, flame, light);
  }
  return g;
}
