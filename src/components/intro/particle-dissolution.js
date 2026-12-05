import * as THREE from 'three';

function clamp(v, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Surface-Originating 3D Particle Dissolution Field.
 *
 * Samples points directly from the actual vertex geometry of the cube panels
 * and every 3D glass icon, transforming each sample by its parent mesh's live
 * `matrixWorld` so particles genuinely ignite ON the moving object surfaces,
 * detach with subtle turbulence, merge into one flowing blue-white luminous field,
 * and sweep cleanly across the viewport to reveal the real homepage.
 */
export function createSurfaceParticleField(cubeMeshes, iconItems, isMobile) {
  let seed = 77351;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Collect deterministic surface samples from each real mesh's BufferGeometry
  const samples = [];

  function sampleMesh(mesh, targetCount, isCube) {
    const posAttr = mesh.geometry?.attributes?.position;
    if (!posAttr || posAttr.count === 0) return;

    const normAttr = mesh.geometry?.attributes?.normal;
    const totalVerts = posAttr.count;

    for (let i = 0; i < targetCount; i++) {
      const vi = Math.floor(rand() * totalVerts);
      const localPos = new THREE.Vector3(
        posAttr.getX(vi),
        posAttr.getY(vi),
        posAttr.getZ(vi)
      );

      // Use actual surface normal when available for natural outward detachment
      const localNorm = normAttr
        ? new THREE.Vector3(normAttr.getX(vi), normAttr.getY(vi), normAttr.getZ(vi)).normalize()
        : localPos.clone().normalize();

      // Organic drift direction: outward + flowing rightward/upward current
      const driftDir = new THREE.Vector3(
        localNorm.x * 0.75 + (rand() - 0.32) * 2.2,
        localNorm.y * 0.75 + (rand() - 0.25) * 1.9,
        localNorm.z * 0.65 + (rand() - 0.5) * 1.6
      );

      samples.push({
        mesh,
        localPos,
        driftDir,
        phase: rand(), // staggers surface ignition & detachment smoothly
        turbulenceSeed: rand() * Math.PI * 2,
        size: isCube ? 1.5 + rand() * 3.1 : 1.4 + rand() * 2.8,
        colorMix: rand(), // blends cool white (#FFFFFF) -> ice blue (#8FC5FF) -> accent blue (#4E9BFF)
      });
    }
  }

  // Distribute particles proportionally across the 6 rounded cube panels
  const perCubePanel = isMobile ? 110 : 260;
  for (const m of cubeMeshes) {
    sampleMesh(m, perCubePanel, true);
  }

  // Distribute particles across every 3D icon's child meshes
  const perIconBudget = isMobile ? 55 : 125;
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
  const colors = new Float32Array(count * 3);

  const cWhite = new THREE.Color('#F2F7FF');
  const cIce = new THREE.Color('#9ED0FF');
  const cBlue = new THREE.Color('#4794FF');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const s = samples[i];
    sizes[i] = s.size;
    alphas[i] = 0;

    if (s.colorMix < 0.42) {
      tmpColor.lerpColors(cWhite, cIce, s.colorMix / 0.42);
    } else {
      tmpColor.lerpColors(cIce, cBlue, (s.colorMix - 0.42) / 0.58);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  // Crisp soft-circle luminous particle shader (no square pixels, no harsh bloom)
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float distScale = 24.0 / max(1.0, -mvPosition.z);
        gl_PointSize = aSize * distScale * uPixelRatio;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        if (vAlpha <= 0.005) discard;
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        // Soft core + airy luminous halo
        float core = smoothstep(0.5, 0.06, d);
        float alpha = pow(core, 1.65) * vAlpha;
        gl_FragColor = vec4(vColor, alpha);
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
    if (progress < 0.68 || progress >= 0.996) {
      points.visible = false;
      return;
    }
    points.visible = true;

    const posArr = geometry.attributes.position.array;
    const alphaArr = geometry.attributes.aAlpha.array;

    // 1. Surface ignition (68-76%)
    // 2. Detachment & drift (73-86%)
    // 3. Flowing blue-white field sweep across screen (82-96%)
    // 4. Clean fade into real homepage (92-99.5%)
    const globalFlow = smoothstep(0.81, 0.96, progress);
    const globalFadeOut = 1 - smoothstep(0.91, 0.992, progress);

    for (let i = 0; i < count; i++) {
      const s = samples[i];
      const pOffset = s.phase * 0.075;

      const ignite = smoothstep(0.68 + pOffset, 0.755 + pOffset, progress);
      const detach = smoothstep(0.73 + pOffset * 0.8, 0.87 + pOffset * 0.5, progress);
      const detachEased = detach * detach * (2 - detach);

      // Always anchor origin to the live world-space vertex of the cube/icon!
      tmpWorld.copy(s.localPos).applyMatrix4(s.mesh.matrixWorld);

      // Detach along surface normal + gentle curl-like sine turbulence
      const turbAmp = detachEased * (reducedMotion ? 0.15 : 0.42);
      const t = elapsed * 0.85 + s.turbulenceSeed;
      const turbX = Math.sin(t + tmpWorld.y * 1.1) * turbAmp;
      const turbY = Math.cos(t * 0.9 + tmpWorld.x * 1.1) * turbAmp;
      const turbZ = Math.sin(t * 0.7 + tmpWorld.z) * turbAmp * 0.6;

      // Flowing blue-white stream sweeping gently upward/rightward as homepage appears
      const streamX = globalFlow * (1.8 + s.phase * 2.8) * (s.colorMix > 0.5 ? 1 : -0.65);
      const streamY = globalFlow * (1.1 + s.phase * 2.2) + Math.sin(s.turbulenceSeed + globalFlow * 4.0) * globalFlow * 0.6;
      const streamZ = globalFlow * (1.4 - s.phase * 2.4);

      const idx = i * 3;
      posArr[idx] = tmpWorld.x + s.driftDir.x * detachEased * 1.45 + turbX + streamX;
      posArr[idx + 1] = tmpWorld.y + s.driftDir.y * detachEased * 1.35 + turbY + streamY;
      posArr[idx + 2] = tmpWorld.z + s.driftDir.z * detachEased * 1.15 + turbZ + streamZ;

      const shimmer = reducedMotion ? 1.0 : 0.76 + 0.24 * Math.sin(elapsed * 2.4 + s.turbulenceSeed);
      alphaArr[i] = clamp(ignite * globalFadeOut * shimmer * 0.88, 0, 0.92);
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
