// ============================================================
//  envelope.js — sobre vintage 3D (papel envejecido, solapa,
//  sello de cera con rosa, listón borgoña, cordón, gypsophila,
//  etiqueta con corazón y carta plegable). Incluye la secuencia
//  de apertura como máquina de estados independiente.
// ============================================================
import * as THREE from 'three';
import * as TX from './textures.js';

export const W = 3.4, H = 2.3, HW = W / 2, HH = H / 2;
export const Z_ENV = 2.6, BASE_Y = 0.05;

const clamp01 = t => Math.min(1, Math.max(0, t));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = {
  inOut: t => t * t * (3 - 2 * t),
  inOutCubic: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  out: t => 1 - Math.pow(1 - t, 3),
  outQuint: t => 1 - Math.pow(1 - t, 5)
};

export const DUR = { seal: 0.9, ribbon: 1.05, cord: 0.85, flap: 1.3, rise: 1.7, unfold: 1.5, fold: 1.15 };

function normalizeUV(geo) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox, sx = bb.max.x - bb.min.x || 1, sy = bb.max.y - bb.min.y || 1;
  const uv = geo.attributes.uv, pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (pos.getX(i) - bb.min.x) / sx, (pos.getY(i) - bb.min.y) / sy);
  }
  uv.needsUpdate = true;
  return geo;
}

