import * as THREE from 'three';
import { clamp } from '../sim/match.js';

// Headband ribbon trailing behind an athlete (verlet chain).
export function createRibbon(scene, color) {
  const pts = Array.from({ length: 11 }, () => new THREE.Vector3());
  const old = pts.map((p) => p.clone());
  const tmp = new THREE.Vector3(), anchor = new THREE.Vector3();
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(66), 3);
  const idx = [], col = [];
  for (let e = 0; e <= 10; e++) {
    const c = new THREE.Color(e === 8 || e === 9 ? 0xfff0ae : color);
    col.push(c.r, c.g, c.b, c.r * 0.64, c.g * 0.64, c.b * 0.67);
    if (e < 10) { const t = e * 2; idx.push(t, t + 1, t + 2, t + 2, t + 1, t + 3); }
  }
  geo.setIndex(idx);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  let last = -1;
  return (p, time, visible) => {
    mesh.visible = visible;
    if (!visible) { last = -1; return; }
    const dt = time - last, u = p.side;
    anchor.set(p.x - 0.27 * u, p.y + 1.16 - (p.slide > 0 ? 0.67 : 0), p.z + 0.2 * u);
    const snap = dt < 0 || dt > 0.16 || anchor.distanceTo(pts[0]) > 2;
    if (!dt && !snap) return;
    const n = Math.max(1, Math.ceil(dt * 90)), h = clamp(dt / n, 0, 1 / 90);
    if (snap) for (let e = 0; e <= 10; e++) { pts[e].set(anchor.x, anchor.y - e * 0.068, anchor.z + e * 0.06 * u); old[e].copy(pts[e]); }
    else
      for (let s = 0; s < n; s++) {
        pts[0].lerp(anchor, 1 / (n - s));
        for (let e = 1; e <= 10; e++) {
          const o = pts[e];
          tmp.subVectors(o, old[e]).multiplyScalar(Math.exp(-7 * h));
          old[e].copy(o);
          o.add(tmp);
          o.x += h * h * (-11 * u + 14 * Math.sin(10 * time - e * 0.41));
          o.y += h * h * (-34 + 7 * Math.sin(time * 17 - e * 0.26));
          o.z += u * h * h * (16 + p.run * 16);
          tmp.subVectors(o, pts[e - 1]).setLength(0.094);
          o.copy(pts[e - 1]).add(tmp);
        }
      }
    last = time;
    for (let e = 0; e <= 10; e++) {
      const t = pts[e], w = 0.082 - e * 0.003;
      pos.setXYZ(e * 2, t.x - w, t.y + 0.025, t.z);
      pos.setXYZ(e * 2 + 1, t.x + w, t.y - 0.025, t.z);
    }
    pos.needsUpdate = true;
  };
}

function glowTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) r.addColorStop(o, col);
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Stadium light flares along the stands.
export function createFlares(scene) {
  const tex = glowTexture([[0, '#fff'], [0.09, '#fffde7'], [0.14, '#fff6c9cc'], [0.27, '#ffbc7844'], [1, '#ff9a5300']]);
  const inst = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2.9, 2.9),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
    124,
  );
  const o = new THREE.Object3D();
  for (let e = 0; e < 124; e++) {
    const s = e < 62 ? 1 : -1, n = (e % 31) - 15, end = e % 62 >= 31;
    if (end) o.position.set(n, 7.12 + 0.019 * n * n, 23.75 * s);
    else o.position.set(11.96 * s, 6.2 + 0.36 * Math.cos(n * 0.61), n * 1.3);
    o.rotation.y = end ? 0 : Math.PI / 2;
    o.updateMatrix();
    inst.setMatrixAt(e, o.matrix);
  }
  scene.add(inst);
  return inst;
}

