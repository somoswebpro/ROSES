// ============================================================
//  scene.js — render, cámara, luces y entorno (reflejos PBR)
// ============================================================
import * as THREE from 'three';

export function createStage(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, Math.max(window.devicePixelRatio || 1, 1.25)));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;           // se refrescan las sombras cada 2 cuadros
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x14050b, 8, 16);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 160);

  // ===== Luces =====
  const hemi = new THREE.HemisphereLight(0xffd9e4, 0x1a0a12, 0.32);
  scene.add(hemi);

  const big = renderer.capabilities.maxTextureSize >= 8192 && matchMedia('(pointer:fine)').matches;
  const key = new THREE.DirectionalLight(0xfff0e8, 1.9);
  key.castShadow = true;
  key.shadow.mapSize.set(big ? 4096 : 2048, big ? 4096 : 2048);
  const sc = key.shadow.camera;
  sc.left = -10; sc.right = 10; sc.top = 8; sc.bottom = -8; sc.near = 2; sc.far = 40;
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.025; key.shadow.radius = 4;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xff9ec0, 0.75);
  rim.position.set(-6, 2, -4);
  scene.add(rim);

  const sweep = new THREE.PointLight(0xffb0c8, 9, 34, 1.6);
  scene.add(sweep);

  // luz cálida de foco para el sobre (cera, satén y papel)
  const focus = new THREE.PointLight(0xffe4cf, 9, 26, 1.4);
  focus.position.set(0.7, 1.8, 6.8);
  scene.add(focus);

  // ===== Entorno: reflejos suaves de estudio (PMREM) =====
  (function makeEnv() {
    try {
      const pm = new THREE.PMREMGenerator(renderer);
      const es = new THREE.Scene();
      const gc = document.createElement('canvas'); gc.width = 4; gc.height = 256;
      const gx = gc.getContext('2d');
      const gg = gx.createLinearGradient(0, 0, 0, 256);
      gg.addColorStop(0, '#ffdbe7'); gg.addColorStop(0.45, '#6a2b40'); gg.addColorStop(1, '#14050b');
      gx.fillStyle = gg; gx.fillRect(0, 0, 4, 256);
      const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.SRGBColorSpace;
      es.add(new THREE.Mesh(
        new THREE.SphereGeometry(12, 24, 16),
        new THREE.MeshBasicMaterial({ map: gt, side: THREE.BackSide })
      ));
      // paneles de luz (cálidos) para brillos especulares
      [[-4, 5, 5, 2.6, 0xfff2ea], [5, 3.5, 4, 1.5, 0xffe0c8], [0, -4, 6, 0.7, 0x8a3a4a], [0, 6, -4, 1.1, 0xffc4d4]].forEach(([x, y, z, k, c]) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(4.5, 3.4),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })
        );
        m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m);
      });
      scene.environment = pm.fromScene(es, 0.035).texture;
      pm.dispose();
    } catch (e) { /* sin entorno: los materiales siguen funcionando */ }
  })();

  function updateLights(time) {
    const a = time * 0.15;
    key.position.set(Math.cos(a) * 6, 6 + Math.sin(a * 1.3) * 2, 9);
    key.intensity = 1.9 + 0.25 * Math.sin(time * 0.6);
    sweep.position.set(Math.sin(time * 0.4) * 6, Math.cos(time * 0.3) * 3, 4.5);
    focus.position.set(0.7 + Math.sin(time * 0.35) * 0.6, 1.9 + Math.cos(time * 0.27) * 0.3, 6.8);
  }

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return { renderer, scene, camera, hemi, key, rim, sweep, focus, updateLights, maxAniso, big };
}
