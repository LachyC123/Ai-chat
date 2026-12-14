import * as THREE from 'three';
import { asset } from './assets.js';

// Painted court floor (canvas texture), side stands and perimeter banners.
export function createCourt(scene, renderer) {
  const c = document.createElement('canvas');
  c.width = 1536; c.height = 2560;
  const g = c.getContext('2d');
  g.translate(768, 1280);
  const grad = g.createLinearGradient(0, -1280, 0, 1280);
  grad.addColorStop(0, '#25969f'); grad.addColorStop(0.52, '#395ba0'); grad.addColorStop(1, '#3e3178');
  g.fillStyle = grad; g.fillRect(-768, -1280, 1536, 2560);
  const disc = (r, col) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = col; g.fill(); };
  for (let e = 0; e < 2; e++) {
    g.save(); g.rotate(e * Math.PI); g.translate(0, 1280);
    const home = e === 0;
    disc(618, home ? '#d74643' : '#138097'); disc(605, home ? '#f27144' : '#27c9ce');
    for (let i = 0; i < 30; i++) {
      g.rotate(Math.PI / 15); g.fillStyle = home ? '#ff9460' : '#70dfce';
      g.beginPath(); g.moveTo(-70, -300); g.lineTo(0, -605); g.lineTo(40, -290); g.fill();
    }
    disc(395, home ? '#c54048' : '#147f9a'); disc(377, home ? '#d85245' : '#26969f');
    g.restore();
  }
  for (let e = 0; e < 2; e++) {
    g.save(); g.rotate(e * Math.PI);
    g.fillStyle = '#251e57'; g.fillRect(-768, -1280, 97, 2560);
    g.fillStyle = '#ffcb4a';
    for (let y = -1200; y < 1280; y += 110) {
      g.beginPath(); g.moveTo(-750, y); g.lineTo(-712, y - 42); g.lineTo(-680, y); g.lineTo(-680, y + 22); g.lineTo(-712, y - 12); g.lineTo(-750, y + 22); g.fill();
    }
    g.restore();
  }
  disc(280, '#292358');
  for (let i = 0; i < 16; i++) {
    g.rotate(Math.PI / 8); g.fillStyle = i % 2 ? '#ff6241' : '#ffbc32';
    g.beginPath(); g.moveTo(0, -258); g.lineTo(59, -100); g.lineTo(-30, -130); g.fill();
  }
  disc(158, '#ffb934'); disc(129, '#25245e');
  g.strokeStyle = '#ffefcf'; g.lineWidth = 5; g.strokeRect(-664, -1262, 1328, 2524);
  g.fillStyle = '#ffefcf'; g.fillRect(-664, -3, 386, 6); g.fillRect(278, -3, 386, 6);
  g.globalAlpha = 0.115;
  for (let i = 0; i < 55e3; i++) { g.fillStyle = i % 2 ? '#fff' : '#000'; g.fillRect(Math.random() * 1536 - 768, Math.random() * 2560 - 1280, Math.random() * 5, 2); }
  g.fillStyle = '#141042'; g.globalAlpha = 0.23;
  for (let e = 0; e < 2; e++) { g.rotate(Math.PI); g.beginPath(); g.moveTo(-768, -1280); g.lineTo(-255, -1280); g.lineTo(-621, 1280); g.lineTo(-768, 1280); g.fill(); }
  // Soft sheen down the middle of the court, sells a lacquered surface.
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'lighter';
  const sheen = g.createRadialGradient(0, 0, 50, 0, 0, 1100);
  sheen.addColorStop(0, 'rgba(255,214,170,0.16)'); sheen.addColorStop(1, 'rgba(255,214,170,0)');
  g.fillStyle = sheen; g.fillRect(-768, -1280, 1536, 2560);
  g.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 40), new THREE.MeshBasicMaterial({ map: tex }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.019; scene.add(floor);

  const stands = new THREE.TextureLoader().load(asset('stands.webp'));
  stands.colorSpace = THREE.SRGBColorSpace;
  const bc = document.createElement('canvas');
  bc.width = 1536; bc.height = 128;
  const bg = bc.getContext('2d');
  const drawBanner = (phase = 0) => {
    bg.fillStyle = '#211a4a'; bg.fillRect(0, 0, 1536, 128);
    bg.font = 'italic 83px Anton';
    bg.fillStyle = '#ffe061'; bg.fillText('★   SOLARA', 18 - phase, 103);
    bg.fillStyle = '#fff6de'; bg.fillText('SKYLINE FESTIVAL', 543 - phase, 103);
    bg.fillStyle = '#ff542d'; bg.fillText('>>>  02', 1220 - phase, 103);
  };
  drawBanner();
  const banner = new THREE.CanvasTexture(bc);
  banner.colorSpace = THREE.SRGBColorSpace; banner.anisotropy = 4;
  banner.wrapS = THREE.RepeatWrapping;
  const bannerMat = new THREE.MeshBasicMaterial({ map: banner });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(54, 9), new THREE.MeshBasicMaterial({ map: stands }));
    m.position.set(s * 23, 5, -1); m.rotation.y = (-s * Math.PI) / 2; scene.add(m);
    for (const z of [-10, 10]) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(20, 1.66), bannerMat);
      b.position.set(s * 11.92, 1, z); b.rotation.y = (-s * Math.PI) / 2; scene.add(b);
    }
  }
  // Fonts may land after the first draw; redraw once they are ready.
  document.fonts?.ready.then(() => { drawBanner(); banner.needsUpdate = true; });
  return {
    // LED boards scroll during play and flash on goals.
    tick(t, goalFlash) {
      banner.offset.x = (t * 0.05) % 1;
      bannerMat.color.setScalar(1 + goalFlash * 0.9);
    },
  };
}