// Streamers over the stands and confetti that bursts around a celebrating athlete.
export function createStreamers(scene) {
  const geo = new THREE.BufferGeometry();
  const col = [], idx = [];
  const pos = new THREE.BufferAttribute(new Float32Array(1512), 3);
  const palette = [0xff4d21, 0xffcd19, 0x12eaff, 0xff467b];
  for (let e = 0; e < 12; e++)
    for (let t = 0; t <= 20; t++) {
      const i = 2 * (21 * e + t), c = new THREE.Color(palette[e % 4]);
      col.push(c.r, c.g, c.b, c.r * 0.7, c.g * 0.68, c.b * 0.76);
      if (t < 20) idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
    }
  geo.setAttribute('position', pos);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.105, 0.28), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 240);
  conf.frustumCulled = false;
  scene.add(conf);
  const o = new THREE.Object3D();
  for (let e = 0; e < conf.count; e++) conf.setColorAt(e, new THREE.Color(palette[e % 4]));
  return (m, frozen, who) => {
    const time = frozen ? 0 : m.time;
    for (let e = 0; e < 12; e++)
      for (let t = 0; t <= 20; t++) {
        const n = t / 20, a = 8 * n - 5 * time + e;
        const x = (e < 6 ? 1 : -1) * (12.2 + 0.62 * Math.sin(a) * n);
        const y = 6 + n * (1.4 + 0.74 * Math.cos(a * 0.82));
        const z = -20 + (e % 6) * 8 + n * 6.7;
        for (let r = 0; r < 2; r++) pos.setXYZ(2 * (21 * e + t) + r, x + r * 0.22 * Math.sin(a), y - r * 0.36 * (1 - 0.66 * n), z);
      }
    pos.needsUpdate = true;
    conf.visible = !frozen && who >= 0;
    if (!conf.visible) return;
    const p = m.ps[who], amt = Math.abs(p.cheer);
    for (let e = 0; e < conf.count; e++) {
      const s = e % 2 ? 1 : -1, n = Math.max(0, amt - (e % 11) * 0.023), r = e * 7.33;
      const dx = s * (2.9 - n * (2.3 + 2 * Math.sin(r))) + 0.21 * Math.sin(r + 9 * n);
      const dy = n * (6 + 4 * Math.cos(e * 5.4)) - 6 * n * n;
      o.position.set(p.x + dx, p.y + dy, p.z + p.side * (0.7 + 1.5 * Math.sin(e * 4.15)));
      o.rotation.set(r + n * 9, e + n * 6, n * 13);
      o.updateMatrix();
      conf.setMatrixAt(e, o.matrix);
    }
    conf.instanceMatrix.needsUpdate = true;
  };
}

// Instanced low-poly crowd on the terraces that bounces with the rally.
export function createCrowd(scene) {
  const mat = new THREE.MeshBasicMaterial();
  const make = (geo, n = 152) => {
    const i = new THREE.InstancedMesh(geo, mat, n);
    i.frustumCulled = false;
    i.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(i);
    return i;
  };
  const heads = make(new THREE.SphereGeometry(0.14, 7, 5));
  const torsos = make(new THREE.CylinderGeometry(0.2, 0.165, 0.47, 6));
  const arms = make(new THREE.BoxGeometry(0.082, 1, 0.082), 304);
  const scarves = make(new THREE.BoxGeometry(0.075, 0.15, 0.68));
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (let e = 0; e < 152; e++) {
    const skin = [0xc97451, 0xffc092, 0x84452f, 0xee9869][(e * 13 + Math.floor(e / 9)) % 4];
    heads.setColorAt(e, c.set(skin));
    arms.setColorAt(2 * e, c);
    arms.setColorAt(2 * e + 1, c);
    torsos.setColorAt(e, c.set([0x23204a, 0xff692a, 0xf7cc31, 0xfcebd1, 0x038aaf][e % 5]));
    scarves.setColorAt(e, c.set(e % 5 === 2 ? 0xffdf54 : e < 76 ? 0xff4b25 : 0x00dae9));
  }
  return (m, frozen, hype = 0) => {
    const time = frozen ? 0 : m.time;
    const energy = frozen ? 0 : m.goal >= 0 && m.mode < 0 ? 1 : Math.max(hype, Math.min(0.65, m.hits / 16));
    for (let e = 0; e < 152; e++) {
      const s = e < 76 ? -1 : 1, l = e % 38, row = Math.floor(e / 38) % 2;
      const z = (l - 18.5) * 1.02 + row * 0.41, x = s * (13.06 + row * 0.47);
      const wave = (0.5 + 0.5 * Math.sin(time * 3.6 - z * 0.56 + s)) ** 5;
      const k = Math.max(energy, wave) * (e % 4 === 0 ? 0.46 : 1);
      const j = Math.sin(time * 8 + e * 13);
      const y = 2.36 + row * 0.63 + k * (0.18 + j * 0.09);
      o.scale.setScalar(1); o.rotation.set(0, 0, 0); o.position.set(x, y, z); o.updateMatrix();
      torsos.setMatrixAt(e, o.matrix);
      o.position.y = y + 0.33; o.updateMatrix();
      heads.setMatrixAt(e, o.matrix);
      const lift = 0.26 + 0.56 * k;
      o.position.set(x - s * 0.18, y + lift, z); o.rotation.x = 0.16 * j * k; o.updateMatrix();
      scarves.setMatrixAt(e, o.matrix);
      for (let n = 0; n < 2; n++) {
        const r = lift + (n - 0.5) * 0.09 * j * k;
        o.position.set(x - s * 0.14, y + (r + 0.1) * 0.5, z + (n - 0.5) * 0.43);
        o.rotation.set(0, 0, s * 0.14); o.scale.y = r - 0.04; o.updateMatrix();
        arms.setMatrixAt(e * 2 + n, o.matrix);
      }
    }
    for (const i of [torsos, heads, arms, scarves]) i.instanceMatrix.needsUpdate = true;
  };
}

