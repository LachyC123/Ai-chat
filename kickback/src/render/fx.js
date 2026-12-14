import * as THREE from 'three';
import { clamp } from '../sim/match.js';
import { asset } from './assets.js';

const GOLD = '#ffdd31', RED = '#ff4d21', CYAN = '#37fcff', CREAM = '#fffbea';

// 2D overlay effects drawn on a canvas above the WebGL view: impact bursts, kick arcs,
// charge rings, speed lines, flashes and dash afterimages.
export function createFx(scene) {
  const canvas = document.createElement('canvas');
  canvas.id = 'fx';
  canvas.style.pointerEvents = 'none';
  document.body.insertBefore(canvas, document.querySelector('#hud'));
  const g = canvas.getContext('2d');
  const burst = document.createElement('canvas');
  const img = new Image();
  img.onload = () => {
    burst.width = burst.height = 512;
    const b = burst.getContext('2d');
    b.drawImage(img, 0, 0, 512, 512);
    const d = b.getImageData(0, 0, 512, 512), px = d.data;
    for (let i = 0; i < px.length; i += 4) px[i + 3] = Math.max(px[i], px[i + 1], px[i + 2]);
    b.putImageData(d, 0, 0);
  };
  img.src = asset('burst.webp');

  let lastT = -1, items = [], shake = 0, zoom = 0, flash = 0, flashColor = '#fff';
  const v = new THREE.Vector3();
  const ghosts = Array.from({ length: 3 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: [0xff472b, 0xffbf29, 0x8cfefe][i], depthWrite: false, transparent: true, side: THREE.DoubleSide }));
    m.visible = false;
    scene.add(m);
    return m;
  });

  function ghost(src, i) {
    const m = ghosts[i], geo = src.geometry;
    if (m.userData.source !== geo.uuid) {
      m.geometry.dispose();
      m.geometry = new THREE.BufferGeometry();
      m.geometry.setIndex(geo.index);
      m.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
      m.userData.source = geo.uuid;
    }
    const p = m.geometry.getAttribute('position');
    for (let k = 0; k < p.count; k++) { src.getVertexPosition(k, v); p.setXYZ(k, v.x, v.y, v.z); }
    p.needsUpdate = true;
    m.frustumCulled = false;
    src.matrixWorld.decompose(m.position, m.quaternion, m.scale);
    m.material.opacity = 0.48;
    m.visible = true;
  }

  function emit(type, x, y, z, power = 1, color = GOLD) {
    const life = type === 'goal' ? 0.82 : type === 'dust' ? 0.24 : type === 'flame' ? 0.6 : type === 'sparkle' ? 0.7 : 0.4;
    items.push({ type, x, y, z, age: 0, life, power, color, seed: Math.random() * 9 });
    if (type === 'dash') zoom = 1;
    if (type === 'impact' || type === 'goal' || type === 'land') shake = Math.max(shake, power);
  }
  function flashScreen(color, amount) { flash = amount; flashColor = color; }
  function reset() {
    items = [];
    shake = zoom = flash = 0;
    ghosts.forEach((m) => (m.visible = false));
    g.clearRect(0, 0, canvas.width, canvas.height);
  }

  function draw(m, cam, skip, me, dashMesh, reduce) {
    const time = m.time, dt = clamp(time - lastT, 0, 0.1);
    if (time < lastT || skip) { reset(); lastT = time; return; }
    const W = Math.round(innerWidth * Math.min(devicePixelRatio, 1.5)), H = Math.round(innerHeight * Math.min(devicePixelRatio, 1.5));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const unit = H / 650;
    g.clearRect(0, 0, W, H);
    if (me.burst > 0 && dt > 0 && dashMesh) {
      const k = Math.min(2, Math.floor((0.18 - me.burst) * 18));
      if (k >= 0 && k !== Math.floor((0.18 - me.burst - dt) * 18)) ghost(dashMesh, k);
    }
    for (const gm of ghosts) { gm.material.opacity -= dt * 1.9; if (gm.material.opacity <= 0) gm.visible = false; }
    shake *= Math.exp(-18 * dt);
    zoom *= Math.exp(-9 * dt);
    flash *= Math.exp(-7 * dt);
    if (!reduce) {
      cam.position.x += shake * 0.12 * Math.sin(time * 146);
      cam.position.y += shake * 0.09 * Math.cos(time * 125);
      cam.fov += zoom * 10;
    }
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    // Speed lines rushing in from the screen edges when the ball is hot or you dash.
    const lines = Math.max(zoom, clamp((m.b.speed - 25) / 18, 0, 0.45));
    if (lines > 0.025 && m.wait <= 0 && !reduce) {
      g.save();
      g.translate(W / 2, H / 2);
      for (let e = 0; e < 52; e++) {
        const a = e * 2.4, n = 0.51 + ((e * 0.34 + time * 3) % 1) * 0.23;
        g.beginPath();
        g.moveTo(Math.cos(a) * W * n, Math.sin(a) * H * n);
        g.lineTo(Math.cos(a + 0.007) * W * n, Math.sin(a + 0.007) * H * n);
        g.lineTo(Math.cos(a) * W * (n - 0.22 * lines), Math.sin(a) * H * (n - 0.22 * lines));
        g.fillStyle = CREAM;
        g.globalAlpha = lines * 0.8;
        g.fill();
      }
      g.restore();
    }
    for (const e of items) {
      const t = e.age / e.life;
      e.age += dt;
      v.set(e.x, e.y, e.z).project(cam);
      if (v.z > 1 || v.z < -1) continue;
      const n = 1 - (1 - t) ** 3;
      const big = e.type === 'impact' || e.type === 'goal';
      const swing = e.type === 'kick' || e.type === 'fake';
      const s = unit * e.power * (big ? 148 : 90);
      g.save();
      g.translate(((v.x + 1) * W) / 2, ((1 - v.y) * H) / 2);
      g.globalAlpha = 1 - t;
      g.scale(s, s);
      if (e.type === 'flame') {
        // A licking crown of fire: tongues that rise and curl away from the centre.
        for (let k = 0; k < 14; k++) {
          const a = k * 0.449 + e.seed, rise = n * (0.6 + 0.5 * Math.sin(k * 7.1) ** 2), w = 0.09 * (1 - t) + 0.02;
          const ox = Math.cos(a) * (0.25 + 0.55 * n), oy = -rise - 0.1 * Math.sin(a * 3);
          g.fillStyle = [e.color, GOLD, CREAM, e.color][k % 4];
          g.beginPath();
          g.moveTo(ox - w, oy + 0.22);
          g.quadraticCurveTo(ox + Math.sin(a + n * 5) * 0.12, oy - 0.25, ox + w * 0.2, oy - 0.42 * (1 - t));
          g.quadraticCurveTo(ox + w, oy - 0.05, ox + w, oy + 0.22);
          g.fill();
        }
      } else if (e.type === 'sparkle') {
        // A ring of four-point stars and a shock circle in the athlete's colour.
        g.strokeStyle = e.color;
        g.lineWidth = 0.05 * (1 - t);
        g.beginPath();
        g.arc(0, 0, 0.25 + 0.9 * n, 0, Math.PI * 2);
        g.stroke();
        for (let k = 0; k < 10; k++) {
          const a = k * 0.628 + e.seed + n * 1.4, r = 0.2 + n * (0.75 + 0.3 * Math.sin(k * 5.3)), sz = 0.11 * (1 - t) * (k % 3 ? 1 : 1.6);
          g.save();
          g.translate(Math.cos(a) * r, Math.sin(a) * r);
          g.rotate(n * 3 + k);
          g.fillStyle = k % 2 ? CREAM : e.color;
          g.beginPath();
          for (let q = 0; q < 8; q++) { const rr = q % 2 ? sz * 0.28 : sz; g.lineTo(Math.cos((q * Math.PI) / 4) * rr, Math.sin((q * Math.PI) / 4) * rr); }
          g.fill();
          g.restore();
        }
      } else if (e.type === 'charge') {
        const r = 0.32 + 0.89 * n;
        g.rotate(e.seed + 0.34 * n);
        if (burst.width === 512) g.drawImage(burst, -r, -r, 2 * r, 2 * r);
        g.strokeStyle = e.power > 1.5 ? CYAN : GOLD;
        g.lineWidth = 0.045 * (1 - t);
        for (let k = 0; k < 3; k++) { const a = (k * Math.PI * 2) / 3 + n; g.beginPath(); g.arc(0, 0, r * 0.55, a, a + 1.53); g.stroke(); }
      } else if (swing) {
        g.rotate(-0.7 + n * 1.5);
        for (let k = 0; k < 3; k++) {
          g.strokeStyle = [RED, GOLD, CREAM][k];
          g.lineWidth = (1 - t) * (0.105 - 0.021 * k);
          g.beginPath();
          g.ellipse(0, 0, 1.04 - k * 0.14, 0.67, 0, n, Math.PI * 1.25 + n * 2.3);
          g.stroke();
        }
      } else {
        if (!big) g.scale(1, 0.32);
        for (let k = 0; k < (big ? 32 : 16); k++) {
          const a = k * 2.399 + e.seed, o = 0.55 + 0.5 * Math.sin(73 * k) ** 2;
          g.save();
          g.rotate(a);
          g.fillStyle = [GOLD, CREAM, e.type === 'dash' ? CYAN : RED, CREAM][k % 4];
          g.beginPath();
          g.moveTo(n * o, -0.028 * (1 - t));
          g.lineTo((0.18 + n) * o + 0.36 * (1 - t), 0);
          g.lineTo(n * o, 0.038 * (1 - t));
          g.lineTo(n * o * 0.65, 0);
          g.fill();
          g.restore();
        }
        g.beginPath();
        g.arc(0, 0, 0.18 + n * 0.79, 0, Math.PI * 2);
        g.lineWidth = 0.055 * (1 - t);
        g.strokeStyle = big ? GOLD : CREAM;
        g.stroke();
        if (big && t < 0.35) {
          g.fillStyle = CREAM;
          g.beginPath();
          for (let k = 0; k < 20; k++) { const a = (k * Math.PI) / 10, r = (k % 2 ? 0.14 : 0.79) * (1 - t / 0.35); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
          g.closePath();
          g.fill();
        }
      }
      g.restore();
    }
    items = items.filter((e) => e.age < e.life);
    if (flash > 0.01 && !reduce) {
      g.globalAlpha = Math.min(0.75, flash);
      g.fillStyle = flashColor;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }
    lastT = time;
  }
  return { emit, draw, reset, flash: flashScreen };
}
