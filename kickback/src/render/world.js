import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { clamp, intercept } from '../sim/match.js';
import { asset } from './assets.js';
import { createAthlete } from './athlete.js';
import { createScenery } from './scenery.js';
import { createCourt } from './court.js';
import { createFx } from './fx.js';
import { createAbilityFx } from './abilities3d.js';
import { createRibbon, createFlares, createStreamers, createCrowd, createBallTrail, createBallGlow, createNet, createConfetti } from './effects3d.js';

const INK = 0x22204b, CREAM = 0xfff2cc, RED = 0xff4926, CYAN = 0x00d9ef, GOLD = 0xffc324;

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    vignette: { value: 0.32 },
    aberration: { value: 0 },
    saturation: { value: 1.08 },
    flash: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float vignette, aberration, saturation, flash; varying vec2 vUv;
    void main(){
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      vec2 off = d * aberration * r2 * 0.12;
      vec4 c = texture2D(tDiffuse, vUv);
      c.r = texture2D(tDiffuse, vUv + off).r;
      c.b = texture2D(tDiffuse, vUv - off).b;
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, saturation);
      c.rgb *= 1.0 - vignette * smoothstep(0.08, 0.55, r2);
      c.rgb += flash;
      gl_FragColor = c;
    }`,
};

export function detectQuality(renderer) {
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  if (/swiftshader|llvmpipe|software/i.test(name)) return 0;
  return matchMedia('(pointer:coarse)').matches ? 1 : 2;
}

export function createWorld(canvas, opts = {}) {
  const coarse = matchMedia('(pointer:coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance', stencil: true });
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(64, 1, 0.06, 160);
  let quality = opts.quality ?? detectQuality(renderer);
  let dynScale = 1;

  const fx = createFx(scene);
  const crowd = createCrowd(scene);
  const skies = ['skyline', 'sunset'].map((n) => {
    const t = new THREE.TextureLoader().load(asset(n + '.webp'));
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  let sky = skies[0];
  const flares = createFlares(scene);
  const ribbons = [0, 1, 2, 3].map((i) => createRibbon(scene, i < 2 ? GOLD : 0xff4182));
  scene.add(new THREE.HemisphereLight(0xfff7ff, 0xffc6d0, 2));
  const sun = new THREE.DirectionalLight(0xffedd3, 2);
  sun.position.set(-7, 10, -3);
  scene.add(sun);

  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); parent.add(g); g.position.set(x, y, z); return g; };
  const block = (parent, color, x, y, z, sx, sy, sz, kind = 0) => {
    const geo = kind === 1 ? new THREE.SphereGeometry(0.5, 10, 8) : kind === 2 ? new THREE.CylinderGeometry(0.44, 0.5, 1, 10) : new THREE.BoxGeometry();
    const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color }));
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  // Bake a group of coloured boxes into one vertex-coloured mesh (one draw call).
  const bake = (g) => {
    const geos = [];
    for (const m of [...g.children]) {
      if (!m.isMesh) continue;
      m.updateMatrix();
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      geo.applyMatrix4(m.matrix);
      geo.deleteAttribute('uv');
      const col = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < col.length; i += 3) m.material.color.toArray(col, i);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geos.push(geo);
      g.remove(m);
      m.material.dispose();
    }
    if (geos.length) g.add(new THREE.Mesh(mergeGeometries(geos), new THREE.MeshToonMaterial({ vertexColors: true })));
  };

  const lines = group(scene);
  const goals = [group(scene), group(scene)];
  block(lines, 0x576ab7, 0, -0.14, 0, 25, 0.25, 41);
  const paint = (x, z, w, d, color = CREAM) => block(lines, color, x, 0.008, z, w, 0.012, d);
  for (const e of [-1, 1]) {
    paint(0, 19.8 * e, 24, 0.14);
    paint(e * 11.6, 0, 0.13, 40);
    paint(0, 14 * e, 15, 0.12);
    for (const t of [-1, 1]) paint(t * 7.5, 17 * e, 0.12, 6);
    const tc = e > 0 ? RED : CYAN;
    const gg = goals[+(e > 0)];
    for (const r of [-1, 1]) {
      block(gg, INK, r * 5.65, 2.85, e * 20, 0.45, 5.8, 0.5);
      block(gg, tc, r * 5.65, 2.85, e * 19.7, 0.24, 5.8, 0.12);
      block(gg, INK, r * 8.9, 0.65, e * 20, 6.2, 1.3, 0.28);
      block(gg, INK, r * 5.6, 2.75, e * 20.55, 0.1, 5.5, 1.1);
    }
    block(gg, INK, 0, 5.65, e * 20, 11.6, 0.44, 0.46);
    block(gg, tc, 0, 5.65, e * 19.7, 11.6, 0.24, 0.11);
    block(gg, INK, 0, 5.5, e * 20.55, 11.2, 0.1, 1.1);
    block(lines, INK, 12.2 * e, 1, 0, 0.35, 2, 41);
    for (let n = -20; n <= 20; n++) {
      block(lines, n % 2 === 0 ? tc : GOLD, 12 * e, 1.1, n, 0.06, 1.25, 0.35).rotation.x = 0.45;
      if (n % 5 === 0) block(lines, INK, 12.2 * e, 3, n, 0.15, 6, 0.14);
    }
    for (let t = 2; t <= 6; t++) block(lines, CREAM, 12 * e, t, 0, 0.025, 0.018, 40);
    for (let t = -15; t <= 15; t++) {
      const y = 6 + 0.019 * t * t;
      block(lines, INK, t, y + 1, e * 24, 1.05, 0.035, 0.04).rotation.z = 0.038 * t;
      block(lines, [RED, GOLD, CYAN, CREAM][(t + 16) % 4], t, y + 0.44, e * 24, 0.71, 1, 0.045).rotation.z = 0.038 * t;
    }
  }
  paint(0, 0, 24, 0.13);
  for (let e = -5; e <= 5; e++) paint(e * 2, 0, 0.045, 40, 0x7884c9);
  for (let e = -9; e <= 9; e++) if (e) paint(0, e * 2, 24, 0.04, 0x7884c9);
  goals.forEach(bake);
  bake(lines);
  const nets = [createNet(goals[0], -1), createNet(goals[1], 1)];
  const court = createCourt(scene, renderer);

  const logoCanvas = document.createElement('canvas');
  logoCanvas.width = 1024; logoCanvas.height = 512;
  const drawLogo = () => {
    const g = logoCanvas.getContext('2d');
    g.clearRect(0, 0, 1024, 512);
    g.fillStyle = '#fffbce'; g.textAlign = 'center'; g.font = 'italic 155px Anton';
    g.fillText('KICKBACK', 512, 295); g.fillRect(165, 315, 670, 11);
  };
  drawLogo();
  const logoTex = new THREE.CanvasTexture(logoCanvas);
  document.fonts?.ready.then(() => { drawLogo(); logoTex.needsUpdate = true; });
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.4), new THREE.MeshBasicMaterial({ map: logoTex, opacity: 0.8, transparent: true }));
  logo.rotation.x = -Math.PI / 2; logo.position.y = 0.045; scene.add(logo);
  const mural = new THREE.Mesh(new THREE.PlaneGeometry(15, 8), new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load(asset('mural-card.webp'), (t) => (t.colorSpace = THREE.SRGBColorSpace)) }));
  mural.position.set(0, -5, -43); scene.add(mural);

  const ring = (r, color, w = 0.12) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 64), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.035; scene.add(m);
    return m;
  };
  ring(4, CREAM);
  const meRing = ring(0.99, GOLD);
  const ballRing = ring(0.55, CREAM);
  const ball = group(scene);
  block(ball, CREAM, 0, 0, 0, 1, 1, 1, 1);
  const scenery = createScenery(scene, ball, opts.onProgress);
  const trail = createBallTrail(scene);
  const abilityFx = createAbilityFx(scene, fx, ball);
  const glow = createBallGlow(scene);
  const confetti = createConfetti(scene);
  const falling = Array.from({ length: 22 }, (_, t) => block(scene, [GOLD, CYAN, RED, CREAM][t % 4], 0, 0, 0, 0.14, 0.27, 0.04));
  const streamers = createStreamers(scene);
  const cueRing = ring(0.72, GOLD, 0.16);
  const hitOuter = ring(1.4, CREAM);
  const hitApproach = ring(1.4, GOLD, 0.16);
  const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.61, 0.67, 48), new THREE.MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0.8, depthWrite: false }));
  scene.add(aimRing);
  const approach3d = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(approach3d);
  const carryRing = ring(0.86, CYAN);
  const mateRing = ring(1.15, CYAN);
  const dots = Array.from({ length: 9 }, () => ring(0.155, GOLD));
  let athletes = [];

  // Post-processing chain.
  let composer = null, bloom = null, grade = null;
  function buildPost() {
    composer?.dispose?.();
    composer = null;
    if (quality === 0) return;
    const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, stencilBuffer: true, depthBuffer: true, samples: quality === 2 ? 4 : 0 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, cam));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.42, 0.8);
    composer.addPass(bloom);
    grade = new ShaderPass(GradeShader);
    composer.addPass(grade);
    composer.addPass(new OutputPass());
  }

  function resize() {
    const maxDpr = quality === 2 ? 2 : quality === 1 ? (innerWidth < 950 ? 1.5 : 1.5) : 0.85;
    const dpr = Math.max(0.6, Math.min(maxDpr, devicePixelRatio) * dynScale);
    renderer.setPixelRatio(dpr);
    renderer.setSize(innerWidth, innerHeight, false);
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(innerWidth, innerHeight);
      // Bloom at reduced resolution is plenty and saves fill-rate on phones.
      bloom.resolution.set(innerWidth * dpr * 0.5, innerHeight * dpr * 0.5);
      bloom.setSize(innerWidth * dpr * 0.5, innerHeight * dpr * 0.5);
    }
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    sky.repeat.x = Math.min(1, cam.aspect / 2.95);
    sky.offset.x = (1 - sky.repeat.x) / 2;
  }
  buildPost();
  resize();
  addEventListener('resize', resize);

  // Frame-time watchdog: trims render resolution if the device struggles.
  let ftAvg = 16, ftCount = 0;
  function budget(dt) {
    ftAvg += (dt * 1000 - ftAvg) * 0.05;
    if (++ftCount % 90 !== 0) return;
    if (ftAvg > 24 && dynScale > 0.7) { dynScale = Math.max(0.7, dynScale - 0.1); resize(); }
    else if (ftAvg < 15 && dynScale < 1) { dynScale = Math.min(1, dynScale + 0.05); resize(); }
  }

  async function setup({ bodies, kits, dusk }) {
    sky = skies[+!!dusk];
    scene.background = sky;
    flares.visible = !!dusk;
    scene.fog = dusk ? new THREE.FogExp2(0xf79a92, 0.012) : null;
    sun.color.set(dusk ? 0xffad60 : 0xffedd3);
    if (bloom) bloom.strength = dusk ? 0.62 : 0.42;
    resize();
    await scenery.loaded;
    for (const a of athletes) {
      scene.remove(a.g);
      a.g.traverse((o) => { if (o.isMesh) { if (o.isSkinnedMesh) o.skeleton.dispose(); o.material.dispose(); } });
    }
    athletes = await Promise.all([0, 1, 2, 3].map(async (i) => {
      const g = group(scene);
      const { mesh, pose } = await createAthlete(bodies[i], kits[i], quality);
      g.add(mesh);
      return { g, pose, mesh };
    }));
  }

  function setQuality(q) {
    if (q === quality) return;
    quality = q;
    buildPost();
    resize();
  }

  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  let camInit = false, lastTime = 0, goalFlash = 0;
  const v3 = new THREE.Vector3();

  // view: { me, yaw, pitch, tracking, reduce, replay, hidden, alt, dt }
  const spin = { x: 0, y: 0 };
  function draw(m, view) {
    const { ps, b, time } = m;
    const me = view.me ?? 0, mate = me ^ 1;
    const p = ps[me];
    const frozen = view.reduce, replay = view.replay, hidden = view.hidden;
    const dt = clamp(time - lastTime, 0, 0.1);
    lastTime = time;
    if (view.dt) budget(view.dt);
    const celebrate = m.mode < 0 && m.goal >= 0 && !replay && !hidden ? (ps[m.last].team === m.goal ? m.last : m.goal * 2 + 1) : -1;
    streamers(m, frozen, celebrate);
    scenery.tick(frozen ? 0 : time);
    goalFlash *= Math.exp(-dt * 3);
    court.tick(frozen ? 0 : time, goalFlash);
    crowd(m, frozen, view.hype || 0);
    confetti.tick(dt);
    nets.forEach((n) => n.tick(time));
    falling.forEach((e, t) => {
      e.visible = !frozen;
      e.position.set(Math.sin(t * 129 + time * 0.33) * 11, 12 - ((time * 1.7 + t * 33.24) % 12), Math.cos(t * 728) * 18);
      e.rotation.set(time, t, time * 2 + t);
    });
    athletes.forEach(({ g, pose }, a) => {
      const o = ps[a];
      g.visible = m.mode < 0 || a === 0 || (m.mode === 0 && a === 1 && !hidden);
      if (view.inspect) g.visible = a === 0;
      g.position.set(o.x, o.y, o.z);
      g.rotation.y = (a > 1 ? Math.PI : 0) - o.vx * 0.036 * o.side;
      g.rotation.z = o.walling ? Math.sign(o.x) * 0.35 : 0;
      if (o.dive > 0) {
        // Lay the body out sideways along the dive.
        const k = clamp((0.55 - o.dive) * 6, 0, 1) * 1.15;
        g.rotation.z = -o.diveDir * o.side * k;
        g.position.y += 0.35 * k;
      }
      if (celebrate === a && !frozen) {
        const n = clamp((o.cheer - 0.1) / 0.49, 0, 1);
        g.position.y += 1.9 * n * (1 - n);
        g.rotation.y += 0.25 * Math.sin(n * Math.PI);
      }
      ribbons[a](o, time, g.visible && !frozen && celebrate < 0 && !hidden);
      pose(o, time);
    });
    meRing.position.set(p.x, 0.04, p.z);
    ball.visible = !hidden && m.mode !== 1;
    ballRing.visible = ball.visible;
    const held = m.carrier >= 0 && !m.dribble;
    const trap = held ? clamp(ps[m.carrier].trap / 0.29, 0, 1) : 0;
    const squash = held ? 0.16 * trap * trap : m.wait <= 0 && !m.dribble && (m.hits || m.charge || m.receiver >= 0) ? 0.23 * Math.max(0, 1 - b.t * 8) : 0;
    ball.position.set(b.x, b.y, b.z);
    const sdt = Math.min(0.05, view.dt || 0.016);
    if (m.loose) { spin.x += sdt * Math.hypot(b.vx, b.vz) * 1.9; spin.y = Math.atan2(b.vx, b.vz); } // rolling
    else if (!held) { spin.x += sdt * (7 + b.speed * 0.3); spin.y += sdt * (5 + Math.abs(b.bend) * 5) * (b.bend < 0 ? -1 : 1); } // sidespin sells the curve
    if (held) ball.rotation.set(0.35 + trap * 1.2, 0.18 + trap * 0.65, 0);
    else ball.rotation.set(spin.x, spin.y, 0);
    ball.scale.set(1 - squash, 1 - squash, 1 + squash);
    ballRing.position.set(b.x, 0.05, b.z);
    // While a Phantom Shot is unrevealed the real ball must look exactly like its decoys.
    trail(m, ball.visible && m.carrier < 0 && !b.ph, view.alt);
    glow(ball.position, m.carrier >= 0 ? 14 : b.speed, m.charge, ball.visible && quality > 0 && !b.ph, time);
    abilityFx(m, { frozen, replay, hidden, ballVisible: ball.visible });

    // Camera: orbit behind the local athlete, with gentle positional smoothing.
    const sy = Math.sin(view.yaw), cy = Math.cos(view.yaw), pitch = view.pitch || 0;
    const lift = view.tracking && ball.visible ? clamp((b.y - p.y - 1.65) * 0.33, -0.6, 1.5) : 0;
    const L = 0.4 + pitch, dist = 6.3 * Math.cos(L), side = cam.aspect < 1 ? 0.65 : 1.2;
    const cx = p.x - sy * dist + cy * side, cz = p.z + cy * dist + sy * side;
    const edge = clamp((Math.abs(cx) - 10) / 2, 0, 1);
    const target = v3.set(clamp(cx, -11.76, 11.76), p.y * 0.8 + 1.56 + 6.3 * Math.sin(L) + edge * 2.2, clamp(cz, -21.75, 21.75));
    const look = new THREE.Vector3(p.x + 5 * Math.cos(pitch) * sy + 0.22 * cy, p.y * 0.8 + 1.13 + lift - Math.sin(pitch) * 3.3, p.z - 5 * Math.cos(pitch) * cy + 0.22 * sy);
    const k = !camInit || dt === 0 || dt > 0.09 || frozen ? 1 : 1 - Math.exp(-dt * 22);
    camPos.lerp(target, k);
    camLook.lerp(look, k);
    if (k === 1) { camPos.copy(target); camLook.copy(look); }
    camInit = true;
    cam.position.copy(camPos);
    cam.fov = (cam.aspect < 1 ? 81 : 64) + (frozen ? 0 : p.run * 4.5 + clamp((b.speed - 24) / 12, 0, 1) * 3) + edge * 6;
    cam.updateProjectionMatrix();
    cam.lookAt(camLook);
    sky.offset.x = (1 - sky.repeat.x) * (0.5 + 0.46 * Math.sin(view.yaw));
    if (celebrate >= 0 && !frozen) {
      const t = ps[celebrate], n = clamp(t.cheer / 0.9, 0, 1);
      const r = (cam.aspect < 1 ? 7 : 4.3) + 0.96 * (1 - n) ** 3;
      cam.position.set(t.x + t.side * (1.35 - n), t.y + 1.47, t.z - t.side * r);
      cam.fov = 45;
      cam.updateProjectionMatrix();
      cam.lookAt(t.x + t.side * Math.min(1.65, cam.aspect * 0.82), t.y + 1.44, t.z);
      for (let e = 0; e < 4; e++) if (e !== celebrate && athletes[e]) athletes[e].g.visible = false;
      ball.visible = ballRing.visible = meRing.visible = false;
      camInit = false;
    } else meRing.visible = !hidden;
    if (replay) {
      // Broadcast-style side angle that tracks the ball.
      cam.position.set(9.5, 4.4, b.z * 0.62 + Math.sign(b.z || 1) * 2);
      cam.fov = 52;
      cam.updateProjectionMatrix();
      cam.lookAt(ball.position);
      camInit = false;
    }
    goals[0].visible = cam.position.z > -19.58;
    goals[1].visible = cam.position.z < 19.58;

    const hit = replay || hidden ? undefined : intercept(m, me);
    hitOuter.visible = hitApproach.visible = aimRing.visible = approach3d.visible = !!hit;
    if (hit) {
      const { x, y, z, seconds, jump } = hit;
      const col = jump ? CYAN : GOLD;
      hitOuter.position.set(x, 0.059, z);
      hitOuter.scale.setScalar(0.76);
      hitApproach.position.set(x, 0.067, z);
      hitApproach.material.color.set(col);
      hitApproach.scale.setScalar(0.77 + seconds * 0.76);
      aimRing.position.set(x, y, z);
      aimRing.quaternion.copy(cam.quaternion);
      aimRing.material.color.set(col);
      aimRing.material.opacity = clamp(seconds * 1.6, 0, 0.82);
      // Approach circle: closes onto the ball's crossing point exactly when it arrives.
      approach3d.position.set(x, y, z);
      approach3d.quaternion.copy(cam.quaternion);
      approach3d.scale.setScalar(0.62 + seconds * 2.6);
      approach3d.material.color.set(col);
      approach3d.material.opacity = clamp(1.4 - seconds * 1.3, 0, 0.9);
    }
    cueRing.visible = ball.visible && !replay && m.kickCue(me);
    cueRing.position.copy(ball.position);
    cueRing.quaternion.copy(cam.quaternion);
    carryRing.visible = ball.visible && held;
    carryRing.position.copy(ball.position);
    carryRing.quaternion.copy(cam.quaternion);
    carryRing.scale.setScalar(0.79 + (frozen ? 0 : 0.04 * Math.sin(time * 11)));
    carryRing.material.color.set(m.hold < 1 ? RED : m.charge === 2 ? CYAN : GOLD);
    const passLane = ball.visible && m.carrier === me && m.passes < 2 && m.goal < 0;
    mateRing.visible = passLane || m.receiver === mate;
    mateRing.position.set(ps[mate].x, 0.06, ps[mate].z);
    mateRing.scale.setScalar(frozen ? 1 : 1 + 0.08 * Math.sin(time * 7));
    dots.forEach((d, t) => {
      d.visible = passLane;
      const n = (t + (frozen ? 0.5 : (time * 2) % 1)) / 9;
      d.position.set(p.x + (ps[mate].x - p.x) * n, 0.06, p.z + (ps[mate].z - p.z) * n);
      d.scale.setScalar(0.5 + n * 0.7);
    });

    if (grade) {
      grade.uniforms.aberration.value = frozen ? 0 : clamp((b.speed - 22) / 14, 0, 1) * (m.carrier < 0 ? 1 : 0) + (p.burst > 0 ? 0.6 : 0);
      grade.uniforms.flash.value = goalFlash * 0.12;
    }
    if (!hidden) {
      fx.draw(m, cam, frozen || replay || celebrate >= 0, p, athletes[me]?.mesh, view.reduce);
      if (composer) composer.render(); else renderer.render(scene, cam);
    }
    return [ball.position.clone().project(cam), new THREE.Vector3(ps[mate].x, ps[mate].y + 2.8, ps[mate].z).project(cam)];
  }

  function goalBurst(m) {
    const b = m.b, end = b.team ? 1 : -1;
    nets[end > 0 ? 1 : 0].hit(b.x, b.y, 1, m.time);
    confetti.burst(b.x, Math.max(1, b.y), end * 20.5, end);
    goalFlash = 1;
  }

  function inspect(m, turn) {
    const a = athletes[0], o = m.ps[0];
    o.x = 0; o.z = 13;
    draw(m, { me: 0, yaw: 0, pitch: 0, tracking: false, reduce: true, hidden: true, inspect: true });
    a.g.visible = true;
    a.g.position.set(0, 0, 13);
    a.g.rotation.y = turn + Math.PI;
    a.pose(o, m.time);
    cam.fov = 44;
    cam.updateProjectionMatrix();
    cam.position.set(0, 1.39, 17.35);
    cam.lookAt(0, 1.23, 13);
    if (composer) composer.render(); else renderer.render(scene, cam);
  }

  return { setup, draw, inspect, fx, goalBurst, setQuality, get quality() { return quality; } };
}
