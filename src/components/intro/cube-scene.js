import * as THREE from 'three';
import { createGlassIcons } from './glass-icons';

function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t) {
  const u = clamp(t);
  return 1 - Math.pow(1 - u, 3);
}

function easeInOutCubic(t) {
  const u = clamp(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/**
 * Generates a subtle procedural paper-grain CanvasTexture for vellum bump/roughness.
 */
function createVellumTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Subtle fibrous paper grain
  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < data.length; i += 4) {
    const n = (rand() - 0.5) * 34;
    const v = clamp(128 + n, 0, 255);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Faint diagonal crease lines
  ctx.strokeStyle = 'rgba(220, 232, 255, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    ctx.moveTo(rand() * size, rand() * size);
    ctx.lineTo(rand() * size, rand() * size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Creates a custom studio softbox environment map for crisp frosted-glass
 * and electric-blue edge reflections without loading external HDRI assets.
 */
function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#060911');

  const panels = [
    { pos: [6, 5, 4], rot: [0, -Math.PI / 4, 0], size: [7, 5], color: '#CFE4FF', intensity: 2.2 },
    { pos: [-7, 2, 3], rot: [0, Math.PI / 3, 0], size: [6, 8], color: '#398BFF', intensity: 2.8 },
    { pos: [0, 8, -4], rot: [Math.PI / 2.4, 0, 0], size: [10, 4], color: '#8FC5FF', intensity: 1.9 },
    { pos: [4, -4, -6], rot: [0, Math.PI, 0], size: [8, 5], color: '#244A82', intensity: 1.5 },
    { pos: [-4, 6, -5], rot: [Math.PI / 4, Math.PI / 4, 0], size: [5, 5], color: '#FFFFFF', intensity: 1.6 },
  ];

  const createdGeos = [];
  const createdMats = [];
  for (const p of panels) {
    const geo = new THREE.PlaneGeometry(p.size[0], p.size[1]);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color).multiplyScalar(p.intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...p.pos);
    mesh.rotation.set(...p.rot);
    envScene.add(mesh);
    createdGeos.push(geo);
    createdMats.push(mat);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  createdGeos.forEach((g) => g.dispose());
  createdMats.forEach((m) => m.dispose());
  pmrem.dispose();
  return rt;
}

/**
 * Generates paired procedural PBR textures (normalMap, roughnessMap, colorMap)
 * for velvety sandblasted frosted glass with delicate micro-condensation sheen.
 */
function createFrostedDropletMaps(size = 512) {
  const normalCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const colorCanvas = document.createElement('canvas');
  normalCanvas.width = roughCanvas.width = colorCanvas.width = size;
  normalCanvas.height = roughCanvas.height = colorCanvas.height = size;

  const nCtx = normalCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const cCtx = colorCanvas.getContext('2d');
  if (!nCtx || !rCtx || !cCtx) return null;

  const nImg = nCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const cImg = cCtx.createImageData(size, size);
  const nData = nImg.data;
  const rData = rImg.data;
  const cData = cImg.data;

  let seed = 88271;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. Velvety fine sandblasted frost micro-grain (subtle, luminous, never blotchy)
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const gx = (rand() - 0.5) * 20;
    const gy = (rand() - 0.5) * 20;
    nData[idx] = clamp(128 + gx, 0, 255);
    nData[idx + 1] = clamp(128 + gy, 0, 255);
    nData[idx + 2] = 250;
    nData[idx + 3] = 255;

    // Velvety frosted roughness (~0.62 - 0.72)
    const rVal = clamp(170 + (rand() - 0.5) * 22, 145, 200);
    rData[idx] = rVal;
    rData[idx + 1] = rVal;
    rData[idx + 2] = rVal;
    rData[idx + 3] = 255;

    // Soft smoky frosted blue-grey ice tint
    const cShift = (rand() - 0.5) * 10;
    cData[idx] = clamp(148 + cShift, 128, 178);
    cData[idx + 1] = clamp(168 + cShift, 148, 198);
    cData[idx + 2] = clamp(202 + cShift, 180, 232);
    cData[idx + 3] = 255;
  }

  // 2. Delicate micro-dew condensation beads (subtle shimmer, preserving velvety frost)
  const drops = [];
  const mistCount = Math.round((size / 512) * 220);
  const dewCount = Math.round((size / 512) * 38);

  for (let i = 0; i < mistCount; i++) {
    drops.push({
      x: rand() * size,
      y: rand() * size,
      rx: (1.4 + rand() * 2.1) * (size / 512),
      ry: (1.4 + rand() * 2.4) * (size / 512),
      strength: 0.36,
    });
  }
  for (let i = 0; i < dewCount; i++) {
    const r = (3.0 + rand() * 3.8) * (size / 512);
    drops.push({
      x: rand() * size,
      y: rand() * size,
      rx: r,
      ry: r * (1.05 + rand() * 0.25),
      strength: 0.48,
    });
  }

  for (const d of drops) {
    const minX = Math.max(0, Math.floor(d.x - d.rx - 1));
    const maxX = Math.min(size - 1, Math.ceil(d.x + d.rx + 1));
    const minY = Math.max(0, Math.floor(d.y - d.ry - 1));
    const maxY = Math.min(size - 1, Math.ceil(d.y + d.ry + 1));

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = (px - d.x) / d.rx;
        const rawDy = (py - d.y) / d.ry;
        const distSq = dx * dx + rawDy * rawDy;
        if (distSq >= 1) continue;

        const idx = (py * size + px) * 4;
        const z = Math.sqrt(Math.max(0.001, 1 - distSq));
        const edgeFade = smoothstep(1.0, 0.68, Math.sqrt(distSq));

        nData[idx] = clamp(Math.round(128 + dx * d.strength * edgeFade * 110), 0, 255);
        nData[idx + 1] = clamp(Math.round(128 - rawDy * d.strength * edgeFade * 110), 0, 255);
        nData[idx + 2] = clamp(Math.round(128 + z * 127), 160, 255);

        // Subtle wet sheen inside micro-droplets
        const wetRough = Math.round(THREE.MathUtils.lerp(rData[idx], 38, edgeFade * 0.78));
        rData[idx] = wetRough;
        rData[idx + 1] = wetRough;
        rData[idx + 2] = wetRough;

        // Delicate luminous specular highlight
        const highlight = Math.max(0, (-dx * 0.5 - rawDy * 0.6) * 0.8 + 0.18) * edgeFade;
        cData[idx] = clamp(Math.round(cData[idx] + highlight * 36), 0, 255);
        cData[idx + 1] = clamp(Math.round(cData[idx + 1] + highlight * 42), 0, 255);
        cData[idx + 2] = clamp(Math.round(cData[idx + 2] + highlight * 50), 0, 255);
      }
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  cCtx.putImageData(cImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const colorMap = new THREE.CanvasTexture(colorCanvas);

  for (const tex of [normalMap, roughnessMap, colorMap]) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
  }
  colorMap.colorSpace = THREE.SRGBColorSpace;

  return { normalMap, roughnessMap, colorMap };
}

/**
 * Generates crisp etched typography ("LUCY WANG. / MULTIDISCIPLINARY CREATIVE")
 * mounted directly onto the front frosted face of the 3D cube.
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

  // Soft luminous halo behind etched text
  ctx.shadowColor = 'rgba(143, 197, 255, 0.35)';
  ctx.shadowBlur = 14;

  // "LUCY WANG." with generous letter spacing
  const title = 'L U C Y   W A N G .';
  ctx.font = '500 68px "Plus Jakarta Sans", "Space Grotesk", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.fillText(title, size / 2, size * 0.45);

  // "MULTIDISCIPLINARY CREATIVE"
  ctx.shadowBlur = 4;
  const subtitle = 'M U L T I D I S C I P L I N A R Y   C R E A T I V E';
  ctx.font = '400 22px "Space Grotesk", "DM Mono", sans-serif';
  ctx.fillStyle = 'rgba(224, 234, 250, 0.86)';
  ctx.fillText(subtitle, size / 2, size * 0.545);

  // Delicate minimalist horizontal hairline
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(220, 235, 255, 0.56)';
  ctx.lineWidth = 2.4;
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
 * Generates a soft luminous edge-glow alpha map so every frosted glass panel
 * has dreamy backlit frosted edges (matching sculpted icy acrylic) without harsh CAD wireframes.
 */
function createEdgeGlowTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    const ny = Math.abs((y / (size - 1)) * 2 - 1);
    for (let x = 0; x < size; x++) {
      const nx = Math.abs((x / (size - 1)) * 2 - 1);
      const edge = Math.max(nx, ny);
      // Soft exponential glow concentrated along the outer 16% rim & corners
      const rim = Math.pow(clamp((edge - 0.72) / 0.28, 0, 1), 2.1);
      const corner = Math.pow(clamp((nx * ny - 0.52) / 0.48, 0, 1), 2.2) * 0.85;
      const intensity = clamp(rim * 0.82 + corner, 0, 1);

      const idx = (y * size + x) * 4;
      data[idx] = 165;
      data[idx + 1] = 212;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(intensity * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the velvety frosted-glass hinged cube with luminous backlit edges
 * and etched "LUCY WANG. / MULTIDISCIPLINARY CREATIVE" front-face typography.
 * Bottom panel is fixed; all 4 side flaps and top lid rotate around their physical hinge edges.
 */
function createFrostedCube(isMobile) {
  const S = 1.78;
  const T = 0.052;
  const half = S / 2;

  const root = new THREE.Group();
  const dropletMaps = createFrostedDropletMaps(isMobile ? 256 : 512);
  const edgeGlowTex = createEdgeGlowTexture(256);
  const frontLabelTex = createFrontFaceLabelTexture();

  // Velvety smoky frosted-glass material (matches reference sculpted smoky slate-ice block)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#64748B'),
    map: dropletMaps?.colorMap || null,
    emissive: new THREE.Color('#0E1B30'),
    emissiveIntensity: 0.28,
    transmission: isMobile ? 0.16 : 0.26,
    opacity: 0.92,
    transparent: true,
    depthWrite: true,
    roughness: 0.94,
    roughnessMap: dropletMaps?.roughnessMap || null,
    normalMap: dropletMaps?.normalMap || null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    metalness: 0.04,
    ior: 1.44,
    thickness: 0.9,
    attenuationColor: new THREE.Color('#538CE6'),
    attenuationDistance: 2.6,
    clearcoat: isMobile ? 0.26 : 0.42,
    clearcoatRoughness: 0.34,
    clearcoatRoughnessMap: dropletMaps?.roughnessMap || null,
    clearcoatNormalMap: dropletMaps?.normalMap || null,
    clearcoatNormalScale: new THREE.Vector2(0.36, 0.36),
    sheen: 0.72,
    sheenRoughness: 0.54,
    sheenColor: new THREE.Color('#A3CEFF'),
    envMapIntensity: 1.35,
    side: THREE.DoubleSide,
  });

  // Soft exterior-only edge-glow overlay (FrontSide prevents back edges shining through text while solid)
  const rimGlowMat = new THREE.MeshBasicMaterial({
    map: edgeGlowTex,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  // Front-face etched label material
  const labelMat = new THREE.MeshBasicMaterial({
    map: frontLabelTex,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
  });

  const panelGeometries = [];
  const overlayGeometries = [];

  function makePanel(w, h, d, faceAxis) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, glassMat);
    panelGeometries.push(geo);

    // Mount soft glowing rim plane on the exterior face of each panel
    const planeGeo = new THREE.PlaneGeometry(S, S);
    const rimMesh = new THREE.Mesh(planeGeo, rimGlowMat);
    if (faceAxis === 'z+') rimMesh.position.z = d / 2 + 0.002;
    else if (faceAxis === 'z-') {
      rimMesh.position.z = -d / 2 - 0.002;
      rimMesh.rotation.y = Math.PI;
    } else if (faceAxis === 'x+') {
      rimMesh.position.x = w / 2 + 0.002;
      rimMesh.rotation.y = Math.PI / 2;
    } else if (faceAxis === 'x-') {
      rimMesh.position.x = -w / 2 - 0.002;
      rimMesh.rotation.y = -Math.PI / 2;
    } else if (faceAxis === 'y+') {
      rimMesh.position.y = h / 2 + 0.002;
      rimMesh.rotation.x = -Math.PI / 2;
    } else if (faceAxis === 'y-') {
      rimMesh.position.y = -h / 2 - 0.002;
      rimMesh.rotation.x = Math.PI / 2;
    }
    mesh.add(rimMesh);
    overlayGeometries.push(planeGeo);
    return mesh;
  }

  // 1. Fixed bottom face
  const bottomPanel = makePanel(S, T, S, 'y-');
  bottomPanel.position.set(0, -half, 0);
  root.add(bottomPanel);

  // 2. Back flap (hinged along bottom-back edge: y = -half, z = -half)
  const backHinge = new THREE.Group();
  backHinge.position.set(0, -half, -half);
  const backPanel = makePanel(S, S, T, 'z-');
  backPanel.position.set(0, half, 0);
  backHinge.add(backPanel);
  root.add(backHinge);

  // 3. Top lid (hinged along TOP edge of the back flap: y = S inside backHinge!)
  const lidHinge = new THREE.Group();
  lidHinge.position.set(0, S, 0);
  const topPanel = makePanel(S, T, S, 'y+');
  topPanel.position.set(0, 0, half);
  lidHinge.add(topPanel);
  backHinge.add(lidHinge);

  // 4. Front flap (hinged along bottom-front edge: y = -half, z = +half)
  const frontHinge = new THREE.Group();
  frontHinge.position.set(0, -half, half);
  const frontPanel = makePanel(S, S, T, 'z+');
  frontPanel.position.set(0, half, 0);

  // Etched "LUCY WANG. / MULTIDISCIPLINARY CREATIVE" on the front frosted face!
  const labelGeo = new THREE.PlaneGeometry(S * 0.96, S * 0.96);
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.z = T / 2 + 0.006;
  frontPanel.add(labelMesh);
  overlayGeometries.push(labelGeo);

  frontHinge.add(frontPanel);
  root.add(frontHinge);

  // 5. Left flap (hinged along bottom-left edge: x = -half, y = -half)
  const leftHinge = new THREE.Group();
  leftHinge.position.set(-half, -half, 0);
  const leftPanel = makePanel(T, S, S, 'x-');
  leftPanel.position.set(0, half, 0);
  leftHinge.add(leftPanel);
  root.add(leftHinge);

  // 6. Right flap (hinged along bottom-right edge: x = +half, y = -half)
  const rightHinge = new THREE.Group();
  rightHinge.position.set(half, -half, 0);
  const rightPanel = makePanel(T, S, S, 'x+');
  rightPanel.position.set(0, half, 0);
  rightHinge.add(rightPanel);
  root.add(rightHinge);

  // Internal luminous core + electric-blue corner accent lights (signature glow from reference!)
  const coreGroup = new THREE.Group();
  const coreWireMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#CFE5FF'),
    transparent: true,
    opacity: 0.22,
  });
  const coreAccentMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#398BFF'),
    transparent: true,
    opacity: 0.16,
  });

  const torusGeo = new THREE.TorusGeometry(0.4, 0.018, 12, 36);
  const torusMesh = new THREE.Mesh(torusGeo, coreAccentMat);
  torusMesh.rotation.x = Math.PI / 5;
  coreGroup.add(torusMesh);

  const octGeo = new THREE.OctahedronGeometry(0.3, 0);
  const octEdges = new THREE.EdgesGeometry(octGeo);
  const octLine = new THREE.LineSegments(octEdges, coreWireMat);
  coreGroup.add(octLine);

  // Soft internal ambient blue glow
  const innerLight = new THREE.PointLight('#52A0FF', 3.4, 5.8, 1.5);
  innerLight.position.set(0.15, 0.1, 0.2);
  coreGroup.add(innerLight);

  // Signature bottom-front-right glowing corner light + top-right highlight
  const cornerGlowBottom = new THREE.PointLight('#3994FF', 5.2, 3.6, 1.4);
  cornerGlowBottom.position.set(half * 0.95, -half * 0.85, half * 0.95);
  root.add(cornerGlowBottom);

  const cornerGlowTop = new THREE.PointLight('#A6D8FF', 3.6, 4.0, 1.5);
  cornerGlowTop.position.set(half * 0.85, half * 1.05, -half * 0.65);
  root.add(cornerGlowTop);

  root.add(coreGroup);

  return {
    root,
    hinges: { lidHinge, backHinge, frontHinge, leftHinge, rightHinge },
    coreGroup,
    innerLight,
    cornerLights: { cornerGlowBottom, cornerGlowTop },
    materials: { glassMat, edgeMat: rimGlowMat, labelMat, coreWireMat, coreAccentMat },
    dispose() {
      panelGeometries.forEach((g) => g.dispose());
      overlayGeometries.forEach((g) => g.dispose());
      torusGeo.dispose();
      octGeo.dispose();
      octEdges.dispose();
      glassMat.dispose();
      rimGlowMat.dispose();
      labelMat.dispose();
      if (dropletMaps) {
        dropletMaps.normalMap.dispose();
        dropletMaps.roughnessMap.dispose();
        dropletMaps.colorMap.dispose();
      }
      if (edgeGlowTex) edgeGlowTex.dispose();
      if (frontLabelTex) frontLabelTex.dispose();
      coreWireMat.dispose();
      coreAccentMat.dispose();
    },
  };
}