// Three-strand ribbon trail behind the ball, colour-coded by team and charge.
export function createBallTrail(scene) {
  const hist = [];
  const strands = [0, 1, 2].map((t) => {
    const geo = new THREE.BufferGeometry(), idx = [];
    for (let e = 0; e < 31; e++) { const k = e * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(192), 3));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      side: THREE.DoubleSide, transparent: true, opacity: t ? 0.95 : 0.68, depthWrite: false,
      blending: t ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });
  let team = -1, last = 0;
  return (m, visible, alt) => {
    const { b, time, charge } = m;
    if (!visible || last > time || team !== b.team || (m.wait > 0 && m.mode <= 1)) hist.length = 0;
    if (time !== last) { hist.unshift(new THREE.Vector3(b.x, b.y, b.z)); if (hist.length > 32) hist.pop(); }
    team = b.team; last = time;
    const heat = clamp((b.speed - 14) / 22, 0, 1);
    strands.forEach((s, r) => {
      const pos = s.geometry.attributes.position;
      s.visible = hist.length > 1 && visible && (m.wait <= 0 || m.mode > 1 || m.goal >= 0);
      if (!s.visible) return;
      s.material.color.set(r === 1 ? (charge === 2 ? 0x55ffff : 0xfff9d8) : r === 2 ? (charge === 2 ? 0xff47c3 : heat > 0.6 ? 0xff7a22 : 0xffcb25) : (b.team === 0) !== alt ? 0xff461f : 0x1bffff);
      for (let e = 0; e < 32; e++) {
        const p = hist[Math.min(e, hist.length - 1)], k = 1 - e / 32;
        const amp = (r ? 0.55 + 0.09 * charge : 0.08) * k;
        const ang = time * (12 + charge * 4) - e * (0.39 + 0.08 * charge) + r * Math.PI;
        const w = (r ? 0.072 + charge * 0.035 + heat * 0.03 : 0.41 + 0.04 * charge + heat * 0.18) * k;
        const x = p.x + Math.sin(ang) * amp, y = p.y + Math.cos(ang) * amp;
        pos.setXYZ(e * 2, x - w * 0.32, y - w, p.z);
        pos.setXYZ(e * 2 + 1, x + w * 0.32, y + w, p.z);
      }
      pos.needsUpdate = true;
    });
  };
}

