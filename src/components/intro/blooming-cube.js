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
 * Height-map texture for outward-embossed front-face typography ("LUCY WANG / CREATIVE PORTFOLIO").
 * Drawn as crisp white alpha strokes so the glass-relief shader sculpts real 3D bevels & drop shadows.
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

  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 255, 255, 1.0)';
  const titleText = 'L U C Y   W A N G';
  ctx.font = '600 68px "Plus Jakarta Sans", "Space Grotesk", sans-serif';
  const titleWidth = ctx.measureText(titleText).width;
  ctx.fillText(titleText, size / 2, size * 0.456);

  // Enlarge CREATIVE PORTFOLIO and justify letter-spacing so left & right edges align flush with LUCY WANG
  const subChars = 'CREATIVE PORTFOLIO'.split('');
  ctx.font = '500 33px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
  const charWidths = subChars.map((ch) => ctx.measureText(ch).width);
  const rawSubWidth = charWidths.reduce((a, b) => a + b, 0);
  const extraGap = (titleWidth - rawSubWidth) / Math.max(1, subChars.length - 1);
  ctx.textAlign = 'left';
  let cursorX = size / 2 - titleWidth / 2;
  for (let i = 0; i < subChars.length; i++) {
    ctx.fillText(subChars[i], cursorX, size * 0.562);
    cursorX += charWidths[i] + extraGap;
  }

  const tex = new THREE.CanvasTexture(canvas);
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

  // Outward-embossed frosted glass relief shader for front-face typography ("LUCY WANG / CREATIVE PORTFOLIO")
  const labelMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: frontLabelTex },
      uOpacity: { value: 1.0 },
      uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform vec2 uTexel;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;

      void main() {
        float hC = texture2D(uMap, vUv).a;

        // Fine multi-tap height gradient tailored to crisp raised letter strokes
        vec2 step1 = uTexel * 1.4;
        vec2 step2 = uTexel * 3.0;
        float hL = texture2D(uMap, vUv - vec2(step1.x, 0.0)).a * 0.65 + texture2D(uMap, vUv - vec2(step2.x, 0.0)).a * 0.35;
        float hR = texture2D(uMap, vUv + vec2(step1.x, 0.0)).a * 0.65 + texture2D(uMap, vUv + vec2(step2.x, 0.0)).a * 0.35;
        float hD = texture2D(uMap, vUv - vec2(0.0, step1.y)).a * 0.65 + texture2D(uMap, vUv - vec2(0.0, step2.y)).a * 0.35;
        float hU = texture2D(uMap, vUv + vec2(0.0, step1.y)).a * 0.65 + texture2D(uMap, vUv + vec2(0.0, step2.y)).a * 0.35;

        float gx = hL - hR;
        float gy = hD - hU;
        vec2 lightDir2D = normalize(vec2(-0.65, 0.76));
        float bevel = clamp((gx * lightDir2D.x + gy * lightDir2D.y) * 2.3, -1.0, 1.0);

        float raisedMask = smoothstep(0.08, 0.72, hC);
        float outsideMask = 1.0 - raisedMask;

        // Crisp specular highlight on the upper-left raised letter bevels
        float highlight = max(bevel, 0.0) * smoothstep(0.05, 0.55, hC);

        // Soft drop shadow cast toward bottom-right onto the Smoked Quartz glass
        vec2 shadowOff1 = lightDir2D * (uTexel * 4.5);
        vec2 shadowOff2 = lightDir2D * (uTexel * 9.0);
        float castShadow = (
          texture2D(uMap, vUv + shadowOff1).a * 0.65 +
          texture2D(uMap, vUv + shadowOff2).a * 0.35
        ) * outsideMask;
        float bevelShadow = max(-bevel, 0.0) * (0.3 + 0.7 * outsideMask);
        float shadow = clamp(castShadow * 0.65 + bevelShadow * 0.45, 0.0, 1.0);

        float ndotv = clamp(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0, 1.0);
        float sheen = 0.88 + 0.32 * pow(1.0 - ndotv, 1.4);

        vec3 baseCol = vec3(0.86, 0.92, 0.99);
        vec3 hiCol = vec3(1.0, 1.0, 1.0);
        vec3 shCol = vec3(0.02, 0.05, 0.11);

        float bodyAlpha = raisedMask * 0.48;
        float hiAlpha = highlight * 0.76 * sheen;
        float shAlpha = shadow * 0.62;

        float totalAlpha = clamp(bodyAlpha + hiAlpha + shAlpha, 0.0, 0.96) * uOpacity;
        if (totalAlpha <= 0.004) discard;

        vec3 col = (baseCol * bodyAlpha + hiCol * hiAlpha + shCol * shAlpha) / max(bodyAlpha + hiAlpha + shAlpha, 0.001);
        gl_FragColor = vec4(col, totalAlpha);
      }
    `,
    transparent: true,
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

  // Right face (+X): User's silhouette sculpted as a semi-transparent frosted glass bas-relief (浮雕)
  // using multi-tap height-map bevel normals for lit upper-left rims & subtle recessed shadows.
  const rightSilhouetteMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null },
      uOpacity: { value: 1.0 },
      uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform vec2 uTexel;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;

      void main() {
        float hC = texture2D(uMap, vUv).r;

        // 3-scale height gradient for a deep, deeply-extruded transparent crystal glass relief
        vec2 s1 = uTexel * 2.2;
        vec2 s2 = uTexel * 6.0;
        vec2 s3 = uTexel * 12.5;
        float hL =
          texture2D(uMap, vUv - vec2(s1.x, 0.0)).r * 0.45 +
          texture2D(uMap, vUv - vec2(s2.x, 0.0)).r * 0.35 +
          texture2D(uMap, vUv - vec2(s3.x, 0.0)).r * 0.20;
        float hR =
          texture2D(uMap, vUv + vec2(s1.x, 0.0)).r * 0.45 +
          texture2D(uMap, vUv + vec2(s2.x, 0.0)).r * 0.35 +
          texture2D(uMap, vUv + vec2(s3.x, 0.0)).r * 0.20;
        float hD =
          texture2D(uMap, vUv - vec2(0.0, s1.y)).r * 0.45 +
          texture2D(uMap, vUv - vec2(0.0, s2.y)).r * 0.35 +
          texture2D(uMap, vUv - vec2(0.0, s3.y)).r * 0.20;
        float hU =
          texture2D(uMap, vUv + vec2(0.0, s1.y)).r * 0.45 +
          texture2D(uMap, vUv + vec2(0.0, s2.y)).r * 0.35 +
          texture2D(uMap, vUv + vec2(0.0, s3.y)).r * 0.20;

        // Outward-extruded crystal normal: upper-left catches bright specular light, lower-right casts deep shadow
        float gx = hL - hR;
        float gy = hD - hU;
        float edgeMag = clamp(length(vec2(gx, gy)) * 1.9, 0.0, 1.0);
        vec2 lightDir2D = normalize(vec2(-0.65, 0.76));
        float bevel = clamp((gx * lightDir2D.x + gy * lightDir2D.y) * 2.6, -1.0, 1.0);

        float raisedMask = smoothstep(0.08, 0.72, hC);
        float outsideMask = 1.0 - raisedMask;

        // Intense glossy crystal highlight along the raised upper-left bevel
        float highlight = pow(max(bevel, 0.0), 0.85) * smoothstep(0.04, 0.52, hC);
        // Subtle secondary glass refraction rim so every hair/face contour stays legible even perpendicular to light
        float refractRim = edgeMag * (0.28 + 0.22 * raisedMask);

        // Deep outward cast drop shadow thrown onto the Smoked Quartz cube toward bottom-right
        vec2 shOff1 = lightDir2D * (uTexel * 7.5);
        vec2 shOff2 = lightDir2D * (uTexel * 15.0);
        vec2 shOff3 = lightDir2D * (uTexel * 22.0);
        float castShadow = (
          texture2D(uMap, vUv + shOff1).r * 0.50 +
          texture2D(uMap, vUv + shOff2).r * 0.32 +
          texture2D(uMap, vUv + shOff3).r * 0.18
        ) * outsideMask;
        float bevelShadow = max(-bevel, 0.0) * (0.28 + 0.72 * outsideMask);
        float shadow = clamp(castShadow * 0.72 + bevelShadow * 0.52, 0.0, 1.0);

        // Grazing-angle glass sheen as the user rotates the cube
        float ndotv = clamp(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0, 1.0);
        float sheen = 0.9 + 0.42 * pow(1.0 - ndotv, 1.35);

        // Nearly 100% transparent body (whisper-thin 0.06 glass sheen) so the relief reads as pure molded crystal
        vec3 glassTint = vec3(0.82, 0.91, 1.0);
        vec3 hiCol = vec3(1.0, 1.0, 1.0);
        vec3 shCol = vec3(0.015, 0.035, 0.085);

        float bodyAlpha = raisedMask * 0.065;
        float rimAlpha = refractRim * 0.26 * sheen;
        float hiAlpha = highlight * 0.88 * sheen;
        float shAlpha = shadow * 0.68;

        float weightSum = bodyAlpha + rimAlpha + hiAlpha + shAlpha;
        float totalAlpha = clamp(weightSum, 0.0, 0.94) * uOpacity;
        if (totalAlpha <= 0.004) discard;

        vec3 col = (glassTint * (bodyAlpha + rimAlpha) + hiCol * hiAlpha + shCol * shAlpha) / max(weightSum, 0.001);
        gl_FragColor = vec4(col, totalAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const baseUrl = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  const silhouetteUrl = `${baseUrl.replace(/\/?$/, '/')}intro/lucy-silhouette-mask.jpg?v=2`;
  const texLoader = new THREE.TextureLoader();
  let rightSilhouetteTex = null;
  texLoader.load(silhouetteUrl, (tex) => {
    tex.anisotropy = 8;
    rightSilhouetteTex = tex;
    rightSilhouetteMat.uniforms.uMap.value = tex;
    rightSilhouetteMat.needsUpdate = true;
  });

  const rightLabelGeo = new THREE.PlaneGeometry(S * 0.65, S * 0.65);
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

    // Front glass-relief typography & right-face glass relief fade gently as cube melts (10-19%)
    const faceArtFade = clamp(1 - smoothstep(0.10, 0.19, progress), 0, 1);
    labelMat.uniforms.uOpacity.value = faceArtFade;
    rightSilhouetteMat.uniforms.uOpacity.value = faceArtFade;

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
