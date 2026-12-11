import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

/**
 * Generates an ultra-fine sandblasted frost micro-roughness/normal texture
 * so light scatters softly across the glass without looking noisy or plastic.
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

    // Subtle organic frost variation around 0.85..1.0 (scaled by material.roughness)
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
 * High-contrast cinematic studio environment map (mostly pitch-dark obsidian walls
 * with razor-clean cool-white and muted ice-blue rim softbox strips).
 * High contrast in the env map is what gives glass real reflections & shadowed depth!
 */
function createCinematicGlassEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#020408');

  // Narrow studio softbox strips for crisp sculptural edge reflections
  const strips = [
    // Primary upper-right grazing cool-white key strip
    { pos: [7, 7, 3.5], rot: [0.3, -Math.PI / 3, 0], size: [2.4, 11], color: '#EEF5FF', intensity: 4.8 },
    // Delicate upper-left blue-grey rim strip
    { pos: [-8, 4.5, -2.5], rot: [0.2, Math.PI / 2.6, 0], size: [1.8, 10], color: '#78A6E8', intensity: 3.4 },
    // Thin overhead skylight bar (catches the curved top bevel)
    { pos: [0.5, 10, -2], rot: [Math.PI / 2, 0, 0.25], size: [9, 1.4], color: '#D8E7FA', intensity: 3.2 },
    // Soft lower-right bounce strip (creates subtle smoky glass depth along bottom curve)
    { pos: [5, -6, 4], rot: [-0.6, -Math.PI / 4, 0], size: [5, 1.6], color: '#5A84BF', intensity: 2.2 },
    // Back-center dim slate reflection panel (for realistic internal refraction)
    { pos: [0, 0, -10], rot: [0, 0, 0], size: [10, 8], color: '#1B283D', intensity: 1.4 },
  ];

  const geos = [];
  const mats = [];
  for (const s of strips) {
    const g = new THREE.PlaneGeometry(s.size[0], s.size[1]);
    const m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(s.color).multiplyScalar(s.intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...s.pos);
    mesh.rotation.set(...s.rot);
    envScene.add(mesh);
    geos.push(g);
    mats.push(m);
  }

  const rt = pmrem.fromScene(envScene, 0.035);
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  pmrem.dispose();
  return rt;
}

/**
 * In-scene dark navy-black studio backdrop with subtle soft radial mist behind the cube.
 * Having a real mesh behind the cube inside the WebGL scene is ESSENTIAL so Three.js
 * `MeshPhysicalMaterial.transmission` actually refracts depth and light through the glass!
 */
