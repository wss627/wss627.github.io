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
 * Generates a soft luminous star-glow CanvasTexture for constellation nodes.
 */
function createStarGlowTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.14, 'rgba(218, 236, 255, 0.85)');
  grad.addColorStop(0.38, 'rgba(138, 186, 248, 0.28)');
  grad.addColorStop(0.7, 'rgba(92, 148, 232, 0.06)');
  grad.addColorStop(1, 'rgba(8, 11, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Whisper-soft 4-point celestial starlight cross
  ctx.save();
  ctx.translate(c, c);
  for (let a = 0; a < 2; a++) {
    const ray = ctx.createLinearGradient(-c * 0.72, 0, c * 0.72, 0);
    ray.addColorStop(0, 'rgba(200, 226, 255, 0)');
    ray.addColorStop(0.5, 'rgba(240, 248, 255, 0.55)');
    ray.addColorStop(1, 'rgba(200, 226, 255, 0)');
    ctx.fillStyle = ray;
    ctx.fillRect(-c * 0.72, -1.1, c * 1.44, 2.2);
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds 12 soft, rounded, minimal translucent 3D frosted-glass icons connected
 * like a celestial constellation across dark space:
 *  - Photography: Camera, Camera lens, Film roll, Polaroid
 *  - Video production: Camcorder, Clapperboard
 *  - Graphic design: Pen tool, Laptop, Computer mouse
 *  - Travel: Airplane, Passport, Globe
 *
 * Soft sculpted edges (zero harsh CAD wireframes), luminous star anchors,
 * delicate dynamic constellation lines connecting neighboring stars, and subtle
 * deep-space star dust.
 */
export function createGlassIcons(isMobile) {
  const root = new THREE.Group();
  const geometries = [];
  const materials = [];
  const textures = [];

  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    materials.push(m);
    return m;
  };

  // Translucent pearlescent glass material (physical thin-film iridescence + opalescent sheen)
  const baseGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E2EBF8'),
      emissive: new THREE.Color('#18243E'),
      emissiveIntensity: 0.22,
      opacity: 0.34,
      transparent: true,
      depthWrite: false,
      roughness: 0.16,
      metalness: 0.06,
      ior: 1.46,
      iridescence: 1.0,
      iridescenceIOR: 1.32,
      iridescenceThicknessRange: [180, 480],
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      specularIntensity: 1.0,
      specularColor: new THREE.Color('#FFFFFF'),
      sheen: 0.85,
      sheenRoughness: 0.32,
      sheenColor: new THREE.Color('#F2E6FF'),
      envMapIntensity: 2.15,
      side: THREE.DoubleSide,
    })
  );

  // Luminous pearl-silver iridescent detail accent
  const silverDetailMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#F2F6FC'),
      emissive: new THREE.Color('#223254'),
      emissiveIntensity: 0.26,
      opacity: 0.44,
      transparent: true,
      depthWrite: false,
      roughness: 0.12,
      metalness: 0.24,
      ior: 1.5,
      iridescence: 1.0,
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [220, 540],
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      sheen: 0.9,
      sheenRoughness: 0.28,
      sheenColor: new THREE.Color('#E6F4FF'),
      envMapIntensity: 2.35,
      side: THREE.DoubleSide,
    })
  );

  const recMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FF6475'),
      transparent: true,
      opacity: 0.82,
    })
  );

  const starTex = createStarGlowTexture(128);
  if (starTex) textures.push(starTex);

  const starSpriteMat = trackMat(
    new THREE.SpriteMaterial({
      map: starTex,
      color: new THREE.Color('#DCEBFF'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  // Delicate iridescent mother-of-pearl Fresnel rim shader (shifts soft pearl-white -> lavender -> opal-aqua)
  const pearlFresnelMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0.52 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDirW = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        void main() {
          float ndotv = clamp(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0, 1.0);
          float rim = pow(1.0 - ndotv, 1.9);
          // Pearlescent thin-film palette: pearl white -> soft opal lavender -> ice aqua
          vec3 cPearl = vec3(0.97, 0.96, 1.00);
          vec3 cLavender = vec3(0.92, 0.80, 1.00);
          vec3 cAqua = vec3(0.72, 0.92, 1.00);
          float shift = clamp(vNormalW.x * 0.5 + vNormalW.y * 0.35 + 0.5, 0.0, 1.0);
          vec3 irid = mix(mix(cAqua, cPearl, smoothstep(0.0, 0.55, shift)), cLavender, smoothstep(0.45, 1.0, shift));
          gl_FragColor = vec4(irid, rim * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    })
  );

  function addPart(group, geo, mat = baseGlassMat) {
    trackGeo(geo);
    const mesh = new THREE.Mesh(geo, mat);
    if (mat !== recMat) {
      const pearlShell = new THREE.Mesh(geo, pearlFresnelMat);
      pearlShell.scale.setScalar(1.015);
      mesh.add(pearlShell);
    }
    group.add(mesh);
    return mesh;
  }

  // --- Soft, Gently Rounded 3D Sculpted Icon Builders (zero sharp edges!) ---

  function buildCamera() {
    const g = new THREE.Group();
    addPart(g, new RoundedBoxGeometry(0.84, 0.54, 0.28, 5, 0.11));
    const prism = addPart(g, new RoundedBoxGeometry(0.32, 0.16, 0.22, 4, 0.06));
    prism.position.set(0, 0.31, -0.01);
    const shutter = addPart(g, new THREE.CapsuleGeometry(0.042, 0.03, 6, 12), silverDetailMat);
    shutter.position.set(0.26, 0.29, 0);
    const barrel = addPart(g, new THREE.CylinderGeometry(0.19, 0.22, 0.2, 28));
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.02, 0.19);
    const ring = addPart(g, new THREE.TorusGeometry(0.165, 0.024, 14, 32), silverDetailMat);
    ring.position.set(0, -0.02, 0.29);
    return g;
  }

  function buildLens() {
    const g = new THREE.Group();
    const barrel = addPart(g, new THREE.CylinderGeometry(0.32, 0.3, 0.36, 32));
    barrel.rotation.x = Math.PI / 2;
    const frontRing = addPart(g, new THREE.TorusGeometry(0.295, 0.028, 14, 36), silverDetailMat);
    frontRing.position.z = 0.18;
    const innerRing = addPart(g, new THREE.TorusGeometry(0.17, 0.018, 12, 28), silverDetailMat);
    innerRing.position.z = 0.19;
    return g;
  }

  function buildFilmRoll() {
    const g = new THREE.Group();
    addPart(g, new THREE.CapsuleGeometry(0.19, 0.28, 10, 22));
    const spool = addPart(g, new THREE.CapsuleGeometry(0.065, 0.06, 8, 14), silverDetailMat);
    spool.position.y = 0.31;
    // Softly rounded curved film ribbon
    const strip = addPart(g, new RoundedBoxGeometry(0.38, 0.38, 0.03, 3, 0.012));
    strip.position.set(0.3, -0.02, 0);
    strip.rotation.y = 0.16;
    return g;
  }

  function buildPolaroid() {
    const g = new THREE.Group();
    addPart(g, new RoundedBoxGeometry(0.62, 0.76, 0.065, 4, 0.028));
    const frame = addPart(g, new RoundedBoxGeometry(0.46, 0.44, 0.072, 3, 0.02), silverDetailMat);
    frame.position.set(0, 0.08, 0.004);
    return g;
  }

  function buildCamcorder() {
    const g = new THREE.Group();
    addPart(g, new RoundedBoxGeometry(0.66, 0.38, 0.28, 5, 0.095));
    const hood = addPart(g, new THREE.CylinderGeometry(0.11, 0.18, 0.24, 24));
    hood.rotation.z = -Math.PI / 2;
    hood.position.set(0.41, 0, 0);
    const handle = addPart(g, new RoundedBoxGeometry(0.38, 0.07, 0.11, 4, 0.032), silverDetailMat);
    handle.position.set(-0.04, 0.25, 0);
    const recDot = addPart(g, new THREE.SphereGeometry(0.045, 14, 14), recMat);
    recDot.position.set(-0.2, 0.07, 0.15);
    return g;
  }

  function buildClapperboard() {
    const g = new THREE.Group();
    addPart(g, new RoundedBoxGeometry(0.7, 0.48, 0.07, 4, 0.032));
    const bar = addPart(g, new RoundedBoxGeometry(0.7, 0.12, 0.078, 4, 0.032), silverDetailMat);
    bar.position.set(0, 0.34, 0);
    bar.rotation.z = 0.16;
    return g;
  }

  function buildPenTool() {
    const g = new THREE.Group();
    // Smooth organic lathe teardrop nib instead of a sharp pyramid!
    const pts = [
      new THREE.Vector2(0.005, 0.38),
      new THREE.Vector2(0.07, 0.24),
      new THREE.Vector2(0.16, 0.06),
      new THREE.Vector2(0.18, -0.08),
      new THREE.Vector2(0.12, -0.18),
    ];
    addPart(g, new THREE.LatheGeometry(pts, 24));
    const collar = addPart(g, new RoundedBoxGeometry(0.26, 0.14, 0.16, 4, 0.05), silverDetailMat);
    collar.position.y = -0.26;
    const anchor = addPart(g, new THREE.SphereGeometry(0.052, 14, 14), silverDetailMat);
    anchor.position.set(0, 0.08, 0.12);
    return g;
  }

  function buildLaptop() {
    const g = new THREE.Group();
    const base = addPart(g, new RoundedBoxGeometry(0.78, 0.055, 0.5, 4, 0.024));
    base.position.set(0, -0.18, 0.08);
    const screen = addPart(g, new RoundedBoxGeometry(0.78, 0.48, 0.048, 4, 0.022));
    screen.position.set(0, 0.06, -0.18);
    screen.rotation.x = -0.22;
    const display = addPart(g, new RoundedBoxGeometry(0.66, 0.36, 0.052, 3, 0.018), silverDetailMat);
    display.position.set(0, 0.06, -0.178);
    display.rotation.x = -0.22;
    return g;
  }

  function buildMouse() {
    const g = new THREE.Group();
    const body = addPart(g, new THREE.CapsuleGeometry(0.21, 0.24, 12, 22));
    body.scale.set(1.0, 1.0, 0.62);
    const wheel = addPart(g, new THREE.CapsuleGeometry(0.028, 0.04, 6, 12), silverDetailMat);
    wheel.position.set(0, 0.12, 0.12);
    return g;
  }

  function buildAirplane() {
    const g = new THREE.Group();

    // Smooth capsule fuselage (rounded nose to tapered tail)
    const fuselage = addPart(g, new THREE.CapsuleGeometry(0.075, 0.54, 12, 20), silverDetailMat);
    fuselage.scale.set(0.95, 1.0, 0.82);

    // Gently swept main wings (soft curved bezier profile with rounded bevels)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.14);
    wingShape.quadraticCurveTo(0.22, 0.02, 0.44, -0.14);
    wingShape.quadraticCurveTo(0.47, -0.19, 0.42, -0.22);
    wingShape.quadraticCurveTo(0.22, -0.14, 0, -0.08);
    wingShape.quadraticCurveTo(-0.22, -0.14, -0.42, -0.22);
    wingShape.quadraticCurveTo(-0.47, -0.19, -0.44, -0.14);
    wingShape.quadraticCurveTo(-0.22, 0.02, 0, 0.14);
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 4,
    });
    wingGeo.center();
    const wings = addPart(g, wingGeo, baseGlassMat);
    wings.position.set(0, 0.02, 0);

    // Swept rear horizontal tail stabilizer
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0.06);
    tailShape.quadraticCurveTo(0.11, 0.0, 0.2, -0.08);
    tailShape.quadraticCurveTo(0.21, -0.11, 0.18, -0.12);
    tailShape.quadraticCurveTo(0.09, -0.07, 0, -0.04);
    tailShape.quadraticCurveTo(-0.09, -0.07, -0.18, -0.12);
    tailShape.quadraticCurveTo(-0.21, -0.11, -0.2, -0.08);
    tailShape.quadraticCurveTo(-0.11, 0.0, 0, 0.06);
    const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.01,
      bevelSegments: 3,
    });
    tailGeo.center();
    const tailWings = addPart(g, tailGeo, baseGlassMat);
    tailWings.position.set(0, -0.27, 0);

    // Vertical tail fin
    const fin = addPart(g, new RoundedBoxGeometry(0.036, 0.14, 0.14, 3, 0.014), silverDetailMat);
    fin.position.set(0, -0.28, 0.06);
    fin.rotation.x = -0.28;

    // Gentle ascending flight angle
    g.rotation.z = -Math.PI / 5;
    g.rotation.x = 0.22;
    return g;
  }

  function buildPassport() {
    const g = new THREE.Group();
    addPart(g, new RoundedBoxGeometry(0.5, 0.68, 0.08, 4, 0.036));
    const emblem = addPart(g, new THREE.TorusGeometry(0.12, 0.018, 12, 28), silverDetailMat);
    emblem.position.set(0, 0.04, 0.048);
    return g;
  }

  function buildGlobe() {
    const g = new THREE.Group();
    addPart(g, new THREE.SphereGeometry(0.28, 24, 20));
    const eq = addPart(g, new THREE.TorusGeometry(0.285, 0.016, 10, 32), silverDetailMat);
    eq.rotation.x = Math.PI / 2;
    const meridian = addPart(g, new THREE.TorusGeometry(0.35, 0.02, 10, 32, Math.PI * 1.15), silverDetailMat);
    meridian.rotation.z = -0.35;
    const stand = addPart(g, new THREE.CylinderGeometry(0.13, 0.18, 0.045, 22), silverDetailMat);
    stand.position.y = -0.38;
    return g;
  }

  // Constellation node positions arranged in a graceful celestial arc across 3D space
  // Mobile forms a true 3D faceted diamond crystal (top apex -> 3D front/back crown -> core -> lower pavilion -> bottom culet).
  const specs = [
    // Photography constellation wing (left)
    { id: 'camera', label: 'Photography · Camera', discipline: 'Photography', section: '#work', start: 0.30, end: 0.41, pos: [-2.45, 1.12, 0.55], mobilePos: [-0.66, 0.72, 1.25], rot: [0.16, 0.42, -0.08], orbitR: 0.1, orbitSpd: 0.56, build: buildCamera, mobileShow: true },
    { id: 'lens', label: 'Photography · Camera Lens', discipline: 'Photography', section: '#work', start: 0.33, end: 0.43, pos: [-3.1, -0.28, -0.55], mobilePos: [-0.96, 0.14, -1.28], rot: [0.22, 0.54, 0.12], orbitR: 0.09, orbitSpd: 0.48, build: buildLens, mobileShow: true },
    { id: 'film-roll', label: 'Photography · Film Roll', discipline: 'Photography', section: '#work', start: 0.35, end: 0.45, pos: [-1.32, 1.72, -0.65], mobilePos: [-0.4, 2.05, -0.4], rot: [0.14, 0.24, -0.18], orbitR: 0.1, orbitSpd: 0.62, build: buildFilmRoll, mobileShow: false },
    { id: 'polaroid', label: 'Photography · Polaroid', discipline: 'Photography', section: '#work', start: 0.37, end: 0.47, pos: [-2.05, -1.35, 0.4], mobilePos: [-0.74, -0.60, -0.52], rot: [-0.12, 0.34, 0.14], orbitR: 0.11, orbitSpd: 0.52, build: buildPolaroid, mobileShow: true },

    // Video Production constellation wing (upper-right)
    { id: 'camcorder', label: 'Video Production · Camcorder', discipline: 'Video Production', section: '#creator', start: 0.40, end: 0.50, pos: [2.48, 1.08, 0.5], mobilePos: [0.82, 0.78, -1.32], rot: [0.14, -0.46, 0.08], orbitR: 0.1, orbitSpd: 0.58, build: buildCamcorder, mobileShow: true },
    { id: 'clapperboard', label: 'Video Production · Clapperboard', discipline: 'Video Production', section: '#creator', start: 0.42, end: 0.52, pos: [1.38, 1.75, -0.5], mobilePos: [0.02, 1.54, -0.25], rot: [0.12, -0.32, 0.14], orbitR: 0.09, orbitSpd: 0.5, build: buildClapperboard, mobileShow: true },

    // Graphic Design constellation bridge (center)
    { id: 'pen-tool', label: 'Graphic Design · Pen Tool', discipline: 'Graphic Design', section: '#work', start: 0.45, end: 0.55, pos: [-0.62, 0.62, 0.85], mobilePos: [0.0, 0.18, 0.18], rot: [0.12, 0.26, -0.26], orbitR: 0.08, orbitSpd: 0.64, build: buildPenTool, mobileShow: true },
    { id: 'laptop', label: 'Graphic Design · Laptop', discipline: 'Graphic Design', section: '#work', start: 0.47, end: 0.57, pos: [-0.42, -1.58, 0.3], mobilePos: [-0.02, -1.34, 0.58], rot: [0.24, 0.26, -0.06], orbitR: 0.09, orbitSpd: 0.46, build: buildLaptop, mobileShow: true },
    { id: 'mouse', label: 'Graphic Design · Mouse', discipline: 'Graphic Design', section: '#work', start: 0.49, end: 0.58, pos: [-3.05, 0.92, -0.9], mobilePos: [-1.0, 0.7, -0.4], rot: [0.3, 0.36, 0.16], orbitR: 0.1, orbitSpd: 0.58, build: buildMouse, mobileShow: false },

    // Travel constellation wing (lower-right)
    { id: 'airplane', label: 'Travel · Airplane', discipline: 'Travel', section: '#about', start: 0.51, end: 0.60, pos: [0.95, 0.32, 0.92], mobilePos: [0.70, 0.16, 1.32], rot: [0.22, -0.38, 0.16], orbitR: 0.12, orbitSpd: 0.66, build: buildAirplane, mobileShow: true },
    { id: 'passport', label: 'Travel · Passport', discipline: 'Travel', section: '#about', start: 0.52, end: 0.61, pos: [3.12, -0.14, -0.5], mobilePos: [1.0, -0.18, -0.3], rot: [0.12, -0.44, 0.1], orbitR: 0.09, orbitSpd: 0.48, build: buildPassport, mobileShow: false },
    { id: 'globe', label: 'Travel · Globe', discipline: 'Travel', section: '#about', start: 0.54, end: 0.62, pos: [2.15, -1.32, 0.45], mobilePos: [0.74, -0.62, 0.42], rot: [0.16, -0.32, 0.16], orbitR: 0.1, orbitSpd: 0.54, build: buildGlobe, mobileShow: true },
  ];

  // Desktop: rich interconnected celestial star-map;
  // Mobile: 3D faceted diamond crystal lattice (crown facets + 3D girdle + pavilion + inner core facets)
  const CONSTELLATION_PAIRS = isMobile
    ? [
        // Top crown facets from apex
        ['clapperboard', 'camera'],
        ['clapperboard', 'airplane'],
        ['clapperboard', 'camcorder'],
        ['clapperboard', 'lens'],
        // 3D front/back diamond girdle
        ['camera', 'airplane'],
        ['airplane', 'camcorder'],
        ['camcorder', 'lens'],
        ['lens', 'camera'],
        // Pavilion side facets
        ['camera', 'polaroid'],
        ['lens', 'polaroid'],
        ['airplane', 'globe'],
        ['camcorder', 'globe'],
        ['polaroid', 'globe'],
        // Converging bottom culet facets
        ['polaroid', 'laptop'],
        ['globe', 'laptop'],
        ['camera', 'laptop'],
        ['airplane', 'laptop'],
        // Inner crystal core refraction links
        ['clapperboard', 'pen-tool'],
        ['camera', 'pen-tool'],
        ['airplane', 'pen-tool'],
        ['laptop', 'pen-tool'],
      ]
    : [
        ['mouse', 'camera'],
        ['camera', 'film-roll'],
        ['camera', 'lens'],
        ['lens', 'polaroid'],
        ['polaroid', 'pen-tool'],
        ['polaroid', 'laptop'],
        ['film-roll', 'clapperboard'],
        ['film-roll', 'pen-tool'],
        ['camera', 'pen-tool'],
        ['pen-tool', 'laptop'],
        ['pen-tool', 'clapperboard'],
        ['pen-tool', 'airplane'],
        ['clapperboard', 'camcorder'],
        ['camcorder', 'passport'],
        ['camcorder', 'airplane'],
        ['airplane', 'globe'],
        ['passport', 'globe'],
        ['laptop', 'globe'],
      ];

  const items = [];
  const itemById = new Map();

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

    // Delicate starlight node scaled proportionally to miniature 3D glass icons
    const starSprite = new THREE.Sprite(starSpriteMat);
    starSprite.scale.setScalar(0.28);
    starSprite.position.set(0, 0, -0.14);
    group.add(starSprite);

    root.add(group);
    const entry = {
      spec,
      group,
      starSprite,
      hoverScale: 1,
      emerge: 0,
      // Time-based eased emergence (follows scroll, but never faster than ~0.9s per icon)
      emergeAnim: 0,
    };
    items.push(entry);
    itemById.set(spec.id, entry);
  }

  // Filter active constellation pairs for current viewport (desktop vs mobile)
  const activeEdges = CONSTELLATION_PAIRS
    .map(([a, b]) => [itemById.get(a), itemById.get(b)])
    .filter(([a, b]) => a && b);

  // Dynamic constellation lines with flowing luminous electric-starlight current shader
  const linePositions = new Float32Array(activeEdges.length * 2 * 3);
  const lineT = new Float32Array(activeEdges.length * 2);
  const lineSeeds = new Float32Array(activeEdges.length * 2);
  const lineAlphas = new Float32Array(activeEdges.length * 2);
  for (let e = 0; e < activeEdges.length; e++) {
    lineT[e * 2] = 0.0;
    lineT[e * 2 + 1] = 1.0;
    const edgePhase = (e * 0.37) % 1.0;
    lineSeeds[e * 2] = edgePhase;
    lineSeeds[e * 2 + 1] = edgePhase;
  }

  const lineGeo = trackGeo(new THREE.BufferGeometry());
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  lineGeo.setAttribute('aLineT', new THREE.BufferAttribute(lineT, 1));
  lineGeo.setAttribute('aSeed', new THREE.BufferAttribute(lineSeeds, 1));
  lineGeo.setAttribute('aAlpha', new THREE.BufferAttribute(lineAlphas, 1));

  const lineMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uGlobalOpacity: { value: 0.65 },
        uBaseColor: { value: new THREE.Color('#7EB5F5') },
        uPulseColor: { value: new THREE.Color('#F2F8FF') },
      },
      vertexShader: /* glsl */ `
        attribute float aLineT;
        attribute float aSeed;
        attribute float aAlpha;
        varying float vLineT;
        varying float vSeed;
        varying float vAlpha;
        void main() {
          vLineT = aLineT;
          vSeed = aSeed;
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uGlobalOpacity;
        uniform vec3 uBaseColor;
        uniform vec3 uPulseColor;
        varying float vLineT;
        varying float vSeed;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.005) discard;
          // Soft, calm, continuous glowing silk thread as the resting look for almost all lines
          float breathe = 0.88 + 0.12 * sin(uTime * 1.4 + vSeed * 11.0);
          float softWave = exp(-pow(min(abs(vLineT - fract(uTime * 0.16 + vSeed)), 1.0 - abs(vLineT - fract(uTime * 0.16 + vSeed))) * 2.6, 2.0)) * 0.22;

          // Only ~1–2 lines at a time carry a single bright electric-starlight current from 0 -> 1
          float cycle = fract(uTime * 0.085 + vSeed * 3.73);
          float isSpark = step(cycle, 0.12);
          float head = cycle / 0.12;
          float d = abs(vLineT - head);
          float sparkEnv = smoothstep(0.0, 0.15, head) * (1.0 - smoothstep(0.85, 1.0, head));
          float spark = isSpark * sparkEnv * exp(-pow(d * 11.0, 2.0));
          float halo = isSpark * sparkEnv * exp(-pow(d * 4.0, 2.0)) * 0.30;

          float energy = clamp(softWave + spark + halo, 0.0, 1.0);
          vec3 col = mix(uBaseColor, vec3(0.98, 0.99, 1.0), clamp(softWave * 0.65 + spark * 0.96 + halo * 0.5, 0.0, 1.0));
          float alpha = (0.34 + softWave * 0.28 + (spark + halo) * 0.68) * breathe * vAlpha * uGlobalOpacity;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const constellationLines = new THREE.LineSegments(lineGeo, lineMat);
  constellationLines.frustumCulled = false;
  root.add(constellationLines);

  // Subtle outer cosmic electric rays tapering and fading out into deep space
  // Desktop: 10 perimeter rays; Mobile: 5 airy directional rays matching the vertical composition
  const OUTER_COSMIC_RAYS = isMobile
    ? [
        { from: 'clapperboard', to: [-0.65, 3.65, -1.2] },
        { from: 'camcorder', to: [2.5, 2.05, -1.1] },
        { from: 'lens', to: [-2.55, -0.25, -1.2] },
        { from: 'laptop', to: [-0.25, -3.75, -1.1] },
        { from: 'globe', to: [2.35, -2.95, -1.1] },
      ]
    : [
        { from: 'mouse', to: [-5.8, 2.6, -1.8] },
        { from: 'camera', to: [-5.6, 1.4, -1.5] },
        { from: 'film-roll', to: [-2.8, 3.7, -1.9] },
        { from: 'clapperboard', to: [2.6, 3.8, -1.8] },
        { from: 'camcorder', to: [5.7, 2.3, -1.6] },
        { from: 'passport', to: [5.9, -0.9, -1.7] },
        { from: 'globe', to: [4.6, -3.1, -1.5] },
        { from: 'polaroid', to: [-4.7, -3.0, -1.6] },
        { from: 'lens', to: [-5.7, -1.2, -1.7] },
        { from: 'laptop', to: [-0.8, -3.7, -1.6] },
      ];
  const activeOuterRays = OUTER_COSMIC_RAYS
    .map((r) => ({ from: itemById.get(r.from), to: r.to }))
    .filter((r) => Boolean(r.from));

  const outerPositions = new Float32Array(activeOuterRays.length * 2 * 3);
  const outerT = new Float32Array(activeOuterRays.length * 2);
  const outerSeeds = new Float32Array(activeOuterRays.length * 2);
  const outerAlphas = new Float32Array(activeOuterRays.length * 2);
  for (let r = 0; r < activeOuterRays.length; r++) {
    outerT[r * 2] = 0.0;
    outerT[r * 2 + 1] = 1.0;
    const seed = (r * 0.29 + 0.13) % 1.0;
    outerSeeds[r * 2] = seed;
    outerSeeds[r * 2 + 1] = seed;
  }
  const outerLineGeo = trackGeo(new THREE.BufferGeometry());
  outerLineGeo.setAttribute('position', new THREE.BufferAttribute(outerPositions, 3));
  outerLineGeo.setAttribute('aLineT', new THREE.BufferAttribute(outerT, 1));
  outerLineGeo.setAttribute('aSeed', new THREE.BufferAttribute(outerSeeds, 1));
  outerLineGeo.setAttribute('aAlpha', new THREE.BufferAttribute(outerAlphas, 1));

  // Fine glowing electric-current rays that gently fade out toward the screen perimeter
  const outerLineMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uGlobalOpacity: { value: 0.44 },
        uBaseColor: { value: new THREE.Color('#74AAF0') },
        uPulseColor: { value: new THREE.Color('#EAF4FF') },
        // Mobile gets brighter base line + flowing starlight glints; desktop keeps the subtler look
        uSparkle: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        attribute float aLineT;
        attribute float aSeed;
        attribute float aAlpha;
        varying float vLineT;
        varying float vSeed;
        varying float vAlpha;
        void main() {
          vLineT = aLineT;
          vSeed = aSeed;
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uGlobalOpacity;
        uniform vec3 uBaseColor;
        uniform vec3 uPulseColor;
        uniform float uSparkle;
        varying float vLineT;
        varying float vSeed;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.005) discard;
          // Smooth outward fade to zero toward the viewport perimeter
          float taper = pow(clamp(1.0 - vLineT, 0.0, 1.0), 1.5);
          float breathe = 0.88 + 0.12 * sin(uTime * 1.4 + vSeed * 15.0);

          // Keep outer rays calm & continuous, with only an occasional single electric spark gliding outward
          float cycle = fract(uTime * 0.075 + vSeed * 4.17);
          float isSpark = step(cycle, 0.14);
          float head = cycle / 0.14;
          float d = abs(vLineT - head);
          float sparkEnv = smoothstep(0.0, 0.15, head) * (1.0 - smoothstep(0.85, 1.0, head));
          float spark = isSpark * sparkEnv * exp(-pow(d * 10.5, 2.0));
          float halo = isSpark * sparkEnv * exp(-pow(d * 3.8, 2.0)) * 0.28;

          vec3 col = mix(uBaseColor, vec3(0.98, 0.99, 1.0), clamp(spark * 0.95 + halo * 0.45, 0.0, 1.0));
          float alpha = (0.30 + (spark + halo) * 0.68) * breathe * taper * vAlpha * uGlobalOpacity;
          if (alpha <= 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const outerCosmicLines = new THREE.LineSegments(outerLineGeo, outerLineMat);
  outerCosmicLines.frustumCulled = false;
  root.add(outerCosmicLines);

  // Ultra-fine ambient deep-space stardust behind the constellation
  const starCount = isMobile ? 90 : 210;
  const bgStarPos = new Float32Array(starCount * 3);
  let sSeed = 51923;
  const sRand = () => {
    sSeed = (sSeed * 16807) % 2147483647;
    return (sSeed - 1) / 2147483646;
  };
  for (let i = 0; i < starCount; i++) {
    bgStarPos[i * 3] = (sRand() - 0.5) * 12.5;
    bgStarPos[i * 3 + 1] = (sRand() - 0.5) * 7.4;
    bgStarPos[i * 3 + 2] = -3.0 + sRand() * 2.6;
  }
  const bgStarGeo = trackGeo(new THREE.BufferGeometry());
  bgStarGeo.setAttribute('position', new THREE.BufferAttribute(bgStarPos, 3));
  const bgStarMat = trackMat(
    new THREE.PointsMaterial({
      map: starTex,
      size: isMobile ? 0.055 : 0.062,
      color: new THREE.Color('#CBE2FF'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const bgStars = new THREE.Points(bgStarGeo, bgStarMat);
  root.add(bgStars);

  let hoveredId = null;

  function setHoveredId(id) {
    hoveredId = id;
  }

  let lastElapsed = null;

  function update(progress, elapsed, reducedMotion) {
    const dt = lastElapsed === null ? 0 : clamp(elapsed - lastElapsed, 0, 0.05);
    lastElapsed = elapsed;

    if (progress < 0.28 || progress > 0.78) {
      root.visible = false;
      // Scrolled back above the icon stage: reset so icons fly in gracefully again next time
      if (progress < 0.28) {
        for (let i = 0; i < items.length; i++) items[i].emergeAnim = 0;
      }
      return;
    }
    root.visible = true;

    // Icons begin dissolving into the extended cosmic stardust burst at 62–74%
    const surfaceDissolve = smoothstep(0.62, 0.74, progress);
    const solidAlpha = 1 - surfaceDissolve;

    baseGlassMat.opacity = clamp(0.32 * solidAlpha, 0, 0.32);
    silverDetailMat.opacity = clamp(0.42 * solidAlpha, 0, 0.42);
    pearlFresnelMat.uniforms.uOpacity.value = clamp(0.58 * solidAlpha, 0, 0.58);

    const blink = reducedMotion ? 0.82 : Math.sin(elapsed * 4.6) > 0 ? 0.88 : 0.22;
    recMat.opacity = clamp(blink * solidAlpha, 0, 0.88);

    // Subtle cosmic starlight & deep-space dust fade in with the icons, dissolve with them
    const cosmosIn = smoothstep(0.30, 0.46, progress);
    starSpriteMat.opacity = clamp(0.58 * cosmosIn * solidAlpha, 0, 0.6);
    bgStarMat.opacity = clamp(0.45 * cosmosIn * solidAlpha, 0, 0.45);
    lineMat.uniforms.uTime.value = reducedMotion ? 0 : elapsed;
    lineMat.uniforms.uGlobalOpacity.value = clamp(0.75 * solidAlpha, 0, 0.75);
    outerLineMat.uniforms.uTime.value = reducedMotion ? 0 : elapsed;
    outerLineMat.uniforms.uGlobalOpacity.value = clamp((isMobile ? 0.78 : 0.62) * cosmosIn * solidAlpha, 0, 0.8);

    // Gentle 3D orbital parallax sway on mobile so front/mid/back depth layers read unmistakably in 3D
    if (isMobile && !reducedMotion) {
      root.rotation.y = Math.sin(elapsed * 0.34) * 0.24;
      root.rotation.x = Math.cos(elapsed * 0.26) * 0.08;
    } else {
      root.rotation.set(0, 0, 0);
    }

    let prevAnim = 1;
    for (let i = 0; i < items.length; i++) {
      const entry = items[i];
      const { spec, group, starSprite } = entry;
      // Scroll decides WHERE each icon should be; time decides HOW FAST it gets there.
      // A fast flick no longer launches every icon at once: each eases in over >= ~0.9s,
      // and waits until the previous icon is ~25% in, so they cascade one after another.
      const targetEmerge = smoothstep(spec.start, spec.end, progress);
      let anim = entry.emergeAnim;
      if (reducedMotion) {
        anim = targetEmerge;
      } else if (targetEmerge > anim) {
        if (prevAnim >= 0.25) {
          const diff = targetEmerge - anim;
          const step = Math.min(diff, Math.max(diff * (1 - Math.exp(-dt * 6)), dt * 0.3), dt / 0.9);
          anim += step;
        }
      } else {
        anim = Math.max(targetEmerge, anim - dt / 0.45);
      }
      entry.emergeAnim = anim;
      prevAnim = anim;
      const emerge = anim;
      entry.emerge = emerge;

      if (emerge <= 0.004 || solidAlpha <= 0.005) {
        group.visible = false;
        continue;
      }
      group.visible = true;

      const target = isMobile ? spec.mobilePos : spec.pos;
      const easeOut = 1 - Math.pow(1 - emerge, 3);

      const angle = elapsed * spec.orbitSpd + i * 1.45;
      const orbX = reducedMotion ? 0 : Math.cos(angle) * spec.orbitR;
      const orbY = reducedMotion ? 0 : Math.sin(angle * 0.9) * spec.orbitR;
      const orbZ = reducedMotion ? 0 : Math.sin(angle * 0.7) * spec.orbitR * 0.75;

      group.position.set(
        target[0] * easeOut + orbX,
        target[1] * easeOut + orbY,
        target[2] * easeOut + orbZ
      );

      const spin = reducedMotion ? 0 : elapsed * (0.24 + (i % 3) * 0.06);
      const launchTwist = (1 - easeOut) * 0.9;
      group.rotation.set(
        spec.rot[0] * easeOut + Math.sin(spin * 0.6) * 0.12,
        spec.rot[1] * easeOut + launchTwist + Math.cos(spin * 0.5) * 0.2,
        spec.rot[2] * easeOut + Math.sin(spin * 0.4) * 0.07
      );

      const targetHover = hoveredId === spec.id ? 1.15 : 1.0;
      entry.hoverScale += (targetHover - entry.hoverScale) * 0.14;

      // Gentle star twinkle pulse on each icon's celestial node
      const twinkle = reducedMotion ? 1 : 0.86 + 0.18 * Math.sin(elapsed * 2.1 + i * 1.7);
      starSprite.scale.setScalar(0.32 * twinkle * (hoveredId === spec.id ? 1.4 : 1));

      // 70% smaller miniature translucent glass celestial charms; mobile adds depth-based scale contrast
      const mobileFactor = isMobile ? 0.22 : 0.28;
      const depthBoost = isMobile ? clamp(1 + group.position.z * 0.14, 0.72, 1.28) : 1;
      const s = mobileFactor * depthBoost * (0.2 + easeOut * 0.8) * entry.hoverScale * (1 + surfaceDissolve * 0.08);
      group.scale.setScalar(Math.max(0.001, s));
    }

    // Update live 3D constellation star-lines with flowing electric light current
    const posArr = lineGeo.attributes.position.array;
    const alphaAttrArr = lineGeo.attributes.aAlpha.array;

    for (let e = 0; e < activeEdges.length; e++) {
      const [a, b] = activeEdges[e];
      const linkAlpha = Math.min(a.emerge, b.emerge);
      const vIdx = e * 6;
      const aIdx = e * 2;

      if (linkAlpha <= 0.02 || !a.group.visible || !b.group.visible) {
        posArr[vIdx] = posArr[vIdx + 1] = posArr[vIdx + 2] = 0;
        posArr[vIdx + 3] = posArr[vIdx + 4] = posArr[vIdx + 5] = 0;
        alphaAttrArr[aIdx] = 0;
        alphaAttrArr[aIdx + 1] = 0;
        continue;
      }

      posArr[vIdx] = a.group.position.x;
      posArr[vIdx + 1] = a.group.position.y;
      posArr[vIdx + 2] = a.group.position.z - 0.18;

      posArr[vIdx + 3] = b.group.position.x;
      posArr[vIdx + 4] = b.group.position.y;
      posArr[vIdx + 5] = b.group.position.z - 0.18;

      const isHighlighted = hoveredId === a.spec.id || hoveredId === b.spec.id;
      const intensity = linkAlpha * (isHighlighted ? 1.45 : 1.0);
      alphaAttrArr[aIdx] = intensity;
      alphaAttrArr[aIdx + 1] = intensity;
    }

    lineGeo.attributes.position.needsUpdate = true;
    lineGeo.attributes.aAlpha.needsUpdate = true;

    // Update subtle flowing electric outer rays fading out into deep space
    const oPosArr = outerLineGeo.attributes.position.array;
    const oAlphaArr = outerLineGeo.attributes.aAlpha.array;
    for (let r = 0; r < activeOuterRays.length; r++) {
      const { from, to } = activeOuterRays[r];
      const vIdx = r * 6;
      const aIdx = r * 2;
      const a = from.emerge;

      if (a <= 0.02 || !from.group.visible) {
        oPosArr[vIdx] = oPosArr[vIdx + 1] = oPosArr[vIdx + 2] = 0;
        oPosArr[vIdx + 3] = oPosArr[vIdx + 4] = oPosArr[vIdx + 5] = 0;
        oAlphaArr[aIdx] = 0;
        oAlphaArr[aIdx + 1] = 0;
        continue;
      }

      oPosArr[vIdx] = from.group.position.x;
      oPosArr[vIdx + 1] = from.group.position.y;
      oPosArr[vIdx + 2] = from.group.position.z - 0.2;

      // Desktop: stretch each ray along its direction so it crosses the window edge while
      // still visible (the shader taper reaches zero only far beyond the viewport).
      const reach = isMobile ? 1.0 : 1.9;
      oPosArr[vIdx + 3] = from.group.position.x + (to[0] - from.group.position.x) * reach;
      oPosArr[vIdx + 4] = from.group.position.y + (to[1] - from.group.position.y) * reach;
      oPosArr[vIdx + 5] = to[2];

      oAlphaArr[aIdx] = a;
      oAlphaArr[aIdx + 1] = a;
    }
    outerLineGeo.attributes.position.needsUpdate = true;
    outerLineGeo.attributes.aAlpha.needsUpdate = true;
  }

  return {
    root,
    items,
    setHoveredId,
    update,
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
