import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CYCLES } from './cycles.js';
import { clamp } from '../sim/match.js';
import { asset } from './assets.js';

const smooth = THREE.MathUtils.smoothstep;
export const SUN_DIR = new THREE.Vector3(0.55, -1, 0.32).normalize();

function cycle(phase, run, channel) {
  const f = ((((phase / (Math.PI * 2)) % 1) + 1) % 1) * 48;
  const i = Math.floor(f), j = (i + 1) % 48, k = f - i;
  const s = Math.min(1, Math.max(0, (run - 0.4) * 2));
  const at = (tab) => tab[i][channel] * (1 - k) + tab[j][channel] * k;
  return at(CYCLES.walk) * (1 - s) + at(CYCLES.run) * s;
}

const bodies = new Map();
function loadBody(id) {
  if (!bodies.has(id)) {
    bodies.set(id, new GLTFLoader().loadAsync(asset('body' + id + '.glb')).then((g) => {
      let mesh;
      g.scene.traverse((o) => { if (o.isMesh) mesh = o; });
      if (!mesh) throw Error('Empty athlete model');
      return mesh;
    }));
  }
  return bodies.get(id);
}

// Averaged normals keyed by position so the outline hull has no cracks along UV seams.
function smoothNormals(geo) {
  const pos = geo.getAttribute('position'), nrm = geo.getAttribute('normal');
  const map = new Map(), keys = new Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const k = Math.round(pos.getX(i) * 1e4) + ',' + Math.round(pos.getY(i) * 1e4) + ',' + Math.round(pos.getZ(i) * 1e4);
    keys[i] = k;
    let v = map.get(k);
    if (!v) map.set(k, (v = [0, 0, 0]));
    if (nrm) { v[0] += nrm.getX(i); v[1] += nrm.getY(i); v[2] += nrm.getZ(i); }
  }
  const out = new Float32Array(pos.count * 3), t = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const v = map.get(keys[i]);
    t.set(v[0], v[1], v[2]).normalize();
    out[i * 3] = t.x; out[i * 3 + 1] = t.y; out[i * 3 + 2] = t.z;
  }
  geo.setAttribute('smoothNormal', new THREE.BufferAttribute(out, 3));
}

