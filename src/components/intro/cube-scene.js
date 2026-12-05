import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createGlassIcons } from './glass-icons';
import { createSurfaceParticleField } from './particle-dissolution';

function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(t) {
  const u = clamp(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/**
 * Creates a softly rounded, organically contoured glass geometry using
 * Three.js RoundedBoxGeometry + subtle deterministic vertex wave deformation.
 */
function createOrganicRoundedGeometry({
  width = 2,
  height = 2,
  depth = 2,
  radius = 0.18,
  segments = 8,
  irregularity = 0.016,
} = {}) {
  const safeRadius = Math.min(radius, width * 0.46, height * 0.46, depth * 0.46);
  const geometry = new RoundedBoxGeometry(width, height, depth, segments, safeRadius);
  const position = geometry.attributes.position;

  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);

    const waveX = Math.sin(y * 1.5 + z * 1.1) * Math.cos(z * 0.8) * irregularity;
    const waveY = Math.sin(x * 1.2 + z * 1.4) * Math.cos(x * 0.7) * irregularity;
    const waveZ = Math.sin(x * 1.1 + y * 1.3) * Math.cos(y * 0.8) * irregularity;

    position.setXYZ(i, x + waveX, y + waveY, z + waveZ);
  }

  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Generates subtle procedural studio softbox environment reflections
 * (cool white + soft ice-blue, zero harsh neon).
 */
function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#060911');

  const panels = [
    { pos: [6, 6, 4], rot: [0, -Math.PI / 4, 0], size: [8, 6], color: '#DCEBFF', intensity: 1.9 },
    { pos: [-7, 2.5, 3], rot: [0, Math.PI / 3, 0], size: [6, 8], color: '#6AA8FF', intensity: 1.8 },
    { pos: [0, 8, -4], rot: [Math.PI / 2.3, 0, 0], size: [10, 5], color: '#B5D7FF', intensity: 1.6 },
    { pos: [4, -4, -6], rot: [0, Math.PI, 0], size: [8, 5], color: '#294B7D', intensity: 1.2 },
    { pos: [-4, 6, -5], rot: [Math.PI / 4, Math.PI / 4, 0], size: [6, 6], color: '#FFFFFF', intensity: 1.4 },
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
 * Generates delicate frosted micro-grain & subtle condensation sheen maps.
 */
function createFrostedSurfaceMaps(size = 512) {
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

  let seed = 88271;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    nData[idx] = clamp(128 + (rand() - 0.5) * 16, 0, 255);
    nData[idx + 1] = clamp(128 + (rand() - 0.5) * 16, 0, 255);
    nData[idx + 2] = 250;
    nData[idx + 3] = 255;

    const rVal = clamp(82 + (rand() - 0.5) * 18, 58, 108); // soft frosted ~0.32 roughness
    rData[idx] = rVal;
    rData[idx + 1] = rVal;
    rData[idx + 2] = rVal;
    rData[idx + 3] = 255;
  }

  // Subtle fine condensation mist beads
  const mistCount = Math.round((size / 512) * 140);
  for (let d = 0; d < mistCount; d++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r = (1.6 + rand() * 3.0) * (size / 512);
    const minX = Math.max(0, Math.floor(cx - r));
    const maxX = Math.min(size - 1, Math.ceil(cx + r));
    const minY = Math.max(0, Math.floor(cy - r));
    const maxY = Math.min(size - 1, Math.ceil(cy + r));
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = (px - cx) / r;
        const dy = (py - cy) / r;
        const distSq = dx * dx + dy * dy;
        if (distSq >= 1) continue;
        const edgeFade = smoothstep(1, 0.65, Math.sqrt(distSq));
        const idx = (py * size + px) * 4;
        nData[idx] = clamp(Math.round(128 + dx * 65 * edgeFade), 0, 255);
        nData[idx + 1] = clamp(Math.round(128 - dy * 65 * edgeFade), 0, 255);
        const wetR = Math.round(THREE.MathUtils.lerp(rData[idx], 18, edgeFade * 0.75));
        rData[idx] = wetR;
        rData[idx + 1] = wetR;
        rData[idx + 2] = wetR;
      }
    }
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

  ctx.shadowColor = 'rgba(143, 197, 255, 0.25)';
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
 * Builds the Organic Rounded Hinged Glass Box:
 * - Closed state showcases a handcrafted organic RoundedBoxGeometry shell (radius 0.18,
 *   segments 10, subtle vertex wave 0.018) that seamlessly crossfades as the 6 matching
 *   organic rounded hinged flaps open upward and outward around their physical hinges.
 */
function createOrganicHingedGlassBox(isMobile) {
  const S = 1.92;
  const T = 0.088;
  const half = S / 2;
  const segs = isMobile ? 6 : 10;

  const root = new THREE.Group();
  const surfaceMaps = createFrostedSurfaceMaps(isMobile ? 256 : 512);
  const frontLabelTex = createFrontFaceLabelTexture();

  // Smoky blue-grey translucent frosted glass material (soft reflections, no harsh neon)
  const closedGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#8298B8'),
    emissive: new THREE.Color('#0E1B30'),
    emissiveIntensity: 0.22,
    metalness: 0.02,
    roughness: 0.34,
    roughnessMap: surfaceMaps?.roughnessMap || null,
    normalMap: surfaceMaps?.normalMap || null,
    normalScale: new THREE.Vector2(0.32, 0.32),
    transmission: isMobile ? 0.42 : 0.65,
    thickness: 0.85,
    ior: 1.38,
    attenuationColor: new THREE.Color('#6FA4E8'),
    attenuationDistance: 2.8,
    transparent: true,
    opacity: 0.94,
    clearcoat: 0.5,
    clearcoatRoughness: 0.25,
    sheen: 0.45,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color('#C8E2FF'),
    envMapIntensity: 1.45,
  });

  // Matching organic frosted glass material for the 6 physical hinged panels
  const flapGlassMat = closedGlassMat.clone();
  flapGlassMat.opacity = 0;
  flapGlassMat.side = THREE.DoubleSide;

  const labelMat = new THREE.MeshBasicMaterial({
    map: frontLabelTex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });

  const geometries = [];

  // 0. Sculptural organic rounded glass cube shell for the closed state (0-18%)
  const closedShellGeo = createOrganicRoundedGeometry({
    width: S,
    height: S,
    depth: S,
    radius: 0.18,
    segments: segs,
    irregularity: 0.018,
  });
  geometries.push(closedShellGeo);
  const closedShellMesh = new THREE.Mesh(closedShellGeo, closedGlassMat);
  root.add(closedShellMesh);

  // Etched front label mounted slightly proud of the gently curved front surface
  const labelGeo = new THREE.PlaneGeometry(S * 0.92, S * 0.92);
  geometries.push(labelGeo);
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.z = half + 0.024;
  root.add(labelMesh);

  // Hinged panels group (shares the exact same organic rounded-glass material & soft edges)
  const hingedGroup = new THREE.Group();
  hingedGroup.visible = false;
  root.add(hingedGroup);

  const panelMeshes = [];

  function makeOrganicFlap(w, h, d) {
    const geo = createOrganicRoundedGeometry({
      width: w,
      height: h,
      depth: d,
      radius: Math.min(0.042, w * 0.44, h * 0.44, d * 0.44),
      segments: isMobile ? 4 : 6,
      irregularity: 0.011,
    });
    geometries.push(geo);
    const mesh = new THREE.Mesh(geo, flapGlassMat);
    panelMeshes.push(mesh);
    return mesh;
  }

  // 1. Fixed bottom panel
  const bottomPanel = makeOrganicFlap(S, T, S);
  bottomPanel.position.set(0, -half, 0);
  hingedGroup.add(bottomPanel);

  // 2. Back flap (hinged along bottom-back edge)
  const backHinge = new THREE.Group();
  backHinge.position.set(0, -half, -half);
  const backPanel = makeOrganicFlap(S, S, T);
  backPanel.position.set(0, half, 0);
  backHinge.add(backPanel);
  hingedGroup.add(backHinge);

  // 3. Top lid (hinged along top edge of back flap — opens upward first!)
  const lidHinge = new THREE.Group();
  lidHinge.position.set(0, S, 0);
  const topPanel = makeOrganicFlap(S, T, S);
  topPanel.position.set(0, 0, half);
  lidHinge.add(topPanel);
  backHinge.add(lidHinge);

  // 4. Front flap (hinged along bottom-front edge)
  const frontHinge = new THREE.Group();
  frontHinge.position.set(0, -half, half);
  const frontPanel = makeOrganicFlap(S, S, T);
  frontPanel.position.set(0, half, 0);
  frontHinge.add(frontPanel);
  hingedGroup.add(frontHinge);

  // 5. Left flap (hinged along bottom-left edge)
  const leftHinge = new THREE.Group();
  leftHinge.position.set(-half, -half, 0);
  const leftPanel = makeOrganicFlap(T, S, S);
  leftPanel.position.set(0, half, 0);
  leftHinge.add(leftPanel);
  hingedGroup.add(leftHinge);

  // 6. Right flap (hinged along bottom-right edge)
  const rightHinge = new THREE.Group();
  rightHinge.position.set(half, -half, 0);
  const rightPanel = makeOrganicFlap(T, S, S);
  rightPanel.position.set(0, half, 0);
  rightHinge.add(rightPanel);
  hingedGroup.add(rightHinge);

  // Subtle blue-white corner accent lights for gentle edge reflections (no excessive bloom)
  const rimLightTop = new THREE.PointLight('#CBE4FF', 2.8, 5.0, 1.6);
  rimLightTop.position.set(half * 1.15, half * 1.25, -half * 0.45);
  root.add(rimLightTop);

  const rimLightBottom = new THREE.PointLight('#64A8FF', 3.4, 4.4, 1.5);
  rimLightBottom.position.set(half * 1.1, -half * 0.9, half * 1.1);
  root.add(rimLightBottom);

  return {
    root,
    closedShellMesh,
    hingedGroup,
    panelMeshes,
    hinges: { lidHinge, backHinge, frontHinge, leftHinge, rightHinge },
    lights: { rimLightTop, rimLightBottom },
    materials: { closedGlassMat, flapGlassMat, labelMat },
    dispose() {
      geometries.forEach((g) => g.dispose());
      closedGlassMat.dispose();
      flapGlassMat.dispose();
      labelMat.dispose();
      if (surfaceMaps) {
        surfaceMaps.normalMap.dispose();
        surfaceMaps.roughnessMap.dispose();
      }
      if (frontLabelTex) frontLabelTex.dispose();
    },
  };
}

