import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { asset } from './assets.js';

// Instanced festival props around the court, plus the match ball mesh.
export function createScenery(scene, ballGroup, onProgress) {
  const loader = new GLTFLoader();
  const placements = {};
  const add = (name, ...args) => (placements[name] ??= []).push(args);
  for (const e of [-1, 1]) {
    const ry = (-e * Math.PI) / 2;
    for (const z of [-14.8, -5, 5, 14.8]) add('stand2', e * 16.25, 0.35, z, 7.45, ry, 10.1, 6.2);
    for (const z of [-19.6, -10, 0, 10, 19.6]) add('pot', e * 12.85, 1.85, z, 1.15, ry, 2.4, 1.1);
    for (const z of [-18, 0, 18]) add('lamp', e * 20, -1, z, 13, ry);
    for (const z of [-23, -11, 3, 17]) add('palm2', e * (z === -23 ? 12 : 21), -2, z, 13 + Math.sin(z) * 2, -e * 0.33, 8, 4);
    for (const z of [-21, 23]) {
      add('speaker', e * 6.9, 0, z, 3.3, -e * 0.25, 1.72, 1.45);
      add('drum', e * 8.4, 0.55, z, 1.2, -e * 0.27);
      add('tent', e * 10.2, -0.3, z * 1.18, 4.8, -e * 0.22, 4.9, 4.9);
    }
    add('tower', e * 19, -10, 40, 26, Math.PI + e * 0.45);
    add('kite', e * 9, 9, 32, 3, Math.PI + e * 0.36);
    for (let t = 0; t < 4; t++) add(t % 2 ? 'hotel' : 'house', e * (4 + t * 7), -13, 38, 17 + 3 * Math.sin(t * 4 + e), Math.PI + 0.15 * e, 7, 6);
    add('tower', e * 18, -10, -39, 25 + e * 2, -e * 0.45);
    add('kite', e * 8, 11, -30, 3, -e * 0.36);
    for (let n = 0; n < 4; n++) {
      add(n % 2 ? 'house' : 'hotel', e * (6.5 + n * 6.7), -12, -36 - 3 * Math.sin(n), 16 + 3 * Math.cos(n * 4 + e), -e * 0.24, 6.8, 6);
      add(n % 2 ? 'hotel' : 'house', e * 29, -8, n * 9 - 15, 18 + 4 * Math.sin(n + e), ry, 8, 7);
    }
  }
  add('mask', 0, 5.84, -20.5, 1.85, 0, 2.3, 0.75);
  add('arch', 0, -0.5, -23, 6.9, 0, 13.8, 1.7);
  add('dome', 13, -15, 52, 30, Math.PI, 18, 16);
  add('dome', -11, -13, -56, 31, 0.28, 20, 16);
  add('float', 17, 11, -36, 7, 0, 6.4, 6.4);

  const animated = [];
  const names = ['ball', ...Object.keys(placements)];
  let done = 0;
  async function load(name) {
    const g = await loader.loadAsync(asset(name + '.glb'));
    let src;
    g.scene.traverse((o) => { if (o.isMesh) src = o; });
    const geo = src.geometry;
    geo.center();
    geo.computeBoundingBox();
    const size = geo.boundingBox.getSize(new THREE.Vector3());
    const mat = new THREE.MeshBasicMaterial({ map: src.material.map, side: THREE.DoubleSide });
    if (name === 'ball') {
      const p = geo.getAttribute('position'), v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize().multiplyScalar(0.51); p.setXYZ(i, v.x, v.y, v.z); }
      mat.onBeforeCompile = (s) => {
        s.vertexShader = 'varying vec3 ballNormal;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n ballNormal = normalize(normalMatrix * position);');
        s.fragmentShader = 'varying vec3 ballNormal;\n' + s.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
           vec3 n = normalize(ballNormal);
           float rim = pow(1. - abs(n.z), 2.);
           float gleam = smoothstep(.84, .99, dot(n, normalize(vec3(-.5, .7, .6))));
           vec3 leather = mix(vec3(.012, .025, .105), vec3(1., .945, .78), smoothstep(.035, .34, dot(diffuseColor.rgb, vec3(.28, .6, .12))));
           diffuseColor.rgb = leather * (.88 + .23 * n.y) + vec3(1., .65, .18) * rim * 1.7 + vec3(gleam * .48);`,
        );
      };
      ballGroup.clear();
      ballGroup.add(new THREE.Mesh(geo, mat));
    } else {
      const list = placements[name];
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      const o = new THREE.Object3D();
      list.forEach(([x, y, z, height, ry = 0, w, d], i) => {
        o.scale.set(w ? w / size.x : height / size.y, height / size.y, d ? d / size.z : height / size.y);
        o.rotation.y = ry;
        o.position.set(x, y + height / 2, z);
        o.updateMatrix();
        inst.setMatrixAt(i, o.matrix);
      });
      scene.add(inst);
      if (name === 'float' || name === 'kite') { inst.name = name; animated.push(inst); }
    }
    onProgress?.(++done / names.length);
  }
  return {
    loaded: Promise.all(names.map(load)),
    tick(t) {
      for (const m of animated) {
        m.position.y = 0.55 * Math.sin(t * 0.89);
        m.position.x = m.name === 'float' ? Math.sin(t * 0.085) * 12 : Math.cos(t * 0.9) * 1.25;
      }
    },
  };
}