const shadowMat = () => {
  const m = new THREE.MeshBasicMaterial({ color: 0x24174f, transparent: true, opacity: 0.4, depthWrite: false });
  m.stencilWrite = true;
  m.stencilRef = 1;
  m.stencilFunc = THREE.NotEqualStencilFunc;
  m.stencilZPass = THREE.ReplaceStencilOp;
  m.onBeforeCompile = (s) => {
    s.uniforms.sunDir = { value: SUN_DIR };
    s.vertexShader = 'uniform vec3 sunDir;\n' + s.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 wp = modelMatrix * vec4(transformed, 1.0);
       float sk = (0.03 - wp.y) / sunDir.y;
       wp.xyz += sunDir * sk;
       vec4 mvPosition = viewMatrix * wp;
       gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  return m;
};

export async function createAthlete(body, orangeKit, quality) {
  const src = await loadBody(body);
  const geo = src.geometry.clone();
  geo.computeBoundingBox();
  const bb = geo.boundingBox, h = bb.max.y - bb.min.y;
  geo.translate(0, -bb.min.y, body === 2 ? 0.068 : 0);
  geo.scale(1 / h, 1 / h, 1 / h);

  const bones = [];
  const bone = (name, parent, x, y, z = 0) => {
    const b = new THREE.Bone();
    b.position.set(x, y, z);
    b.name = name;
    bones.push(b);
    parent?.add(b);
    return b;
  };
  const hips = bone('hips', null, 0, 0.46);
  const spine = bone('spine', hips, 0, 0.075);
  const head = bone('head', spine, 0, 0.26);
  const shoulder = [0.716, 0.723, 0.724, 0.716][body];
  const limbs = [-1, 1].map((s, i) => {
    const thigh = bone('thigh' + i, hips, s * 0.063, 0);
    const knee = bone('knee' + i, thigh, s * 0.009, -0.205);
    const arm = bone('arm' + i, spine, s * 0.093, shoulder - 0.535);
    const elbow = bone('elbow' + i, arm, s * 0.115, [-0.065, -0.03, -0.04, -0.067][body]);
    return { thigh, knee, arm, elbow };
  });

  // Procedural skin weights (same partition as the original rig).
  const pos = geo.getAttribute('position');
  const idx = [], wts = [];
  for (let v = 0; v < pos.count; v++) {
    const x = pos.getX(v), ax = Math.abs(x), y = pos.getY(v), base = x < 0 ? 3 : 7;
    let a = 0, b = 1, s = smooth(y, 0.45, 0.58);
    if (y < 0.46) {
      a = 0; b = base; s = 1 - smooth(y, 0.38, 0.46);
      if (y < 0.31) { a = base; b = base + 1; s = 1 - smooth(y, 0.21, 0.31); }
    } else if (ax > 0.09 && y > 0.485 && y < 0.86) {
      a = 1; b = base + 2; s = smooth(ax, 0.09, 0.15) * smooth(y, 0.485, 0.56);
      if (ax > 0.165) { a = base + 2; b = base + 3; s = smooth(ax, 0.165, 0.235); }
    } else if (y > 0.75) { a = 1; b = 2; s = smooth(y, 0.75, 0.84); }
    idx.push(a, b, 0, 0);
    wts.push(1 - s, s, 0, 0);
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wts, 4));
  if (quality > 0) smoothNormals(geo);

  const recolor = orangeKit !== body < 2;
  const mat = new THREE.MeshBasicMaterial({ map: src.material.map });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vN;\n' + s.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n vN = normalize(transformedNormal);');
    s.fragmentShader = 'varying vec3 vN;\n' + s.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
       vec3 k = diffuseColor.rgb;
       ${recolor ? `if (${body < 2 ? 'k.r>k.g*2.2 && k.b<k.r*.23' : 'k.g>k.r*2. && k.b>k.r*1.8 && k.g>.07'}) diffuseColor.rgb = ${orangeKit ? 'vec3(1.,.095,.018)*max(k.b,k.g)*1.7' : 'vec3(.01,.68,.9)*k.r'};` : ''}
       vec3 n = normalize(vN);
       float rim = pow(1.0 - abs(n.z), 3.0);
       diffuseColor.rgb *= 0.9 + 0.16 * n.y;
       diffuseColor.rgb += vec3(1.0, 0.72, 0.45) * rim * 0.32;`,
    );
  };
  // Each kit/body variant compiles different GLSL: give three.js a distinct cache key.
  mat.customProgramCacheKey = () => 'athlete-' + body + '-' + (recolor ? (orangeKit ? 'o' : 'c') : 'n');
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.add(hips);
  const skeleton = new THREE.Skeleton(bones);
  mesh.bind(skeleton);
  mesh.frustumCulled = false;
  mesh.rotation.y = Math.PI;
  mesh.scale.setScalar(2.45);

  const extras = [];
  if (quality > 0) {
    const ink = new THREE.MeshBasicMaterial({ color: 0x150d33, side: THREE.BackSide });
    ink.onBeforeCompile = (s) => {
      s.vertexShader = 'attribute vec3 smoothNormal;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += smoothNormal * 0.0075;');
    };
    const outline = new THREE.SkinnedMesh(geo, ink);
    outline.bind(skeleton, mesh.bindMatrix);
    outline.frustumCulled = false;
    mesh.add(outline);
    extras.push(outline);
  }
  const shadow = new THREE.SkinnedMesh(geo, shadowMat());
  shadow.bind(skeleton, mesh.bindMatrix);
  shadow.frustumCulled = false;
  shadow.renderOrder = 1;
  mesh.add(shadow);

  const rest = bones.map((b) => b.quaternion.clone());
  let last = -1;
  const cheerCurve = (t) => Math.sin(Math.PI * clamp((t - 0.06) / 0.56, 0, 1));

  function pose(n, time) {
    const dt = time - last;
    const blend = dt < 0 || dt > 0.15 ? 1 : 1 - Math.exp(-dt * (n.strike > 0 ? 48 : 25));
    last = time;
    const hipY = hips.position.y;
    bones.forEach((b, i) => rest[i].copy(b.quaternion));
    const run = n.run, stride = n.stride;
    const air = n.y > 0.09;
    const sliding = n.slide > 0;
    const landing = Math.sin(clamp(n.land / 0.22, 0, 1) * Math.PI);
    const dashLean = clamp((n.burst + 0.06) * 7, 0, 1);
    const happy = clamp(n.cheer * 4, 0, 1);
    const sad = clamp(-n.cheer * 4, 0, 1);
    const lift = clamp(n.lift / 0.22, 0, 1);
    const wall = n.walling ? Math.sign(n.x) : 0;
    const wiggle = happy * Math.sin(n.cheer * 9);
    const jumpCheer = cheerCurve(n.cheer);
    const strike = clamp(n.strike / 0.24, 0, 1) * (air || sliding ? 0 : 1);
    const lat = clamp(n.vx / 10, -1, 1) * n.side;
    const airKick = air && n.vy < 1 && !n.feint ? clamp(n.y / 2, 0, 1) : 0;
    const arc = (t, d) => Math.sin(Math.PI * clamp(t / d, 0, 1));
    const trap = n.carry ? arc(n.trap, 0.29) : 0;
    const throwK = clamp(n.throwing / 0.42, 0, 1);
    const throwArc = arc(n.throwing, 0.42);
    const twist = n.turn * (0.42 * throwK + 0.58 * throwArc) + n.lean * (n.meet + 0.58 * clamp(n.trap / 0.29, 0, 1));
    const drive = arc(n.drive, 0.4);
    const windup = n.strike <= 0 ? arc(n.pose - 0.18, 0.11) : 0;
    const crouch = 0.45 * n.meet + trap + 0.42 * windup + 0.38 * throwArc;
    const swing = n.strike > 0 ? Math.sin(n.strike * 6.54) : Math.sin(Math.min(Math.PI, Math.max(0, n.pose) * 10.8));
    const dive = n.dive > 0 ? 1 : 0;

    hips.position.y = 0.455 - 0.036 * strike - 0.028 * sad - 0.058 * crouch + 0.037 * drive +
      (air ? 0 : 0.023 * Math.abs(Math.sin(stride)) * run) + 0.003 * Math.sin(time * 4) -
      (sliding ? 0.3 : 0) - landing * 0.07 + 0.055 * happy * Math.abs(Math.sin(time * 11));
    spine.rotation.x = 0.28 * crouch + 0.22 * drive + 0.14 * throwArc + (sliding ? -0.65 : 0.08) + run * 0.23 -
      swing * 0.48 + dashLean * 0.43 + landing * 0.28 + sad * 0.4 - dive * 0.3;
    spine.rotation.y = -0.64 * twist + 0.39 * drive - 0.37 * windup + 0.1 * run * Math.cos(stride) + swing * (n.feint ? -0.55 : 0.32);
    spine.rotation.z = 0.16 * twist - 0.18 * drive + lat * 0.16 - swing * 0.17 + wall * 0.38 + wiggle * [0.12, -0.19, 0.17, -0.24][body];
    head.rotation.x = -spine.rotation.x * 0.65;
    head.rotation.y = -0.5 * spine.rotation.y - 0.18 * lat + 0.25 * wiggle;
    hips.rotation.x = -0.55 * airKick * swing;
    hips.rotation.z = 0.06 * swing + 0.11 * wall + 0.27 * airKick * swing;
    hips.rotation.y = 0.38 * jumpCheer * (body % 2 ? 1 : -1) - 0.34 * twist + 0.26 * drive - 0.21 * windup + 0.15 * run * Math.cos(stride) + swing * 0.33;

    limbs.forEach(({ thigh, knee, arm, elbow }, l) => {
      const u = l ? 1 : -1;
      const p = Math.sin(stride) * run * u * (n.vz * n.side > 1 ? -0.65 : 1);
      thigh.rotation.x = sliding ? -1.46 : swing && l ? -swing * (n.feint ? 0.9 : 1.96) : air ? (l ? -0.85 - lift * 0.5 : 0.1) : -0.16 + p * 0.71 - landing * 0.62;
      knee.rotation.x = sliding ? 0.2 : swing && l ? 0.11 : air ? 0.93 : 0.21 + landing * 1.23 + Math.max(0, Math.cos(stride) * u) * run * 0.88;
      thigh.rotation.z = u * (body === 0 ? 0.095 : 0) + Math.sin(stride) * lat * u * 0.36;
      thigh.rotation.y = -swing * u * 0.13;
      arm.rotation.order = 'XZY';
      arm.rotation.z = -u * ([0.71, 1.38, 0.84, 0.69][body] - 0.5 * swing - (air ? 0.52 : 0) + 0.05 * Math.sin(time * 4) - happy * 2.31);
      arm.rotation.x = -p * 0.78 + 0.025 + swing * 0.46 + dashLean * 0.82 - lift * 0.56 + wiggle * u * 0.75;
      if (!air && !sliding && !n.walling && run > 0.02) {
        const w = Math.min(1, run * 2) * (1 - swing) * (1 - landing) * (1 - dashLean) * (1 - happy);
        const c = (ch) => cycle(n.vz * n.side > 1 ? -stride : stride, run, l * 4 + ch);
        thigh.rotation.x = THREE.MathUtils.lerp(thigh.rotation.x, c(0), w);
        knee.rotation.x = THREE.MathUtils.lerp(knee.rotation.x, c(1), w);
        arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, c(2) * 0.77, w);
      }
      if (!air && !sliding) {
        thigh.rotation.x -= 0.34 * crouch;
        knee.rotation.x += 0.62 * crouch;
        if (l) { thigh.rotation.x += 0.45 * windup - 0.25 * drive; knee.rotation.x += 0.68 * windup + 0.38 * drive; }
      }
      arm.rotation.x += u * (0.64 * drive - 0.35 * windup);
      arm.rotation.z += u * 0.32 * drive;
      if (!l) { thigh.rotation.x -= strike * 0.27; knee.rotation.x += strike * 0.48; }
      if (happy > 0) {
        const e = [l ? 1 : 0.3, 1, l ? 0.14 : 1, 0.68][body];
        arm.rotation.z -= u * happy * (1 - e) * 1.73;
        arm.rotation.x -= e * jumpCheer * 0.72;
        thigh.rotation.x -= jumpCheer * (l ? 0.81 : 0.24);
        knee.rotation.x += jumpCheer * (l ? 1.24 : 0.64);
      }
      if (sad) { thigh.rotation.x -= sad * 0.22; knee.rotation.x += sad * 0.41; head.rotation.x += sad * 0.32; }
      if (n.feint) arm.rotation.x -= swing * 0.78;
      elbow.rotation.y = -u * (body === 2 ? 0 : 0.32 + run * 0.58);
      const reach = Math.max(n.meet, clamp(n.reach * 7, 0, 1));
      const thr = clamp(throwK * 1.7, 0, 1);
      const hold = n.carry ? 1 : Math.max(reach, Math.sin(thr * 1.57));
      if (hold) {
        const tr = clamp(n.trap / 0.29, 0, 1);
        arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, -0.75 - 0.55 * reach - 0.62 * thr - 0.33 * tr + 0.27 * trap - 0.18 * throwArc * u * n.turn, hold);
        arm.rotation.z = THREE.MathUtils.lerp(arm.rotation.z, -u * [1.12, 1.75, 1.33, 1.11][body], hold);
        elbow.rotation.y = -u * (0.7 + 0.23 * u) * (1 - thr) + u * 0.23 * trap;
      }
      if (dive) {
        // Full stretch: arms overhead, legs extended and split.
        arm.rotation.z = -u * 2.75;
        arm.rotation.x = -0.25;
        elbow.rotation.y = 0;
        thigh.rotation.x = -0.25 + u * 0.18;
        knee.rotation.x = 0.25;
        thigh.rotation.z = u * 0.22;
      }
    });
    hips.position.y = THREE.MathUtils.lerp(hipY, hips.position.y, blend);
    bones.forEach((b, i) => b.quaternion.slerp(rest[i], 1 - blend));
  }

  return { mesh, pose, shadow, extras };
}
