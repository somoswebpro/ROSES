// ============================================================
//  roses.js — campo de rosas 3D (geometría paramétrica,
//  apertura en oleada, hojas, gypsophila, pétalos y destellos)
// ============================================================
import * as THREE from 'three';
import { makeLeafTexture, rng } from './textures.js';

const rnd = Math.random;

export class RoseField {
  constructor(scene, renderer, maxAniso) {
    this.scene = scene;
    this.renderer = renderer;
    this.aniso = maxAniso;
    this.field = new THREE.Group();
    this.fx = new THREE.Group();
    scene.add(this.field, this.fx);

    this.S = 1.4; this.RS = this.S * 0.866; this.SCALE = 0.62;
    this.NU = 10; this.NV = 12; this.PETALS = 18;
    this.roses = [];
    this.fxW = 8; this.fxH = 5;
    this.mode = 'roja';
    this._initMaterials();
    this._initPetals();
  }

  // ===== Materiales PBR de los pétalos =====
  _initMaterials() {
    const R = rng(1234);
    const bc = document.createElement('canvas'); bc.width = 128; bc.height = 256;
    const bx = bc.getContext('2d'); bx.fillStyle = '#808080'; bx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 90; i++) {
      bx.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.3)';
      bx.lineWidth = R() * 1.4 + 0.3;
      bx.beginPath(); bx.moveTo(64 + (R() - 0.5) * 16, 256);
      bx.quadraticCurveTo(64 + (R() - 0.5) * 60, 130, R() * 128, 0); bx.stroke();
    }
    const bump = new THREE.CanvasTexture(bc);
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;

    // translucidez: el borde de cada pétalo brilla como si la luz lo atravesara
    const sss = sh => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n float fr = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.2);\n totalEmissiveRadiance += diffuseColor.rgb * fr * 0.55;'
      );
    };

    const st = ['#3d040f', '#7d0c20', '#a8132b', '#c42a40'];
    const vein = 'rgba(30,0,5,.12)', emi = 0x2a0208, ei = 0.3, sh = 0xff5a6e;
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 256, 0, 0);
    st.forEach((s, i) => g.addColorStop([0, 0.28, 0.65, 1][i], s));
    x.fillStyle = g; x.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 70; i++) {
      x.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,.08)' : vein;
      x.lineWidth = R() * 1.2 + 0.3;
      x.beginPath(); x.moveTo(64 + (R() - 0.5) * 16, 256);
      x.quadraticCurveTo(64 + (R() - 0.5) * 60, 130, R() * 128, 0); x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.aniso;
    const m = new THREE.MeshPhysicalMaterial({
      map: t, bumpMap: bump, bumpScale: 1.2, envMapIntensity: 0.38,
      roughness: 0.48, metalness: 0, clearcoat: 0.28, clearcoatRoughness: 0.42,
      sheen: new THREE.Color(sh), sheenRoughness: 0.5,
      emissive: emi, emissiveIntensity: ei, side: THREE.DoubleSide
    });
    m.onBeforeCompile = sss;
    this.mat = m;

    const leafTex = makeLeafTexture(this.aniso);
    this.leafMat = new THREE.MeshStandardMaterial({
      map: leafTex, color: 0x9fbf8f, roughness: 0.52, metalness: 0,
      envMapIntensity: 0.4, emissive: 0x06140a, side: THREE.DoubleSide
    });
    this.bloomMat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0, emissive: 0x331a20, emissiveIntensity: 0.35 });
  }

  // ===== Pétalos sueltos y destellos =====
  _initPetals() {
    const fgeo = new THREE.PlaneGeometry(0.34, 0.42, 8, 8);
    const fp = fgeo.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i) / 0.17, v = fp.getY(i) / 0.42 + 0.5;   // v: 0 base, 1 punta
      const w = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.72)), 0.62);
      const nx = x * w;
      fp.setXYZ(i, nx * 0.17, (v - 0.5) * 0.42, nx * nx * 0.055 + Math.sin(v * Math.PI) * 0.045);
    }
    fgeo.computeVertexNormals();
    this.fgeo = fgeo;
    this.fmat = new THREE.MeshPhysicalMaterial({
      color: 0xc42a40, roughness: 0.48, metalness: 0, side: THREE.DoubleSide,
      emissive: 0x2a0208, emissiveIntensity: 0.3, sheen: 1, sheenColor: new THREE.Color(0xff5a6e), sheenRoughness: 0.4
    });

    const sk = document.createElement('canvas'); sk.width = sk.height = 64;
    const sx = sk.getContext('2d');
    const sgr = sx.createRadialGradient(32, 32, 0, 32, 32, 32);
    sgr.addColorStop(0, 'rgba(255,255,255,1)'); sgr.addColorStop(0.4, 'rgba(255,255,255,0.7)'); sgr.addColorStop(1, 'rgba(255,255,255,0)');
    sx.fillStyle = sgr; sx.fillRect(0, 0, 64, 64);
    const skt = new THREE.CanvasTexture(sk);
    this.spm = new THREE.PointsMaterial({
      size: 0.16, map: skt, transparent: true, blending: THREE.NormalBlending,
      depthWrite: false, color: 0xffffff, sizeAttenuation: true, opacity: 0.85
    });
  }

  // ===== Pétalo paramétrico =====
  _shape(p, o) {
    const NU = this.NU, NV = this.NV;
    const cy = this._cy, cz = this._cz, ca = this._ca;
    const hwR = s => { const k = 0.62; return 0.15 + 0.85 * (s < k ? Math.sin(Math.PI / 2 * s / k) : Math.sqrt(Math.max(0, 1 - Math.pow((s - k) / (1 - k), 2.5)))); };
    const tl = p.tc + (p.to - p.tc) * o, bd = p.bc + (p.bo - p.bc) * o, cup = p.cc + (p.co - p.cc) * o;
    const ds = p.L / NV, f = p.hwf || hwR;
    let y = 0, z = 0;
    for (let j = 0; j <= NV; j++) {
      const s = j / NV, a = tl + bd * s * s;
      ca[j] = a; cy[j] = y; cz[j] = z;
      y += Math.cos(a) * ds; z += Math.sin(a) * ds;
    }
    const pos = p.g.attributes.position;
    for (let iy = 0; iy <= NV; iy++) {
      const j = NV - iy, s = j / NV, hw = p.W * f(s), nz = Math.cos(ca[j]), ny = -Math.sin(ca[j]);
      for (let ix = 0; ix <= NU; ix++) {
        const u = -1 + 2 * ix / NU;
        let x, off;
        if (cup > 0.02) { const Rr = hw / cup; x = Rr * Math.sin(u * cup); off = Rr * (Math.cos(u * cup) - 1); }
        else { x = u * hw; off = 0; }
        // borde ondulado y leve asimetría natural
        off += p.wave * Math.sin(u * 3.1 + p.seed) * s * s * (0.4 + Math.abs(u));
        off += p.wave * 0.35 * Math.sin(u * 6.3 + p.seed * 2.1) * s * s * s;
        pos.setXYZ(iy * (NU + 1) + ix, x, cy[j] + ny * off, cz[j] + nz * off);
      }
    }
    pos.needsUpdate = true;
    p.g.computeVertexNormals();
  }

  // ===== Construcción del campo =====
  build(visH) {
    [this.field, this.fx].forEach(g => g.children.slice().forEach(c => {
      g.remove(c);
      c.traverse(o => { if (o.geometry && o.geometry !== this.fgeo) o.geometry.dispose(); });
    }));
    this.roses.length = 0;
    const a0 = this.cameraAspect || 1;
    const S = this.S, RS = this.RS, SCALE = this.SCALE;
    const done = this.done !== false;
    const halfH = visH / 2 + 1.2, halfW = visH * a0 / 2 + 1.2, nc = Math.ceil(halfW / S) + 1;

    // calidad según cuántas rosas caben
    const est = (2 * Math.ceil(halfH / RS) + 1) * (2 * nc + 1) * 0.75;
    if (est <= 50) { this.NU = 10; this.NV = 12; this.PETALS = 18; }
    else if (est <= 75) { this.NU = 8; this.NV = 10; this.PETALS = 16; }
    else { this.NU = 6; this.NV = 8; this.PETALS = 13; }

    const NU = this.NU, NV = this.NV, PETALS = this.PETALS;
    this._cy = new Float32Array(NV + 16);
    this._cz = new Float32Array(NV + 16);
    this._ca = new Float32Array(NV + 16);
    const pointed = s => 0.04 + 0.96 * Math.sin(Math.PI * Math.pow(s, 0.75));
    const R = rng(909);

    const addRose = (x, y) => {
      const pivot = new THREE.Group(), rose = new THREE.Group(), ps = [], meshes = [];
      const fo = 0.72 + 0.45 * R();               // cada rosa abre distinto
      rose.rotation.set(Math.PI / 2, R() * 6.28, 0);
      pivot.add(rose);
      pivot.position.set(x, y, (R() - 0.5) * 0.5 - (x * x + y * y) / 28);   // domo suave
      const sz = SCALE * (0.92 + 0.16 * R());
      pivot.scale.setScalar(sz);
      pivot.userData = { tx: (R() - 0.5) * 0.4 + y / 14, ty: (R() - 0.5) * 0.4 - x / 14, ph: R() * 6.28, s: sz };
      const delay = done ? -40 : 0.6 + Math.hypot(x, y) * 0.5 + R() * 1.2;

      // hojas planas detrás
      for (let k = 0; k < 3; k++) {
        const p = { L: 1.2, W: 0.3, hwf: pointed, tc: 1.5, bc: 0.2, cc: 0.4, to: 1.5, bo: 0.2, co: 0.4, wave: 0.04, seed: R() * 6, g: new THREE.PlaneGeometry(1, 1, NU, NV) };
        this._shape(p, 0);
        const m = new THREE.Mesh(p.g, this.leafMat), q = new THREE.Group();
        m.receiveShadow = true;
        q.position.y = -0.35; q.rotation.y = k * 2.09 + R(); q.add(m); rose.add(q);
      }

      // pétalos
      for (let i = 0; i < PETALS; i++) {
        const t = i / (PETALS - 1);
        const p = {
          L: (0.5 + 0.95 * Math.pow(t, 0.9)) * (0.95 + 0.1 * R()),
          W: 0.32 + 0.5 * Math.pow(t, 0.8),
          r0: 0.02 + 0.16 * t, h0: 0.22 - 0.5 * t, phi: i * 2.39996,
          tc: 0.05 * t, bc: -(0.2 + 0.4 * t), cc: 1.15 - 0.2 * t,
          to: (0.12 + 0.95 * t) * fo + (R() - 0.5) * 0.12,
          bo: -0.35 + 0.85 * t * fo, co: 0.95 - 0.5 * t,
          wave: (0.02 + R() * 0.03) * (0.5 + t),
          delay: delay + (1 - t) * 2.4 + R() * 0.3, dur: 3 + R(),
          seed: R() * 6.28, k: -1
        };
        p.g = new THREE.PlaneGeometry(1, 1, NU, NV);
        const m = new THREE.Mesh(p.g, this.mat);
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        const q = new THREE.Group();
        q.position.set(Math.sin(p.phi) * p.r0, p.h0, Math.cos(p.phi) * p.r0);
        q.rotation.y = p.phi; q.add(m);
        rose.add(q); ps.push(p); meshes.push(m);
      }
      this.field.add(pivot);
      this.roses.push({ pivot, ps, meshes });
    };

    for (let r = -Math.ceil(halfH / RS); r <= Math.ceil(halfH / RS); r++) {
      for (let c = -nc; c <= nc; c++) {
        const x = (c + ((r & 1) ? 0.5 : 0)) * S, y = r * RS;
        if (Math.abs(x) <= halfW && Math.abs(y) <= halfH) addRose(x, y);
      }
    }

    // gypsophila: flores pequeñas entre las rosas
    const NB = Math.min(420, this.roses.length * 6);
    const bl = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), this.bloomMat, NB);
    const dm = new THREE.Object3D(), cc = new THREE.Color();
    for (let i = 0; i < NB; i++) {
      const x = (R() * 2 - 1) * halfW, y = (R() * 2 - 1) * halfH;
      dm.position.set(x, y, 0.35 + R() * 0.25 - (x * x + y * y) / 28);
      dm.scale.setScalar(0.035 + R() * 0.03);
      dm.updateMatrix();
      bl.setMatrixAt(i, dm.matrix);
      bl.setColorAt(i, cc.setHSL(0.96, 0.45 * R(), 0.9 + 0.1 * R()));
    }
    bl.instanceColor.needsUpdate = true;
    this.field.add(bl);

    // pétalos sueltos al frente
    this.fxW = halfW; this.fxH = halfH;
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(this.fgeo, this.fmat);
      m.position.set((R() * 2 - 1) * this.fxW, (R() * 2 - 1) * this.fxH, 1 + R() * 3);
      m.userData = { v: 0.2 + R() * 0.3, s: 0.5 + R(), ph: R() * 6.28, rx: 0.4 + R(), ry: 0.4 + R() };
      this.fx.add(m);
    }
    // destellos
    const spp = [];
    for (let i = 0; i < 90; i++) spp.push((R() * 2 - 1) * this.fxW, (R() * 2 - 1) * this.fxH, R() * 3);
    const spg = new THREE.BufferGeometry();
    spg.setAttribute('position', new THREE.Float32BufferAttribute(spp, 3));
    this.sparkles = new THREE.Points(spg, this.spm);
    this.fx.add(this.sparkles);
    this.setMode(this.mode);
  }

  setMode(m) {
    this.mode = 'roja';
    this.roses.forEach(rs => { rs.meshes.forEach(me => { me.material = this.mat; }); });
  }

  // ===== Animación =====
  update(time, dt, ptr, pulses, visH) {
    // ptr y pulses se reciben del controlador principal (coordenadas en mundo)
    for (const rs of this.roses) {
      for (const p of rs.ps) {
        const x = Math.min(1, Math.max(0, (time - p.delay) / p.dur)), ee = time - p.delay - p.dur;
        let k = x * x * x * (x * (x * 6 - 15) + 10);
        if (ee > 0 && ee < 2.2) k += 0.06 * Math.exp(-ee * 2.2) * Math.sin(ee * 8 + p.seed);
        if (k !== p.k) { p.k = k; this._shape(p, k); }
      }
      const d = rs.pivot.userData, pp = rs.pivot.position;
      const inf = Math.max(0, 1 - Math.hypot(pp.x - ptr.px, pp.y - ptr.py) / 2.2);
      rs.pivot.rotation.set(
        d.tx + Math.sin(time * 0.6 + d.ph) * 0.04 + Math.sin(time * 1.1 + pp.x * 0.45 + pp.y * 0.3) * 0.04 - (ptr.py - pp.y) * 0.12 * inf,
        d.ty + Math.cos(time * 0.5 + d.ph) * 0.05 + (ptr.px - pp.x) * 0.12 * inf,
        0
      );
      let w = 0;
      for (const q of pulses) {
        const age = time - q.t, dd = Math.hypot(pp.x - q.x, pp.y - q.y) - age * 5;
        if (age > 0 && age < 3.5) w += Math.exp(-dd * dd / 1.8) * Math.exp(-age * 0.9);
      }
      rs.pivot.scale.setScalar(d.s * (1 + 0.12 * inf + 0.16 * w));
    }
    if (this.fx) {
      this.fx.children.forEach(m => {
        const d = m.userData;
        if (!d) return;
        m.position.y -= d.v * dt;
        m.position.x += Math.sin(time * d.s + d.ph) * 0.004;
        m.rotation.x += dt * d.s * d.rx * 0.6;
        m.rotation.y += dt * d.s * d.ry * 0.6;
        if (m.position.y < -this.fxH) m.position.y = this.fxH;
      });
    }
    // nieve cayendo sobre las rosas
    if (this.sparkles) {
      const pos = this.sparkles.geometry.attributes.position;
      const n = pos.count;
      for (let i = 0; i < n; i++) {
        let y = pos.getY(i) - (0.6 + (i % 5) * 0.12) * dt;
        let x = pos.getX(i) + Math.sin(time * 0.7 + i) * 0.003;
        if (y < -this.fxH) {
          y = this.fxH + Math.random() * 0.6;
          x = (Math.random() * 2 - 1) * this.fxW;
          pos.setZ(i, Math.random() * 3);
        }
        pos.setX(i, x);
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }
    this.spm.opacity = 0.85;
    this.spm.size = 0.16 * Math.min(1.6, Math.max(0.8, visH / 9));
  }
}