function createRefractiveBackdrop() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#070A11';
    ctx.fillRect(0, 0, 512, 512);

    // Luminous studio backlight pool right behind the glass so transmission visibly glows through!
    const g1 = ctx.createRadialGradient(272, 232, 10, 265, 245, 195);
    g1.addColorStop(0, 'rgba(182, 212, 250, 0.72)');
    g1.addColorStop(0.28, 'rgba(116, 152, 204, 0.42)');
    g1.addColorStop(0.62, 'rgba(42, 62, 96, 0.14)');
    g1.addColorStop(1, 'rgba(7, 10, 17, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle secondary lower-left slate bounce
    const g2 = ctx.createRadialGradient(188, 316, 8, 198, 305, 150);
    g2.addColorStop(0, 'rgba(130, 165, 214, 0.32)');
    g2.addColorStop(1, 'rgba(7, 10, 17, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(24, 15);
  const mat = new THREE.MeshBasicMaterial({ map: tex, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0, -4.4);
  return {
    mesh,
    dispose() {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

/**
 * Handcrafted organic rounded glass cube with gentle asymmetry,
 * slightly irregular curved edges, and subtle blown-glass surface undulations.
 * Recognisably cubic, never a blob or rigid geometric box.
 */
function createHandcraftedOrganicCube({
  size = 2.08,
  radius = 0.24,
  segments = 14,
  irregularity = 0.032,
  asymmetry = 0.045,
} = {}) {
  const geo = new RoundedBoxGeometry(size, size, size, segments, radius);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Multi-frequency deterministic organic surface wave (hand-blown glass feel)
    const waveX =
      Math.sin(y * 1.45 + z * 1.15) * Math.cos(z * 0.85) * irregularity +
      Math.sin(y * 2.7 - z * 2.1) * (irregularity * 0.28);
    const waveY =
      Math.sin(x * 1.25 + z * 1.4) * Math.cos(x * 0.75) * irregularity +
      Math.cos(x * 2.4 + z * 1.9) * (irregularity * 0.28);
    const waveZ =
      Math.sin(x * 1.15 + y * 1.35) * Math.cos(y * 0.8) * irregularity +
      Math.sin(x * 2.2 - y * 2.5) * (irregularity * 0.28);

    // Gentle sculptural asymmetry: slightly lofted upper-right shoulder, softly tapered lower-left
    const asymY = (x * 0.35 - z * 0.2) * asymmetry * (y > 0 ? 1.15 : 0.65);
    const asymX = (y * 0.22 + z * 0.15) * asymmetry * 0.8;
    const asymZ = (y * 0.18 - x * 0.18) * asymmetry * 0.75;

    // Subtle organic inward dimple near face centers so reflections bend delicately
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
 * Three curated visual variations of smoky blue-grey translucent frosted glass.
 */
export const CUBE_VARIATIONS = {
  A: {
    id: 'A',
    name: 'Smoked Quartz Frost',
    subtitle: 'Balanced smoky blue-grey frosted glass · visible translucent depth & cool grazing rims',
    geometry: { size: 2.06, radius: 0.24, segments: 14, irregularity: 0.032, asymmetry: 0.048 },
    front: {
      color: '#AEB8C4',
      roughness: 0.34,
      opacity: 0.34,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.55,
      normalScale: 0.24,
    },
    back: {
      color: '#6C798C',
      roughness: 0.55,
      opacity: 0.22,
    },
    fresnelColor: '#CBE0FA',
    fresnelStrength: 0.62,
    fresnelPower: 2.35,
    backFresnelStrength: 0.24,
    rimColor: '#A8CCF5',
    rimIntensity: 2.1,
    keyIntensity: 2.3,
  },
  B: {
    id: 'B',
    name: 'Whisper Ice Crystal',
    subtitle: 'Ultra-translucent weightless glass · crisp specular reflections & airy crystal clarity',
    geometry: { size: 2.06, radius: 0.27, segments: 14, irregularity: 0.026, asymmetry: 0.038 },
    front: {
      color: '#C6D0DC',
      roughness: 0.14,
      opacity: 0.22,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.9,
      normalScale: 0.12,
    },
    back: {
      color: '#7E8FA6',
      roughness: 0.32,
      opacity: 0.16,
    },
    fresnelColor: '#E0EEFF',
    fresnelStrength: 0.72,
    fresnelPower: 2.05,
    backFresnelStrength: 0.32,
    rimColor: '#C4DFFF',
    rimIntensity: 2.4,
    keyIntensity: 2.6,
  },
  C: {
    id: 'C',
    name: 'Velvet Mist Slate',
    subtitle: 'Hand-blown organic asymmetry · deeper matte smoky frost with quiet chiaroscuro depth',
    geometry: { size: 2.06, radius: 0.22, segments: 14, irregularity: 0.046, asymmetry: 0.072 },
    front: {
      color: '#9BA5B2',
      roughness: 0.48,
      opacity: 0.44,
      clearcoat: 0.35,
      clearcoatRoughness: 0.36,
      envMapIntensity: 1.35,
      normalScale: 0.34,
    },
    back: {
      color: '#546072',
      roughness: 0.65,
      opacity: 0.26,
    },
    fresnelColor: '#B4CCE8',
    fresnelStrength: 0.48,
    fresnelPower: 2.75,
    backFresnelStrength: 0.18,
    rimColor: '#90B5DF',
    rimIntensity: 1.9,
    keyIntensity: 2.0,
  },
};

export function mountCubeLookdev(canvas, initialVariation = 'A') {
  const isMobile = window.matchMedia('(max-width: 767px)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor('#080B12', 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#080B12');

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  camera.position.set(0, 0.45, isMobile ? 9.2 : 7.0);
  camera.lookAt(0, 0, 0);

  const envRT = createCinematicGlassEnv(renderer);
  scene.environment = envRT.texture;

  // Real refractive backdrop behind the cube inside the WebGL scene
  const backdrop = createRefractiveBackdrop();
  scene.add(backdrop.mesh);

  // Cinematic high-contrast chiaroscuro lighting (NO flat ambient wash!)
  const keyLight = new THREE.DirectionalLight('#EEF5FF', 2.4);
  keyLight.position.set(4.8, 6.5, 4.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#9AC3F5', 2.2);
  rimLight.position.set(-5.8, 2.0, -4.5);
  scene.add(rimLight);

  const underAccent = new THREE.PointLight('#6B9AE0', 1.4, 7.5, 2.0);
  underAccent.position.set(1.6, -2.2, 1.8);
  scene.add(underAccent);

  // Subtle soft contact mist directly beneath the floating glass sculpture
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 128;
  floorCanvas.height = 128;
  const fctx = floorCanvas.getContext('2d');
  if (fctx) {
    const fg = fctx.createRadialGradient(64, 64, 2, 64, 64, 60);
    fg.addColorStop(0, 'rgba(120, 160, 215, 0.18)');
    fg.addColorStop(0.5, 'rgba(70, 102, 150, 0.05)');
    fg.addColorStop(1, 'rgba(8, 11, 18, 0)');
    fctx.fillStyle = fg;
    fctx.fillRect(0, 0, 128, 128);
  }
  const floorTex = new THREE.CanvasTexture(floorCanvas);
  const floorGeo = new THREE.PlaneGeometry(5.2, 5.2);
  const floorMat = new THREE.MeshBasicMaterial({
    map: floorTex,
    transparent: true,
    depthWrite: false,
  });
  const floorPlane = new THREE.Mesh(floorGeo, floorMat);
  floorPlane.rotation.x = -Math.PI / 2;
  floorPlane.position.y = -1.62;
  scene.add(floorPlane);

  const frostMaps = createMicroFrostMaps(isMobile ? 256 : 512);

  // Two-pass optical translucent frosted glass:
  // Pass 1 (BackSide): Renders rear inner glass walls so the eye perceives true 3D glass depth.
  const backGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#6C798C'),
    roughness: 0.55,
    metalness: 0.0,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    envMapIntensity: 0.9,
    side: THREE.BackSide,
  });

  // Pass 1b (BackSide Fresnel): Faint glowing rear curved edges visible through the smoky front
  const backFresnelMat = new THREE.ShaderMaterial({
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
        float rim = pow(1.0 - ndotv, uPower);
        gl_FragColor = vec4(uColor, rim * uStrength);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  });

  // Pass 2 (FrontSide): Translucent smoky frosted outer glass with micro-grain & studio reflections
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#AEB8C4'),
    roughnessMap: frostMaps?.roughnessMap || null,
    normalMap: frostMaps?.normalMap || null,
    normalScale: new THREE.Vector2(0.24, 0.24),
    metalness: 0.02,
    ior: 1.45,
    specularIntensity: 1.0,
    specularColor: new THREE.Color('#E8F2FF'),
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  // Pass 2b (FrontSide Fresnel): Delicate directional blue-white edge scattering (no neon!)
  const fresnelMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#CBE0FA') },
      uStrength: { value: 0.62 },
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

  const cubeGroup = new THREE.Group();
  let backMesh = null;
  let backFresnelMesh = null;
  let outerMesh = null;
  let fresnelMesh = null;
  let currentGeo = null;
  scene.add(cubeGroup);

  function applyVariation(key) {
    const preset = CUBE_VARIATIONS[key] || CUBE_VARIATIONS.A;

    if (backMesh) cubeGroup.remove(backMesh);
    if (backFresnelMesh) cubeGroup.remove(backFresnelMesh);
    if (outerMesh) cubeGroup.remove(outerMesh);
    if (fresnelMesh) cubeGroup.remove(fresnelMesh);
    if (currentGeo) currentGeo.dispose();

    currentGeo = createHandcraftedOrganicCube(preset.geometry);

    const f = preset.front;
    glassMat.color.set(f.color);
    glassMat.roughness = f.roughness;
    glassMat.opacity = f.opacity;
    glassMat.clearcoat = f.clearcoat;
    glassMat.clearcoatRoughness = f.clearcoatRoughness;
    glassMat.envMapIntensity = f.envMapIntensity;
    glassMat.normalScale.set(f.normalScale, f.normalScale);
    glassMat.needsUpdate = true;

    backGlassMat.color.set(preset.back.color);
    backGlassMat.roughness = preset.back.roughness;
    backGlassMat.opacity = preset.back.opacity;

    fresnelMat.uniforms.uColor.value.set(preset.fresnelColor);
    fresnelMat.uniforms.uStrength.value = preset.fresnelStrength;
    fresnelMat.uniforms.uPower.value = preset.fresnelPower;
    backFresnelMat.uniforms.uStrength.value = preset.backFresnelStrength;

    keyLight.intensity = preset.keyIntensity;
    rimLight.color.set(preset.rimColor);
    rimLight.intensity = preset.rimIntensity;

    backMesh = new THREE.Mesh(currentGeo, backGlassMat);
    backMesh.renderOrder = 1;
    cubeGroup.add(backMesh);

    backFresnelMesh = new THREE.Mesh(currentGeo, backFresnelMat);
    backFresnelMesh.renderOrder = 2;
    cubeGroup.add(backFresnelMesh);

    outerMesh = new THREE.Mesh(currentGeo, glassMat);
    outerMesh.renderOrder = 3;
    cubeGroup.add(outerMesh);

    fresnelMesh = new THREE.Mesh(currentGeo, fresnelMat);
    fresnelMesh.scale.setScalar(1.0015);
    fresnelMesh.renderOrder = 4;
    cubeGroup.add(fresnelMesh);
  }

  applyVariation(initialVariation);

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }
  resize();

  let ptrX = 0;
  let ptrY = 0;
  let smoothX = 0;
  let smoothY = 0;
  let dragRotY = 0;
  let dragRotX = 0;
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;
  let rafId = 0;
  let disposed = false;
  const clock = new THREE.Clock();

  const onPointerMove = (e) => {
    ptrX = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    ptrY = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    if (isDragging) {
      dragRotY += (e.clientX - lastX) * 0.008;
      dragRotX = clamp(dragRotX + (e.clientY - lastY) * 0.006, -0.7, 0.7);
      lastX = e.clientX;
      lastY = e.clientY;
    }
  };
  const onPointerDown = (e) => {
    isDragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onPointerUp = () => {
    isDragging = false;
  };

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  function renderFrame() {
    if (disposed) return;
    rafId = requestAnimationFrame(renderFrame);

    const t = clock.getElapsedTime();
    smoothX += (ptrX - smoothX) * 0.06;
    smoothY += (ptrY - smoothY) * 0.06;

    const idleFloat = reducedMotion ? 0 : Math.sin(t * 0.9) * 0.08;
    const idleSpin = reducedMotion ? 0 : Math.sin(t * 0.32) * 0.14;

    cubeGroup.position.y = 0.08 + idleFloat;
    cubeGroup.rotation.y = -0.52 + idleSpin + dragRotY + (isMobile || reducedMotion ? 0 : smoothX * 0.22);
    cubeGroup.rotation.x = 0.24 + dragRotX + (isMobile || reducedMotion ? 0 : smoothY * 0.14);

    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(renderFrame);

  return {
    applyVariation,
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      if (currentGeo) currentGeo.dispose();
      backGlassMat.dispose();
      backFresnelMat.dispose();
      glassMat.dispose();
      fresnelMat.dispose();
      if (frostMaps) {
        frostMaps.normalMap.dispose();
        frostMaps.roughnessMap.dispose();
      }
      floorGeo.dispose();
      floorMat.dispose();
      floorTex.dispose();
      backdrop.dispose();
      envRT.dispose();
      renderer.dispose();
    },
  };
}
