import * as THREE from 'three';
import { clamp } from '../sim/match.js';
import { KITS, DOME_R, DOME_TIME } from '../sim/kits.js';

// In-world ability visuals: auras under athletes, Zuri's Stasis Dome, Phantom Shot decoys and
// the Comet's fire. Screen-space sparks come from the 2D fx layer.
export function createAbilityFx(scene, fx, ball) {
  const colors = KITS.map((k) => new THREE.Color(k.color));

  // Ground aura: a bright ring plus a soft disc, one per athlete.
  const auraGeo = new THREE.RingGeometry(0.75, 1.05, 48);
  const discGeo = new THREE.CircleGeometry(1.05, 48);
  const auras = [0, 1, 2, 3].map(() => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(auraGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const disc = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.18 }));
    ring.rotation.x = disc.rotation.x = -Math.PI / 2;
    g.add(ring, disc);
    g.visible = false;
    scene.add(g);
    return { g, ring, disc };
  });

  // Stasis Dome: fresnel shell with drifting time bands, and a rim on the floor.
  const domeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { color: { value: new THREE.Color() }, time: { value: 0 }, alpha: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
      void main() { vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); vY = position.y; gl_Position = projectionMatrix * w; }`,
    fragmentShader: `uniform vec3 color; uniform float time; uniform float alpha; varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        float f = pow(1.0 - abs(dot(vN, vV)), 2.2);
        float bands = smoothstep(0.92, 1.0, sin(vY * 9.0 - time * 2.4) * 0.5 + 0.5);
        gl_FragColor = vec4(color * (0.1 + f * 0.9 + bands * 0.3), (0.035 + f * 0.38 + bands * 0.12) * alpha);
      }`,
  });
  const domes = [0, 1, 2, 3].map(() => {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(DOME_R, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), domeMat.clone());
    const rim = new THREE.Mesh(new THREE.RingGeometry(DOME_R - 0.12, DOME_R, 96), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.06;
    g.add(shell, rim);
    g.visible = false;
    scene.add(g);
    return { g, shell, rim };
  });

  // Phantom decoys: copies of the real ball (made on first use, once the ball model has loaded).
  let decoys = null;
  const decoyRings = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.43, 0.55, 48), new THREE.MeshBasicMaterial({ color: 0xfffbea, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return m;
  });
  let wasPhantom = false, lastTime = 0;
  const puff = [0, 0, 0, 0];
  let cometPuff = 0;

  return function tick(m, { frozen, replay, hidden, ballVisible }) {
    const { ps, b, time } = m;
    const dt = clamp(time - lastTime, 0, 0.1);
    lastTime = time;
    const on = m.abilities && !hidden;

    ps.forEach((p, i) => {
      const a = auras[i], kit = p.kit ?? i, col = colors[kit];
      const blazing = kit === 0 && p.abil > 0, armed = kit === 2 && p.armed > 0;
      const blink = kit === 3 && p.abil > 0, dome = kit === 1 && p.abil > 0;
      const level = blazing ? clamp(p.abil / 0.3, 0, 1) : armed ? 0.75 : blink ? p.abil / 0.35 : dome ? 0.45 : 0;
      a.g.visible = on && level > 0 && m.goal < 0;
      if (a.g.visible) {
        a.g.position.set(p.x, 0.07, p.z);
        a.ring.material.color.copy(col);
        a.disc.material.color.copy(col);
        a.ring.material.opacity = level * (0.75 + (frozen ? 0 : 0.25 * Math.sin(time * 16)));
        a.g.scale.setScalar(blink ? 1 + (1 - level) * 1.4 : 1 + (frozen ? 0 : 0.08 * Math.sin(time * 9)));
        a.g.rotation.y = time * 2;
      }
      // Running embers and sparkles (the 2D layer draws them over the world).
      if (on && !frozen && !replay && m.goal < 0 && dt > 0) {
        puff[i] -= dt;
        if (puff[i] <= 0) {
          if (blazing) { fx.emit('flame', p.x, p.y + 0.6, p.z, 0.75, KITS[kit].color); puff[i] = 0.09; }
          else if (armed) { fx.emit('sparkle', p.x, p.y + 1.6, p.z, 0.45, KITS[kit].color); puff[i] = 0.35; }
        }
      }
      // Dome: rise on cast, shimmer, fade in the last half second.
      const d = domes[i];
      d.g.visible = on && dome && m.goal < 0;
      if (d.g.visible) {
        const age = DOME_TIME - p.abil, grow = 1 - (1 - clamp(age / 0.25, 0, 1)) ** 3;
        d.g.position.set(p.domeX, 0, p.domeZ);
        d.g.scale.set(grow, grow * (frozen ? 1 : 1 + 0.02 * Math.sin(time * 5)), grow);
        const u = d.shell.material.uniforms;
        u.color.value.copy(col);
        u.time.value = frozen ? 0 : time;
        u.alpha.value = clamp(p.abil / 0.5, 0, 1);
        d.rim.material.color.copy(col);
        d.rim.material.opacity = u.alpha.value;
      }
    });

    // Phantom Shot: three identical balls until the reveal, then the fakes pop.
    const phantom = on && !!b.ph && ballVisible && m.carrier < 0 && !m.loose;
    if (phantom && !decoys) {
      decoys = [ball.clone(), ball.clone()];
      decoys.forEach((d) => scene.add(d));
    }
    if (decoys) {
      [[b.pax, b.pab], [b.pbx, b.pbb]].forEach(([tx, bend], k) => {
        const d = decoys[k], r = decoyRings[k];
        d.visible = r.visible = phantom;
        if (!phantom) return;
        const q = m.predictWith(b.t, tx, bend);
        d.position.set(q.x, q.y, b.z);
        d.rotation.copy(ball.rotation);
        d.scale.copy(ball.scale);
        r.position.set(q.x, 0.05, b.z);
      });
      if (wasPhantom && !phantom && !b.ph && m.goal < 0) decoys.forEach((d) => fx.emit('sparkle', d.position.x, d.position.y, d.position.z, 1.1, KITS[2].color));
    }
    wasPhantom = phantom;

    // Comet: the ball trails fire.
    if (on && b.comet && ballVisible && m.carrier < 0 && !m.loose && m.goal < 0 && !frozen && dt > 0) {
      cometPuff -= dt;
      if (cometPuff <= 0) { fx.emit('flame', b.x, b.y, b.z, 0.9, KITS[0].color); cometPuff = 0.045; }
    }
  };
}