// tira de listón a lo largo de una curva (sección plana con abombado y torsión)
function ribbonStrip(points, o) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
  const segs = o.segs || 72, across = o.across || 8;
  const pts = curve.getSpacedPoints(segs);
  const len = curve.getLength();
  const pos = [], uv = [], idx = [];
  const T = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  const w0 = new THREE.Vector3(), n0 = new THREE.Vector3(), wv = new THREE.Vector3(), nv = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, P = pts[i];
    T.subVectors(pts[Math.min(segs, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    w0.crossVectors(T, Z);
    if (w0.lengthSq() < 1e-6) w0.set(1, 0, 0);
    w0.normalize();
    n0.crossVectors(w0, T).normalize();
    const tw = o.twist ? o.twist(t) : 0;
    wv.copy(w0).multiplyScalar(Math.cos(tw)).addScaledVector(n0, Math.sin(tw));
    nv.copy(n0).multiplyScalar(Math.cos(tw)).addScaledVector(w0, -Math.sin(tw));
    const hw = o.halfW(t);
    for (let j = 0; j <= across; j++) {
      const v = -1 + 2 * j / across;
      const bulge = (o.bulge || 0) * hw * (1 - v * v);
      let px = P.x + wv.x * v * hw + nv.x * bulge;
      let py = P.y + wv.y * v * hw + nv.y * bulge;
      let pz = P.z + wv.z * v * hw + nv.z * bulge;
      if (o.notch) {
        const cut = o.notch * (1 - Math.abs(v)) * Math.pow(t, 8);
        px -= T.x * cut; py -= T.y * cut; pz -= T.z * cut;
      }
      pos.push(px, py, pz);
      uv.push(t * len * (o.uScale || 2.2), (v + 1) / 2);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j, b = a + across + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function pivotOf(px, py, pz) {
  const g = new THREE.Group();
  g.position.set(px, py, pz);
  g.userData.base = g.position.clone();
  return g;
}

export class VintageEnvelope {
  constructor({ aniso = 8, onState = null } = {}) {
    this.aniso = aniso;
    this.onState = onState;
    this.group = new THREE.Group();
    this.group.position.set(0, BASE_Y, Z_ENV);
    this.group.visible = false;
    this.group.rotation.order = 'YXZ';

    this.sc = 1;
    this.state = 'hidden';
    this.stateT = 0;
    this.idleT = 0;
    this.cur = { seal: 0, ribbon: 0, cord: 0, flap: 0, rise: 0, unfold: 0 };

    this._buildBody();
    this._buildFlap();
    this._buildLetter();
    this._buildSeal();
    this._buildRibbon();
    this._buildFlowers();
    this._buildCord();
    this._buildTag();
    this._buildBurst();
  }

  // ---------------- escenario del sobre ----------------
  _buildBody() {
    const art = TX.makeEnvelopeArt(this.aniso);
    art.repeat.set(1 / W, 1 / H); art.offset.set(0.5, 0.5);
    const bump = TX.makePaperBump(this.aniso);
    bump.repeat.set(2.2, 1.6); bump.offset.set(0.1, 0.12);
    const frontMat = new THREE.MeshStandardMaterial({
      map: art, bumpMap: bump, bumpScale: 0.55, roughness: 0.9, metalness: 0, envMapIntensity: 0.35
    });
    const sideMat = new THREE.MeshStandardMaterial({ color: 0xd9bd91, roughness: 0.93, metalness: 0 });

    const rr = 0.055;
    const sh = new THREE.Shape();
    sh.moveTo(-HW + rr, -HH);
    sh.lineTo(HW - rr, -HH); sh.quadraticCurveTo(HW, -HH, HW, -HH + rr);
    sh.lineTo(HW, HH - rr); sh.quadraticCurveTo(HW, HH, HW - rr, HH);
    sh.lineTo(-HW + rr, HH); sh.quadraticCurveTo(-HW, HH, -HW, HH - rr);
    sh.lineTo(-HW, -HH + rr); sh.quadraticCurveTo(-HW, -HH, -HW + rr, -HH);
    // abertura en V en la parte superior (bolsillo del sobre)
    const hole = new THREE.Path();
    hole.moveTo(-HW + 0.1, HH - 0.04);
    hole.lineTo(0, -0.17);
    hole.lineTo(HW - 0.1, HH - 0.04);
    hole.closePath();
    sh.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: 0.06, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 8
    });
    const body = new THREE.Mesh(geo, [frontMat, sideMat]);
    body.castShadow = true; body.receiveShadow = true;
    this.group.add(body);

    const interior = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.12, H - 0.1),
      new THREE.MeshStandardMaterial({ map: TX.makeInteriorTexture(this.aniso), roughness: 1, metalness: 0 })
    );
    interior.position.z = 0.016;
    this.group.add(interior);
  }

  _buildFlap() {
    const tex = TX.makeFlapArt(this.aniso);
    const bump = TX.makePaperBump(this.aniso);
    bump.repeat.set(1.6, 1.1);
    const fm = new THREE.MeshStandardMaterial({
      map: tex, bumpMap: bump, bumpScale: 0.45, roughness: 0.88, metalness: 0, envMapIntensity: 0.35, side: THREE.FrontSide
    });
    const bm = new THREE.MeshStandardMaterial({ color: 0xe2cba3, roughness: 0.92, metalness: 0, side: THREE.BackSide, emissive: 0x3a2b1c, emissiveIntensity: 0.55 });
    const s = new THREE.Shape();
    s.moveTo(-HW, 0);
    s.quadraticCurveTo(-0.88, -0.56, -0.02, -1.27);
    s.quadraticCurveTo(0.88, -0.56, HW, 0);
    s.lineTo(-HW, 0);
    const geo = normalizeUV(new THREE.ShapeGeometry(s, 28));
    const pivot = new THREE.Group();
    pivot.position.set(0, HH, 0.079);
    const front = new THREE.Mesh(geo, fm);
    front.position.z = 0.0035; front.castShadow = true; front.receiveShadow = true;
    const back = new THREE.Mesh(geo, bm);
    back.position.z = -0.0025;
    pivot.add(front, back);
    this.flap = pivot;
    this.group.add(pivot);
  }

  _buildLetter() {
    const grp = new THREE.Group();
    grp.position.set(0, 0.05, 0.042);
    grp.visible = false;
    this.group.add(grp);
    this.letter = grp;
    this.letterBase = grp.position.clone();

    const c = document.createElement('canvas');
    c.width = 1024; c.height = 1450;
    this.letterCanvas = c;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.aniso;
    this.letterTex = tex;
    const botTex = tex.clone(); botTex.repeat.set(1, 0.5); botTex.offset.set(0, 0); botTex.needsUpdate = true;
    const topTex = tex.clone(); topTex.repeat.set(1, 0.5); topTex.offset.set(0, 0.5); topTex.needsUpdate = true;
    this.letterTexParts = [tex, botTex, topTex];

    const bump = TX.makePaperBump(this.aniso);
    bump.repeat.set(1.8, 1.8);
    const mk = t => new THREE.MeshStandardMaterial({
      map: t, bumpMap: bump, bumpScale: 0.28, roughness: 0.88, metalness: 0, envMapIntensity: 0.3
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: TX.makeLetterBack(this.aniso), roughness: 0.9, metalness: 0, side: THREE.BackSide
    });

    const LW = 2.4, PH = 1.7;
    const lower = new THREE.Mesh(new THREE.PlaneGeometry(LW, PH), mk(botTex));
    lower.position.set(0, -PH / 2, 0);
    lower.castShadow = true; lower.receiveShadow = true;

    const hinge = new THREE.Group();
    hinge.position.set(0, 0, 0.0045);
    const upper = new THREE.Mesh(new THREE.PlaneGeometry(LW, PH), mk(topTex));
    upper.position.set(0, PH / 2, 0);
    upper.castShadow = true; upper.receiveShadow = true;
    const upperBack = new THREE.Mesh(new THREE.PlaneGeometry(LW, PH), backMat);
    upperBack.position.set(0, PH / 2, -0.003);
    hinge.add(upper, upperBack);
    hinge.rotation.x = -Math.PI;
    grp.add(lower, hinge);
    this.letterHinge = hinge;
    this.letterW = LW; this.letterH = PH * 2;
  }

  _buildSeal() {
    const g = new THREE.Group();
    g.position.set(0, 0.04, 0.158);
    const maps = TX.makeWaxMaps(this.aniso);
    this.sealGroup = g;
    this.sealHalves = [];
    this.sealMats = [];
    const R = 0.43;
    const rad = th => R * (1 + 0.045 * Math.sin(th * 3 + 0.6) + 0.028 * Math.sin(th * 7 + 1.9) + 0.012 * Math.sin(th * 11));

    for (const side of [-1, 1]) {
      const grp = new THREE.Group();
      const a0 = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      // tapa con la rosa en relieve
      const topGeo = new THREE.CircleGeometry(R, 56, a0, Math.PI);
      const p = topGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y);
        if (r > R * 0.98) {
          const th = Math.atan2(y, x), k = rad(th) / R;
          p.setXY(i, x * k, y * k);
        }
      }
      p.needsUpdate = true;
      topGeo.computeVertexNormals();
      const topMat = new THREE.MeshPhysicalMaterial({
        map: maps.color, bumpMap: maps.bump, bumpScale: 2.2,
        roughness: 0.3, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.28,
        sheen: 0.5, sheenColor: new THREE.Color(0xff5a5e), sheenRoughness: 0.5,
        envMapIntensity: 1.15, transparent: true, side: THREE.FrontSide
      });
      const top = new THREE.Mesh(topGeo, topMat);
      top.position.z = 0.076;
      top.castShadow = true;

      // cuerpo de cera
      const shp = new THREE.Shape();
      const N = 44;
      for (let i = 0; i <= N; i++) {
        const th = a0 + (i / N) * Math.PI, r = rad(th);
        const x = Math.cos(th) * r, y = Math.sin(th) * r;
        i ? shp.lineTo(x, y) : shp.moveTo(x, y);
      }
      const baseGeo = new THREE.ExtrudeGeometry(shp, {
        depth: 0.05, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 3, curveSegments: 4
      });
      const baseMat = new THREE.MeshPhysicalMaterial({
        color: 0x6f0e1b, roughness: 0.36, metalness: 0, clearcoat: 0.65, clearcoatRoughness: 0.35,
        envMapIntensity: 0.9, transparent: true
      });
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.castShadow = true;
      grp.add(base, top);
      grp.userData.base = new THREE.Vector3(0, 0, 0);
      g.add(grp);
      this.sealHalves.push(grp);
      this.sealMats.push(topMat, baseMat);
    }
    this.group.add(g);
  }

  _buildRibbon() {
    const tex = TX.makeRibbonTexture(this.aniso);
    const mkMat = () => new THREE.MeshPhysicalMaterial({
      map: tex, roughness: 0.34, metalness: 0, sheen: 1.0,
      sheenColor: new THREE.Color(0xc84a5c), sheenRoughness: 0.3,
      clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 1.15,
      side: THREE.DoubleSide, transparent: true
    });
    const loopMat = mkMat(), tailMat = mkMat(), knotMat = mkMat();
    this.bowMats = [loopMat, tailMat, knotMat];

    const root = new THREE.Group();
    this.bowRoot = root;
    this.group.add(root);

    const KNOT = [0, 0.012, 0.155];
    const LP = [[-0.02, 0.015, 0.155], [-0.14, 0.20, 0.17], [-0.42, 0.31, 0.155], [-0.72, 0.22, 0.115], [-0.84, 0.02, 0.095], [-0.76, -0.15, 0.115], [-0.48, -0.20, 0.155], [-0.16, -0.12, 0.17], [-0.02, 0.0, 0.155]];
    const RP = LP.map(p => [-p[0], p[1], p[2]]);
    const mkLoop = (pts, sgn) => {
      const geo = ribbonStrip(pts, {
        segs: 84, across: 8, bulge: 0.26, uScale: 1.5,
        halfW: t => 0.048 + 0.098 * Math.pow(Math.sin(Math.PI * t), 0.8),
        twist: t => 1.05 * Math.sin(Math.PI * t) * sgn
      });
      const pv = pivotOf(...KNOT);
      geo.translate(-KNOT[0], -KNOT[1], -KNOT[2]);
      const m = new THREE.Mesh(geo, loopMat);
      m.castShadow = true;
      pv.add(m);
      return pv;
    };
    const leftLoop = mkLoop(LP, -1), rightLoop = mkLoop(RP, 1);

    const mkTail = (pts, sgn) => {
      const geo = ribbonStrip(pts, {
        segs: 60, across: 8, bulge: 0.16, notch: 0.17, uScale: 2.0,
        halfW: t => 0.055 + 0.062 * t,
        twist: t => 0.3 * t * sgn
      });
      const pv = pivotOf(pts[0][0], pts[0][1], pts[0][2]);
      geo.translate(-pts[0][0], -pts[0][1], -pts[0][2]);
      const m = new THREE.Mesh(geo, tailMat);
      m.castShadow = true;
      pv.add(m);
      return pv;
    };
    const leftTail = mkTail([[-0.04, -0.02, 0.155], [-0.15, -0.20, 0.15], [-0.30, -0.48, 0.12], [-0.44, -0.76, 0.09], [-0.52, -0.98, 0.078]], -1);
    const rightTail = mkTail([[0.04, -0.02, 0.155], [0.17, -0.18, 0.15], [0.36, -0.42, 0.12], [0.55, -0.66, 0.09], [0.66, -0.84, 0.078]], 1);

    // nudo
    const knot = pivotOf(0, 0.01, 0.158);
    const kg = new THREE.SphereGeometry(1, 16, 12);
    kg.scale(0.10, 0.082, 0.06);
    const kMesh = new THREE.Mesh(kg, knotMat);
    kMesh.castShadow = true;
    knot.add(kMesh);

    root.add(leftLoop, rightLoop, leftTail, rightTail, knot);
    this.bow = { leftLoop, rightLoop, leftTail, rightTail, knot, loopMat, tailMat, knotMat };
  }

  _buildFlowers() {
    const g = new THREE.Group();
    g.position.set(0, 0, 0);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x8a7a4c, roughness: 0.92, metalness: 0, transparent: true });
    const budMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0, emissive: 0x2a2014, emissiveIntensity: 0.28, transparent: true });
    const R = TX.rng(4242);
    const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
    const stems = [
      [[-0.06, 0.02, 0.112], [-0.28, 0.26, 0.125], [-0.56, 0.56, 0.12], [-0.74, 0.80, 0.108]],
      [[-0.04, 0.04, 0.112], [-0.18, 0.34, 0.13], [-0.36, 0.66, 0.125], [-0.44, 0.92, 0.108]],
      [[-0.02, 0.05, 0.112], [-0.10, 0.38, 0.13], [-0.16, 0.72, 0.125], [-0.18, 0.96, 0.108]],
      [[-0.08, 0.0, 0.112], [-0.36, 0.20, 0.125], [-0.70, 0.36, 0.12], [-0.96, 0.46, 0.108]],
      [[-0.10, -0.02, 0.112], [-0.42, 0.06, 0.125], [-0.78, 0.12, 0.12], [-1.02, 0.10, 0.108]],
      [[-0.05, 0.03, 0.112], [-0.24, 0.30, 0.125], [-0.46, 0.42, 0.13], [-0.86, 0.60, 0.108]]
    ];
    const blossoms = [];
    stems.forEach((pts, si) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(V3));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.0062, 5, false), stemMat));
      const nb = 4 + (si % 2);
      for (let b = 0; b < nb; b++) {
        const t = 0.42 + 0.5 * (b + R() * 0.6) / nb;
        const p = curve.getPointAt(Math.min(1, t));
        const dir = curve.getTangentAt(Math.min(1, t));
        const side = R() < 0.5 ? -1 : 1;
        const off = new THREE.Vector3(dir.y * side * 0.9 + (R() - 0.5) * 0.5, -dir.x * side * 0.9 + 0.22, 0).multiplyScalar(0.09 + R() * 0.07);
        const tip = p.clone().add(off);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(p, tip), 1, 0.0034, 4, false), stemMat));
        const k = 3 + ((R() * 3) | 0);
        for (let j = 0; j < k; j++) {
          blossoms.push({
            p: tip.clone().add(new THREE.Vector3((R() - 0.5) * 0.09, (R() - 0.5) * 0.09 + 0.012, (R() - 0.5) * 0.03)),
            s: 0.019 + R() * 0.016
          });
        }
      }
      const top = curve.getPointAt(1);
      for (let j = 0; j < 3; j++) {
        blossoms.push({ p: top.clone().add(new THREE.Vector3((R() - 0.5) * 0.07, (R() - 0.5) * 0.07, 0)), s: 0.022 + R() * 0.014 });
      }
    });
    const inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), budMat, blossoms.length);
    const dummy = new THREE.Object3D(), col = new THREE.Color();
    blossoms.forEach((b, i) => {
      dummy.position.copy(b.p);
      dummy.scale.set(b.s * 1.3, b.s, b.s * 1.08);
      dummy.rotation.set(R() * 3, R() * 3, R() * 3);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      inst.setColorAt(i, col.setHSL(0.115, 0.3 + R() * 0.16, 0.78 + R() * 0.13));
    });
    inst.instanceColor.needsUpdate = true;
    g.add(inst);
    g.userData.base = g.position.clone();
    this.flowerGroup = g;
    this.flowerMats = [stemMat, budMat];
    this.group.add(g);
  }

  _buildCord() {
    const maps = TX.makeTwineMaps(this.aniso);
    this.twineMaps = maps;
    const ropeMat = new THREE.MeshStandardMaterial({
      map: maps.color, bumpMap: maps.bump, bumpScale: 1.4, color: 0xe6d2b0,
      roughness: 0.94, metalness: 0, transparent: true
    });
    ropeMat.map.repeat.set(26, 3);
    ropeMat.bumpMap.repeat.set(26, 3);
    this.ropeMat = ropeMat;

    const root = new THREE.Group();
    this.cordRoot = root;
    this.group.add(root);

    const mkTube = (pts, rad, segs = 64, closed = false) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), closed, 'catmullrom', 0.5);
      return new THREE.TubeGeometry(curve, segs, rad, 7, closed);
    };
    const mkPv = (pivot, geo, cast = true) => {
      const pv = pivotOf(...pivot);
      geo.translate(-pivot[0], -pivot[1], -pivot[2]);
      const m = new THREE.Mesh(geo, ropeMat);
      m.castShadow = cast;
      pv.add(m);
      root.add(pv);
      return pv;
    };

    const strandA = mkPv([0, 0.04, 0.09], mkTube(
      [[-1.70, 0.02, 0.066], [-0.9, 0.055, 0.09], [0, 0.045, 0.094], [0.9, 0.028, 0.09], [1.70, 0.05, 0.066]], 0.019, 80));
    const strandB = mkPv([0, -0.04, 0.09], mkTube(
      [[-1.70, -0.045, 0.066], [-0.85, -0.028, 0.09], [0.1, -0.052, 0.094], [1.0, -0.03, 0.09], [1.70, -0.038, 0.066]], 0.019, 80));

    const K = [-0.50, 0.0, 0.10];
    const loop = mkPv(K, mkTube(
      [[-0.50, 0.02, 0.10], [-0.63, -0.04, 0.105], [-0.65, -0.20, 0.10], [-0.53, -0.27, 0.10], [-0.44, -0.12, 0.105], [-0.50, 0.02, 0.10]], 0.018, 56));
    const tailL = mkPv(K, mkTube(
      [[-0.50, 0.0, 0.10], [-0.56, -0.35, 0.095], [-0.62, -0.75, 0.085], [-0.60, -1.10, 0.08], [-0.57, -1.30, 0.075]], 0.018, 56));
    const tailR = mkPv(K, mkTube(
      [[-0.48, -0.02, 0.10], [-0.45, -0.38, 0.095], [-0.40, -0.80, 0.085], [-0.43, -1.12, 0.08], [-0.42, -1.34, 0.075]], 0.018, 56));

    // nudo pequeño y remates de los cabos
    const kn = new THREE.Group(); kn.position.set(...K);
    kn.userData.base = kn.position.clone();
    const kGeo = new THREE.SphereGeometry(0.036, 12, 10); kGeo.scale(1.15, 0.9, 0.85);
    kn.add(new THREE.Mesh(kGeo, ropeMat));
    [[-0.57, -1.31, 0.075], [-0.42, -1.35, 0.075]].forEach(p => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), ropeMat);
      s.position.set(...p); s.scale.set(1, 1.25, 1);
      root.add(s);
    });
    root.add(kn);
    this.cord = { strandA, strandB, loop, tailL, tailR, knot: kn };
  }

  _buildTag() {
    const tex = TX.makeTagTexture(this.aniso);
    this.tagMat = new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.86, metalness: 0, envMapIntensity: 0.35, side: THREE.DoubleSide, transparent: true
    });
    const w = 0.25, h = 0.36, r = 0.035;
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, 0);
    s.lineTo(w / 2 - r, 0); s.quadraticCurveTo(w / 2, 0, w / 2, -r);
    s.lineTo(w / 2, -h + r); s.quadraticCurveTo(w / 2, -h, w / 2 - r, -h);
    s.lineTo(-w / 2 + r, -h); s.quadraticCurveTo(-w / 2, -h, -w / 2, -h + r);
    s.lineTo(-w / 2, -r); s.quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0);
    const geo = normalizeUV(new THREE.ShapeGeometry(s, 6));
    const pv = pivotOf(0.27, -0.50, 0.19);
    const m = new THREE.Mesh(geo, this.tagMat);
    m.castShadow = true;
    pv.add(m);
    pv.rotation.z = -0.2;
    pv.userData.baseRot = -0.2;
    this.tagGroup = pv;
    this.group.add(pv);

    // hilo que une el sello con la etiqueta
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, -0.30, 0.19), new THREE.Vector3(0.10, -0.38, 0.185),
      new THREE.Vector3(0.20, -0.42, 0.188), new THREE.Vector3(0.268, -0.418, 0.192)
    ]);
    const strMat = new THREE.MeshStandardMaterial({ color: 0xc9aa7a, roughness: 0.95, transparent: true });
    this.tagStringMat = strMat;
    this.tagString = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0065, 6, false), strMat);
    this.group.add(this.tagString);
  }

  _buildBurst() {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,235,190,1)'); g.addColorStop(0.4, 'rgba(255,190,150,.7)'); g.addColorStop(1, 'rgba(255,150,130,0)');
    x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    const R = TX.rng(321);
    const n = 26, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, r = 0.3 + R() * 0.7;
      pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r * 0.9; pos[i * 3 + 2] = R() * 0.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.burstMat = new THREE.PointsMaterial({
      size: 0.16, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffd9a8
    });
    this.burst = new THREE.Points(geo, this.burstMat);
    this.burst.position.set(0, 0.04, 0.22);
    this.burst.visible = false;
    this.group.add(this.burst);
  }

  // ---------------- API ----------------
  setLetter(cfg) {
    TX.drawLetter(this.letterCanvas, cfg);
    this.letterTexParts.forEach(t => { t.needsUpdate = true; });
  }

  setScale(s) { this.sc = s; this.group.scale.setScalar(s); }

  show() {
    if (this.state !== 'hidden') return;
    this.group.visible = true;
    this.state = 'idle'; this.stateT = 0;
    if (this.onState) this.onState('idle');
  }

  hide() { this.reset(); }

  triggerOpen() {
    if (this.state === 'idle') { this._go('seal'); return true; }
    if (this.state === 'openIdle') {
      this.letter.visible = true;
      this._go('rise');
      return true;
    }
    return false;
  }

  closeLetter() {
    if (this.state !== 'letter') return false;
    this._go('fold');
    return true;
  }

  reset() {
    this.group.visible = false;
    this.state = 'hidden'; this.stateT = 0;
    this.cur = { seal: 0, ribbon: 0, cord: 0, flap: 0, rise: 0, unfold: 0 };
    this._restore();
    if (this.onState) this.onState('hidden');
  }

  camMode() {
    switch (this.state) {
      case 'hidden': return 'field';
      case 'unfold': case 'letter': return 'letter';
      default: return this.group.visible ? 'envelope' : 'field';
    }
  }

  // ---------------- estados ----------------
  _go(st) {
    this.state = st; this.stateT = 0;
    if (this.onState) this.onState(st);
  }

  _next(st) {
    switch (st) {
      case 'seal': this._go('ribbon'); break;
      case 'ribbon': this._go('cord'); break;
      case 'cord': this._go('flap'); break;
      case 'flap': this._go('rise'); break;
      case 'rise': this._go('unfold'); break;
      case 'unfold': this.cur.unfold = 1; this._applyLetter(1, 1); this._go('letter'); break;
      case 'fold': this.cur.rise = 0; this.cur.unfold = 0; this._applyLetter(0, 0); this._go('openIdle'); break;
    }
  }

  _restore() {
    this.sealGroup.visible = true;
    this.sealGroup.rotation.set(0, 0, 0); this.sealGroup.scale.setScalar(1);
    this.sealHalves.forEach(h => { h.position.copy(h.userData.base); h.rotation.set(0, 0, 0); });
    this.sealMats.forEach(m => { m.opacity = 1; });
    this.bowRoot.visible = true;
    const b = this.bow;
    [b.leftLoop, b.rightLoop, b.leftTail, b.rightTail, b.knot].forEach(p => { p.position.copy(p.userData.base); p.rotation.set(0, 0, 0); p.scale.setScalar(1); });
    this.bowMats.forEach(m => { m.opacity = 1; });
    this.flowerGroup.position.copy(this.flowerGroup.userData.base);
    this.flowerGroup.rotation.set(0, 0, 0);
    this.flowerMats.forEach(m => { m.opacity = 1; });
    this.cordRoot.visible = true;
    const c = this.cord;
    [c.strandA, c.strandB, c.loop, c.tailL, c.tailR].forEach(p => { p.position.copy(p.userData.base); p.rotation.set(0, 0, 0); });
    c.knot.position.copy(c.loop.userData.base);
    this.ropeMat.opacity = 1;
    this.tagGroup.visible = true;
    this.tagGroup.position.copy(this.tagGroup.userData.base);
    this.tagGroup.rotation.z = this.tagGroup.userData.baseRot;
    this.tagMat.opacity = 1;
    this.tagString.visible = true;
    this.tagStringMat.opacity = 1;
    this.burst.visible = false; this.burstMat.opacity = 0;
    this.flap.rotation.x = 0;
    this.letter.visible = false;
    this.letter.position.copy(this.letterBase);
    this.letterHinge.rotation.x = -Math.PI;
    this.group.rotation.set(0, 0, 0);
    this.group.position.set(0, BASE_Y, Z_ENV);
  }

  // sello: vibra, se parte en dos mitades y cae con un destello
  _applySeal(p) {
    const g = this.sealGroup;
    if (p < 0.16) {
      const s = p / 0.16;
      g.rotation.z = Math.sin(s * 46) * 0.022 * s;
      g.scale.setScalar(1 + 0.05 * s);
      this.burst.visible = false;
      return;
    }
    g.rotation.z = 0;
    const q = (p - 0.16) / 0.84;
    const eq = q * q;
    const op = q < 0.42 ? 1 : Math.max(0, 1 - (q - 0.42) / 0.5);
    for (let i = 0; i < 2; i++) {
      const sgn = i === 0 ? -1 : 1, h = this.sealHalves[i];
      h.position.set(sgn * 0.13 * q, -0.10 * q - 0.80 * eq, 0.10 * q);
      h.rotation.set(0.5 * q, 0.3 * sgn * q, 0.6 * sgn * q);
    }
    this.sealMats.forEach(m => { m.opacity = op; });
    if (q >= 1) g.visible = false;

    // destello de polvo dorado
    this.burst.visible = q < 1;
    this.burst.scale.setScalar(0.3 + 1.5 * q);
    this.burstMat.opacity = (1 - q) * 0.9;

    // la etiqueta cae
    const tq = clamp01((p - 0.42) / 0.58);
    const tb = this.tagGroup.userData.base;
    this.tagGroup.position.set(tb.x + 0.05 * tq, tb.y - 0.85 * tq * tq, tb.z + 0.05 * tq);
    this.tagGroup.rotation.z = this.tagGroup.userData.baseRot - 1.15 * tq;
    this.tagMat.opacity = 1 - tq;
    this.tagStringMat.opacity = 1 - clamp01(tq * 2.5);
    if (tq >= 1) { this.tagGroup.visible = false; this.tagString.visible = false; }
  }

  // listón: se desata, las presillas se abren y caen junto con las flores
  _applyRibbon(p) {
    const e = ease.inOut(p), eo = ease.out(p);
    const b = this.bow;
    b.leftLoop.rotation.z = 0.62 * e;
    b.leftLoop.position.set(b.leftLoop.userData.base.x - 0.42 * e, b.leftLoop.userData.base.y + 0.06 * e - 0.25 * eo * eo, b.leftLoop.userData.base.z + 0.18 * e);
    b.leftLoop.scale.setScalar(1 + 0.14 * e);
    b.rightLoop.rotation.z = -0.62 * e;
    b.rightLoop.position.set(b.rightLoop.userData.base.x + 0.42 * e, b.rightLoop.userData.base.y + 0.06 * e - 0.25 * eo * eo, b.rightLoop.userData.base.z + 0.18 * e);
    b.rightLoop.scale.setScalar(1 + 0.14 * e);
    b.leftTail.rotation.set(0.45 * e, 0, -0.5 * e);
    b.leftTail.position.set(b.leftTail.userData.base.x - 0.30 * e, b.leftTail.userData.base.y - 0.65 * eo * eo, b.leftTail.userData.base.z + 0.12 * e);
    b.rightTail.rotation.set(0.45 * e, 0, 0.5 * e);
    b.rightTail.position.set(b.rightTail.userData.base.x + 0.34 * e, b.rightTail.userData.base.y - 0.65 * eo * eo, b.rightTail.userData.base.z + 0.12 * e);
    b.knot.position.set(b.knot.userData.base.x, b.knot.userData.base.y - 0.3 * eo * eo, b.knot.userData.base.z + 0.15 * e);
    const op = p < 0.42 ? 1 : Math.max(0, 1 - (p - 0.42) / 0.46);
    this.bowMats.forEach(m => { m.opacity = op; });
    if (p >= 1) this.bowRoot.visible = false;

    // flores secas: se deslizan y caen
    const f = this.flowerGroup, fb = f.userData.base;
    f.position.set(fb.x - 0.38 * e, fb.y + 0.10 * e - 0.75 * eo * eo, fb.z + 0.07 * e);
    f.rotation.z = 0.55 * e;
    this.flowerMats.forEach(m => { m.opacity = op; });
    if (p >= 1) f.visible = false;
  }

  // cordón: los hilos se sueltan y caen
  _applyCord(p) {
    const e = ease.inOut(p), eo = ease.out(p);
    const c = this.cord;
    c.strandA.position.set(c.strandA.userData.base.x - 1.45 * e, c.strandA.userData.base.y + 0.14 * e, c.strandA.userData.base.z + 0.05 * e);
    c.strandA.rotation.z = -0.14 * e;
    c.strandB.position.set(c.strandB.userData.base.x + 1.45 * e, c.strandB.userData.base.y - 0.34 * e, c.strandB.userData.base.z + 0.05 * e);
    c.strandB.rotation.z = 0.15 * e;
    c.loop.position.set(c.loop.userData.base.x - 0.18 * e, c.loop.userData.base.y - 0.85 * eo * eo, c.loop.userData.base.z + 0.05 * e);
    c.loop.rotation.z = -0.7 * e;
    c.tailL.position.set(c.tailL.userData.base.x - 0.16 * e, c.tailL.userData.base.y - 1.0 * eo * eo, c.tailL.userData.base.z + 0.05 * e);
    c.tailL.rotation.z = 0.42 * e;
    c.tailR.position.set(c.tailR.userData.base.x + 0.18 * e, c.tailR.userData.base.y - 0.95 * eo * eo, c.tailR.userData.base.z + 0.05 * e);
    c.tailR.rotation.z = -0.4 * e;
    c.knot.position.set(c.knot.userData.base.x - 0.1 * e, c.knot.userData.base.y - 0.8 * eo * eo, c.knot.userData.base.z + 0.05 * e);
    const op = p < 0.38 ? 1 : Math.max(0, 1 - (p - 0.38) / 0.47);
    this.ropeMat.opacity = op;
    if (p >= 1) this.cordRoot.visible = false;
  }

  // solapa: giro 3D real sobre la bisagra superior
  _applyFlap(p) {
    const e = ease.inOutCubic(p);
    // pequeño rebote elástico al final
    const bounce = p > 0.72 ? Math.sin((p - 0.72) / 0.28 * Math.PI) * 0.03 : 0;
    this.flap.rotation.x = -(Math.PI * 1.33) * e - bounce;
  }

  _applyLetter(rise, unfold) {
    const r = ease.inOut(clamp01(rise));
    const u = clamp01(unfold);
    const eu = ease.inOut(u);
    const y = lerp(lerp(0.6, 2.2, r), 0.2, eu);
    const z = lerp(0.06, 0.62, eu);
    this.letter.position.set(0, y, z);
    this.letterHinge.rotation.x = -Math.PI * (1 - eu);
    this.letter.visible = rise > 0.001;
  }

  // ---------------- bucle ----------------
  update(time, dt) {
    const st = this.state;
    if (st === 'hidden') return;

    if (DUR[st] !== undefined) {
      this.stateT += dt;
      const p = Math.min(1, this.stateT / DUR[st]);
      switch (st) {
        case 'seal': this.cur.seal = p; this._applySeal(p); break;
        case 'ribbon': this.cur.ribbon = p; this._applyRibbon(p); break;
        case 'cord': this.cur.cord = p; this._applyCord(p); break;
        case 'flap': this.cur.flap = p; this._applyFlap(p); break;
        case 'rise':
          this.cur.rise = p; this.cur.unfold = 0;
          this.letter.visible = true;
          this._applyLetter(p, 0);
          break;
        case 'unfold': this.cur.rise = 1; this.cur.unfold = p; this._applyLetter(1, p); break;
        case 'fold': {
          let r = 1, u = 0;
          if (p < 0.62) u = 1 - ease.inOut(p / 0.62);
          else r = 1 - ease.inOut((p - 0.62) / 0.38);
          this.cur.rise = r; this.cur.unfold = u;
          this._applyLetter(r, u);
          break;
        }
      }
      if (p >= 1) this._next(st);
    }

    // balanceo suave del sobre
    const idle = st === 'idle' || st === 'openIdle';
    const k = 1 - Math.exp(-dt * 3.2);
    let ty = 0, tx = 0, py = BASE_Y;
    if (idle) {
      tx = Math.sin(time * 0.4 + 1) * 0.022;
      ty = Math.sin(time * 0.5) * 0.04;
      py = BASE_Y + Math.sin(time * 0.9) * 0.035;
    }
    this.group.rotation.x += (tx - this.group.rotation.x) * k;
    this.group.rotation.y += (ty - this.group.rotation.y) * k;
    this.group.position.y += (py - this.group.position.y) * k;

    // vaivén de la etiqueta cuando el sello sigue puesto
    if (idle) this.tagGroup.rotation.z = this.tagGroup.userData.baseRot + Math.sin(time * 1.25) * 0.055;
  }
}
