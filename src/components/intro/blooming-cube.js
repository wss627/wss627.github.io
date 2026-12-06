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
 * Ultra-fine sandblasted frost micro-roughness & normal maps (Approved Variation A).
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
 * Handcrafted organic rounded glass cube geometry (Approved Variation A).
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
 * Approved Variation A ("Smoked Quartz Frost") Organic Rounded Glass Cube
 * that dissolves directly and ethereally into surface particles on scroll (18–40%)
 * without breaking into rigid panels or flaps.
 */
export function createBloomingGlassSculpture(isMobile) {
  const S = 2.04;
  const half = S / 2;

  const root = new THREE.Group();
  const maps = createMicroFrostMaps(isMobile ? 256 : 512);
  const frontLabelTex = createFrontFaceLabelTexture();

  // Two-pass optical Smoked Quartz Frost materials (Variation A)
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

  const shellFresnelMat = new THREE.ShaderMaterial({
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

  const labelMat = new THREE.MeshBasicMaterial({
    map: frontLabelTex,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });

  // Handcrafted Smoked Quartz Organic Cube (Variation A exact geometry)
  const cubeGeo = createHandcraftedOrganicCube(S, 0.24, isMobile ? 8 : 14, 0.032, 0.048);

  const cBack = new THREE.Mesh(cubeGeo, shellBackMat);
  cBack.renderOrder = 1;
  root.add(cBack);

  const cBackRim = new THREE.Mesh(cubeGeo, shellBackFresnelMat);
  cBackRim.renderOrder = 2;
  root.add(cBackRim);

  const cFront = new THREE.Mesh(cubeGeo, shellFrontMat);
  cFront.renderOrder = 3;
  root.add(cFront);

  const cFrontRim = new THREE.Mesh(cubeGeo, shellFresnelMat);
  cFrontRim.scale.setScalar(1.0015);
  cFrontRim.renderOrder = 4;
  root.add(cFrontRim);

  // Etched front typography
  const labelGeo = new THREE.PlaneGeometry(S * 0.88, S * 0.88);
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.set(0, 0, half + 0.04);
  labelMesh.renderOrder = 5;
  root.add(labelMesh);

  function update(progress, elapsed, reducedMotion) {
    // Direct ethereal cube dissolution (18% -> 39%): no panels falling open!
    const cubeDissolve = smoothstep(0.18, 0.39, progress);
    const activeTime = reducedMotion ? 0 : elapsed;

    const alpha = 1 - cubeDissolve;
    root.visible = alpha > 0.004;

    shellBackMat.opacity = 0.22 * alpha;
    shellBackFresnelMat.uniforms.uStrength.value = 0.24 * alpha;
    shellFrontMat.opacity = 0.34 * alpha;
    // Grazing Fresnel rim lingers softly a beat longer as the body evaporates into mist
    const rimAlpha = 1 - smoothstep(0.22, 0.4, progress);
    shellFresnelMat.uniforms.uStrength.value = 0.62 * rimAlpha;

    // Front etched typography dissolves gently first (12-22%)
    labelMat.opacity = clamp(0.94 * (1 - smoothstep(0.12, 0.22, progress)), 0, 0.94);

    // Pronounced weightless zero-gravity vertical floating bob
    const floatY = (Math.sin(activeTime * 1.25) * 0.22 + Math.sin(activeTime * 0.62) * 0.05) * alpha;
    const baseY = 0.08 + cubeDissolve * 0.14;
    root.position.set(0, baseY + floatY, 0);

    return { bloom: cubeDissolve, surfaceDissolve: cubeDissolve, baseY };
  }

  return {
    root,
    panelMeshes: [cFront],
    update,
    dispose() {
      cubeGeo.dispose();
      labelGeo.dispose();
      shellBackMat.dispose();
      shellBackFresnelMat.dispose();
      shellFrontMat.dispose();
      shellFresnelMat.dispose();
      labelMat.dispose();
      if (maps) {
        maps.normalMap.dispose();
        maps.roughnessMap.dispose();
      }
      if (frontLabelTex) frontLabelTex.dispose();
    },
  };
}
