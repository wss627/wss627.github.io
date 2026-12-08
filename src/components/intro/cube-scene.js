import * as THREE from 'three';
import { createBloomingGlassSculpture } from './blooming-cube';
import { createGlassIcons } from './glass-icons';
import { createSurfaceParticleField } from './particle-dissolution';

function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * High-contrast cinematic studio environment map (Variation A: Smoked Quartz Frost).
 * Pitch-dark studio walls with narrow cool-white & muted blue-grey softbox strips.
 */
function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#020408');

  const panels = [
    { pos: [7, 7, 3.5], rot: [0.3, -Math.PI / 3, 0], size: [2.4, 11], color: '#EEF5FF', intensity: 4.8 },
    { pos: [-8, 4.5, -2.5], rot: [0.2, Math.PI / 2.6, 0], size: [1.8, 10], color: '#78A6E8', intensity: 3.4 },
    { pos: [0.5, 10, -2], rot: [Math.PI / 2, 0, 0.25], size: [9, 1.4], color: '#D8E7FA', intensity: 3.2 },
    { pos: [5, -6, 4], rot: [-0.6, -Math.PI / 4, 0], size: [5, 1.6], color: '#5A84BF', intensity: 2.2 },
    { pos: [0, 0, -10], rot: [0, 0, 0], size: [10, 8], color: '#1B283D', intensity: 1.4 },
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

  const rt = pmrem.fromScene(envScene, 0.035);
  createdGeos.forEach((g) => g.dispose());
  createdMats.forEach((m) => m.dispose());
  pmrem.dispose();
  return rt;
}

/**
 * Mounts and controls the entire Three.js WebGL stage:
 *  - 0–14%: Handcrafted Organic Rounded Glass Cube
 *  - 14–44%: Continuous Fluid Sculptural Bloom (all curved frosted-glass petals flex,
 *            cup, and unfurl together in one graceful lotus-like movement)
 *  - 36–74%: 12 Minimal Translucent 3D Glass Icons emerge & float at varied depths
 *  - 68–98%: Surface-Originating 3D Particle Dissolution into the real homepage
 */