/**
 * Builds the vertex-deformable translucent vellum paper sheet for Phase 6
 * (80-85% gather -> 85-90% organic crumple -> 90-96% uncrumple -> 96-100% dissolve).
 */
function createCrumpledPaper(isMobile) {
  const segs = isMobile ? 34 : 68;
  const width = 6.4;
  const height = 4.2;
  const geo = new THREE.PlaneGeometry(width, height, segs, segs);

  const posAttr = geo.attributes.position;
  const count = posAttr.count;

  // Store rest flat positions + precomputed organic crumpled-ball target positions
  const flatPos = new Float32Array(count * 3);
  const crumplePos = new Float32Array(count * 3);
  const radialOrder = new Float32Array(count); // 0 at center, 1 at corners (for wave unfolding)
  const creaseNoise = new Float32Array(count);

  // Deterministic angular fold planes for crisp paper facets
  const foldPlanes = [
    { nx: 0.82, ny: 0.57, freq: 5.2, phase: 0.4, amp: 0.16 },
    { nx: -0.61, ny: 0.79, freq: 7.1, phase: 1.9, amp: 0.12 },
    { nx: 0.29, ny: -0.95, freq: 9.4, phase: 3.1, amp: 0.09 },
    { nx: 0.94, ny: -0.34, freq: 12.0, phase: 2.3, amp: 0.06 },
    { nx: -0.45, ny: -0.89, freq: 4.1, phase: 5.0, amp: 0.14 },
  ];

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    flatPos[i * 3] = x;
    flatPos[i * 3 + 1] = y;
    flatPos[i * 3 + 2] = 0;

    // Normalized coordinates [-1, 1]
    const u = x / (width * 0.5);
    const v = y / (height * 0.5);
    const r = Math.sqrt(u * u + v * v);
    radialOrder[i] = clamp(r / 1.42, 0, 1);

    // Multi-plane sharp ridge creases (|sin| creates authentic sharp paper folds!)
    let ridge = 0;
    for (const fp of foldPlanes) {
      const d = u * fp.nx + v * fp.ny;
      const tri = Math.abs(Math.sin(d * fp.freq + fp.phase));
      ridge += (tri - 0.5) * fp.amp;
    }
    creaseNoise[i] = ridge;

    // Map flat sheet into an irregular, faceted crumpled paper ball (NOT a uniform sphere)
    const theta = Math.atan2(v, u) + ridge * 2.1;
    const phi = clamp(r * 1.18, 0, Math.PI * 0.96);
    const ballRadius = 0.78 + ridge * 1.15 + Math.sin(u * 4.7) * Math.cos(v * 5.3) * 0.16;

    const cx = Math.sin(phi) * Math.cos(theta) * ballRadius;
    const cy = Math.sin(phi) * Math.sin(theta) * ballRadius;
    const cz = (Math.cos(phi) - 0.15) * ballRadius + ridge * 0.55;

    crumplePos[i * 3] = cx;
    crumplePos[i * 3 + 1] = cy;
    crumplePos[i * 3 + 2] = cz;
  }

  const vellumTex = createVellumTexture(isMobile ? 128 : 256);

  const paperMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#6F83A3'),
    emissive: new THREE.Color('#0B1426'),
    emissiveIntensity: 0.2,
    roughness: 0.68,
    metalness: 0.04,
    flatShading: true,
    transmission: isMobile ? 0.14 : 0.24,
    thickness: 0.16,
    clearcoat: 0.14,
    clearcoatRoughness: 0.45,
    sheen: 0.45,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#8FC5FF'),
    bumpMap: vellumTex,
    bumpScale: 0.06,
    roughnessMap: vellumTex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, paperMat);
  mesh.visible = false;

  // Subtle architectural crease wireframe to highlight the folds
  const wireMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#8FC5FF'),
    wireframe: true,
    transparent: true,
    opacity: 0,
  });
  const wireMesh = new THREE.Mesh(geo, wireMat);
  mesh.add(wireMesh);

  let lastCrumpleState = -1;

  function update(progress, time) {
    if (progress < 0.785 || progress >= 0.998) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;

    const gatherT = smoothstep(0.79, 0.85, progress);
    const crumpleIn = easeInOutCubic(smoothstep(0.845, 0.90, progress));
    const uncrumpleOut = easeOutCubic(smoothstep(0.90, 0.962, progress));
    const dissolveOut = smoothstep(0.96, 0.995, progress);

    // Overall crumple factor: 0 (flat) -> 1 (tight crumpled ball at 90%) -> 0 (flat sheet at 96%)
    const crumpleFactor = crumpleIn * (1 - uncrumpleOut);

    // Subtle lingering wrinkle during uncrumpling so crisp paper folds iron out realistically
    const residualWrinkle = Math.sin(uncrumpleOut * Math.PI) * 0.72 + crumpleFactor * 0.92;

    // Only recompute vertices when crumple/wrinkle meaningfully changes
    const stateKey = Math.round(crumpleFactor * 1000) + Math.round(uncrumpleOut * 1000) * 10000;
    if (stateKey !== lastCrumpleState || progress < 0.965) {
      lastCrumpleState = stateKey;
      const arr = posAttr.array;

      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        const fx = flatPos[idx];
        const fy = flatPos[idx + 1];

        const cx = crumplePos[idx];
        const cy = crumplePos[idx + 1];
        const cz = crumplePos[idx + 2];

        // Corners tuck in slightly earlier when crumpling, and uncurl slightly later when unfolding
        const rOrd = radialOrder[i];
        const localCrumple = clamp(
          crumpleIn * (1 + rOrd * 0.25) - uncrumpleOut * (1.28 - rOrd * 0.32),
          0,
          1
        );
        const easedLocal = easeInOutCubic(localCrumple);

        // Expand slightly beyond viewport as it uncrumples flat (90-96%)
        const expandScale = 0.48 + gatherT * 0.34 + uncrumpleOut * 1.18;
        const targetFlatX = fx * expandScale;
        const targetFlatY = fy * expandScale;

        // Gentle breath/ripple when entering as a flat sheet before crumpling
        const entryWave = (1 - crumpleIn) * gatherT * Math.sin(fx * 1.1 + time * 1.4) * 0.08;
        const wrinkleZ = creaseNoise[i] * residualWrinkle * 1.45 + entryWave;

        arr[idx] = THREE.MathUtils.lerp(targetFlatX, cx, easedLocal);
        arr[idx + 1] = THREE.MathUtils.lerp(targetFlatY, cy, easedLocal);
        arr[idx + 2] = THREE.MathUtils.lerp(wrinkleZ, cz, easedLocal);
      }

      posAttr.needsUpdate = true;
      geo.computeVertexNormals();
    }

    // Position & rotation: rises from the box, tumbles gently while crumpled, flattens face-on
    mesh.position.y = THREE.MathUtils.lerp(-0.45, 0.0, gatherT);
    mesh.position.z = THREE.MathUtils.lerp(-0.2, 1.35, uncrumpleOut);
    mesh.rotation.x = THREE.MathUtils.lerp(0.32, 0, uncrumpleOut) + crumpleFactor * Math.sin(time * 0.9) * 0.25;
    mesh.rotation.y = crumpleFactor * (0.65 + Math.cos(time * 0.7) * 0.25);
    mesh.rotation.z = crumpleFactor * 0.28;

    const baseOpacity = gatherT * (1 - dissolveOut);
    paperMat.opacity = clamp(baseOpacity * 0.92, 0, 0.94);
    wireMat.opacity = clamp(crumpleFactor * 0.16 * (1 - dissolveOut), 0, 0.18);
  }

  return {
    mesh,
    update,
    dispose() {
      geo.dispose();
      paperMat.dispose();
      wireMat.dispose();
      if (vellumTex) vellumTex.dispose();
    },
  };
}