// Additive glow around the ball that heats up with speed.
export function createBallGlow(scene) {
  const tex = glowTexture([[0, '#ffffffff'], [0.2, '#fff4c8cc'], [0.45, '#ffb04f55'], [1, '#ff6a0000']]);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  scene.add(sprite);
  const shadowTex = glowTexture([[0, '#24174fcc'], [0.55, '#24174f88'], [1, '#24174f00']]);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  return (pos, speed, charge, visible, time) => {
    const heat = clamp((speed - 16) / 20, 0, 1);
    sprite.visible = shadow.visible = visible;
    if (!visible) return;
    sprite.position.copy(pos);
    const s = 1.1 + heat * 1.6 + charge * 0.5 + 0.08 * Math.sin(time * 40) * heat;
    sprite.scale.set(s, s, 1);
    sprite.material.color.setRGB(1, 1 - heat * 0.35, 1 - heat * 0.75).multiplyScalar(0.35 + heat * 0.65);
    if (charge === 2) sprite.material.color.setRGB(0.4, 1, 1);
    const h = Math.max(0, pos.y);
    shadow.position.set(pos.x + h * 0.55, 0.04, pos.z + h * 0.32);
    const sc = 1.15 + h * 0.08;
    shadow.scale.set(sc, sc, 1);
    shadow.material.opacity = clamp(1 - h / 9, 0.25, 1);
  };
}

// A cloth-like goal net that bulges where the ball hits it.
export function createNet(scene, end) {
  const w = 11, h = 5.5, depth = 1;
  const geo = new THREE.PlaneGeometry(w, h, 22, 11);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff2cc';
  g.lineWidth = 5;
  g.strokeRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 10);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, color: 0xfff2cc });
  // White strokes on transparent: use the texture as alpha.
  mat.alphaMap = tex;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, h / 2, end * (20 + depth));
  scene.add(mesh);
  const base = geo.attributes.position.array.slice();
  const pos = geo.attributes.position;
  let hitX = 0, hitY = 0, amp = 0, t0 = -9;
  return {
    mesh,
    hit(x, y, power, time) { hitX = x; hitY = y - h / 2; amp = power; t0 = time; },
    tick(time) {
      const age = time - t0;
      if (age < 0 || age > 2.5) { if (amp) { pos.array.set(base); pos.needsUpdate = true; amp = 0; } return; }
      const env = amp * Math.exp(-age * 2.6);
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1];
        const d = Math.hypot(x - hitX, y - hitY);
        const bulge = Math.exp(-d * d * 0.18) * env * (Math.cos(age * 11 - d * 1.2) * 0.6 + 0.4);
        pos.setZ(i, -end * bulge * 1.6);
      }
      pos.needsUpdate = true;
    },
  };
}

// Burst of 3D confetti on goals.
export function createConfetti(scene) {
  const N = 260;
  const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.3), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N);
  inst.frustumCulled = false;
  scene.add(inst);
  const palette = [0xff4d21, 0xffcd19, 0x12eaff, 0xff467b, 0xffffff];
  const parts = Array.from({ length: N }, (_, i) => {
    inst.setColorAt(i, new THREE.Color(palette[i % palette.length]));
    return { x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, r: 0, spin: 0 };
  });
  const o = new THREE.Object3D();
  let active = 0;
  return {
    burst(x, y, z, dir) {
      active = 3.5;
      for (const p of parts) {
        const a = Math.random() * Math.PI * 2, s = 4 + Math.random() * 11;
        Object.assign(p, { x, y, z, vx: Math.cos(a) * s * 0.7, vy: 6 + Math.random() * 12, vz: -dir * (2 + Math.random() * 9) + Math.sin(a) * s * 0.4, r: Math.random() * 6, spin: (Math.random() - 0.5) * 18 });
      }
    },
    tick(dt) {
      inst.visible = active > 0;
      if (!inst.visible) return;
      active -= dt;
      parts.forEach((p, i) => {
        p.vy -= 9 * dt;
        p.vx *= 1 - 1.6 * dt; p.vz *= 1 - 1.6 * dt; p.vy *= 1 - 0.8 * dt;
        p.vy = Math.max(p.vy, -2.4);
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.spin * dt;
        o.position.set(p.x + Math.sin(p.r) * 0.2, Math.max(0.05, p.y), p.z);
        o.rotation.set(p.r, p.r * 0.7, p.r * 1.3);
        o.updateMatrix();
        inst.setMatrixAt(i, o.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
    },
  };
}
