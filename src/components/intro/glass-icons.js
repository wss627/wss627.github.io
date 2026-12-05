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
 * Builds 12 minimal, lightweight translucent 3D frosted-glass icons representing:
 *  - Photography: Camera, Camera lens, Film roll, Polaroid
 *  - Video production: Camcorder, Clapperboard
 *  - Graphic design: Pen tool, Laptop, Computer mouse
 *  - Travel: Airplane, Passport, Globe
 *
 * Each object emerges from inside the opened organic glass box, floats at varied
 * 3D depths with gentle orbital motion, and dissolves into surface particles at 72-86%.
 */
export function createGlassIcons(isMobile) {
  const root = new THREE.Group();
  const geometries = [];
  const materials = [];

  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };

  // Delicate transparent frosted-glass / smoky blue-grey acrylic material
  const baseGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#8BA4C4'),
      emissive: new THREE.Color('#13284A'),
      emissiveIntensity: 0.2,
      transmission: isMobile ? 0.45 : 0.65,
      opacity: 0.34,
      transparent: true,
      depthWrite: false,
      roughness: 0.26,
      metalness: 0.04,
      ior: 1.4,
      thickness: 0.38,
      attenuationColor: new THREE.Color('#7FB4FF'),
      attenuationDistance: 2.6,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
      sheen: 0.5,
      sheenColor: new THREE.Color('#D4E8FF'),
      envMapIntensity: 1.5,
      side: THREE.DoubleSide,
    })
  );

  // Very subtle brushed-silver detail material for minimal silhouettes
  const silverDetailMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#C8D8EE'),
      emissive: new THREE.Color('#244C88'),
      emissiveIntensity: 0.25,
      transmission: isMobile ? 0.25 : 0.38,
      opacity: 0.44,
      transparent: true,
      depthWrite: false,
      roughness: 0.22,
      metalness: 0.35,
      ior: 1.44,
      clearcoat: 0.8,
      envMapIntensity: 1.75,
      side: THREE.DoubleSide,
    })
  );

  // Whisper-thin silver-blue rim edge highlight
  const edgeMat = trackMat(
    new THREE.LineBasicMaterial({
      color: new THREE.Color('#C8E2FF'),
      transparent: true,
      opacity: 0.36,
    })
  );

  const recMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FF5A6B'),
      transparent: true,
      opacity: 0.85,
    })
  );

  function addPart(group, geo, mat = baseGlassMat, withEdges = true) {
    trackGeo(geo);
    const mesh = new THREE.Mesh(geo, mat);
    if (withEdges) {
      const eGeo = trackGeo(new THREE.EdgesGeometry(geo, 32));
      const lines = new THREE.LineSegments(eGeo, edgeMat);
      mesh.add(lines);
    }
    group.add(mesh);
    return mesh;
  }

  // --- Photography (4) ---

  function buildCamera() {
    const g = new THREE.Group();
    addPart(g, new RoundedBoxGeometry(0.84, 0.52, 0.28, 3, 0.06), baseGlassMat, false);
    const prism = addPart(g, new RoundedBoxGeometry(0.3, 0.14, 0.2, 2, 0.03), baseGlassMat, false);
    prism.position.set(0, 0.31, -0.01);
    const shutter = addPart(g, new THREE.CylinderGeometry(0.048, 0.048, 0.06, 14), silverDetailMat, false);
    shutter.position.set(0.26, 0.29, 0);
    const barrel = addPart(g, new THREE.CylinderGeometry(0.18, 0.21, 0.2, 24), baseGlassMat, false);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.02, 0.2);
    const ring = addPart(g, new THREE.TorusGeometry(0.16, 0.018, 10, 28), silverDetailMat, false);
    ring.position.set(0, -0.02, 0.3);
    return g;
  }

  function buildLens() {
    const g = new THREE.Group();
    const barrel = addPart(g, new THREE.CylinderGeometry(0.32, 0.3, 0.38, 28), baseGlassMat, false);
    barrel.rotation.x = Math.PI / 2;
    const frontRing = addPart(g, new THREE.TorusGeometry(0.29, 0.022, 10, 32), silverDetailMat, false);
    frontRing.position.z = 0.19;
    const innerRing = addPart(g, new THREE.TorusGeometry(0.17, 0.014, 10, 24), silverDetailMat, false);
    innerRing.position.z = 0.2;
    return g;
  }

  function buildFilmRoll() {
    const g = new THREE.Group();
    // 35mm canister body
    addPart(g, new THREE.CylinderGeometry(0.2, 0.2, 0.56, 22), baseGlassMat, false);
    const capTop = addPart(g, new THREE.CylinderGeometry(0.215, 0.215, 0.05, 22), silverDetailMat, false);
    capTop.position.y = 0.28;
    const spool = addPart(g, new THREE.CylinderGeometry(0.08, 0.08, 0.12, 16), silverDetailMat, false);
    spool.position.y = 0.35;
    // Delicate protruding film tongue
    const strip = addPart(g, new THREE.BoxGeometry(0.38, 0.42, 0.018), baseGlassMat, true);
    strip.position.set(0.32, -0.02, 0);
    strip.rotation.y = 0.14;
    return g;
  }

  function buildPolaroid() {
    const g = new THREE.Group();
    addPart(g, new RoundedBoxGeometry(0.62, 0.76, 0.045, 2, 0.016), baseGlassMat, true);
    const frame = addPart(g, new THREE.BoxGeometry(0.48, 0.46, 0.052), silverDetailMat, false);
    frame.position.set(0, 0.08, 0.004);
    return g;
  }

  // --- Video Production (2) ---

  function buildCamcorder() {
    const g = new THREE.Group();
    addPart(g, new RoundedBoxGeometry(0.66, 0.38, 0.28, 3, 0.05), baseGlassMat, false);
    const hood = addPart(g, new THREE.CylinderGeometry(0.1, 0.18, 0.24, 18), baseGlassMat, false);
    hood.rotation.z = -Math.PI / 2;
    hood.position.set(0.42, 0, 0);
    const handle = addPart(g, new RoundedBoxGeometry(0.38, 0.06, 0.1, 2, 0.02), silverDetailMat, false);
    handle.position.set(-0.04, 0.25, 0);
    const recDot = addPart(g, new THREE.SphereGeometry(0.042, 10, 10), recMat, false);
    recDot.position.set(-0.2, 0.08, 0.15);
    return g;
  }

  function buildClapperboard() {
    const g = new THREE.Group();
    addPart(g, new RoundedBoxGeometry(0.7, 0.48, 0.055, 2, 0.018), baseGlassMat, true);
    const bar = addPart(g, new RoundedBoxGeometry(0.7, 0.11, 0.062, 2, 0.018), silverDetailMat, true);
    bar.position.set(0, 0.34, 0);
    bar.rotation.z = 0.17;
    return g;
  }

  // --- Graphic Design (3) ---

  function buildPenTool() {
    const g = new THREE.Group();
    const nib = addPart(g, new THREE.ConeGeometry(0.2, 0.62, 4), baseGlassMat, true);
    nib.position.y = 0.12;
    const collar = addPart(g, new RoundedBoxGeometry(0.28, 0.14, 0.14, 2, 0.025), silverDetailMat, false);
    collar.position.y = -0.25;
    const anchor = addPart(g, new THREE.SphereGeometry(0.045, 10, 10), silverDetailMat, false);
    anchor.position.set(0, 0.1, 0.1);
    return g;
  }

  function buildLaptop() {
    const g = new THREE.Group();
    const base = addPart(g, new RoundedBoxGeometry(0.78, 0.04, 0.5, 2, 0.012), baseGlassMat, true);
    base.position.set(0, -0.18, 0.08);
    const screen = addPart(g, new RoundedBoxGeometry(0.78, 0.48, 0.032, 2, 0.012), baseGlassMat, true);
    screen.position.set(0, 0.06, -0.18);
    screen.rotation.x = -0.22;
    const display = addPart(g, new THREE.BoxGeometry(0.68, 0.38, 0.036), silverDetailMat, false);
    display.position.set(0, 0.06, -0.178);
    display.rotation.x = -0.22;
    return g;
  }

  function buildMouse() {
    const g = new THREE.Group();
    const body = addPart(g, new THREE.CapsuleGeometry(0.2, 0.24, 10, 18), baseGlassMat, false);
    body.scale.set(1.0, 1.0, 0.62);
    const wheel = addPart(g, new THREE.CylinderGeometry(0.03, 0.03, 0.09, 12), silverDetailMat, false);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.12, 0.12);
    return g;
  }

  // --- Travel (3) ---

  function buildAirplane() {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.44);
    shape.lineTo(0.32, -0.28);
    shape.lineTo(0.045, -0.15);
    shape.lineTo(0, -0.3);
    shape.lineTo(-0.045, -0.15);
    shape.lineTo(-0.32, -0.28);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    geo.center();
    const mesh = addPart(g, geo, silverDetailMat, true);
    mesh.rotation.z = -Math.PI / 5;
    mesh.rotation.x = 0.22;
    return g;
  }

  function buildPassport() {
    const g = new THREE.Group();
    addPart(g, new RoundedBoxGeometry(0.48, 0.66, 0.068, 2, 0.02), baseGlassMat, true);
    const emblem = addPart(g, new THREE.TorusGeometry(0.12, 0.014, 10, 24), silverDetailMat, false);
    emblem.position.set(0, 0.04, 0.045);
    return g;
  }

  function buildGlobe() {
    const g = new THREE.Group();
    addPart(g, new THREE.SphereGeometry(0.28, 20, 16), baseGlassMat, false);
    const eq = addPart(g, new THREE.TorusGeometry(0.285, 0.012, 8, 28), silverDetailMat, false);
    eq.rotation.x = Math.PI / 2;
    const meridian = addPart(g, new THREE.TorusGeometry(0.35, 0.016, 8, 28, Math.PI * 1.15), silverDetailMat, false);
    meridian.rotation.z = -0.35;
    const stand = addPart(g, new THREE.CylinderGeometry(0.14, 0.18, 0.04, 18), silverDetailMat, false);
    stand.position.y = -0.38;
    return g;
  }

  // Varied 3D depths (z from -1.0 to +1.05), orbital radii & natural non-row spacing
  const specs = [
    // Photography (emerge 36-50%)
    { id: 'camera', label: 'Photography · Camera', discipline: 'Photography', section: '#work', start: 0.36, end: 0.48, pos: [-2.45, 1.15, 0.65], mobilePos: [-0.95, 1.4, 0.25], rot: [0.18, 0.38, -0.1], orbitR: 0.12, orbitSpd: 0.62, build: buildCamera, mobileShow: true },
    { id: 'lens', label: 'Photography · Camera Lens', discipline: 'Photography', section: '#work', start: 0.39, end: 0.51, pos: [-3.15, -0.25, -0.65], mobilePos: [-1.05, 0.0, -0.35], rot: [0.22, 0.52, 0.14], orbitR: 0.1, orbitSpd: 0.54, build: buildLens, mobileShow: true },
    { id: 'film-roll', label: 'Photography · Film Roll', discipline: 'Photography', section: '#work', start: 0.42, end: 0.54, pos: [-1.35, 1.72, -0.75], mobilePos: [-0.4, 2.05, -0.4], rot: [0.16, 0.25, -0.22], orbitR: 0.11, orbitSpd: 0.7, build: buildFilmRoll, mobileShow: false },
    { id: 'polaroid', label: 'Photography · Polaroid', discipline: 'Photography', section: '#work', start: 0.45, end: 0.56, pos: [-2.1, -1.35, 0.45], mobilePos: [-0.92, -1.38, 0.2], rot: [-0.12, 0.3, 0.15], orbitR: 0.13, orbitSpd: 0.58, build: buildPolaroid, mobileShow: true },

    // Video Production (emerge 48-60%)
    { id: 'camcorder', label: 'Video Production · Camcorder', discipline: 'Video Production', section: '#creator', start: 0.48, end: 0.59, pos: [2.45, 1.12, 0.55], mobilePos: [0.95, 1.38, 0.25], rot: [0.16, -0.42, 0.1], orbitR: 0.12, orbitSpd: 0.64, build: buildCamcorder, mobileShow: true },
    { id: 'clapperboard', label: 'Video Production · Clapperboard', discipline: 'Video Production', section: '#creator', start: 0.51, end: 0.62, pos: [1.45, 1.78, -0.55], mobilePos: [0.55, 2.05, -0.3], rot: [0.12, -0.3, 0.16], orbitR: 0.1, orbitSpd: 0.56, build: buildClapperboard, mobileShow: true },

    // Graphic Design (emerge 56-68%)
    { id: 'pen-tool', label: 'Graphic Design · Pen Tool', discipline: 'Graphic Design', section: '#work', start: 0.56, end: 0.66, pos: [-0.6, 0.65, 0.95], mobilePos: [-0.35, 0.68, 0.5], rot: [0.12, 0.24, -0.3], orbitR: 0.09, orbitSpd: 0.72, build: buildPenTool, mobileShow: true },
    { id: 'laptop', label: 'Graphic Design · Laptop', discipline: 'Graphic Design', section: '#work', start: 0.58, end: 0.68, pos: [-0.42, -1.62, 0.35], mobilePos: [-0.1, -1.98, 0.15], rot: [0.24, 0.22, -0.05], orbitR: 0.11, orbitSpd: 0.5, build: buildLaptop, mobileShow: true },
    { id: 'mouse', label: 'Graphic Design · Mouse', discipline: 'Graphic Design', section: '#work', start: 0.60, end: 0.69, pos: [-3.05, 0.95, -0.95], mobilePos: [-1.0, 0.7, -0.4], rot: [0.35, 0.4, 0.2], orbitR: 0.12, orbitSpd: 0.66, build: buildMouse, mobileShow: false },

    // Travel (emerge 62-73%)
    { id: 'airplane', label: 'Travel · Airplane', discipline: 'Travel', section: '#about', start: 0.62, end: 0.71, pos: [0.95, 0.35, 0.98], mobilePos: [0.48, 0.42, 0.5], rot: [0.22, -0.32, 0.16], orbitR: 0.14, orbitSpd: 0.74, build: buildAirplane, mobileShow: true },
    { id: 'passport', label: 'Travel · Passport', discipline: 'Travel', section: '#about', start: 0.64, end: 0.72, pos: [3.15, -0.1, -0.55], mobilePos: [1.0, -0.18, -0.3], rot: [0.14, -0.46, 0.12], orbitR: 0.1, orbitSpd: 0.52, build: buildPassport, mobileShow: false },
    { id: 'globe', label: 'Travel · Globe', discipline: 'Travel', section: '#about', start: 0.66, end: 0.74, pos: [2.15, -1.32, 0.5], mobilePos: [0.92, -1.38, 0.25], rot: [0.15, -0.3, 0.18], orbitR: 0.12, orbitSpd: 0.6, build: buildGlobe, mobileShow: true },
  ];

  const items = [];
  for (const spec of specs) {
    if (isMobile && !spec.mobileShow) continue;
    const group = spec.build();
    group.visible = false;
    group.userData.spec = spec;
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.iconId = spec.id;
      }
    });
    root.add(group);
    items.push({
      spec,
      group,
      hoverScale: 1,
    });
  }

  let hoveredId = null;

  function setHoveredId(id) {
    hoveredId = id;
  }

  function update(progress, elapsed, reducedMotion) {
    // Icons exist from 35% through 86% (dissolving into surface particles 74-84%)
    if (progress < 0.35 || progress > 0.86) {
      root.visible = false;
      return;
    }
    root.visible = true;

    // Surface break-apart fade synced with particle dissolution (74-83%)
    const surfaceDissolve = smoothstep(0.735, 0.835, progress);
    const solidAlpha = 1 - surfaceDissolve;

    baseGlassMat.opacity = clamp(0.34 * solidAlpha, 0, 0.34);
    silverDetailMat.opacity = clamp(0.44 * solidAlpha, 0, 0.44);
    edgeMat.opacity = clamp(0.36 * solidAlpha, 0, 0.36);

    const blink = reducedMotion ? 0.85 : Math.sin(elapsed * 5.0) > 0 ? 0.9 : 0.2;
    recMat.opacity = clamp(blink * solidAlpha, 0, 0.9);

    for (let i = 0; i < items.length; i++) {
      const entry = items[i];
      const { spec, group } = entry;
      const emerge = smoothstep(spec.start, spec.end, progress);

      if (emerge <= 0.004 || solidAlpha <= 0.005) {
        group.visible = false;
        continue;
      }
      group.visible = true;

      const target = isMobile ? spec.mobilePos : spec.pos;
      const easeOut = 1 - Math.pow(1 - emerge, 3);

      // Gentle unique orbital path per icon (no flat row!)
      const angle = elapsed * spec.orbitSpd + i * 1.45;
      const orbX = reducedMotion ? 0 : Math.cos(angle) * spec.orbitR;
      const orbY = reducedMotion ? 0 : Math.sin(angle * 0.9) * spec.orbitR;
      const orbZ = reducedMotion ? 0 : Math.sin(angle * 0.7) * spec.orbitR * 0.8;

      // Emerge from inside the open glass box (0, -0.35, 0)
      const originY = -0.35 * (1 - easeOut);

      group.position.set(
        target[0] * easeOut + orbX,
        originY + target[1] * easeOut + orbY,
        target[2] * easeOut + orbZ
      );

      // Slow organic 3D rotation
      const spin = reducedMotion ? 0 : elapsed * (0.28 + (i % 3) * 0.07);
      const launchTwist = (1 - easeOut) * 1.1;
      group.rotation.set(
        spec.rot[0] * easeOut + Math.sin(spin * 0.6) * 0.14,
        spec.rot[1] * easeOut + launchTwist + Math.cos(spin * 0.5) * 0.22,
        spec.rot[2] * easeOut + Math.sin(spin * 0.4) * 0.08
      );

      const targetHover = hoveredId === spec.id ? 1.16 : 1.0;
      entry.hoverScale += (targetHover - entry.hoverScale) * 0.14;

      const mobileFactor = isMobile ? 0.68 : 0.94;
      const s = mobileFactor * (0.16 + easeOut * 0.84) * entry.hoverScale * (1 + surfaceDissolve * 0.08);
      group.scale.setScalar(Math.max(0.001, s));
    }
  }

  return {
    root,
    items,
    setHoveredId,
    update,
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