/**
 * Mounts and controls the entire Three.js WebGL stage for PortfolioIntro.
 */
export function mountIntroScene(
  canvas,
  { isMobile = false, reducedMotion = false, onHoverIcon = null, onSelectIcon = null } = {}
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(0, 0.55, isMobile ? 9.6 : 7.3);
  camera.lookAt(0, 0, 0);

  // Studio reflections
  const envRT = createStudioEnvironment(renderer);
  scene.environment = envRT.texture;

  // Lighting rig (obsidian studio + electric blue rim)
  const hemiLight = new THREE.HemisphereLight('#A8C4E6', '#0A1020', 0.68);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#EAF2FF', 1.45);
  keyLight.position.set(4.5, 6.2, 5.5);
  scene.add(keyLight);

  const rimBlue = new THREE.DirectionalLight('#398BFF', 1.75);
  rimBlue.position.set(-5.2, 2.4, -3.5);
  scene.add(rimBlue);

  const fillSoft = new THREE.DirectionalLight('#8FC5FF', 0.72);
  fillSoft.position.set(3.2, -3.5, 4.0);
  scene.add(fillSoft);

  // Soft ambient ground glow beneath the cube
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const gctx = glowCanvas.getContext('2d');
  if (gctx) {
    const grad = gctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(57, 139, 255, 0.24)');
    grad.addColorStop(0.5, 'rgba(57, 139, 255, 0.08)');
    grad.addColorStop(1, 'rgba(8, 11, 18, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 128, 128);
  }
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  const glowGeo = new THREE.PlaneGeometry(5.6, 5.6);
  const glowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const glowPlane = new THREE.Mesh(glowGeo, glowMat);
  glowPlane.rotation.x = -Math.PI / 2;
  glowPlane.position.y = -1.75;
  scene.add(glowPlane);

  // Build 3D actors
  const cube = createFrostedCube(isMobile);
  scene.add(cube.root);

  const glassIcons = createGlassIcons(isMobile);
  scene.add(glassIcons.root);

  const paper = createCrumpledPaper(isMobile);
  scene.add(paper.mesh);

  // Raycaster for desktop hover & click on 3D translucent glass icons
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(99, 99);
  const projectedVec = new THREE.Vector3();
  let lastHoveredId = null;

  // Resize handler
  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
  }
  resize();

  let currentProgress = 0;
  let targetProgress = 0;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPtrX = 0;
  let smoothPtrY = 0;
  let rafId = 0;
  let disposed = false;
  const clock = new THREE.Clock();

  function setProgress(p, immediate = false) {
    targetProgress = clamp(p, 0, 1);
    if (immediate) {
      currentProgress = targetProgress;
    }
  }

  function setPointer(nx, ny) {
    pointerX = clamp(nx, -1, 1);
    pointerY = clamp(ny, -1, 1);
    pointerNdc.set(nx, -ny);
  }

  function handleCanvasClick() {
    if (!onSelectIcon || !glassIcons.root.visible || currentProgress > 0.82) return;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(glassIcons.root.children, true);
    const hit = hits.find((h) => h.object.userData?.iconId);
    if (hit) {
      const entry = glassIcons.items.find((it) => it.spec.id === hit.object.userData.iconId);
      if (entry) onSelectIcon(entry.spec);
    }
  }

  function renderFrame() {
    if (disposed) return;
    rafId = requestAnimationFrame(renderFrame);

    const elapsed = clock.getElapsedTime();
    const lerpSpeed = reducedMotion ? 1 : 0.12;
    currentProgress += (targetProgress - currentProgress) * lerpSpeed;
    if (Math.abs(targetProgress - currentProgress) < 0.0002) {
      currentProgress = targetProgress;
    }

    smoothPtrX += (pointerX - smoothPtrX) * 0.08;
    smoothPtrY += (pointerY - smoothPtrY) * 0.08;

    const p = currentProgress;

    // --- Stage 1 (0-18%): Solid velvety frosted cube ---
    // --- Stage 2 (18-44%): Ghostly hollow translucent dissolution into mist ---
    const labelFade = 1 - smoothstep(0.14, 0.24, p);
    const hollowPhase = easeInOutCubic(smoothstep(0.18, 0.32, p)); // turns into ghostly hollow translucent cube
    const dissolvePhase = easeInOutCubic(smoothstep(0.31, 0.44, p)); // gently expands & dissolves away

    // Keep box closed & sculptural (no mechanical flaps) as it dissolves into ethereal mist
    cube.hinges.lidHinge.rotation.x = 0;
    cube.hinges.backHinge.rotation.x = 0;
    cube.hinges.frontHinge.rotation.x = 0;
    cube.hinges.leftHinge.rotation.z = 0;
    cube.hinges.rightHinge.rotation.z = 0;

    // Switch to ethereal transparent hollow rendering once text fades (matches reference #2!)
    const isHollow = hollowPhase > 0.22;
    if (cube.materials.glassMat.depthWrite === isHollow) {
      cube.materials.glassMat.depthWrite = !isHollow;
      cube.materials.edgeMat.side = isHollow ? THREE.DoubleSide : THREE.FrontSide;
      cube.materials.glassMat.needsUpdate = true;
    }

    const idleWeight = (1 - dissolvePhase) * (reducedMotion ? 0 : 1);
    const floatY = Math.sin(elapsed * 1.1) * 0.12 * idleWeight;
    const baseY = 0.04 + dissolvePhase * 0.18;
    cube.root.position.set(0, baseY + floatY, -dissolvePhase * 0.65);

    const idleRotY = (-0.42 + Math.sin(elapsed * 0.36) * 0.14) * (1 - dissolvePhase * 0.5);
    const parallaxY = isMobile || reducedMotion ? 0 : smoothPtrX * 0.2 * (1 - dissolvePhase);
    const parallaxX = isMobile || reducedMotion ? 0 : smoothPtrY * 0.13 * (1 - dissolvePhase);

    cube.root.rotation.y = idleRotY + hollowPhase * 0.14 + parallaxY;
    cube.root.rotation.x = 0.24 + hollowPhase * 0.06 + parallaxX;

    // Subtle breath expansion as the ghostly frosted cube evaporates into mist
    const cubeScale = (isMobile ? 0.78 : 0.98) * (1 + dissolvePhase * 0.18);
    cube.root.scale.setScalar(cubeScale);
    cube.root.visible = dissolvePhase < 0.99;

    // Opacity curve: solid milky (0.92) -> ghostly hollow translucent (0.28) -> evaporated (0.0)
    const hollowOpacity = THREE.MathUtils.lerp(0.92, 0.26, hollowPhase);
    cube.materials.glassMat.opacity = clamp(hollowOpacity * (1 - dissolvePhase), 0, 0.92);
    // Edge glow rises slightly in the hollow misty phase (matching reference #2), then dissolves cleanly
    const rimPeak = THREE.MathUtils.lerp(0.24, 0.42, hollowPhase);
    cube.materials.edgeMat.opacity = clamp(rimPeak * (1 - dissolvePhase), 0, 0.45);
    cube.materials.labelMat.opacity = clamp(0.98 * labelFade, 0, 0.98);

    const lightFade = 1 - dissolvePhase;
    cube.cornerLights.cornerGlowBottom.intensity = 6.2 * lightFade;
    cube.cornerLights.cornerGlowTop.intensity = 4.2 * lightFade;
    glowMat.opacity = clamp(0.92 * (1 - dissolvePhase * 0.7) * (1 - smoothstep(0.80, 0.88, p)), 0, 0.92);
    glowPlane.position.y = -1.28;

    // Hide internal wireframe core so the hollow frosted dissolution matches reference #2 cleanly
    cube.coreGroup.visible = false;
    cube.innerLight.intensity = 3.2 * lightFade;

    // --- Stage 3 (36-86%): 3D Translucent Frosted Glass Icons fly out & gather ---
    glassIcons.update(p, elapsed, reducedMotion);

    // Desktop raycaster hover detection on 3D translucent glass icons
    if (!isMobile && glassIcons.root.visible && p > 0.38 && p < 0.82) {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(glassIcons.root.children, true);
      const hit = hits.find((h) => h.object.userData?.iconId);
      const nextId = hit ? hit.object.userData.iconId : null;
      glassIcons.setHoveredId(nextId);
      canvas.style.cursor = nextId ? 'pointer' : '';

      if (nextId !== lastHoveredId) {
        lastHoveredId = nextId;
        if (onHoverIcon) {
          if (nextId) {
            const entry = glassIcons.items.find((it) => it.spec.id === nextId);
            if (entry) {
              projectedVec.copy(entry.group.position).project(camera);
              const sx = (projectedVec.x * 0.5 + 0.5) * canvas.clientWidth;
              const sy = (-projectedVec.y * 0.5 + 0.5) * canvas.clientHeight;
              onHoverIcon({ spec: entry.spec, x: sx, y: sy });
            }
          } else {
            onHoverIcon(null);
          }
        }
      }
    } else if (lastHoveredId !== null) {
      lastHoveredId = null;
      glassIcons.setHoveredId(null);
      canvas.style.cursor = '';
      if (onHoverIcon) onHoverIcon(null);
    }

    // Subtle camera breathing across stages
    const baseZ = isMobile ? 9.6 : 7.3;
    const camZ = baseZ - hollowPhase * 0.3 + smoothstep(0.80, 0.90, p) * 0.45;
    const camY = THREE.MathUtils.lerp(0.55, 0.25, dissolvePhase);
    camera.position.set(
      isMobile || reducedMotion ? 0 : smoothPtrX * 0.32,
      camY + (isMobile || reducedMotion ? 0 : -smoothPtrY * 0.18),
      camZ
    );
    camera.lookAt(0, 0, 0);

    // --- Stage 4 (80-100%): Crumpled Paper Unfolding ---
    paper.update(p, elapsed);

    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(renderFrame);
  window.addEventListener('resize', resize);
  canvas.addEventListener('click', handleCanvasClick);

  return {
    setProgress,
    setPointer,
    resize,
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('click', handleCanvasClick);
      cube.dispose();
      glassIcons.dispose();
      paper.dispose();
      glowGeo.dispose();
      glowMat.dispose();
      glowTex.dispose();
      envRT.dispose();
      renderer.dispose();
    },
  };
}
