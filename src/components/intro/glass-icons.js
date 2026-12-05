import * as THREE from 'three';

function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Builds 10 sculpted 3D translucent frosted-glass creative icons that fly out
 * from inside the dissolving cube in three scroll-synchronized waves:
 *  - Photography (36-52%)
 *  - Video Production (50-66%)
 *  - Graphic Design & Travel (64-78%)
 *  - Gather back to center into the vellum paper (80-85%)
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

  // Shared translucent frosted-glass material matching the hollow dissolving cube
  const baseGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#7FA2D4'),
      emissive: new THREE.Color('#1A3A70'),
      emissiveIntensity: 0.28,
      transmission: isMobile ? 0.45 : 0.62,
      opacity: 0.36,
      transparent: true,
      depthWrite: false,
      roughness: 0.2,
      metalness: 0.05,
      ior: 1.46,
      thickness: 0.45,
      attenuationColor: new THREE.Color('#70B5FF'),
      attenuationDistance: 2.2,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      sheen: 0.75,
      sheenColor: new THREE.Color('#CBE6FF'),
      envMapIntensity: 1.85,
      side: THREE.DoubleSide,
    })
  );

  // Subtle luminous ice-blue rim/accent glass material
  const accentGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#8AC4FF'),
      emissive: new THREE.Color('#2E82FF'),
      emissiveIntensity: 0.52,
      transmission: isMobile ? 0.35 : 0.48,
      opacity: 0.46,
      transparent: true,
      depthWrite: false,
      roughness: 0.14,
      metalness: 0.08,
      ior: 1.48,
      clearcoat: 0.95,
      envMapIntensity: 2.0,
      side: THREE.DoubleSide,
    })
  );

  // Crisp luminous ice-blue translucent edges (gives the crystal-glass silhouette)
  const edgeMat = trackMat(
    new THREE.LineBasicMaterial({
      color: new THREE.Color('#BFE0FF'),
      transparent: true,
      opacity: 0.62,
    })
  );

  const recMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FF4D5E'),
      transparent: true,
      opacity: 0.95,
    })
  );

  function addPart(group, geo, mat = baseGlassMat, withEdges = true) {
    trackGeo(geo);
    const mesh = new THREE.Mesh(geo, mat);
    if (withEdges) {
      const eGeo = trackGeo(new THREE.EdgesGeometry(geo, 24));
      const lines = new THREE.LineSegments(eGeo, edgeMat);
      mesh.add(lines);
    }
    group.add(mesh);
    return mesh;
  }

  // --- Sculpted 3D Icon Builders ---

  function buildCamera() {
    const g = new THREE.Group();
    addPart(g, new THREE.BoxGeometry(0.92, 0.58, 0.34));
    const prism = addPart(g, new THREE.BoxGeometry(0.36, 0.16, 0.24));
    prism.position.set(0, 0.36, -0.02);
    const shutter = addPart(g, new THREE.CylinderGeometry(0.06, 0.06, 0.08, 14), accentGlassMat, false);
    shutter.position.set(0.3, 0.33, 0);
    const barrel = addPart(g, new THREE.CylinderGeometry(0.22, 0.25, 0.24, 24), baseGlassMat, false);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.02, 0.24);
    const ring = addPart(g, new THREE.TorusGeometry(0.18, 0.026, 12, 28), accentGlassMat, false);
    ring.position.set(0, -0.02, 0.36);
    return g;
  }

  function buildLens() {
    const g = new THREE.Group();
    const outer = addPart(g, new THREE.CylinderGeometry(0.36, 0.36, 0.42, 28), baseGlassMat, false);
    outer.rotation.x = Math.PI / 2;
    const frontRing = addPart(g, new THREE.TorusGeometry(0.32, 0.032, 12, 32), accentGlassMat, false);
    frontRing.position.z = 0.21;
    const innerRing = addPart(g, new THREE.TorusGeometry(0.2, 0.02, 10, 28), accentGlassMat, false);
    innerRing.position.z = 0.22;
    const glassDome = addPart(g, new THREE.SphereGeometry(0.26, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45), accentGlassMat, false);
    glassDome.rotation.x = Math.PI / 2;
    glassDome.position.z = 0.04;
    return g;
  }

  function buildPolaroid() {
    const g = new THREE.Group();
    addPart(g, new THREE.BoxGeometry(0.66, 0.82, 0.06));
    const photo = addPart(g, new THREE.BoxGeometry(0.52, 0.5, 0.075), accentGlassMat, true);
    photo.position.set(0, 0.08, 0.01);
    return g;
  }

  function buildCamcorder() {
    const g = new THREE.Group();
    addPart(g, new THREE.BoxGeometry(0.74, 0.44, 0.34));
    const lens = addPart(g, new THREE.CylinderGeometry(0.12, 0.2, 0.28, 18), baseGlassMat, false);
    lens.rotation.z = -Math.PI / 2;
    lens.position.set(0.48, 0.0, 0);
    const handle = addPart(g, new THREE.BoxGeometry(0.42, 0.08, 0.14));
    handle.position.set(-0.04, 0.3, 0);
    const recDot = addPart(g, new THREE.SphereGeometry(0.055, 12, 12), recMat, false);
    recDot.position.set(-0.22, 0.08, 0.19);
    g.userData.recDot = recDot;
    return g;
  }

  function buildClapperboard() {
    const g = new THREE.Group();
    addPart(g, new THREE.BoxGeometry(0.76, 0.54, 0.08));
    const topBar = addPart(g, new THREE.BoxGeometry(0.76, 0.13, 0.09), accentGlassMat, true);
    topBar.position.set(0, 0.38, 0);
    topBar.rotation.z = 0.16;
    return g;
  }

  function buildPlayDisc() {
    const g = new THREE.Group();
    const disc = addPart(g, new THREE.CylinderGeometry(0.42, 0.42, 0.08, 28), baseGlassMat, false);
    disc.rotation.x = Math.PI / 2;
    const halo = addPart(g, new THREE.TorusGeometry(0.42, 0.025, 12, 32), accentGlassMat, false);
    halo.position.z = 0;

    // 3D Extruded play triangle
    const triShape = new THREE.Shape();
    triShape.moveTo(-0.14, -0.18);
    triShape.lineTo(0.22, 0);
    triShape.lineTo(-0.14, 0.18);
    triShape.closePath();
    const triGeo = new THREE.ExtrudeGeometry(triShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    triGeo.center();
    const tri = addPart(g, triGeo, accentGlassMat, false);
    tri.position.z = 0.06;
    return g;
  }

  function buildPenNib() {
    const g = new THREE.Group();
    const cone = addPart(g, new THREE.ConeGeometry(0.24, 0.68, 4), baseGlassMat, true);
    cone.position.y = 0.14;
    const collar = addPart(g, new THREE.BoxGeometry(0.34, 0.16, 0.18), accentGlassMat, true);
    collar.position.y = -0.26;
    const dot = addPart(g, new THREE.SphereGeometry(0.06, 12, 12), accentGlassMat, false);
    dot.position.set(0, 0.12, 0.12);
    return g;
  }

  function buildLaptop() {
    const g = new THREE.Group();
    const base = addPart(g, new THREE.BoxGeometry(0.84, 0.05, 0.56));
    base.position.set(0, -0.2, 0.08);
    const screen = addPart(g, new THREE.BoxGeometry(0.84, 0.54, 0.045));
    screen.position.set(0, 0.06, -0.22);
    screen.rotation.x = -0.22;
    const glow = addPart(g, new THREE.BoxGeometry(0.72, 0.42, 0.052), accentGlassMat, false);
    glow.position.set(0, 0.06, -0.215);
    glow.rotation.x = -0.22;
    return g;
  }

  function buildAirplane() {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.48);
    shape.lineTo(0.36, -0.32);
    shape.lineTo(0.05, -0.18);
    shape.lineTo(0, -0.34);
    shape.lineTo(-0.05, -0.18);
    shape.lineTo(-0.36, -0.32);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    geo.center();
    const mesh = addPart(g, geo, accentGlassMat, true);
    mesh.rotation.z = -Math.PI / 5;
    mesh.rotation.x = 0.25;
    return g;
  }

  function buildPassport() {
    const g = new THREE.Group();
    addPart(g, new THREE.BoxGeometry(0.54, 0.74, 0.09));
    const globe = addPart(g, new THREE.TorusGeometry(0.14, 0.018, 10, 24), accentGlassMat, false);
    globe.position.set(0, 0.06, 0.06);
    const ring2 = addPart(g, new THREE.TorusGeometry(0.14, 0.014, 10, 24), accentGlassMat, false);
    ring2.rotation.y = Math.PI / 2;
    ring2.position.set(0, 0.06, 0.06);
    return g;
  }

  const specs = [
    // Wave 1 (36-52%): Photography
    { id: 'camera', label: 'Photography · Vintage Camera', discipline: 'Photography', section: '#work', start: 0.36, end: 0.49, pos: [-2.4, 1.05, 0.45], mobilePos: [-0.95, 1.32, 0.2], rot: [0.18, 0.35, -0.12], build: buildCamera, mobileShow: true },
    { id: 'lens', label: 'Photography · Prime Lens', discipline: 'Photography', section: '#work', start: 0.40, end: 0.52, pos: [-3.1, -0.35, -0.35], mobilePos: [-1.02, -0.15, -0.2], rot: [0.22, 0.55, 0.14], build: buildLens, mobileShow: true },
    { id: 'polaroid', label: 'Photography · Polaroid Print', discipline: 'Photography', section: '#work', start: 0.43, end: 0.55, pos: [-1.85, -1.35, 0.55], mobilePos: [-0.92, -1.45, 0.25], rot: [-0.12, 0.28, 0.16], build: buildPolaroid, mobileShow: true },

    // Wave 2 (50-66%): Video Production
    { id: 'camcorder', label: 'Video Production · Camcorder', discipline: 'Video Production', section: '#creator', start: 0.50, end: 0.62, pos: [2.45, 1.0, 0.4], mobilePos: [0.95, 1.32, 0.2], rot: [0.15, -0.4, 0.1], build: buildCamcorder, mobileShow: true },
    { id: 'clapperboard', label: 'Video Production · Clapperboard', discipline: 'Video Production', section: '#creator', start: 0.54, end: 0.66, pos: [1.55, 1.75, -0.25], mobilePos: [0.75, 2.0, -0.2], rot: [0.12, -0.28, 0.18], build: buildClapperboard, mobileShow: false },
    { id: 'play-disc', label: 'Video Production · Reels & YouTube', discipline: 'Video Production', section: '#creator', start: 0.57, end: 0.69, pos: [2.25, -1.15, 0.5], mobilePos: [0.92, -1.42, 0.25], rot: [-0.14, -0.35, 0.08], build: buildPlayDisc, mobileShow: true },

    // Wave 3 (64-78%): Graphic Design & Travel
    { id: 'pen-nib', label: 'Graphic Design · Pen Tool', discipline: 'Graphic Design', section: '#work', start: 0.64, end: 0.74, pos: [-0.85, 1.68, 0.3], mobilePos: [-0.15, 2.02, 0.15], rot: [0.1, 0.22, -0.32], build: buildPenNib, mobileShow: true },
    { id: 'laptop', label: 'Graphic Design · Studio System', discipline: 'Graphic Design', section: '#work', start: 0.66, end: 0.76, pos: [-0.45, -1.65, 0.35], mobilePos: [0.0, -2.02, 0.1], rot: [0.26, 0.25, -0.06], build: buildLaptop, mobileShow: true },
    { id: 'airplane', label: 'Travel Content · Global Stories', discipline: 'Travel Content', section: '#about', start: 0.68, end: 0.78, pos: [0.9, 0.25, 0.85], mobilePos: [0.42, 0.38, 0.45], rot: [0.22, -0.35, 0.15], build: buildAirplane, mobileShow: true },
    { id: 'passport', label: 'Travel Content · Passport', discipline: 'Travel Content', section: '#about', start: 0.70, end: 0.79, pos: [3.15, 0.05, -0.35], mobilePos: [1.0, -0.15, -0.2], rot: [0.14, -0.5, 0.14], build: buildPassport, mobileShow: false },
  ];

  const items = [];
  for (const spec of specs) {
    if (isMobile && !spec.mobileShow) continue;
    const group = spec.build();
    group.visible = false;
    group.userData.spec = spec;
    // Tag all child meshes for Three.js Raycaster picking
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
    if (progress < 0.35 || progress > 0.875) {
      root.visible = false;
      return;
    }
    root.visible = true;

    const gatherT = smoothstep(0.80, 0.858, progress);
    const fadeOut = 1 - smoothstep(0.838, 0.872, progress);
    const baseOpacity = fadeOut;

    baseGlassMat.opacity = clamp(0.36 * baseOpacity, 0, 0.36);
    accentGlassMat.opacity = clamp(0.46 * baseOpacity, 0, 0.46);
    edgeMat.opacity = clamp(0.62 * baseOpacity, 0, 0.62);

    // Blinking red REC indicator on camcorder
    const blink = reducedMotion ? 0.95 : Math.sin(elapsed * 5.2) > 0 ? 0.98 : 0.22;
    recMat.opacity = clamp(blink * baseOpacity, 0, 0.98);

    for (let i = 0; i < items.length; i++) {
      const entry = items[i];
      const { spec, group } = entry;
      const emerge = smoothstep(spec.start, spec.end, progress);

      if (emerge <= 0.005) {
        group.visible = false;
        continue;
      }
      group.visible = true;

      const target = isMobile ? spec.mobilePos : spec.pos;
      // Exponential ease-out burst from cube center (0, 0, 0) -> orbit -> gather back to (0, 0, 0)
      const easeOut = 1 - Math.pow(1 - emerge, 3);
      const spread = easeOut * (1 - gatherT);

      const bobY = reducedMotion ? 0 : Math.sin(elapsed * 1.1 + i * 1.3) * 0.08 * (1 - gatherT);
      const bobX = reducedMotion ? 0 : Math.cos(elapsed * 0.8 + i * 0.9) * 0.05 * (1 - gatherT);

      group.position.set(
        target[0] * spread + bobX,
        target[1] * spread + bobY,
        target[2] * spread
      );

      // Gentle 3D tumble as icons fly out and float
      const spin = reducedMotion ? 0 : Math.sin(elapsed * 0.75 + i) * 0.16;
      const launchSpin = (1 - easeOut) * 1.2;
      group.rotation.set(
        spec.rot[0] * easeOut + spin * 0.5,
        spec.rot[1] * easeOut + launchSpin + spin,
        spec.rot[2] * easeOut
      );

      const targetHover = hoveredId === spec.id ? 1.18 : 1.0;
      entry.hoverScale += (targetHover - entry.hoverScale) * 0.14;

      const mobileFactor = isMobile ? 0.72 : 0.96;
      const s = mobileFactor * (0.18 + easeOut * 0.82) * (1 - gatherT * 0.62) * entry.hoverScale;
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
