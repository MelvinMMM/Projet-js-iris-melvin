import * as THREE from 'three';

const RING_SEGMENTS = 28;
const RING_INNER_RATIO = 0.82;
const RING_ALTITUDE = 0.008;
const MAX_RADIUS_DEG = 1.35;

const VERTEX_SHADER = `
  attribute vec3 aColor;
  attribute vec2 aPulse;

  uniform float uTime;
  uniform float uCurveR;
  uniform float uMaxAngle;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float t = fract(uTime / aPulse.y + aPulse.x);
    float ang = t * uMaxAngle;
    float ringR = uCurveR * sin(ang);
    float sagZ = uCurveR * (1.0 - cos(ang));

    vec3 transformed = vec3(position.xy * ringR, sagZ);
    vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    vColor = aColor;
    vAlpha = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.45, 1.0, t)) * 0.85;
  }
`;

const FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.01) discard;
    gl_FragColor = vec4(vColor, vAlpha);
  }
`;

function polar2Cartesian(lat, lng, globeRadius, relAltitude) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((90 - lng) * Math.PI) / 180;
  const r = globeRadius * (1 + relAltitude);
  const phiSin = Math.sin(phi);
  return {
    x: r * phiSin * Math.cos(theta),
    y: r * Math.cos(phi),
    z: r * phiSin * Math.sin(theta)
  };
}

/**
 * GPU-instanced pulsing rings layer.
 * Renders all event rings in 1 single draw call with zero per-frame allocations or GC churn.
 */
export function createPulsingRingsLayer(earth) {
  const globeRadius = earth.getGlobeRadius();
  const curveR = globeRadius * (1 + RING_ALTITUDE);
  const maxAngle = (MAX_RADIUS_DEG * Math.PI) / 180;

  const baseGeometry = new THREE.RingGeometry(RING_INNER_RATIO, 1.0, RING_SEGMENTS);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uCurveR: { value: curveR },
      uMaxAngle: { value: maxAngle }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const dummy = new THREE.Object3D();
  const tempColor = new THREE.Color();
  const globeCenter = new THREE.Vector3(0, 0, 0);

  let mesh = null;
  let capacity = 0;
  let colorAttr = null;
  let pulseAttr = null;

  function allocateMesh(requiredCapacity) {
    if (mesh) {
      earth.scene().remove(mesh);
      mesh.geometry.dispose();
    }

    capacity = Math.max(requiredCapacity, 64);
    const geometry = baseGeometry.clone();

    colorAttr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    pulseAttr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
    geometry.setAttribute('aColor', colorAttr);
    geometry.setAttribute('aPulse', pulseAttr);

    mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    // Skip raycasting completely on decorative rings
    mesh.raycast = () => {};

    earth.scene().add(mesh);
  }

  function setMarkers(markers) {
    const count = markers.length;
    if (count === 0) {
      if (mesh) mesh.count = 0;
      return;
    }

    if (!mesh || count > capacity) {
      allocateMesh(Math.ceil(count * 1.25));
    }

    for (let i = 0; i < count; i++) {
      const m = markers[i];
      const { x, y, z } = polar2Cartesian(m.lat, m.lng, globeRadius, RING_ALTITUDE);

      dummy.position.set(x, y, z);
      dummy.lookAt(globeCenter);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      tempColor.set(m.color);
      colorAttr.setXYZ(i, tempColor.r, tempColor.g, tempColor.b);
      pulseAttr.setXY(i, m.pulsePhase, m.pulsePeriodSec);
    }

    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    colorAttr.needsUpdate = true;
    pulseAttr.needsUpdate = true;
  }

  function update(deltaSeconds) {
    if (mesh && mesh.count > 0) {
      material.uniforms.uTime.value += deltaSeconds;
    }
  }

  function dispose() {
    if (mesh) {
      earth.scene().remove(mesh);
      mesh.geometry.dispose();
      mesh = null;
    }
    baseGeometry.dispose();
    material.dispose();
  }

  return { setMarkers, update, dispose };
}
