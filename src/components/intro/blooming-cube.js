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
  ctx.font = '500 66px "Plus Jakarta Sans", "Space Grotesk", sans-serif';
  ctx.fillStyle = 'rgba(248, 251, 255, 0.94)';
  ctx.fillText('L U C Y   W A N G', size / 2, size * 0.455);

  ctx.shadowBlur = 4;
  ctx.font = '400 22px "Space Grotesk", "DM Mono", sans-serif';
  ctx.fillStyle = 'rgba(214, 226, 244, 0.82)';
  ctx.fillText('C R E A T I V E   P O R T F O L I O', size / 2, size * 0.545);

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

  // Shared organic top-down melt uniforms (uMeltY sweeps from top +1.35 -> bottom -1.35 in local cube space)
  const meltUniforms = {
    uMeltY: { value: 1.6 },
    uTime: { value: 0 },
  };

  // Inject soft wavy top-down melting fade into MeshPhysicalMaterial without breaking PBR reflections
  function applyOrganicMeltShader(mat) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uMeltY = meltUniforms.uMeltY;
      shader.uniforms.uTime = meltUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vMeltLocalPos;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vMeltLocalPos = position;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uMeltY;
          uniform float uTime;
          varying vec3 vMeltLocalPos;`
        )
        .replace(
          '#include <dithering_fragment>',
          `float meltWave = sin(vMeltLocalPos.x * 2.6 + uTime * 1.3) * 0.14 + cos(vMeltLocalPos.z * 2.4 - uTime * 1.1) * 0.12;
          float meltLine = uMeltY + meltWave;
          float meltMask = smoothstep(meltLine + 0.34, meltLine - 0.24, vMeltLocalPos.y);
          if (meltMask <= 0.004) discard;
          gl_FragColor.a *= meltMask;
          #include <dithering_fragment>`
        );
    };
    mat.customProgramCacheKey = () => 'smoked-quartz-top-melt-v1';
  }

  // Two-pass optical Smoked Quartz Frost materials (Variation A) with organic top-down melt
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
  applyOrganicMeltShader(shellBackMat);

  const shellBackFresnelMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#9AB8DC') },
      uStrength: { value: 0.24 },
      uPower: { value: 2.2 },
      uMeltY: meltUniforms.uMeltY,
      uTime: meltUniforms.uTime,
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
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
      uniform float uMeltY;
      uniform float uTime;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec3 vLocalPos;
      void main() {
        float meltWave = sin(vLocalPos.x * 2.6 + uTime * 1.3) * 0.14 + cos(vLocalPos.z * 2.4 - uTime * 1.1) * 0.12;
        float meltMask = smoothstep(uMeltY + meltWave + 0.34, uMeltY + meltWave - 0.24, vLocalPos.y);
        if (meltMask <= 0.004) discard;
        float ndotv = clamp(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0, 1.0);
        gl_FragColor = vec4(uColor, pow(1.0 - ndotv, uPower) * uStrength * meltMask);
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
  applyOrganicMeltShader(shellFrontMat);

  const shellFresnelMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#CBE0FA') },
      uStrength: { value: 0.62 },
      uPower: { value: 2.35 },
      uLightDir: { value: new THREE.Vector3(0.58, 0.72, 0.38).normalize() },
      uMeltY: meltUniforms.uMeltY,
      uTime: meltUniforms.uTime,
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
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
      uniform float uMeltY;
      uniform float uTime;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      varying vec3 vLocalPos;
      void main() {
        float meltWave = sin(vLocalPos.x * 2.6 + uTime * 1.3) * 0.14 + cos(vLocalPos.z * 2.4 - uTime * 1.1) * 0.12;
        float meltLine = uMeltY + meltWave;
        float meltMask = smoothstep(meltLine + 0.34, meltLine - 0.24, vLocalPos.y);
        if (meltMask <= 0.004) discard;
        // Subtle luminous sheen right along the melting rim
        float rimGlow = exp(-pow((vLocalPos.y - meltLine) * 4.5, 2.0)) * 0.28;
        float ndotv = clamp(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, uPower);
        float lightMod = 0.28 + 0.72 * clamp(dot(normalize(vNormalW), uLightDir) * 0.5 + 0.5, 0.0, 1.0);
        gl_FragColor = vec4(uColor, (fresnel * uStrength * lightMod + rimGlow) * meltMask);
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

  // Right face (+X): User's silhouette artwork with WHITE made transparent (and outside of circle transparent),
  // leaving the crisp dark ink hair, sunglasses, ear & shoulder lines directly on the Smoked Quartz glass!
  const rightSilhouetteMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null },
      uOpacity: { value: 0.92 },
      uInkColor: { value: new THREE.Color('#090E18') },
      uRingColor: { value: new THREE.Color('#DCEBFF') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform vec3 uInkColor;
      uniform vec3 uRingColor;
      varying vec2 vUv;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
        float dist = length(vUv - vec2(0.5));

        // Clip cleanly to the inner circle (radius ~0.456 of the square image) so outer corners stay transparent
        float insideCircle = smoothstep(0.458, 0.448, dist);
        // White pixels -> transparent (0.0), dark ink pixels -> opaque (1.0)
        float darkInk = smoothstep(0.62, 0.28, luma) * insideCircle;

        // Whisper-delicate circular rim framing the silhouette cleanly on the frosted glass
        float ring = exp(-pow((dist - 0.456) * 210.0, 2.0)) * 0.42;

        float finalAlpha = clamp(darkInk + ring, 0.0, 1.0) * uOpacity;
        if (finalAlpha <= 0.005) discard;

        vec3 col = mix(uInkColor, uRingColor, clamp(ring / max(finalAlpha / max(uOpacity, 0.001), 0.001), 0.0, 1.0));
        gl_FragColor = vec4(col, finalAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const baseUrl = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  const silhouetteUrl = `${baseUrl.replace(/\/?$/, '/')}intro/lucy-silhouette-mask.jpg`;
  const texLoader = new THREE.TextureLoader();
  let rightSilhouetteTex = null;
  texLoader.load(silhouetteUrl, (tex) => {
    tex.anisotropy = 8;
    rightSilhouetteTex = tex;
    rightSilhouetteMat.uniforms.uMap.value = tex;
    rightSilhouetteMat.needsUpdate = true;
  });

  const rightLabelGeo = new THREE.PlaneGeometry(S * 0.74, S * 0.74);
  const rightLabelMesh = new THREE.Mesh(rightLabelGeo, rightSilhouetteMat);
  rightLabelMesh.position.set(half + 0.04, 0, 0);
  rightLabelMesh.rotation.y = Math.PI / 2;
  rightLabelMesh.renderOrder = 5;
  root.add(rightLabelMesh);

  function update(progress, elapsed, reducedMotion) {
    // Organic top-to-bottom melting dissolution (14% -> 35%)
    const cubeDissolve = smoothstep(0.14, 0.35, progress);
    const activeTime = reducedMotion ? 0 : elapsed;

    // Sweep wavy melt plane smoothly from above top (+1.55) down past bottom (-1.55)
    meltUniforms.uMeltY.value = THREE.MathUtils.lerp(1.55, -1.55, cubeDissolve);
    meltUniforms.uTime.value = activeTime;

    const alpha = 1 - smoothstep(0.28, 0.37, progress);
    root.visible = cubeDissolve < 0.995 && alpha > 0.004;

    shellBackMat.opacity = 0.22 * alpha;
    shellBackFresnelMat.uniforms.uStrength.value = 0.24 * alpha;
    shellFrontMat.opacity = 0.34 * alpha;
    shellFresnelMat.uniforms.uStrength.value = 0.62 * alpha;

    // Front etched typography & right-face silhouette medallion fade gently as cube melts (10-19%)
    const faceArtFade = clamp(1 - smoothstep(0.10, 0.19, progress), 0, 1);
    labelMat.opacity = 0.94 * faceArtFade;
    rightSilhouetteMat.uniforms.uOpacity.value = 0.92 * faceArtFade;

    // Pronounced weightless zero-gravity vertical floating bob
    const floatY = (Math.sin(activeTime * 1.25) * 0.22 + Math.sin(activeTime * 0.62) * 0.05) * (1 - cubeDissolve);
    const baseY = 0.08 - cubeDissolve * 0.06;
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
      rightLabelGeo.dispose();
      shellBackMat.dispose();
      shellBackFresnelMat.dispose();
      shellFrontMat.dispose();
      shellFresnelMat.dispose();
      labelMat.dispose();
      rightSilhouetteMat.dispose();
      if (rightSilhouetteTex) rightSilhouetteTex.dispose();
      if (maps) {
        maps.normalMap.dispose();
        maps.roughnessMap.dispose();
      }
      if (frontLabelTex) frontLabelTex.dispose();
    },
  };
}
