import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Smooth organic S-curve easing (quintic) for fluid, continuous blooming motion
 * with zero sudden starts, stops, or mechanical feel.
 */
function easeFluid(t) {
  const u = clamp(t);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

/**
 * Generates delicate frosted micro-grain & subtle condensation sheen maps
 * for smoky blue-grey sculptural glass.
 */
function createFrostedMaps(size = 512) {
  const normalCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  normalCanvas.width = roughCanvas.width = size;
  normalCanvas.height = roughCanvas.height = size;

  const nCtx = normalCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  if (!nCtx || !rCtx) return null;

  const nImg = nCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const nData = nImg.data;
  const rData = rImg.data;

  let seed = 91423;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    nData[idx] = clamp(128 + (rand() - 0.5) * 14, 0, 255);
    nData[idx + 1] = clamp(128 + (rand() - 0.5) * 14, 0, 255);
    nData[idx + 2] = 250;
    nData[idx + 3] = 255;

    const rVal = clamp(84 + (rand() - 0.5) * 16, 62, 108);
    rData[idx] = rVal;
    rData[idx + 1] = rVal;
    rData[idx + 2] = rVal;
    rData[idx + 3] = 255;
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  for (const tex of [normalMap, roughnessMap]) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
  }
  return { normalMap, roughnessMap };
}

/**
 * Etched front-face typography ("LUCY WANG. / MULTIDISCIPLINARY CREATIVE").
 */
function createFrontFaceLabelTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.shadowColor = 'rgba(143, 197, 255, 0.28)';
  ctx.shadowBlur = 10;
  ctx.font = '500 66px "Plus Jakarta Sans", "Space Grotesk", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fillText('L U C Y   W A N G .', size / 2, size * 0.45);

  ctx.shadowBlur = 4;
  ctx.font = '400 22px "Space Grotesk", "DM Mono", sans-serif';
  ctx.fillStyle = 'rgba(220, 232, 250, 0.84)';
  ctx.fillText('M U L T I D I S C I P L I N A R Y   C R E A T I V E', size / 2, size * 0.545);

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(220, 235, 255, 0.5)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(size * 0.44, size * 0.635);
  ctx.lineTo(size * 0.56, size * 0.635);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a thick, softly rounded, high-resolution flexible glass petal geometry
 * whose vertices bend, cup, and curl organically in real time (zero rigid hinge boards!).
 *
 * Local rest coordinates before deformation:
 *  - u in [-1, 1] across width (x = u * halfW)
 *  - h in [0, 1] from anchored base (y = 0) to softly rounded tip (y = L)
 *  - w in [-1, 1] across slab thickness (z = w * halfT)
 */