export function mountIntroScene(
  canvas,
  { isMobile = false, reducedMotion = false, onHoverIcon = null, onVisualProgress = null, onFirstFrame = null } = {}
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(0, 0.55, isMobile ? 9.6 : 7.4);
  camera.lookAt(0, 0, 0);

  const envRT = createStudioEnvironment(renderer);
  scene.environment = envRT.texture;

  // High-contrast chiaroscuro lighting matching approved Variation A (no flat ambient wash!)
  const keyLight = new THREE.DirectionalLight('#EEF5FF', 2.3);
  keyLight.position.set(4.8, 6.5, 4.2);
  scene.add(keyLight);

  const rimBlue = new THREE.DirectionalLight('#A8CCF5', 2.1);
  rimBlue.position.set(-5.8, 2.0, -4.5);
  scene.add(rimBlue);

  const fillSoft = new THREE.PointLight('#6B9AE0', 1.4, 7.5, 2.0);
  fillSoft.position.set(1.6, -2.2, 1.8);
  scene.add(fillSoft);

  // Soft radial floor mist beneath the sculpture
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
  const sculpture = createBloomingGlassSculpture(isMobile);
  scene.add(sculpture.root);

  const glassIcons = createGlassIcons(isMobile);
  scene.add(glassIcons.root);

  // Surface-originating particle field sampled from actual curved petals + all 12 3D icons
  const particles = createSurfaceParticleField(sculpture.panelMeshes, glassIcons.items, isMobile);
  scene.add(particles.points);

  // Raycaster for desktop hover & click on 3D translucent glass icons
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(99, 99);
  const projectedVec = new THREE.Vector3();
  let lastHoveredId = null;

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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
  let dragRotY = 0;
  let isDragging = false;
  let lastDragX = 0;
  let rafId = 0;
  let disposed = false;
  let lastReportedP = -1;
  const clock = new THREE.Clock();
  let elapsed = 0;

  const onPointerDown = (e) => {
    if (currentProgress > 0.25) return;
    isDragging = true;
    lastDragX = e.clientX;
  };
  const onPointerMoveDrag = (e) => {
    if (!isDragging) return;
    dragRotY = clamp(dragRotY + (e.clientX - lastDragX) * 0.007, -0.52, 0.52);
    lastDragX = e.clientX;
  };
  const onPointerUp = () => {
    isDragging = false;
  };

  function setProgress(p, immediate = false) {
    targetProgress = clamp(p, 0, 1);
    if (immediate) {
      currentProgress = targetProgress;
      if (onVisualProgress) onVisualProgress(currentProgress);
    }
  }

  function setPointer(nx, ny) {
    pointerX = clamp(nx, -1, 1);
    pointerY = clamp(ny, -1, 1);
    pointerNdc.set(nx, -ny);
  }

  function renderFrame() {
    if (disposed) return;
    rafId = requestAnimationFrame(renderFrame);

    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    // Velocity-capped velvet inertia (Solution A):
    // Tracks normal scrolling smoothly while preventing violent fast-flings from skipping scenes.
    if (reducedMotion) {
      currentProgress = targetProgress;
    } else {
      const diff = targetProgress - currentProgress;
      // Cinematic pacing caps (only when moving forward). Before: only the icon stage was slowed,
      // so after it the visual sped back up to full speed right through the explosion -> page.
      // Now the slow pace holds from the icons all the way to the homepage, and the explosion /
      // stardust / reveal stretch is the slowest, so a fast flick never rushes into the page.
      //   ~0-26%   cube            : base speed
      //   ~30-62%  icons           : >= ~2.1s
      //   ~62-99%  explosion->page : >= ~3s
      const slowBlend = diff > 0 ? smoothstep(0.26, 0.32, currentProgress) : 0;
      const lateBlend = smoothstep(0.6, 0.68, currentProgress);
      const baseMax = isMobile ? 0.42 : 0.28;
      const iconMax = isMobile ? 0.2 : 0.15;
      const lateMax = isMobile ? 0.16 : 0.12;
      const slowMax = THREE.MathUtils.lerp(iconMax, lateMax, lateBlend);
      const maxStep = THREE.MathUtils.lerp(baseMax, slowMax, slowBlend) * dt;
      const baseSpring = isMobile ? 9.5 : 6.5;
      const slowSpring = isMobile ? 4.8 : 4.2;
      const smoothStep = diff * Math.min(1, dt * THREE.MathUtils.lerp(baseSpring, slowSpring, slowBlend));
      const clampedStep = clamp(smoothStep, -maxStep * 1.4, maxStep);
      currentProgress = clamp(currentProgress + clampedStep, 0, 1);
      if (Math.abs(targetProgress - currentProgress) < 0.0003) {
        currentProgress = targetProgress;
      }
    }

    if (onVisualProgress && Math.abs(currentProgress - lastReportedP) > 0.0008) {
      lastReportedP = currentProgress;
      onVisualProgress(currentProgress);
    }

    smoothPtrX += (pointerX - smoothPtrX) * 0.12;
    smoothPtrY += (pointerY - smoothPtrY) * 0.12;

    const p = currentProgress;

    // --- Stage 1 & 2: Smoked Quartz Cube & Direct Dissolution ---
    const { bloom, surfaceDissolve, baseY } = sculpture.update(p, elapsed, reducedMotion);

    // Keep rotation centered on the 3/4 two-face showcase (-0.72 rad) and strictly bounded
    // to [-1.32, -0.18] so the front "LUCY WANG" face and right silhouette face always stay in view!
    const idleWeight = (1 - bloom) * (reducedMotion ? 0 : 1);
    const idleRotY = -0.72 + Math.sin(elapsed * 0.48) * 0.08 * idleWeight;
    const floatTiltX = Math.cos(elapsed * 1.25) * 0.045 * idleWeight;
    const parallaxY = isMobile || reducedMotion ? 0 : -smoothPtrX * 0.52 * (1 - surfaceDissolve);
    const parallaxX = isMobile || reducedMotion ? 0 : smoothPtrY * 0.24 * (1 - surfaceDissolve);

    const targetRotY = idleRotY + dragRotY * (1 - surfaceDissolve) + parallaxY;
    sculpture.root.rotation.y = clamp(targetRotY, -1.32, -0.18);
    sculpture.root.rotation.x = THREE.MathUtils.lerp(0.24, 0.32, bloom) + floatTiltX + parallaxX;

    if (!isMobile && !reducedMotion) {
      sculpture.root.position.x = smoothPtrX * 0.22 * (1 - surfaceDissolve);
      sculpture.root.position.y += -smoothPtrY * 0.14 * (1 - surfaceDissolve);
    }

    // Cube +10% larger (0.48 -> 0.53 desktop, 0.38 -> 0.42 mobile)
    const scale = (isMobile ? 0.42 : 0.53) * (1 + surfaceDissolve * 0.06);
    sculpture.root.scale.setScalar(scale);

    glowMat.opacity = clamp(0.72 * (1 - surfaceDissolve), 0, 0.72);
    glowPlane.position.y = baseY - 0.82;
    glowPlane.scale.setScalar(0.6);

    // --- Stage 3 (36-84%): 12 Minimal Translucent 3D Glass Icons ---
    glassIcons.update(p, elapsed, reducedMotion);

    // Ensure live matrixWorld is current before sampling surface particles
    scene.updateMatrixWorld(true);

    // --- Stage 4 (68-99%): Surface-Originating 3D Particle Dissolution ---
    particles.update(p, elapsed, reducedMotion);

    // Desktop raycaster hover detection on 3D icons (visual hover & label only, no page click-through)
    if (!isMobile && glassIcons.root.visible && p > 0.32 && p < 0.66) {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(glassIcons.root.children, true);
      const hit = hits.find((h) => h.object.userData?.iconId);
      const nextId = hit ? hit.object.userData.iconId : null;
      glassIcons.setHoveredId(nextId);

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
      if (onHoverIcon) onHoverIcon(null);
    }

    // Smooth camera choreography framing the blooming glass sculpture
    const baseZ = isMobile ? 9.8 : 7.5;
    const camZ = baseZ - bloom * 0.35 + smoothstep(0.76, 0.94, p) * 0.7;
    const camY = THREE.MathUtils.lerp(0.55, 1.15, bloom) - smoothstep(0.76, 0.94, p) * 0.5;
    camera.position.set(
      isMobile || reducedMotion ? 0 : smoothPtrX * 0.48,
      camY + (isMobile || reducedMotion ? 0 : -smoothPtrY * 0.28),
      camZ
    );
    camera.lookAt(0, THREE.MathUtils.lerp(0, -0.18, bloom) * (1 - surfaceDissolve), 0);

    renderer.render(scene, camera);
    if (!firstFrameSent) {
      firstFrameSent = true;
      if (onFirstFrame) onFirstFrame();
    }
  }

  let firstFrameSent = false;
  rafId = requestAnimationFrame(renderFrame);
  window.addEventListener('resize', resize);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMoveDrag, { passive: true });
  window.addEventListener('pointerup', onPointerUp);

  return {
    setProgress,
    setPointer,
    resize,
    stop() {
      disposed = true;
      cancelAnimationFrame(rafId);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMoveDrag);
      window.removeEventListener('pointerup', onPointerUp);
      sculpture.dispose();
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
