import * as THREE from 'three';

function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Two-Stage Surface-Originating 3D Particle Dissolution Field:
 *  - Stage A (15–46%): Particles ignite directly on the organic Smoked Quartz cube's
 *    live vertices as the cube itself dissolves directly into a luminous mist cloud!
 *  - Stage B (68–99%): Particles ignite directly on all 12 translucent 3D icons' live
 *    vertices, detach with gentle turbulence, and sweep across the screen as one flowing
 *    blue-white particle field to reveal the real portfolio homepage.
 */
export function createSurfaceParticleField(cubeMeshes, iconItems, isMobile) {
  let seed = 77351;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const samples = [];

  function sampleMesh(mesh, targetCount, isCube) {
    const geo = mesh.geometry;
    const posAttr = geo?.attributes?.position;
    if (!posAttr || posAttr.count === 0) return;

    const indexAttr = geo.index;
    const triCount = indexAttr ? indexAttr.count / 3 : Math.floor(posAttr.count / 3);
    if (triCount <= 0) return;

    // Area-weighted CDF across all triangles so particles distribute evenly over
    // faces AND rounded corners (never clumping at high-density corner fillets!)
    const areas = new Float32Array(triCount);
    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();
    const ab = new THREE.Vector3();
    const ac = new THREE.Vector3();
    const cross = new THREE.Vector3();
    let totalArea = 0;

    for (let t = 0; t < triCount; t++) {
      const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
      const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
      vA.fromBufferAttribute(posAttr, i0);
      vB.fromBufferAttribute(posAttr, i1);
      vC.fromBufferAttribute(posAttr, i2);
      ab.subVectors(vB, vA);
      ac.subVectors(vC, vA);
      totalArea += cross.crossVectors(ab, ac).length() * 0.5;
      areas[t] = totalArea;
    }

    if (totalArea <= 0) return;

    for (let i = 0; i < targetCount; i++) {
      const rArea = rand() * totalArea;
      // Binary search for triangle index
      let lo = 0;
      let hi = triCount - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (areas[mid] < rArea) lo = mid + 1;
        else hi = mid;
      }

      const i0 = indexAttr ? indexAttr.getX(lo * 3) : lo * 3;
      const i1 = indexAttr ? indexAttr.getX(lo * 3 + 1) : lo * 3 + 1;
      const i2 = indexAttr ? indexAttr.getX(lo * 3 + 2) : lo * 3 + 2;
      vA.fromBufferAttribute(posAttr, i0);
      vB.fromBufferAttribute(posAttr, i1);
      vC.fromBufferAttribute(posAttr, i2);

      // Uniform barycentric point inside triangle
      let r1 = rand();
      let r2 = rand();
      if (r1 + r2 > 1) {
        r1 = 1 - r1;
        r2 = 1 - r2;
      }
      const localPos = new THREE.Vector3()
        .copy(vA)
        .addScaledVector(ab.subVectors(vB, vA), r1)
        .addScaledVector(ac.subVectors(vC, vA), r2);

      const localNorm = cross.crossVectors(ab, ac).normalize();

      const driftDir = new THREE.Vector3(
        localNorm.x * 0.85 + (rand() - 0.5) * 1.9,
        localNorm.y * 0.85 + (rand() - 0.35) * 1.6,
        localNorm.z * 0.7 + (rand() - 0.5) * 1.4
      );

      const isTwinkleStar = !isCube && rand() < (isMobile ? 0.095 : 0.08);
      // For cube particles, order ignition from TOP (+1.05) -> BOTTOM (-1.05) to match the melting wavefront!
      const topDownPhase = isCube
        ? clamp((1.08 - localPos.y) / 2.16, 0, 1) * 0.78 + rand() * 0.22
        : rand();

      samples.push({
        mesh,
        isCube,
        isTwinkleStar,
        localPos,
        driftDir: isCube
          ? new THREE.Vector3(
              localNorm.x * 0.65 + (rand() - 0.5) * 1.6,
              0.55 + Math.abs(localNorm.y) * 0.75 + rand() * 1.1, // melted stardust rises softly upward!
              localNorm.z * 0.65 + (rand() - 0.5) * 1.3
            )
          : driftDir,
        phase: topDownPhase,
        turbulenceSeed: rand() * Math.PI * 2,
        twinkleSpeed: 3.2 + rand() * 4.4,
        // Powdery fine sand grains + bright twinkling star glints
        size: isTwinkleStar
          ? 1.5 + rand() * 1.4
          : isCube
          ? 0.42 + rand() * 0.85
          : 0.36 + rand() * 0.78,
        colorMix: isTwinkleStar ? rand() * 0.25 : rand(),
      });
    }
  }

  // Dense, powdery fine-sand sampling across the Smoked Quartz cube surface
  const cubeBudget = isMobile ? 1650 : 4200;
  const perCubeMesh = Math.max(120, Math.round(cubeBudget / Math.max(1, cubeMeshes.length)));
  for (const m of cubeMeshes) {
    sampleMesh(m, perCubeMesh, true);
  }

  // Fine sand-grain surface sampling across all 12 miniature 3D icons
  const perIconBudget = isMobile ? 145 : 320;
  for (const entry of iconItems) {
    const childMeshes = [];
    entry.group.traverse((obj) => {
      if (obj.isMesh && obj.geometry?.attributes?.position) {
        childMeshes.push(obj);
      }
    });
    if (childMeshes.length === 0) continue;
    const perMesh = Math.max(8, Math.round(perIconBudget / childMeshes.length));
    for (const cm of childMeshes) {
      sampleMesh(cm, perMesh, false);
    }
  }

  const count = samples.length;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const sparkles = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  const cWhite = new THREE.Color('#F2F7FF');
  const cIce = new THREE.Color('#A6C9F5');
  const cBlue = new THREE.Color('#5A9BFF');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const s = samples[i];
    sizes[i] = s.size;
    alphas[i] = 0;
    sparkles[i] = s.isTwinkleStar ? 1.0 : 0.0;

    if (s.colorMix < 0.45) {
      tmpColor.lerpColors(cWhite, cIce, s.colorMix / 0.45);
    } else {
      tmpColor.lerpColors(cIce, cBlue, (s.colorMix - 0.45) / 0.55);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('aSparkle', new THREE.BufferAttribute(sparkles, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uSizeBoost: { value: isMobile ? 1.18 : 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aSparkle;
      attribute vec3 aColor;
      uniform float uPixelRatio;
      uniform float uSizeBoost;
      varying float vAlpha;
      varying float vSparkle;
      varying vec3 vColor;

      void main() {
        vAlpha = aAlpha;
        vSparkle = aSparkle;
        vColor = aColor;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float distScale = (12.5 * uSizeBoost) / max(1.0, -mvPosition.z);
        gl_PointSize = max(1.15, aSize * distScale * uPixelRatio);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vSparkle;
      varying vec3 vColor;

      void main() {
        if (vAlpha <= 0.005) discard;
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;

        float core = smoothstep(0.5, 0.06, d);
        float shape = pow(core, 1.65);

        // Crisp 4-point celestial star glint for twinkling accent stars
        if (vSparkle > 0.5) {
          float crossH = exp(-abs(c.y) * 18.0) * smoothstep(0.5, 0.0, abs(c.x));
          float crossV = exp(-abs(c.x) * 18.0) * smoothstep(0.5, 0.0, abs(c.y));
          float pinpoint = smoothstep(0.24, 0.0, d);
          shape = clamp(pinpoint * 1.15 + (crossH + crossV) * 0.72, 0.0, 1.0);
        }

        gl_FragColor = vec4(vColor, shape * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;

  const tmpWorld = new THREE.Vector3();

  function update(progress, elapsed, reducedMotion) {
    const cubeActive = progress >= 0.13 && progress <= 0.46;
    const iconsActive = progress >= 0.58 && progress < 0.996;

    if (!cubeActive && !iconsActive) {
      points.visible = false;
      return;
    }
    points.visible = true;

    const posArr = geometry.attributes.position.array;
    const alphaArr = geometry.attributes.aAlpha.array;

    // Extended cosmic stardust explosion & slow, unhurried flow into the live homepage (58% -> 99.5%)
    const iconFlow = smoothstep(0.72, 0.97, progress);
    const iconFadeOut = 1 - smoothstep(0.91, 0.995, progress);

    for (let i = 0; i < count; i++) {
      const s = samples[i];
      const idx = i * 3;

      if (s.isCube) {
        if (!cubeActive) {
          alphaArr[i] = 0;
          continue;
        }
        // Cube dissolves directly into fine sand stardust (14–42%)
        const pOff = s.phase * 0.06;
        const ignite = smoothstep(0.13 + pOff, 0.22 + pOff, progress);
        const detach = smoothstep(0.18 + pOff * 0.7, 0.38 + pOff * 0.5, progress);
        const detachEased = detach * detach * (2 - detach);
        const fadeOut = 1 - smoothstep(0.32 + pOff * 0.6, 0.43 + pOff * 0.4, progress);

        tmpWorld.copy(s.localPos).applyMatrix4(s.mesh.matrixWorld);

        const turbAmp = detachEased * (reducedMotion ? 0.14 : 0.45);
        const t = elapsed * 0.85 + s.turbulenceSeed;
        const turbX = Math.sin(t + tmpWorld.y * 1.1) * turbAmp;
        const turbY = Math.cos(t * 0.9 + tmpWorld.x * 1.1) * turbAmp;
        const turbZ = Math.sin(t * 0.7 + tmpWorld.z) * turbAmp * 0.6;

        posArr[idx] = tmpWorld.x + s.driftDir.x * detachEased * 1.5 + turbX;
        posArr[idx + 1] = tmpWorld.y + s.driftDir.y * detachEased * 1.35 + turbY;
        posArr[idx + 2] = tmpWorld.z + s.driftDir.z * detachEased * 1.15 + turbZ;

        const shimmer = reducedMotion ? 1.0 : 0.76 + 0.24 * Math.sin(elapsed * 2.4 + s.turbulenceSeed);
        alphaArr[i] = clamp(ignite * fadeOut * shimmer * 0.86, 0, 0.9);
      } else {
        if (!iconsActive) {
          alphaArr[i] = 0;
          continue;
        }
        // 12 3D icons ignite & explode into an expansive, lingering powdery stardust field (58–99.5%)
        const pOff = s.phase * 0.09;
        const ignite = smoothstep(0.58 + pOff, 0.67 + pOff, progress);
        const detach = smoothstep(0.63 + pOff * 0.8, 0.85 + pOff * 0.5, progress);
        const detachEased = detach * detach * (2 - detach);

        tmpWorld.copy(s.localPos).applyMatrix4(s.mesh.matrixWorld);

        const turbAmp = detachEased * (reducedMotion ? 0.15 : 0.55);
        const t = elapsed * 0.75 + s.turbulenceSeed;
        const turbX = Math.sin(t + tmpWorld.y * 1.0) * turbAmp;
        const turbY = Math.cos(t * 0.85 + tmpWorld.x * 1.0) * turbAmp;
        const turbZ = Math.sin(t * 0.65 + tmpWorld.z) * turbAmp * 0.65;

        const streamX = iconFlow * (2.2 + s.phase * 3.4) * (s.colorMix > 0.5 ? 1 : -0.75);
        const streamY = iconFlow * (1.3 + s.phase * 2.6) + Math.sin(s.turbulenceSeed + iconFlow * 4.2) * iconFlow * 0.7;
        const streamZ = iconFlow * (1.6 - s.phase * 2.8);

        posArr[idx] = tmpWorld.x + s.driftDir.x * detachEased * 1.85 + turbX + streamX;
        posArr[idx + 1] = tmpWorld.y + s.driftDir.y * detachEased * 1.65 + turbY + streamY;
        posArr[idx + 2] = tmpWorld.z + s.driftDir.z * detachEased * 1.35 + turbZ + streamZ;

        const shimmer = reducedMotion
          ? 1.0
          : s.isTwinkleStar
          ? 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * s.twinkleSpeed + s.turbulenceSeed), 3.0)
          : 0.74 + 0.26 * Math.sin(elapsed * 2.2 + s.turbulenceSeed);
        const maxPeak = s.isTwinkleStar ? 1.0 : 0.88;
        alphaArr[i] = clamp(ignite * iconFadeOut * shimmer * maxPeak, 0, 1.0);
      }
    }

    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.aAlpha.needsUpdate = true;
  }

  return {
    points,
    update,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
