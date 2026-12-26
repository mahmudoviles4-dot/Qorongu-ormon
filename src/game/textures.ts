import * as THREE from 'three';

export interface ProceduralTextureSet {
  terrainDetailAlbedo: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  terrainRough: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  stoneAlbedo: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  metalAlbedo: THREE.CanvasTexture;
  iceAlbedo: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  leafAlpha: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  // Organic survivor, creature, wildlife & aircraft PBR maps
  skinAlbedo: THREE.CanvasTexture;
  skinBump: THREE.CanvasTexture;
  clothAlbedo: THREE.CanvasTexture;
  clothBump: THREE.CanvasTexture;
  leatherAlbedo: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  furAlbedo: THREE.CanvasTexture;
  furBump: THREE.CanvasTexture;
  furRough: THREE.CanvasTexture;
  mutantFleshAlbedo: THREE.CanvasTexture;
  mutantFleshBump: THREE.CanvasTexture;
  mutantFleshRough: THREE.CanvasTexture;
  boneAlbedo: THREE.CanvasTexture;
  boneBump: THREE.CanvasTexture;
  aircraftFuselageAlbedo: THREE.CanvasTexture;
  aircraftFuselageBump: THREE.CanvasTexture;
  aircraftFuselageRough: THREE.CanvasTexture;
  aircraftScorchAlbedo: THREE.CanvasTexture;
  scorchDecal: THREE.CanvasTexture;
  eyeAlbedo: THREE.CanvasTexture;
  faceAlbedo: THREE.CanvasTexture;
  waterfallAlbedo: THREE.CanvasTexture;
  watchDialAlbedo: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function finishTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy || 1);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy = 4): ProceduralTextureSet {
  const list: THREE.CanvasTexture[] = [];
  const rand = seededRand(40899);

  // Terrain micro-detail bump
  const [tbC, tb] = makeCanvas(256);
  tb.fillStyle = '#808080';
  tb.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 0.8 + rand() * 3.8;
    const v = 90 + Math.floor(rand() * 85);
    tb.fillStyle = `rgba(${v},${v},${v},0.35)`;
    tb.beginPath();
    tb.arc(x, y, r, 0, Math.PI * 2);
    tb.fill();
  }
  const terrainBump = finishTex(tbC, false, maxAnisotropy, 44, 44);
  list.push(terrainBump);

  // Terrain roughness variation
  const [trC, tr] = makeCanvas(256);
  tr.fillStyle = '#d4d4d4';
  tr.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const v = 165 + Math.floor(rand() * 80);
    tr.fillStyle = `rgba(${v},${v},${v},0.25)`;
    tr.fillRect(rand() * 256, rand() * 256, 6 + rand() * 14, 6 + rand() * 14);
  }
  const terrainRough = finishTex(trC, false, maxAnisotropy, 28, 28);
  list.push(terrainRough);

  // Seamless neutral micro-detail terrain albedo (multiplies cleanly with vertex colors!)
  // Keeps sand sandy, snow snowy, and green meadows richly textured with grass blades & moss
  const [tdC, td] = makeCanvas(512);
  td.fillStyle = '#cfcfcf';
  td.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 165 + Math.floor(rand() * 78);
    td.fillStyle = `rgba(${v},${Math.min(255, v + 8)},${Math.max(0, v - 6)},0.28)`;
    const r = 1.2 + rand() * 4.5;
    td.beginPath();
    td.arc(x, y, r, 0, Math.PI * 2);
    td.fill();
  }
  // Fine organic blade/fiber strokes for crisp close-up grass texture
  for (let i = 0; i < 5200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const ang = -Math.PI * 0.5 + (rand() - 0.5) * 1.4;
    const len = 4 + rand() * 10;
    const bright = rand() > 0.45;
    td.strokeStyle = bright ? 'rgba(244,252,232,0.28)' : 'rgba(115,126,104,0.24)';
    td.lineWidth = 1.0 + rand() * 0.9;
    td.beginPath();
    td.moveTo(x, y);
    td.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    td.stroke();
  }
  const terrainDetailAlbedo = finishTex(tdC, true, maxAnisotropy, 68, 68);
  list.push(terrainDetailAlbedo);

  // Timber planks albedo & bump
  const [wC, w] = makeCanvas(256);
  const [wbC, wb] = makeCanvas(256);
  w.fillStyle = '#755336';
  w.fillRect(0, 0, 256, 256);
  wb.fillStyle = '#808080';
  wb.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const y0 = p * 32;
    const shade = 92 + Math.floor(rand() * 38);
    w.fillStyle = `rgb(${shade + 22},${shade - 2},${shade - 26})`;
    w.fillRect(0, y0 + 1, 256, 30);
    for (let g = 0; g < 35; g++) {
      w.strokeStyle = `rgba(38,24,14,${0.12 + rand() * 0.2})`;
      w.beginPath();
      w.moveTo(0, y0 + 2 + rand() * 28);
      w.lineTo(256, y0 + 2 + rand() * 28);
      w.stroke();
    }
    w.fillStyle = '#26180f';
    w.fillRect(0, y0, 256, 2);
    wb.fillStyle = '#222222';
    wb.fillRect(0, y0, 256, 2);
    wb.fillStyle = '#999999';
    wb.fillRect(0, y0 + 3, 256, 27);
  }
  const woodAlbedo = finishTex(wC, true, maxAnisotropy, 1, 1);
  const woodBump = finishTex(wbC, false, maxAnisotropy, 1, 1);
  list.push(woodAlbedo, woodBump);

  // Bark
  const [bC, b] = makeCanvas(128);
  b.fillStyle = '#4e3929';
  b.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 160; i++) {
    b.fillStyle = i % 2 === 0 ? 'rgba(32,20,12,0.55)' : 'rgba(110,84,60,0.35)';
    b.fillRect(rand() * 128, rand() * 128, 2 + rand() * 5, 16 + rand() * 38);
  }
  const barkAlbedo = finishTex(bC, true, maxAnisotropy, 1, 3);
  list.push(barkAlbedo);

  // Volcanic Stone
  const [sC, s] = makeCanvas(256);
  s.fillStyle = '#676e70';
  s.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 70 + Math.floor(rand() * 75);
    s.fillStyle = `rgba(${v},${v + 2},${v + 4},0.42)`;
    s.fillRect(rand() * 256, rand() * 256, 2 + rand() * 10, 2 + rand() * 8);
  }
  const stoneAlbedo = finishTex(sC, true, maxAnisotropy, 2, 2);
  list.push(stoneAlbedo);

  // Weathered Concrete (bunker & research lab)
  const [cC, c] = makeCanvas(256);
  c.fillStyle = '#7b8382';
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const v = 90 + Math.floor(rand() * 65);
    c.fillStyle = `rgba(${v},${v + 2},${v},0.3)`;
    c.fillRect(rand() * 256, rand() * 256, 3 + rand() * 12, 3 + rand() * 12);
  }
  c.strokeStyle = 'rgba(30,36,34,0.35)';
  c.lineWidth = 2;
  c.strokeRect(2, 2, 252, 124);
  c.strokeRect(2, 128, 252, 126);
  const concreteAlbedo = finishTex(cC, true, maxAnisotropy, 2, 2);
  list.push(concreteAlbedo);

  // Rusted Hull Metal (shipwreck & machinery)
  const [mC, m] = makeCanvas(256);
  m.fillStyle = '#626c72';
  m.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    m.fillStyle = i % 3 === 0 ? 'rgba(130,68,38,0.35)' : 'rgba(72,82,88,0.35)';
    m.beginPath();
    m.arc(rand() * 256, rand() * 256, 4 + rand() * 18, 0, Math.PI * 2);
    m.fill();
  }
  m.fillStyle = 'rgba(20,24,26,0.45)';
  for (let y = 0; y < 256; y += 64) {
    m.fillRect(0, y, 256, 3);
    for (let x = 8; x < 256; x += 24) {
      m.beginPath();
      m.arc(x, y + 8, 2, 0, Math.PI * 2);
      m.fill();
    }
  }
  const metalAlbedo = finishTex(mC, true, maxAnisotropy, 2, 2);
  list.push(metalAlbedo);

  // Frozen Ice Lake
  const [iC, ice] = makeCanvas(256);
  const ig = ice.createLinearGradient(0, 0, 256, 256);
  ig.addColorStop(0, '#9ccde2');
  ig.addColorStop(0.5, '#c2e1ee');
  ig.addColorStop(1, '#84b7ce');
  ice.fillStyle = ig;
  ice.fillRect(0, 0, 256, 256);
  ice.strokeStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 24; i++) {
    ice.lineWidth = 0.8 + rand() * 1.4;
    ice.beginPath();
    const sx = rand() * 256;
    const sy = rand() * 256;
    ice.moveTo(sx, sy);
    ice.lineTo(sx + (rand() - 0.5) * 90, sy + (rand() - 0.5) * 90);
    ice.stroke();
  }
  const iceAlbedo = finishTex(iC, true, maxAnisotropy, 4, 4);
  list.push(iceAlbedo);

  // Water ripple bump
  const [wnC, wn] = makeCanvas(256);
  wn.fillStyle = '#808080';
  wn.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 280; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const rx = 8 + rand() * 22;
    const ry = 2 + rand() * 6;
    const g = wn.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(0, 'rgba(215,215,215,0.28)');
    g.addColorStop(1, 'rgba(90,90,90,0)');
    wn.fillStyle = g;
    wn.save();
    wn.translate(x, y);
    wn.scale(1, ry / rx);
    wn.beginPath();
    wn.arc(0, 0, rx, 0, Math.PI * 2);
    wn.fill();
    wn.restore();
  }
  const waterNormal = finishTex(wnC, false, maxAnisotropy, 18, 18);
  list.push(waterNormal);

  // Leaf silhouette alpha mask
  const [laC, la] = makeCanvas(128);
  la.clearRect(0, 0, 128, 128);
  la.fillStyle = '#ffffff';
  la.beginPath();
  la.ellipse(64, 64, 22, 58, 0, 0, Math.PI * 2);
  la.fill();
  const leafAlpha = new THREE.CanvasTexture(laC);
  leafAlpha.needsUpdate = true;
  list.push(leafAlpha);

  // Soft radial contact shadow decal
  const [csC, cs] = makeCanvas(128);
  const csg = cs.createRadialGradient(64, 64, 6, 64, 64, 60);
  csg.addColorStop(0, 'rgba(0,0,0,0.6)');
  csg.addColorStop(0.55, 'rgba(0,0,0,0.24)');
  csg.addColorStop(1, 'rgba(0,0,0,0)');
  cs.fillStyle = csg;
  cs.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csC);
  contactShadow.needsUpdate = true;
  list.push(contactShadow);

  // =========================================================================
  // HUMAN SKIN PBR (Neutral-light mottled base so survivor skinColor tints accurately)
  // =========================================================================
  const [skC, sk] = makeCanvas(256);
  const [skbC, skb] = makeCanvas(256);
  sk.fillStyle = '#f2ece8';
  sk.fillRect(0, 0, 256, 256);
  skb.fillStyle = '#808080';
  skb.fillRect(0, 0, 256, 256);
  // Subtle warm subsurface mottling
  for (let i = 0; i < 180; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 8 + rand() * 22;
    const g = sk.createRadialGradient(x, y, 0, x, y, r);
    const warm = i % 2 === 0;
    g.addColorStop(0, warm ? 'rgba(225,180,165,0.16)' : 'rgba(255,248,242,0.18)');
    g.addColorStop(1, 'rgba(242,236,232,0)');
    sk.fillStyle = g;
    sk.beginPath();
    sk.arc(x, y, r, 0, Math.PI * 2);
    sk.fill();
  }
  // Fine dermal pores & micro creases
  for (let i = 0; i < 3600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = 104 + Math.floor(rand() * 48);
    skb.fillStyle = `rgba(${v},${v},${v},0.35)`;
    skb.fillRect(x, y, 1.5, 1.5);
    if (i % 5 === 0) {
      sk.fillStyle = 'rgba(180,145,130,0.08)';
      sk.fillRect(x, y, 1.5, 1.5);
    }
  }
  const skinAlbedo = finishTex(skC, true, maxAnisotropy, 2, 2);
  const skinBump = finishTex(skbC, false, maxAnisotropy, 2, 2);
  list.push(skinAlbedo, skinBump);

  // =========================================================================
  // TACTICAL RIPSTOP CLOTH PBR (Neutral gray woven grid + weathering folds)
  // =========================================================================
  const [clC, cl] = makeCanvas(256);
  const [clbC, clb] = makeCanvas(256);
  cl.fillStyle = '#d4d6d4';
  cl.fillRect(0, 0, 256, 256);
  clb.fillStyle = '#7f7f7f';
  clb.fillRect(0, 0, 256, 256);
  // Diagonal weave micro texture
  for (let y = 0; y < 256; y += 4) {
    cl.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    cl.fillRect(0, y, 256, 2);
    clb.fillStyle = y % 8 === 0 ? '#939393' : '#6c6c6c';
    clb.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 4) {
    cl.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    cl.fillRect(x, 0, 2, 256);
  }
  // Ripstop reinforced grid threads
  cl.strokeStyle = 'rgba(0,0,0,0.12)';
  clb.strokeStyle = '#a8a8a8';
  cl.lineWidth = 1;
  clb.lineWidth = 1.2;
  for (let k = 0; k < 256; k += 16) {
    cl.beginPath(); cl.moveTo(k, 0); cl.lineTo(k, 256); cl.stroke();
    cl.beginPath(); cl.moveTo(0, k); cl.lineTo(256, k); cl.stroke();
    clb.beginPath(); clb.moveTo(k, 0); clb.lineTo(k, 256); clb.stroke();
    clb.beginPath(); clb.moveTo(0, k); clb.lineTo(256, k); clb.stroke();
  }
  // Subtle dirt & fabric folds
  for (let i = 0; i < 60; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 10 + rand() * 28;
    const g = cl.createRadialGradient(x, y, 0, x, y, r);
    const dark = rand() > 0.45;
    g.addColorStop(0, dark ? 'rgba(40,36,30,0.12)' : 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(180,180,180,0)');
    cl.fillStyle = g;
    cl.beginPath();
    cl.arc(x, y, r, 0, Math.PI * 2);
    cl.fill();
    clb.fillStyle = dark ? 'rgba(85,85,85,0.2)' : 'rgba(170,170,170,0.2)';
    clb.beginPath();
    clb.arc(x, y, r * 0.7, 0, Math.PI * 2);
    clb.fill();
  }
  const clothAlbedo = finishTex(clC, true, maxAnisotropy, 2, 2);
  const clothBump = finishTex(clbC, false, maxAnisotropy, 2, 2);
  list.push(clothAlbedo, clothBump);

  // =========================================================================
  // PEBBLED LEATHER PBR (Boots, gloves, belts, straps)
  // =========================================================================
  const [leC, le] = makeCanvas(128);
  const [lebC, leb] = makeCanvas(128);
  le.fillStyle = '#cfcac4';
  le.fillRect(0, 0, 128, 128);
  leb.fillStyle = '#707070';
  leb.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 950; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const r = 1.4 + rand() * 2.6;
    const v = 135 + Math.floor(rand() * 75);
    le.fillStyle = `rgba(${v},${v - 5},${v - 10},0.35)`;
    le.beginPath(); le.arc(x, y, r, 0, Math.PI * 2); le.fill();
    leb.fillStyle = `rgba(${100 + Math.floor(rand() * 110)},${100 + Math.floor(rand() * 110)},${100 + Math.floor(rand() * 110)},0.45)`;
    leb.beginPath(); leb.arc(x, y, r, 0, Math.PI * 2); leb.fill();
  }
  for (let c2 = 0; c2 < 18; c2++) {
    leb.strokeStyle = 'rgba(30,30,30,0.45)';
    leb.lineWidth = 1;
    const x0 = rand() * 128;
    const y0 = rand() * 128;
    leb.beginPath();
    leb.moveTo(x0, y0);
    leb.quadraticCurveTo(x0 + (rand() - 0.5) * 28, y0 + (rand() - 0.5) * 28, x0 + (rand() - 0.5) * 44, y0 + (rand() - 0.5) * 44);
    leb.stroke();
  }
  const leatherAlbedo = finishTex(leC, true, maxAnisotropy, 2, 2);
  const leatherBump = finishTex(lebC, false, maxAnisotropy, 2, 2);
  list.push(leatherAlbedo, leatherBump);

  // =========================================================================
  // WILDLIFE FUR PBR (Directional layered coat strands + bump + sheen roughness)
  // =========================================================================
  const [fC, f] = makeCanvas(256);
  const [fbC, fb] = makeCanvas(256);
  const [frC, fr] = makeCanvas(256);
  f.fillStyle = '#c8c4be';
  f.fillRect(0, 0, 256, 256);
  fb.fillStyle = '#707070';
  fb.fillRect(0, 0, 256, 256);
  fr.fillStyle = '#dcdcdc';
  fr.fillRect(0, 0, 256, 256);
  // Undercoat mottled patches
  for (let i = 0; i < 80; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 14 + rand() * 26;
    const v = 155 + Math.floor(rand() * 80);
    const g = f.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v - 3},${v - 6},0.35)`);
    g.addColorStop(1, 'rgba(200,196,190,0)');
    f.fillStyle = g;
    f.beginPath(); f.arc(x, y, r, 0, Math.PI * 2); f.fill();
  }
  // Thousands of fine directional hair strands
  for (let i = 0; i < 6200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const len = 8 + rand() * 18;
    const tilt = (rand() - 0.5) * 4.5;
    const shade = 75 + Math.floor(rand() * 175);
    const alpha = 0.25 + rand() * 0.42;
    f.strokeStyle = `rgba(${shade},${shade - 2},${shade - 5},${alpha})`;
    f.lineWidth = 0.7 + rand() * 1.1;
    f.beginPath();
    f.moveTo(x, y);
    f.quadraticCurveTo(x + tilt * 0.5, y + len * 0.5, x + tilt, y + len);
    f.stroke();

    const bv = 55 + Math.floor(rand() * 180);
    fb.strokeStyle = `rgba(${bv},${bv},${bv},0.55)`;
    fb.lineWidth = 0.9 + rand() * 0.9;
    fb.beginPath();
    fb.moveTo(x, y);
    fb.lineTo(x + tilt, y + len);
    fb.stroke();

    if (i % 4 === 0) {
      const rv = 150 + Math.floor(rand() * 95);
      fr.strokeStyle = `rgba(${rv},${rv},${rv},0.45)`;
      fr.lineWidth = 1.1;
      fr.beginPath();
      fr.moveTo(x, y);
      fr.lineTo(x + tilt, y + len);
      fr.stroke();
    }
  }
  const furAlbedo = finishTex(fC, true, maxAnisotropy, 2, 2);
  const furBump = finishTex(fbC, false, maxAnisotropy, 2, 2);
  const furRough = finishTex(frC, false, maxAnisotropy, 2, 2);
  list.push(furAlbedo, furBump, furRough);

  // =========================================================================
  // MUTANT NECROTIC FLESH & VEINS PBR (Mottled tissue, branching veins, wet sheen)
  // =========================================================================
  const [mfC, mf] = makeCanvas(256);
  const [mfbC, mfb] = makeCanvas(256);
  const [mfrC, mfr] = makeCanvas(256);
  mf.fillStyle = '#c4a9a4';
  mf.fillRect(0, 0, 256, 256);
  mfb.fillStyle = '#808080';
  mfb.fillRect(0, 0, 256, 256);
  mfr.fillStyle = '#b0b0b0';
  mfr.fillRect(0, 0, 256, 256);
  // Bruised necrotic patches
  for (let i = 0; i < 120; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 10 + rand() * 28;
    const g = mf.createRadialGradient(x, y, 0, x, y, r);
    if (i % 3 === 0) {
      g.addColorStop(0, 'rgba(98,28,32,0.45)');
    } else if (i % 3 === 1) {
      g.addColorStop(0, 'rgba(68,52,66,0.38)');
    } else {
      g.addColorStop(0, 'rgba(210,185,175,0.28)');
    }
    g.addColorStop(1, 'rgba(180,150,145,0)');
    mf.fillStyle = g;
    mf.beginPath(); mf.arc(x, y, r, 0, Math.PI * 2); mf.fill();

    // Organic pustule bumps & damp sheen
    mfb.fillStyle = i % 2 === 0 ? 'rgba(215,215,215,0.3)' : 'rgba(55,55,55,0.28)';
    mfb.beginPath(); mfb.arc(x, y, r * 0.45, 0, Math.PI * 2); mfb.fill();
    mfr.fillStyle = i % 2 === 0 ? 'rgba(85,85,85,0.42)' : 'rgba(200,200,200,0.35)';
    mfr.beginPath(); mfr.arc(x, y, r * 0.55, 0, Math.PI * 2); mfr.fill();
  }
  // Branching raised veins & torn scars
  for (let v = 0; v < 26; v++) {
    let x = rand() * 256;
    let y = rand() * 256;
    const ang0 = rand() * Math.PI * 2;
    mf.strokeStyle = v % 3 === 0 ? 'rgba(125,18,24,0.68)' : 'rgba(54,30,48,0.58)';
    mf.lineWidth = 1.2 + rand() * 2.1;
    mfb.strokeStyle = 'rgba(235,235,235,0.72)';
    mfb.lineWidth = mf.lineWidth + 0.8;
    mfr.strokeStyle = 'rgba(65,65,65,0.7)';
    mfr.lineWidth = mf.lineWidth + 1.0;

    mf.beginPath(); mf.moveTo(x, y);
    mfb.beginPath(); mfb.moveTo(x, y);
    mfr.beginPath(); mfr.moveTo(x, y);
    let ang = ang0;
    for (let seg = 0; seg < 6; seg++) {
      ang += (rand() - 0.5) * 0.9;
      x += Math.cos(ang) * (10 + rand() * 12);
      y += Math.sin(ang) * (10 + rand() * 12);
      mf.lineTo(x, y);
      mfb.lineTo(x, y);
      mfr.lineTo(x, y);
    }
    mf.stroke(); mfb.stroke(); mfr.stroke();
  }
  // Fine scarred grain
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const d = 95 + Math.floor(rand() * 90);
    mfb.fillStyle = `rgba(${d},${d},${d},0.28)`;
    mfb.fillRect(x, y, 2, 2);
  }
  const mutantFleshAlbedo = finishTex(mfC, true, maxAnisotropy, 2, 2);
  const mutantFleshBump = finishTex(mfbC, false, maxAnisotropy, 2, 2);
  const mutantFleshRough = finishTex(mfrC, false, maxAnisotropy, 2, 2);
  list.push(mutantFleshAlbedo, mutantFleshBump, mutantFleshRough);

  // =========================================================================
  // WEATHERED BONE & HORN PBR (Striated ivory, dirt seams, hairline cracks)
  // =========================================================================
  const [bnC, bn] = makeCanvas(128);
  const [bnbC, bnb] = makeCanvas(128);
  bn.fillStyle = '#ddd4c1';
  bn.fillRect(0, 0, 128, 128);
  bnb.fillStyle = '#808080';
  bnb.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 240; i++) {
    const x = rand() * 128;
    const shade = 140 + Math.floor(rand() * 80);
    bn.strokeStyle = `rgba(${shade},${shade - 8},${shade - 22},0.36)`;
    bn.lineWidth = 0.8 + rand() * 1.4;
    bn.beginPath(); bn.moveTo(x, 0); bn.lineTo(x + (rand() - 0.5) * 6, 128); bn.stroke();
    const bv = 90 + Math.floor(rand() * 100);
    bnb.strokeStyle = `rgba(${bv},${bv},${bv},0.4)`;
    bnb.beginPath(); bnb.moveTo(x, 0); bnb.lineTo(x + (rand() - 0.5) * 6, 128); bnb.stroke();
  }
  for (let cr = 0; cr < 14; cr++) {
    bn.strokeStyle = 'rgba(72,58,44,0.45)';
    bn.lineWidth = 0.8;
    const sx = rand() * 128;
    const sy = rand() * 128;
    bn.beginPath(); bn.moveTo(sx, sy); bn.lineTo(sx + (rand() - 0.5) * 26, sy + (rand() - 0.5) * 42); bn.stroke();
  }
  const boneAlbedo = finishTex(bnC, true, maxAnisotropy, 1, 2);
  const boneBump = finishTex(bnbC, false, maxAnisotropy, 1, 2);
  list.push(boneAlbedo, boneBump);

  // =========================================================================
  // COMMERCIAL AIRCRAFT FUSELAGE PBR (Aluminum panels, rivets, grime, livery)
  // =========================================================================
  const [afC, af] = makeCanvas(512);
  const [afbC, afb] = makeCanvas(512);
  const [afrC, afr] = makeCanvas(512);
  // Brushed metallic aluminum skin
  const afGrad = af.createLinearGradient(0, 0, 0, 512);
  afGrad.addColorStop(0, '#cfd8de');
  afGrad.addColorStop(0.5, '#dbe3e8');
  afGrad.addColorStop(1, '#bcc7cf');
  af.fillStyle = afGrad;
  af.fillRect(0, 0, 512, 512);
  afb.fillStyle = '#808080';
  afb.fillRect(0, 0, 512, 512);
  afr.fillStyle = '#686868'; // brushed semi-gloss
  afr.fillRect(0, 0, 512, 512);

  // Panel grid with slight per-panel albedo & roughness variation
  for (let py = 0; py < 8; py++) {
    for (let px = 0; px < 4; px++) {
      const x0 = px * 128;
      const y0 = py * 64;
      const tint = (rand() - 0.5) * 14;
      af.fillStyle = `rgba(${210 + tint},${218 + tint},${224 + tint},0.28)`;
      af.fillRect(x0 + 2, y0 + 2, 124, 60);
      const rv = 88 + Math.floor(rand() * 44);
      afr.fillStyle = `rgb(${rv},${rv},${rv})`;
      afr.fillRect(x0 + 2, y0 + 2, 124, 60);

      // Recessed panel seam lines
      af.strokeStyle = 'rgba(42,50,58,0.52)';
      af.lineWidth = 2;
      af.strokeRect(x0 + 0.5, y0 + 0.5, 127, 63);
      afb.strokeStyle = '#303030';
      afb.lineWidth = 2.4;
      afb.strokeRect(x0 + 0.5, y0 + 0.5, 127, 63);

      // Flush aluminum rivets along edges
      for (let rx = x0 + 8; rx < x0 + 124; rx += 12) {
        for (const ry of [y0 + 6, y0 + 58]) {
          af.fillStyle = 'rgba(55,62,68,0.45)';
          af.beginPath(); af.arc(rx, ry, 1.3, 0, Math.PI * 2); af.fill();
          afb.fillStyle = '#b4b4b4';
          afb.beginPath(); afb.arc(rx, ry, 1.5, 0, Math.PI * 2); afb.fill();
        }
      }
    }
  }

  // Painted navy & amber airline cheatline + grime streaks
  af.fillStyle = 'rgba(24,68,108,0.88)';
  af.fillRect(0, 224, 512, 34);
  af.fillStyle = 'rgba(218,142,32,0.9)';
  af.fillRect(0, 258, 512, 8);
  af.fillStyle = 'rgba(28,34,38,0.72)';
  af.font = 'bold 46px sans-serif';
  af.fillText('FLIGHT 408', 24, 212);
  af.fillText('OCEANIC', 300, 212);

  // Weathering dirt streaks & oil stains
  for (let i = 0; i < 65; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const h = 24 + rand() * 96;
    const g = af.createLinearGradient(x, y, x, y + h);
    const scorch = i % 5 === 0;
    g.addColorStop(0, scorch ? 'rgba(32,26,22,0.52)' : 'rgba(68,60,50,0.28)');
    g.addColorStop(1, 'rgba(68,60,50,0)');
    af.fillStyle = g;
    af.fillRect(x, y, 4 + rand() * 16, h);
    afr.fillStyle = scorch ? 'rgba(220,220,220,0.65)' : 'rgba(170,170,170,0.35)';
    afr.fillRect(x, y, 6 + rand() * 14, h * 0.8);
  }
  const aircraftFuselageAlbedo = finishTex(afC, true, maxAnisotropy, 1, 1);
  const aircraftFuselageBump = finishTex(afbC, false, maxAnisotropy, 1, 1);
  const aircraftFuselageRough = finishTex(afrC, false, maxAnisotropy, 1, 1);
  list.push(aircraftFuselageAlbedo, aircraftFuselageBump, aircraftFuselageRough);

  // Charred heat-blistered metal (turbine cowling & break edge)
  const [scC, sc] = makeCanvas(256);
  sc.fillStyle = '#333638';
  sc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 6 + rand() * 28;
    const g = sc.createRadialGradient(x, y, 0, x, y, r);
    if (i % 4 === 0) g.addColorStop(0, 'rgba(128,58,28,0.45)');
    else if (i % 4 === 1) g.addColorStop(0, 'rgba(18,16,15,0.68)');
    else g.addColorStop(0, 'rgba(84,92,98,0.35)');
    g.addColorStop(1, 'rgba(40,42,44,0)');
    sc.fillStyle = g;
    sc.beginPath(); sc.arc(x, y, r, 0, Math.PI * 2); sc.fill();
  }
  const aircraftScorchAlbedo = finishTex(scC, true, maxAnisotropy, 1, 1);
  list.push(aircraftScorchAlbedo);

  // Radial ground scorch mark decal for crash impact trench & burning engine
  const [sdC, sd] = makeCanvas(256);
  const sdg = sd.createRadialGradient(128, 128, 16, 128, 128, 124);
  sdg.addColorStop(0, 'rgba(18,14,12,0.88)');
  sdg.addColorStop(0.45, 'rgba(34,26,20,0.56)');
  sdg.addColorStop(0.75, 'rgba(52,40,30,0.22)');
  sdg.addColorStop(1, 'rgba(52,40,30,0)');
  sd.fillStyle = sdg;
  sd.fillRect(0, 0, 256, 256);
  const scorchDecal = new THREE.CanvasTexture(sdC);
  scorchDecal.colorSpace = THREE.SRGBColorSpace;
  scorchDecal.needsUpdate = true;
  list.push(scorchDecal);

  // =========================================================================
  // REALISTIC HUMAN EYE (Veined sclera, fibrous hazel-blue iris, limbal ring)
  // =========================================================================
  const [eyC, ey] = makeCanvas(128);
  ey.fillStyle = '#f2efea';
  ey.fillRect(0, 0, 128, 128);
  // Subtle micro blood vessels at edges of sclera
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rand() * 0.2;
    ey.strokeStyle = 'rgba(186,88,82,0.22)';
    ey.lineWidth = 0.8 + rand() * 0.7;
    ey.beginPath();
    ey.moveTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60);
    ey.quadraticCurveTo(64 + Math.cos(a + 0.15) * 44, 64 + Math.sin(a + 0.15) * 44, 64 + Math.cos(a) * 32, 64 + Math.sin(a) * 32);
    ey.stroke();
  }
  // Dark outer limbal ring
  const irisGrad = ey.createRadialGradient(64, 64, 8, 64, 64, 28);
  irisGrad.addColorStop(0, '#07090a');
  irisGrad.addColorStop(0.32, '#1f4f5c');
  irisGrad.addColorStop(0.75, '#3b7d85');
  irisGrad.addColorStop(0.92, '#1c3b42');
  irisGrad.addColorStop(1, '#102124');
  ey.fillStyle = irisGrad;
  ey.beginPath();
  ey.arc(64, 64, 28, 0, Math.PI * 2);
  ey.fill();
  // Fibrous iris rays
  for (let r = 0; r < 64; r++) {
    const a = (r / 64) * Math.PI * 2;
    ey.strokeStyle = r % 3 === 0 ? 'rgba(168,214,210,0.4)' : 'rgba(12,32,38,0.35)';
    ey.lineWidth = 0.9;
    ey.beginPath();
    ey.moveTo(64 + Math.cos(a) * 10, 64 + Math.sin(a) * 10);
    ey.lineTo(64 + Math.cos(a) * 25, 64 + Math.sin(a) * 25);
    ey.stroke();
  }
  // Deep pupil & corneal sparkle catchlight
  ey.fillStyle = '#050608';
  ey.beginPath();
  ey.arc(64, 64, 11, 0, Math.PI * 2);
  ey.fill();
  ey.fillStyle = 'rgba(255,255,255,0.88)';
  ey.beginPath();
  ey.arc(72, 55, 3.6, 0, Math.PI * 2);
  ey.fill();
  const eyeAlbedo = new THREE.CanvasTexture(eyC);
  eyeAlbedo.colorSpace = THREE.SRGBColorSpace;
  eyeAlbedo.needsUpdate = true;
  list.push(eyeAlbedo);

  // =========================================================================
  // REALISTIC HUMAN FACE MAP (Warm subsurface blush, eye contour, stubble/pores)
  // =========================================================================
  const [fcC, fc] = makeCanvas(256);
  fc.fillStyle = '#f2eae4';
  fc.fillRect(0, 0, 256, 256);
  // Subtle forehead/cheek/nose warmth
  const addBlush = (x: number, y: number, r: number, col: string) => {
    const bg = fc.createRadialGradient(x, y, 0, x, y, r);
    bg.addColorStop(0, col);
    bg.addColorStop(1, 'rgba(242,234,228,0)');
    fc.fillStyle = bg;
    fc.beginPath();
    fc.arc(x, y, r, 0, Math.PI * 2);
    fc.fill();
  };
  addBlush(96, 134, 34, 'rgba(218,142,130,0.32)');
  addBlush(160, 134, 34, 'rgba(218,142,130,0.32)');
  addBlush(128, 128, 22, 'rgba(214,132,120,0.28)');
  addBlush(102, 108, 24, 'rgba(128,104,98,0.22)'); // subtle eye socket depth
  addBlush(154, 108, 24, 'rgba(128,104,98,0.22)');
  // Light jaw shadow / natural stubble tone
  for (let i = 0; i < 1600; i++) {
    const sx = 68 + rand() * 120;
    const sy = 158 + rand() * 68;
    const dx = (sx - 128) / 62;
    const dy = (sy - 192) / 38;
    if (dx * dx + dy * dy < 1.0) {
      fc.fillStyle = 'rgba(72,62,58,0.16)';
      fc.fillRect(sx, sy, 1.3, 1.3);
    }
  }
  const faceAlbedo = finishTex(fcC, true, maxAnisotropy, 1, 1);
  list.push(faceAlbedo);

  // =========================================================================
  // CASCADING WATERFALL FOAM STREAKS
  // =========================================================================
  const [wfC, wf] = makeCanvas(256);
  wf.fillStyle = '#3b9eb0';
  wf.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 190; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const h = 42 + rand() * 96;
    const wg = wf.createLinearGradient(0, y, 0, y + h);
    wg.addColorStop(0, 'rgba(235,250,255,0)');
    wg.addColorStop(0.5, i % 3 === 0 ? 'rgba(240,252,255,0.68)' : 'rgba(165,228,240,0.42)');
    wg.addColorStop(1, 'rgba(235,250,255,0)');
    wf.fillStyle = wg;
    wf.fillRect(x, y, 2 + rand() * 8, h);
  }
  const waterfallAlbedo = finishTex(wfC, true, maxAnisotropy, 1, 2);
  list.push(waterfallAlbedo);

  // =========================================================================
  // EXPEDITION WATCH DIAL (Crisp luminous ticks & hands)
  // =========================================================================
  const [wdC, wd] = makeCanvas(128);
  wd.fillStyle = '#0d1417';
  wd.fillRect(0, 0, 128, 128);
  wd.strokeStyle = '#36494e';
  wd.lineWidth = 4;
  wd.beginPath();
  wd.arc(64, 64, 56, 0, Math.PI * 2);
  wd.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    wd.strokeStyle = i % 3 === 0 ? '#5eead4' : '#94a3b8';
    wd.lineWidth = i % 3 === 0 ? 4 : 2;
    wd.beginPath();
    wd.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
    wd.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50);
    wd.stroke();
  }
  // Hour, minute & glowing teal second hand
  wd.strokeStyle = '#f1f5f9';
  wd.lineWidth = 4;
  wd.beginPath(); wd.moveTo(64, 64); wd.lineTo(44, 46); wd.stroke();
  wd.lineWidth = 3;
  wd.beginPath(); wd.moveTo(64, 64); wd.lineTo(88, 36); wd.stroke();
  wd.strokeStyle = '#f97316';
  wd.lineWidth = 2;
  wd.beginPath(); wd.moveTo(64, 64); wd.lineTo(62, 22); wd.stroke();
  const watchDialAlbedo = new THREE.CanvasTexture(wdC);
  watchDialAlbedo.colorSpace = THREE.SRGBColorSpace;
  watchDialAlbedo.needsUpdate = true;
  list.push(watchDialAlbedo);

  return {
    terrainDetailAlbedo,
    terrainBump,
    terrainRough,
    woodAlbedo,
    woodBump,
    barkAlbedo,
    stoneAlbedo,
    concreteAlbedo,
    metalAlbedo,
    iceAlbedo,
    waterNormal,
    leafAlpha,
    contactShadow,
    skinAlbedo,
    skinBump,
    clothAlbedo,
    clothBump,
    leatherAlbedo,
    leatherBump,
    furAlbedo,
    furBump,
    furRough,
    mutantFleshAlbedo,
    mutantFleshBump,
    mutantFleshRough,
    boneAlbedo,
    boneBump,
    aircraftFuselageAlbedo,
    aircraftFuselageBump,
    aircraftFuselageRough,
    aircraftScorchAlbedo,
    scorchDecal,
    eyeAlbedo,
    faceAlbedo,
    waterfallAlbedo,
    watchDialAlbedo,
    dispose: () => list.forEach((t) => t.dispose()),
  };
}
