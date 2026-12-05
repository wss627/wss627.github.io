import * as THREE from 'three';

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
 * Builds the translucent frosted-glass hinged cube and its internal luminous core.
 * Bottom panel is fixed; all 4 side flaps and top lid rotate around their physical hinge edges.
 */
function createFrostedCube(isMobile) {
  const S = 1.72;
  const T = 0.046;
  const half = S / 2;

  const root = new THREE.Group();

  // Primary smoky blue-grey translucent frosted glass material
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#4B5A70'),
    emissive: new THREE.Color('#0C1524'),
    emissiveIntensity: 0.22,
    transmission: isMobile ? 0.32 : 0.44,
    opacity: 0.62,
    transparent: true,
    depthWrite: false,
    roughness: 0.38,
    metalness: 0.03,
    ior: 1.4,
    thickness: 0.55,
    attenuationColor: new THREE.Color('#5A7399'),
    attenuationDistance: 3.4,
    clearcoat: isMobile ? 0.16 : 0.28,
    clearcoatRoughness: 0.32,
    envMapIntensity: 1.25,
    side: THREE.DoubleSide,
  });

  // Delicate electric-blue edge highlight material
  const edgeMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#8FC5FF'),
    transparent: true,
    opacity: 0.52,
  });

  const panelGeometries = [];
  const edgeGeometries = [];

  function makePanel(w, h, d) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, glassMat);
    const edges = new THREE.EdgesGeometry(geo);
    const line = new THREE.LineSegments(edges, edgeMat);
    mesh.add(line);
    panelGeometries.push(geo);
    edgeGeometries.push(edges);
    return mesh;
  }

  // 1. Fixed bottom face
  const bottomPanel = makePanel(S, T, S);
  bottomPanel.position.set(0, -half, 0);
  root.add(bottomPanel);

  // 2. Back flap (hinged along bottom-back edge: y = -half, z = -half)
  const backHinge = new THREE.Group();
  backHinge.position.set(0, -half, -half);
  const backPanel = makePanel(S, S, T);
  backPanel.position.set(0, half, 0);
  backHinge.add(backPanel);
  root.add(backHinge);

  // 3. Top lid (hinged along TOP edge of the back flap: y = S inside backHinge!)
  const lidHinge = new THREE.Group();
  lidHinge.position.set(0, S, 0);
  const topPanel = makePanel(S, T, S);
  topPanel.position.set(0, 0, half);
  lidHinge.add(topPanel);
  backHinge.add(lidHinge);

  // 4. Front flap (hinged along bottom-front edge: y = -half, z = +half)
  const frontHinge = new THREE.Group();
  frontHinge.position.set(0, -half, half);
  const frontPanel = makePanel(S, S, T);
  frontPanel.position.set(0, half, 0);
  frontHinge.add(frontPanel);
  root.add(frontHinge);

  // 5. Left flap (hinged along bottom-left edge: x = -half, y = -half)
  const leftHinge = new THREE.Group();
  leftHinge.position.set(-half, -half, 0);
  const leftPanel = makePanel(T, S, S);
  leftPanel.position.set(0, half, 0);
  leftHinge.add(leftPanel);
  root.add(leftHinge);

  // 6. Right flap (hinged along bottom-right edge: x = +half, y = -half)
  const rightHinge = new THREE.Group();
  rightHinge.position.set(half, -half, 0);
  const rightPanel = makePanel(T, S, S);
  rightPanel.position.set(0, half, 0);
  rightHinge.add(rightPanel);
  root.add(rightHinge);

  // Internal faintly-visible creative core (visible through frosted walls while closed)
  const coreGroup = new THREE.Group();
  const coreWireMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#CFE5FF'),
    transparent: true,
    opacity: 0.65,
  });
  const coreAccentMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#398BFF'),
    transparent: true,
    opacity: 0.42,
  });

  // Inner subtle lens ring
  const torusGeo = new THREE.TorusGeometry(0.42, 0.022, 14, 40);
  const torusMesh = new THREE.Mesh(torusGeo, coreAccentMat);
  torusMesh.rotation.x = Math.PI / 5;
  coreGroup.add(torusMesh);

  // Inner wireframe octahedron (creative spark)
  const octGeo = new THREE.OctahedronGeometry(0.32, 0);
  const octEdges = new THREE.EdgesGeometry(octGeo);
  const octLine = new THREE.LineSegments(octEdges, coreWireMat);
  coreGroup.add(octLine);

  // Inner glowing point light so the closed frosted cube glows gently from within
  const innerLight = new THREE.PointLight('#398BFF', 2.8, 5.2, 1.7);
  innerLight.position.set(0, 0.05, 0);
  coreGroup.add(innerLight);

  root.add(coreGroup);

  return {
    root,
    hinges: { lidHinge, backHinge, frontHinge, leftHinge, rightHinge },
    coreGroup,
    innerLight,
    materials: { glassMat, edgeMat, coreWireMat, coreAccentMat },
    dispose() {
      panelGeometries.forEach((g) => g.dispose());
      edgeGeometries.forEach((g) => g.dispose());
      torusGeo.dispose();
      octGeo.dispose();
      octEdges.dispose();
      glassMat.dispose();
      edgeMat.dispose();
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
export function mountIntroScene(canvas, { isMobile = false, reducedMotion = false } = {}) {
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

  const paper = createCrumpledPaper(isMobile);
  scene.add(paper.mesh);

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

    // --- Stage 1 & 2: Cube position, float, rotation, hinged opening ---
    const openStage = smoothstep(0.20, 0.40, p);
    const cubeRecede = smoothstep(0.79, 0.88, p);

    // Top lid opens FIRST (20-33%)
    const lidOpen = easeInOutCubic(smoothstep(0.20, 0.33, p));
    // Front & back flaps lead slightly (25-39%), left & right follow smoothly (28-41%)
    const fbOpen = easeInOutCubic(smoothstep(0.25, 0.39, p));
    const lrOpen = easeInOutCubic(smoothstep(0.28, 0.41, p));

    cube.hinges.lidHinge.rotation.x = -lidOpen * 2.15; // swings back cleanly from back-top hinge
    cube.hinges.backHinge.rotation.x = -fbOpen * 1.46;
    cube.hinges.frontHinge.rotation.x = fbOpen * 1.46;
    cube.hinges.leftHinge.rotation.z = lrOpen * 1.46;
    cube.hinges.rightHinge.rotation.z = -lrOpen * 1.46;

    // Idle float & slow rotation during Stage 1, settling smoothly as box opens
    const idleWeight = (1 - openStage) * (reducedMotion ? 0 : 1);
    const floatY = Math.sin(elapsed * 1.15) * 0.14 * idleWeight;
    const baseY = THREE.MathUtils.lerp(0.05, -0.58, openStage) - cubeRecede * 0.9;
    cube.root.position.set(0, baseY + floatY, -cubeRecede * 1.6);

    const idleRotY = (0.58 + Math.sin(elapsed * 0.42) * 0.22) * idleWeight;
    const openedRotY = 0.42 * openStage;
    const parallaxY = isMobile || reducedMotion ? 0 : smoothPtrX * 0.22 * (1 - cubeRecede);
    const parallaxX = isMobile || reducedMotion ? 0 : smoothPtrY * 0.14 * (1 - cubeRecede);

    cube.root.rotation.y = idleRotY + openedRotY + parallaxY;
    cube.root.rotation.x = THREE.MathUtils.lerp(0.28, 0.38, openStage) + parallaxX;

    // Scale & fade cube smoothly as paper takes over (80-88%)
    const cubeScale = (isMobile ? 0.78 : 0.96) * (1 - cubeRecede * 0.25);
    cube.root.scale.setScalar(cubeScale);
    cube.root.visible = cubeRecede < 0.99;
    cube.materials.glassMat.opacity = clamp(0.62 * (1 - cubeRecede), 0, 0.62);
    cube.materials.edgeMat.opacity = clamp(0.52 * (1 - cubeRecede), 0, 0.52);
    glowMat.opacity = clamp(0.85 * (1 - cubeRecede), 0, 0.85);
    glowPlane.position.y = baseY - 1.25;

    // Internal core spins softly inside closed cube and dissolves as SVG line art emerges (38-50%)
    const coreFade = 1 - smoothstep(0.36, 0.50, p);
    cube.coreGroup.visible = coreFade > 0.01 && cube.root.visible;
    cube.coreGroup.rotation.y = elapsed * 0.55;
    cube.coreGroup.rotation.x = Math.sin(elapsed * 0.4) * 0.35;
    cube.materials.coreWireMat.opacity = 0.65 * coreFade;
    cube.materials.coreAccentMat.opacity = 0.42 * coreFade;
    cube.innerLight.intensity = 2.8 * (0.4 + 0.6 * coreFade) * (1 - cubeRecede);

    // Subtle camera push-in during opening, pull-back for paper unfold
    const baseZ = isMobile ? 9.6 : 7.3;
    const camZ = baseZ - openStage * 0.45 + smoothstep(0.80, 0.90, p) * 0.55;
    const camY = THREE.MathUtils.lerp(0.55, 1.05, openStage) - smoothstep(0.80, 0.92, p) * 0.85;
    camera.position.set(
      isMobile || reducedMotion ? 0 : smoothPtrX * 0.32,
      camY + (isMobile || reducedMotion ? 0 : -smoothPtrY * 0.18),
      camZ
    );
    camera.lookAt(0, THREE.MathUtils.lerp(0, -0.15, openStage) * (1 - cubeRecede), 0);

    // --- Stage 4: Crumpled Paper Unfolding ---
    paper.update(p, elapsed);

    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(renderFrame);
  window.addEventListener('resize', resize);

  return {
    setProgress,
    setPointer,
    resize,
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      cube.dispose();
      paper.dispose();
      glowGeo.dispose();
      glowMat.dispose();
      glowTex.dispose();
      envRT.dispose();
      renderer.dispose();
    },
  };
}