function createFlexiblePetalMesh(S, T, segW, segH, material) {
  const geo = new THREE.BoxGeometry(S, S, T, segW, segH, 2);
  const posAttr = geo.attributes.position;
  const count = posAttr.count;

  // Store normalized parametric coordinates (u, h, w) for fast per-frame organic bending
  const uArr = new Float32Array(count);
  const hArr = new Float32Array(count);
  const wArr = new Float32Array(count);

  const halfS = S / 2;
  const halfT = T / 2;

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);

    uArr[i] = clamp(x / halfS, -1, 1);
    hArr[i] = clamp((y + halfS) / S, 0, 1);
    wArr[i] = clamp(z / halfT, -1, 1);
  }

  const mesh = new THREE.Mesh(geo, material);

  /**
   * Deforms the petal smoothly from a rounded vertical glass wall (bloom = 0)
   * into a gracefully curved, cupped, organic lotus-like glass petal (bloom = 1).
   */
  function deform(bloom, elapsed, phaseOffset, isLid = false) {
    const arr = posAttr.array;
    const b = clamp(bloom, 0, 1);

    // Subtle organic breathing wave
    const breath = Math.sin(elapsed * 0.9 + phaseOffset) * 0.012;

    // Max bend angle: graceful open lotus bowl (~86 deg outward with elegant S-curve)
    // so petals bloom into an elevated sculptural chalice rather than drooping downward!
    const maxBend = isLid ? 1.32 : 1.46;
    const steps = 12;

    const spineY = new Float32Array(steps + 1);
    const spineZ = new Float32Array(steps + 1);
    const normY = new Float32Array(steps + 1);
    const normZ = new Float32Array(steps + 1);

    const ds = S / steps;
    let cy = 0;
    let cz = 0;
    spineY[0] = 0;
    spineZ[0] = 0;
    normY[0] = 0;
    normZ[0] = 1;

    for (let k = 1; k <= steps; k++) {
      const sNorm = k / steps;
      // Fluid organic arc: anchored smoothly at base, graceful outward curve through body,
      // delicate slight upward lotus-tip poise at the outer edge!
      const archCurve = Math.pow(sNorm, 0.88) * maxBend * b;
      const tipPoise = Math.sin(sNorm * Math.PI) * 0.22 * b;
      const closedPillow = Math.sin(sNorm * Math.PI) * 0.04 * (1 - b);
      const theta = archCurve + tipPoise - closedPillow;

      const dy = Math.cos(theta);
      const dz = Math.sin(theta);
      cy += dy * ds;
      cz += dz * ds;

      spineY[k] = cy;
      spineZ[k] = cz;
      normY[k] = -dz;
      normZ[k] = dy;
    }

    for (let i = 0; i < count; i++) {
      const u = uArr[i];
      const h = hArr[i];
      const w = wArr[i];

      const fIdx = h * steps;
      const k0 = Math.min(steps - 1, Math.floor(fIdx));
      const frac = fIdx - k0;

      const sy = spineY[k0] + (spineY[k0 + 1] - spineY[k0]) * frac;
      const sz = spineZ[k0] + (spineZ[k0 + 1] - spineZ[k0]) * frac;
      const ny = normY[k0] + (normY[k0 + 1] - normY[k0]) * frac;
      const nz = normZ[k0] + (normZ[k0 + 1] - normZ[k0]) * frac;

      const absU = Math.abs(u);
      const topDist = Math.max(0, h - 0.72) / 0.28;
      const edgeDist = Math.max(0, absU - 0.72) / 0.28;

      // Soft organic corner rounding (smooth glass edges, zero harsh crease)
      const cornerRound = topDist * topDist * edgeDist * edgeDist;
      const rimSoften = smoothstep(0.6, 1.0, Math.max(absU, topDist));
      const localThickness = halfT * (1 - rimSoften * 0.36);

      // Gentle lotus-petal width taper toward tip as it blooms
      const petalTaper = 1 - b * (0.16 * h * h + 0.04 * Math.sin(h * Math.PI)) - cornerRound * 0.14;
      const xBase = u * halfS * petalTaper;

      // Graceful transverse cupping across width (edges curl softly inward like a glass petal)
      const cupDepth = (u * u - 0.33) * (0.025 * (1 - b) + 0.26 * b * Math.sin(h * Math.PI));

      // Subtle organic handcrafted surface wave
      const organicWave =
        Math.sin(u * 2.2 + h * 3.1 + phaseOffset) * Math.cos(h * 1.9) * 0.016 +
        breath * Math.sin(h * Math.PI);

      const normalOffset = w * localThickness - cupDepth + organicWave;

      const idx = i * 3;
      arr[idx] = xBase;
      arr[idx + 1] = sy + ny * normalOffset;
      arr[idx + 2] = sz + nz * normalOffset;
    }

    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
  }

  return { mesh, geo, deform };
}

/**
 * Creates a softly rounded organic glass base cushion (anchored in space, never detaches).
 */
function createOrganicBase(S, T, segs, material) {
  const geo = new THREE.BoxGeometry(S * 1.02, T * 1.25, S * 1.02, segs, 2, segs);
  const pos = geo.attributes.position;
  const halfS = (S * 1.02) / 2;
  const halfT = (T * 1.25) / 2;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = clamp(x / halfS, -1, 1);
    const nz = clamp(z / halfS, -1, 1);
    const r = Math.min(1, Math.sqrt(nx * nx + nz * nz) / 1.414);

    // Softly rounded pillowed edges + subtle handcrafted irregularity
    const edgeRound = smoothstep(0.65, 1.0, Math.max(Math.abs(nx), Math.abs(nz)));
    const cornerTuck = Math.pow(Math.abs(nx) * Math.abs(nz), 2.2) * 0.14;
    const wave = Math.sin(x * 1.8 + z * 1.6) * 0.012;

    pos.setXYZ(
      i,
      x * (1 - cornerTuck * 0.5),
      y * (1 - edgeRound * 0.45) - r * r * 0.04 + wave,
      z * (1 - cornerTuck * 0.5)
    );
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  return { mesh, geo };
}

/**
 * Builds the Unified Organic Blooming Glass Sculpture:
 * - Closed (0%): A softly rounded, handcrafted smoky frosted-glass cube with subtle
 *   organic contours and etched "LUCY WANG. / MULTIDISCIPLINARY CREATIVE" typography.
 * - Unfolding (14–44%): All 4 curved glass walls and the arched upper canopy bloom open
 *   together in ONE continuous, overlapping, fluid flower-like sculptural transformation —
 *   gently flexing, cupping, and curling outward around the anchored glass base!
 */