/**
 * Mounts and controls the entire Three.js WebGL stage:
 *  - 0–18%: Organic Rounded Frosted Glass Cube (subtle float + mouse parallax)
 *  - 18–38%: Physical Hinged Opening (top lid opens upward first, 4 rounded side flaps unfold)
 *  - 36–74%: 12 Minimal Translucent 3D Glass Icons emerge, orbit & float at varied depths
 *  - 68–98%: Surface-Originating 3D Particle Dissolution (cube + every icon dissolve into
 *            a flowing blue-white particle field that seamlessly unveils the real homepage)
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
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(0, 0.55, isMobile ? 9.6 : 7.4);
  camera.lookAt(0, 0, 0);

  const envRT = createStudioEnvironment(renderer);
  scene.environment = envRT.texture;

  // Balanced, restrained studio lighting
  const hemiLight = new THREE.HemisphereLight('#B8D4F5', '#090F1E', 0.72);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#F0F6FF', 1.55);
  keyLight.position.set(4.5, 6.2, 5.5);
  scene.add(keyLight);

  const rimBlue = new THREE.DirectionalLight('#5BA2FF', 1.45);
  rimBlue.position.set(-5.2, 2.2, -3.5);
  scene.add(rimBlue);

  const fillSoft = new THREE.DirectionalLight('#9AC7FF', 0.65);
  fillSoft.position.set(3.0, -3.5, 4.0);
  scene.add(fillSoft);

  // Soft radial floor mist beneath the cube
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const gctx = glowCanvas.getContext('2d');
  if (gctx) {
    const grad = gctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(92, 156, 255, 0.22)');
    grad.addColorStop(0.5, 'rgba(57, 139, 255, 0.06)');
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
  glowPlane.position.y = -1.45;
  scene.add(glowPlane);

  // Build 3D actors
  const cube = createOrganicHingedGlassBox(isMobile);
  scene.add(cube.root);

  const glassIcons = createGlassIcons(isMobile);
  scene.add(glassIcons.root);

  // Surface-originating particle field sampled from actual cube panels + all 12 3D icons!
  const particles = createSurfaceParticleField(cube.panelMeshes, glassIcons.items, isMobile);
  scene.add(particles.points);

  // Raycaster for desktop hover & click on 3D translucent glass icons
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(99, 99);
  const projectedVec = new THREE.Vector3();
  let lastHoveredId = null;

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
    if (!onSelectIcon || !glassIcons.root.visible || currentProgress > 0.78) return;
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

    // --- Stage 1 (0-18%): Organic Rounded Glass Cube ---
    // --- Stage 2 (18-38%): Physical Hinged Opening ---
    const openStage = smoothstep(0.18, 0.38, p);
    const shellToFlaps = smoothstep(0.16, 0.21, p);
    const surfaceDissolve = smoothstep(0.735, 0.835, p);

    // Top lid opens upward FIRST (18-31%), then 4 rounded side flaps unfold smoothly (23-38%)
    const lidOpen = easeInOutCubic(smoothstep(0.18, 0.31, p));
    const fbOpen = easeInOutCubic(smoothstep(0.23, 0.37, p));
    const lrOpen = easeInOutCubic(smoothstep(0.26, 0.39, p));

    cube.hinges.lidHinge.rotation.x = -lidOpen * 2.1;
    cube.hinges.backHinge.rotation.x = -fbOpen * 1.44;
    cube.hinges.frontHinge.rotation.x = fbOpen * 1.44;
    cube.hinges.leftHinge.rotation.z = lrOpen * 1.44;
    cube.hinges.rightHinge.rotation.z = -lrOpen * 1.44;

    // Seamless crossfade from single organic rounded shell -> 6 matching organic hinged flaps
    cube.closedShellMesh.visible = shellToFlaps < 0.99;
    cube.materials.closedGlassMat.opacity = clamp(0.94 * (1 - shellToFlaps), 0, 0.94);

    const flapAlpha = shellToFlaps * (1 - surfaceDissolve);
    cube.hingedGroup.visible = flapAlpha > 0.005;
    cube.materials.flapGlassMat.opacity = clamp(0.86 * flapAlpha, 0, 0.86);

    // Etched front label fades cleanly as the box begins to open
    cube.materials.labelMat.opacity = clamp(0.96 * (1 - smoothstep(0.13, 0.21, p)), 0, 0.96);

    // Gentle idle float while closed, settling lower as a sculptural glass cradle when open
    const idleWeight = (1 - openStage) * (reducedMotion ? 0 : 1);
    const floatY = Math.sin(elapsed * 1.05) * 0.11 * idleWeight;
    const baseY = THREE.MathUtils.lerp(0.06, -0.62, openStage);
    cube.root.position.set(0, baseY + floatY, 0);

    const idleRotY = (-0.42 + Math.sin(elapsed * 0.34) * 0.12) * idleWeight;
    const openedRotY = -0.34 * openStage;
    const parallaxY = isMobile || reducedMotion ? 0 : smoothPtrX * 0.18 * (1 - surfaceDissolve);
    const parallaxX = isMobile || reducedMotion ? 0 : smoothPtrY * 0.12 * (1 - surfaceDissolve);

    cube.root.rotation.y = idleRotY + openedRotY + parallaxY;
    cube.root.rotation.x = THREE.MathUtils.lerp(0.24, 0.36, openStage) + parallaxX;

    const cubeScale = (isMobile ? 0.74 : 0.95) * (1 + surfaceDissolve * 0.06);
    cube.root.scale.setScalar(cubeScale);
    cube.root.visible = surfaceDissolve < 0.995;

    const lightAlpha = 1 - surfaceDissolve;
    cube.lights.rimLightTop.intensity = 2.8 * lightAlpha;
    cube.lights.rimLightBottom.intensity = 3.4 * lightAlpha;
    glowMat.opacity = clamp(0.85 * lightAlpha, 0, 0.85);
    glowPlane.position.y = baseY - 1.25;

    // --- Stage 3 (36-84%): 12 Minimal Translucent 3D Glass Icons ---
    glassIcons.update(p, elapsed, reducedMotion);

    // Ensure every cube panel & 3D icon matrixWorld is current before sampling particles!
    scene.updateMatrixWorld(true);

    // --- Stage 4 (68-99%): Surface-Originating 3D Particle Dissolution ---
    particles.update(p, elapsed, reducedMotion);

    // Desktop raycaster hover detection on 3D icons
    if (!isMobile && glassIcons.root.visible && p > 0.38 && p < 0.74) {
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

    // Subtle camera depth choreography
    const baseZ = isMobile ? 9.6 : 7.4;
    const camZ = baseZ - openStage * 0.38 + smoothstep(0.76, 0.94, p) * 0.7;
    const camY = THREE.MathUtils.lerp(0.55, 0.88, openStage) - smoothstep(0.76, 0.94, p) * 0.45;
    camera.position.set(
      isMobile || reducedMotion ? 0 : smoothPtrX * 0.28,
      camY + (isMobile || reducedMotion ? 0 : -smoothPtrY * 0.16),
      camZ
    );
    camera.lookAt(0, THREE.MathUtils.lerp(0, -0.1, openStage) * (1 - surfaceDissolve), 0);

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
      particles.dispose();
      glowGeo.dispose();
      glowMat.dispose();
      glowTex.dispose();
      envRT.dispose();
      renderer.dispose();
    },
  };
}
