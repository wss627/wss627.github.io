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
 * Quintic fluid S-curve easing for organic, continuous blooming motion.
 */
function easeFluid(t) {
  const u = clamp(t);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

/**
 * Ultra-fine sandblasted frost micro-roughness & normal maps (Variation A).
 */
function createMicroFrostMaps(size = 512) {
  const nCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  nCanvas.width = rCanvas.width = size;
  nCanvas.height = rCanvas.height = size;
  const nCtx = nCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  if (!nCtx || !rCtx) return null;

  const nImg = nCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const nd = nImg.data;
  const rd = rImg.data;

  let seed = 314159;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    nd[idx] = clamp(128 + (rand() - 0.5) * 14, 0, 255);
    nd[idx + 1] = clamp(128 + (rand() - 0.5) * 14, 0, 255);
    nd[idx + 2] = 252;
    nd[idx + 3] = 255;

    const rv = clamp(232 + (rand() - 0.5) * 38, 195, 255);
    rd[idx] = rv;
    rd[idx + 1] = rv;
    rd[idx + 2] = rv;
    rd[idx + 3] = 255;
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(nCanvas);
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  for (const t of [normalMap, roughnessMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.needsUpdate = true;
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

  ctx.shadowColor = 'rgba(180, 212, 250, 0.25)';
  ctx.shadowBlur = 10;
  ctx.font = '500 64px "Plus Jakarta Sans", "Space Grotesk", sans-serif';
  ctx.fillStyle = 'rgba(248, 251, 255, 0.94)';
  ctx.fillText('L U C Y   W A N G .', size / 2, size * 0.455);

  ctx.shadowBlur = 4;
  ctx.font = '400 21px "Space Grotesk", "DM Mono", sans-serif';
  ctx.fillStyle = 'rgba(214, 226, 244, 0.8)';
  ctx.fillText('M U L T I D I S C I P L I N A R Y   C R E A T I V E', size / 2, size * 0.545);

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(214, 228, 248, 0.46)';
  ctx.lineWidth = 2.0;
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
 * Handcrafted organic rounded glass cube geometry (Variation A: Smoked Quartz Frost).
 */
function createHandcraftedOrganicCube(size, radius, segments, irregularity, asymmetry) {
  const geo = new RoundedBoxGeometry(size, size, size, segments, radius);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const waveX =
      Math.sin(y * 1.45 + z * 1.15) * Math.cos(z * 0.85) * irregularity +
      Math.sin(y * 2.7 - z * 2.1) * (irregularity * 0.28);
    const waveY =
      Math.sin(x * 1.25 + z * 1.4) * Math.cos(x * 0.75) * irregularity +
      Math.cos(x * 2.4 + z * 1.9) * (irregularity * 0.28);
    const waveZ =
      Math.sin(x * 1.15 + y * 1.35) * Math.cos(y * 0.8) * irregularity +
      Math.sin(x * 2.2 - y * 2.5) * (irregularity * 0.28);

    const asymY = (x * 0.35 - z * 0.2) * asymmetry * (y > 0 ? 1.15 : 0.65);
    const asymX = (y * 0.22 + z * 0.15) * asymmetry * 0.8;
    const asymZ = (y * 0.18 - x * 0.18) * asymmetry * 0.75;

    const rCenter = Math.sqrt(x * x + y * y + z * z);
    const pinch = 1 - Math.exp(-rCenter * 1.1) * 0.025;

    pos.setXYZ(
      i,
      (x + waveX + asymX) * pinch,
      (y + waveY + asymY) * pinch,
      (z + waveZ + asymZ) * pinch
    );
  }

  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Creates a flexible curved frosted-glass petal mesh with two-pass optical translucency
 * (FrontSide frosted glass + directional Fresnel rim scattering) that bends smoothly along
 * an elastic arc as it blooms open.
 */
function createFlexiblePetal(S, T, segW, segH, frontMat, fresnelMat) {
  const geo = new THREE.BoxGeometry(S, S, T, segW, segH, 2);
  const posAttr = geo.attributes.position;
  const count = posAttr.count;

  const uArr = new Float32Array(count);
  const hArr = new Float32Array(count);
  const wArr = new Float32Array(count);

  const halfS = S / 2;
  const halfT = T / 2;

  for (let i = 0; i < count; i++) {
    uArr[i] = clamp(posAttr.getX(i) / halfS, -1, 1);
    hArr[i] = clamp((posAttr.getY(i) + halfS) / S, 0, 1);
    wArr[i] = clamp(posAttr.getZ(i) / halfT, -1, 1);
  }

  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geo, frontMat);
  mesh.renderOrder = 3;
  group.add(mesh);

  const rimMesh = new THREE.Mesh(geo, fresnelMat);
  rimMesh.scale.setScalar(1.0015);
  rimMesh.renderOrder = 4;
  group.add(rimMesh);

  function deform(bloom, elapsed, phaseOffset, isLid = false) {
    const arr = posAttr.array;
    const b = clamp(bloom, 0, 1);
    const breath = Math.sin(elapsed * 0.9 + phaseOffset) * 0.012;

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

      const cornerRound = topDist * topDist * edgeDist * edgeDist;
      const rimSoften = smoothstep(0.6, 1.0, Math.max(absU, topDist));
      const localThickness = halfT * (1 - rimSoften * 0.36);

      const petalTaper = 1 - b * (0.16 * h * h + 0.04 * Math.sin(h * Math.PI)) - cornerRound * 0.14;
      const xBase = u * halfS * petalTaper;
      const cupDepth = (u * u - 0.33) * (0.025 * (1 - b) + 0.26 * b * Math.sin(h * Math.PI));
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

  return { group, mesh, geo, deform };
}

function createOrganicBase(S, T, segs, frontMat, fresnelMat) {
  const geo = new THREE.BoxGeometry(S * 1.02, T * 1.25, S * 1.02, segs, 2, segs);
  const pos = geo.attributes.position;
  const halfS = (S * 1.02) / 2;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = clamp(x / halfS, -1, 1);
    const nz = clamp(z / halfS, -1, 1);
    const r = Math.min(1, Math.sqrt(nx * nx + nz * nz) / 1.414);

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

  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geo, frontMat);
  mesh.renderOrder = 3;
  group.add(mesh);
  const rim = new THREE.Mesh(geo, fresnelMat);
  rim.scale.setScalar(1.0015);
  rim.renderOrder = 4;
  group.add(rim);
  return { group, mesh, geo };
}

/**
 * Approved Variation A ("Smoked Quartz Frost") Organic Blooming Glass Sculpture:
 * Two-pass optical translucent smoky blue-grey frosted glass with handcrafted organic
 * asymmetry, delicate blue-white Fresnel edge scattering, and fluid flower-like unfolding.
 */
export function createBloomingGlassSculpture(isMobile) {
  const S = 2.02;
  const T = 0.088;
  const half = S / 2;
  const segW = isMobile ? 12 : 22;
  const segH = isMobile ? 14 : 26;

  const root = new THREE.Group();
  const maps = createMicroFrostMaps(isMobile ? 256 : 512);
  const frontLabelTex = createFrontFaceLabelTexture();

  // --- Variation A: Two-pass optical Smoked Quartz Frost materials ---
  const shellBackMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#6C798C'),
    roughness: 0.55,
    metalness: 0.0,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    envMapIntensity: 0.9,
    side: THREE.BackSide,
  });

  const shellBackFresnelMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#9AB8DC') },
      uStrength: { value: 0.24 },
      uPower: { value: 2.2 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * (-normal));
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uStrength;
      uniform float uPower;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        float ndotv = clamp(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0, 1.0);
        gl_FragColor = vec4(uColor, pow(1.0 - ndotv, uPower) * uStrength);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  });

  const shellFrontMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#AEB8C4'),
    roughness: 0.34,
    roughnessMap: maps?.roughnessMap || null,
    normalMap: maps?.normalMap || null,
    normalScale: new THREE.Vector2(0.24, 0.24),
    metalness: 0.02,
    ior: 1.45,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
    specularIntensity: 1.0,
    specularColor: new THREE.Color('#E8F2FF'),
    envMapIntensity: 1.55,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const createFresnelMat = (strength = 0.62) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#CBE0FA') },
        uStrength: { value: strength },
        uPower: { value: 2.35 },
        uLightDir: { value: new THREE.Vector3(0.58, 0.72, 0.38).normalize() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDirW = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uStrength;
        uniform float uPower;
        uniform vec3 uLightDir;
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        void main() {
          float ndotv = clamp(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, uPower);
          float lightMod = 0.28 + 0.72 * clamp(dot(normalize(vNormalW), uLightDir) * 0.5 + 0.5, 0.0, 1.0);
          gl_FragColor = vec4(uColor, fresnel * uStrength * lightMod);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });

  const shellFresnelMat = createFresnelMat(0.62);

  // Matching Smoked Quartz Frost material for the blooming curved petals
  const petalFrontMat = shellFrontMat.clone();
  petalFrontMat.side = THREE.DoubleSide;
  petalFrontMat.opacity = 0;

  const petalFresnelMat = createFresnelMat(0);
  petalFresnelMat.side = THREE.DoubleSide;

  const canopyFrontMat = shellFrontMat.clone();
  canopyFrontMat.side = THREE.DoubleSide;
  canopyFrontMat.opacity = 0;

  const canopyFresnelMat = createFresnelMat(0);
  canopyFresnelMat.side = THREE.DoubleSide;

  const labelMat = new THREE.MeshBasicMaterial({
    map: frontLabelTex,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });

  const geometries = [];

  // 0. Closed Handcrafted Smoked Quartz Organic Cube (Variation A exact geometry)
  const closedGeo = createHandcraftedOrganicCube(S, 0.24, isMobile ? 8 : 14, 0.032, 0.048);
  geometries.push(closedGeo);

  const closedGroup = new THREE.Group();
  const cBack = new THREE.Mesh(closedGeo, shellBackMat);
  cBack.renderOrder = 1;
  closedGroup.add(cBack);

  const cBackRim = new THREE.Mesh(closedGeo, shellBackFresnelMat);
  cBackRim.renderOrder = 2;
  closedGroup.add(cBackRim);

  const cFront = new THREE.Mesh(closedGeo, shellFrontMat);
  cFront.renderOrder = 3;
  closedGroup.add(cFront);

  const cFrontRim = new THREE.Mesh(closedGeo, shellFresnelMat);
  cFrontRim.scale.setScalar(1.0015);
  cFrontRim.renderOrder = 4;
  closedGroup.add(cFrontRim);
  root.add(closedGroup);

  // Etched front typography
  const labelGeo = new THREE.PlaneGeometry(S * 0.88, S * 0.88);
  geometries.push(labelGeo);
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.set(0, 0, half + 0.04);
  labelMesh.renderOrder = 5;
  root.add(labelMesh);

  // 1. Blooming Smoked Quartz Petals group
  const bloomGroup = new THREE.Group();
  bloomGroup.visible = false;
  root.add(bloomGroup);

  const base = createOrganicBase(S, T, isMobile ? 10 : 18, petalFrontMat, petalFresnelMat);
  base.group.position.set(0, -half, 0);
  bloomGroup.add(base.group);
  geometries.push(base.geo);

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

    const petal = createFlexiblePetal(S, T, segW, segH, petalFrontMat, petalFresnelMat);
    anchor.add(petal.group);
    bloomGroup.add(anchor);

    petals.push({ ...cfg, anchor, ...petal });
    panelMeshes.push(petal.mesh);
    geometries.push(petal.geo);
  }

  // Organic arched upper canopy veil
  const canopyAnchor = new THREE.Group();
  canopyAnchor.position.set(0, half * 0.94, -half * 0.94);
  canopyAnchor.rotation.y = 0;
  canopyAnchor.rotation.x = Math.PI / 2;
  const canopy = createFlexiblePetal(S, T * 0.88, segW, segH, canopyFrontMat, canopyFresnelMat);
  canopyAnchor.add(canopy.group);
  bloomGroup.add(canopyAnchor);
  panelMeshes.push(canopy.mesh);
  geometries.push(canopy.geo);

  let lastBloomKey = -1;

  function update(progress, elapsed, reducedMotion) {
    const rawBloom = smoothstep(0.14, 0.44, progress);
    const bloom = easeFluid(rawBloom);
    const surfaceDissolve = smoothstep(0.735, 0.835, progress);
    const activeTime = reducedMotion ? 0 : elapsed;

    // Seamless crossfade from closed Variation A Smoked Quartz cube -> blooming curved petals
    const shellToBloom = smoothstep(0.12, 0.2, progress);
    const shellFade = 1 - shellToBloom;
    closedGroup.visible = shellFade > 0.005;
    shellBackMat.opacity = 0.22 * shellFade;
    shellBackFresnelMat.uniforms.uStrength.value = 0.24 * shellFade;
    shellFrontMat.opacity = 0.34 * shellFade;
    shellFresnelMat.uniforms.uStrength.value = 0.62 * shellFade;

    // Deform all 4 flexible Smoked Quartz petals + arched canopy in coordinated harmony
    const bloomKey = Math.round(bloom * 1000) + (reducedMotion ? 0 : Math.round(activeTime * 30) * 10000);
    if (bloomKey !== lastBloomKey) {
      lastBloomKey = bloomKey;

      for (const p of petals) {
        const localBloom = easeFluid(smoothstep(0.14 + p.delay, 0.42 + p.delay, progress));
        p.deform(localBloom, activeTime, p.phase, false);
      }

      const canopyBloom = easeFluid(smoothstep(0.13, 0.4, progress));
      canopy.deform(canopyBloom * 0.65, activeTime, 5.5, true);
      const backBloom = easeFluid(smoothstep(0.17, 0.45, progress));
      canopyAnchor.position.set(
        0,
        THREE.MathUtils.lerp(half * 0.94, half * 0.35, backBloom),
        THREE.MathUtils.lerp(-half * 0.94, -half * 1.62, backBloom)
      );
      canopyAnchor.rotation.x = Math.PI / 2 - canopyBloom * 1.55;
    }

    const petalAlpha = shellToBloom * (1 - surfaceDissolve);
    bloomGroup.visible = petalAlpha > 0.005;
    petalFrontMat.opacity = clamp(0.36 * petalAlpha, 0, 0.36);
    petalFresnelMat.uniforms.uStrength.value = 0.52 * petalAlpha;

    const canopyVeil = 1 - smoothstep(0.28, 0.44, progress) * 0.72;
    canopyFrontMat.opacity = clamp(0.34 * canopyVeil * petalAlpha, 0, 0.34);
    canopyFresnelMat.uniforms.uStrength.value = 0.48 * canopyVeil * petalAlpha;

    labelMat.opacity = clamp(0.94 * (1 - smoothstep(0.11, 0.19, progress)), 0, 0.94);

    const idleWeight = (1 - bloom) * (reducedMotion ? 0 : 1);
    const floatY = Math.sin(activeTime * 0.95) * 0.08 * idleWeight;
    const baseY = THREE.MathUtils.lerp(0.08, -0.4, bloom);
    root.position.set(0, baseY + floatY, 0);

    root.visible = surfaceDissolve < 0.995;

    return { bloom, surfaceDissolve, baseY };
  }

  return {
    root,
    panelMeshes,
    update,
    dispose() {
      geometries.forEach((g) => g.dispose());
      shellBackMat.dispose();
      shellBackFresnelMat.dispose();
      shellFrontMat.dispose();
      shellFresnelMat.dispose();
      petalFrontMat.dispose();
      petalFresnelMat.dispose();
      canopyFrontMat.dispose();
      canopyFresnelMat.dispose();
      labelMat.dispose();
      if (maps) {
        maps.normalMap.dispose();
        maps.roughnessMap.dispose();
      }
      if (frontLabelTex) frontLabelTex.dispose();
    },
  };
}