export function createBloomingGlassSculpture(isMobile) {
  const S = 1.92;
  const T = 0.092;
  const half = S / 2;
  const segW = isMobile ? 12 : 22;
  const segH = isMobile ? 14 : 26;

  const root = new THREE.Group();
  const maps = createFrostedMaps(isMobile ? 256 : 512);
  const frontLabelTex = createFrontFaceLabelTexture();

  // Smoky blue-grey translucent frosted glass (soft reflections, no neon outline)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#8096B6'),
    emissive: new THREE.Color('#0E1C32'),
    emissiveIntensity: 0.24,
    metalness: 0.02,
    roughness: 0.34,
    roughnessMap: maps?.roughnessMap || null,
    normalMap: maps?.normalMap || null,
    normalScale: new THREE.Vector2(0.28, 0.28),
    transmission: isMobile ? 0.38 : 0.62,
    thickness: 0.85,
    ior: 1.38,
    attenuationColor: new THREE.Color('#6EA6EB'),
    attenuationDistance: 2.6,
    transparent: true,
    opacity: 0.92,
    clearcoat: 0.52,
    clearcoatRoughness: 0.24,
    sheen: 0.55,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color('#CCE4FF'),
    envMapIntensity: 1.5,
    side: THREE.DoubleSide,
  });

  // Slightly airier translucent material for the arching upper canopy veil
  const canopyMat = glassMat.clone();

  const labelMat = new THREE.MeshBasicMaterial({
    map: frontLabelTex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });

  // Seamless sculptural RoundedBoxGeometry shell for the closed state (0-16%)
  const closedShellMat = glassMat.clone();
  const closedShellGeo = new RoundedBoxGeometry(S, S, S, isMobile ? 6 : 10, 0.18);
  const csPos = closedShellGeo.attributes.position;
  for (let i = 0; i < csPos.count; i++) {
    const x = csPos.getX(i);
    const y = csPos.getY(i);
    const z = csPos.getZ(i);
    csPos.setXYZ(
      i,
      x + Math.sin(y * 1.5 + z * 1.1) * Math.cos(z * 0.8) * 0.018,
      y + Math.sin(x * 1.2 + z * 1.4) * Math.cos(x * 0.7) * 0.018,
      z + Math.sin(x * 1.1 + y * 1.3) * Math.cos(y * 0.8) * 0.018
    );
  }
  closedShellGeo.computeVertexNormals();
  const closedShellMesh = new THREE.Mesh(closedShellGeo, closedShellMat);
  root.add(closedShellMesh);

  // Blooming petals group (crossfades seamlessly from the closed organic cube right as bloom starts!)
  const bloomGroup = new THREE.Group();
  root.add(bloomGroup);

  const geometries = [closedShellGeo];

  // 1. Anchored organic rounded base
  const base = createOrganicBase(S, T, isMobile ? 10 : 18, glassMat);
  base.mesh.position.set(0, -half, 0);
  bloomGroup.add(base.mesh);
  geometries.push(base.geo);

  // 2. Four coordinated flexible curved glass petals seamlessly anchored to the base rim
  const petalConfigs = [
    { name: 'front', pos: [0, -half, half * 0.94], rotY: 0, phase: 0.0, delay: 0.0 },
    { name: 'right', pos: [half * 0.94, -half, 0], rotY: Math.PI / 2, phase: 1.4, delay: 0.02 },
    { name: 'back', pos: [0, -half, -half * 0.94], rotY: Math.PI, phase: 2.8, delay: 0.035 },
    { name: 'left', pos: [-half * 0.94, -half, 0], rotY: -Math.PI / 2, phase: 4.2, delay: 0.015 },
  ];

  const petals = [];
  const panelMeshes = [base.mesh];

  for (const cfg of petalConfigs) {
    const anchor = new THREE.Group();
    anchor.position.set(...cfg.pos);
    anchor.rotation.y = cfg.rotY;

    const petal = createFlexiblePetalMesh(S, T, segW, segH, glassMat);
    anchor.add(petal.mesh);
    bloomGroup.add(anchor);

    petals.push({ ...cfg, anchor, ...petal });
    panelMeshes.push(petal.mesh);
    geometries.push(petal.geo);
  }

  // 3. Organic arched upper canopy — sits flush across the top (+z) when closed,
  //    then gracefully arches upward & back in fluid harmony with the 4 blooming petals!
  const canopyAnchor = new THREE.Group();
  canopyAnchor.position.set(0, half * 0.94, -half * 0.94);
  canopyAnchor.rotation.y = 0;
  canopyAnchor.rotation.x = Math.PI / 2; // local +Y points forward (+Z) across the top of the cube!
  const canopy = createFlexiblePetalMesh(S, T * 0.88, segW, segH, canopyMat);
  canopyAnchor.add(canopy.mesh);
  bloomGroup.add(canopyAnchor);
  panelMeshes.push(canopy.mesh);
  geometries.push(canopy.geo);

  // 4. Etched front typography ("LUCY WANG. / MULTIDISCIPLINARY CREATIVE")
  const labelGeo = new THREE.PlaneGeometry(S * 0.92, S * 0.92);
  geometries.push(labelGeo);
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.set(0, 0, half + 0.06);
  root.add(labelMesh);

  // Subtle blue-white edge accent lights (soft reflections, no neon bloom)
  const rimLightTop = new THREE.PointLight('#CBE4FF', 2.8, 5.2, 1.6);
  rimLightTop.position.set(half * 1.15, half * 1.3, -half * 0.4);
  root.add(rimLightTop);

  const rimLightBottom = new THREE.PointLight('#64A8FF', 3.4, 4.6, 1.5);
  rimLightBottom.position.set(half * 1.1, -half * 0.85, half * 1.1);
  root.add(rimLightBottom);

  // Soft warm-cool internal heart glow revealed as the glass blossom opens
  const blossomLight = new THREE.PointLight('#8FC5FF', 0, 4.8, 1.6);
  blossomLight.position.set(0, -0.1, 0);
  root.add(blossomLight);

  let lastBloomKey = -1;

  function update(progress, elapsed, reducedMotion) {
    // Unified continuous bloom curve: 14% -> 44% (all parts move together in overlapping harmony!)
    const rawBloom = smoothstep(0.14, 0.44, progress);
    const bloom = easeFluid(rawBloom);
    const surfaceDissolve = smoothstep(0.735, 0.835, progress);

    // Subtle organic breathing only while visible
    const activeTime = reducedMotion ? 0 : elapsed;

    // Seamless crossfade from single closed organic rounded glass cube -> blooming curved petals (12-19%)
    const shellToBloom = smoothstep(0.12, 0.19, progress);
    closedShellMesh.visible = shellToBloom < 0.99;
    closedShellMat.opacity = clamp(0.94 * (1 - shellToBloom), 0, 0.94);

    // Deform all 4 flexible glass petals together with tiny overlapping phase offsets (0-3.5%)
    const bloomKey = Math.round(bloom * 1000) + (reducedMotion ? 0 : Math.round(activeTime * 30) * 10000);
    if (bloomKey !== lastBloomKey) {
      lastBloomKey = bloomKey;

      for (const p of petals) {
        const localBloom = easeFluid(smoothstep(0.14 + p.delay, 0.42 + p.delay, progress));
        p.deform(localBloom, activeTime, p.phase, false);
      }

      // Upper canopy gracefully lifts & arches backward in fluid harmony with the blooming petals
      const canopyBloom = easeFluid(smoothstep(0.13, 0.40, progress));
      canopy.deform(canopyBloom * 0.65, activeTime, 5.5, true);
      const backBloom = easeFluid(smoothstep(0.17, 0.45, progress));
      canopyAnchor.position.set(
        0,
        THREE.MathUtils.lerp(half * 0.94, half * 0.35, backBloom),
        THREE.MathUtils.lerp(-half * 0.94, -half * 1.62, backBloom)
      );
      canopyAnchor.rotation.x = Math.PI / 2 - canopyBloom * 1.55;
    }

    // Smooth material opacity
    const baseAlpha = shellToBloom * (1 - surfaceDissolve);
    bloomGroup.visible = baseAlpha > 0.005;
    glassMat.opacity = clamp(0.9 * baseAlpha, 0, 0.9);
    const canopyVeilFade = 1 - smoothstep(0.28, 0.44, progress) * 0.72;
    canopyMat.opacity = clamp(0.88 * canopyVeilFade * baseAlpha, 0, 0.88);

    // Front etched typography dissolves gently right as the bloom begins (11-20%)
    labelMat.opacity = clamp(0.96 * (1 - smoothstep(0.11, 0.2, progress)), 0, 0.96);

    // Gentle floating & settling
    const idleWeight = (1 - bloom) * (reducedMotion ? 0 : 1);
    const floatY = Math.sin(activeTime * 1.05) * 0.1 * idleWeight;
    const baseY = THREE.MathUtils.lerp(0.06, -0.42, bloom);
    root.position.set(0, baseY + floatY, 0);

    const lightAlpha = baseAlpha;
    rimLightTop.intensity = 2.8 * lightAlpha;
    rimLightBottom.intensity = 3.4 * lightAlpha;
    blossomLight.intensity = 3.2 * bloom * lightAlpha;

    root.visible = surfaceDissolve < 0.995;

    return { bloom, surfaceDissolve, baseY };
  }

  return {
    root,
    panelMeshes,
    update,
    dispose() {
      geometries.forEach((g) => g.dispose());
      closedShellMat.dispose();
      glassMat.dispose();
      canopyMat.dispose();
      labelMat.dispose();
      if (maps) {
        maps.normalMap.dispose();
        maps.roughnessMap.dispose();
      }
      if (frontLabelTex) frontLabelTex.dispose();
    },
  };
}
