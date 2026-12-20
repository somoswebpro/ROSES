// ============================================================
//  main.js — orquestador: escena, cámara, UI, configuración y
//  bucle de animación. Los componentes (rosas, sobre, carta)
//  viven en sus propios módulos.
// ============================================================
import * as THREE from 'three';
import { createStage } from './scene.js';
import { RoseField } from './roses.js';
import { VintageEnvelope, Z_ENV, BASE_Y, DUR } from './envelope.js';
import { makeBackdropTexture } from './textures.js';

(function () {
  const $ = id => document.getElementById(id);
  const box = $('campo');
  const stage = createStage(box);
  const { renderer, scene, camera, updateLights, maxAniso: aniso } = stage;

  let t0 = performance.now(), lastT = 0, built = false;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, px: 0, py: 0 };
  const pulses = [];

  // ===== Componentes =====
  const field = new RoseField(scene, renderer, aniso);
  const env = new VintageEnvelope({ aniso, onState: onEnvState });
  scene.add(env.group);

  // fondo oscuro detrás del sobre: le da protagonismo
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 21),
    new THREE.MeshBasicMaterial({ map: makeBackdropTexture(), transparent: true, opacity: 0, depthWrite: false, fog: false })
  );
  backdrop.position.set(0, 0, Z_ENV - 0.35);
  backdrop.renderOrder = -2;
  scene.add(backdrop);
  let backdropOp = 0;

  // ===== Cámara y tamaño =====
  const D_ENV = 6.4;                               // distancia a la que se encuadra el sobre
  const FOV_T = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const need = a => Math.max(5.8, 4.4 / a);
  let aspect = 1, camZField = 13, envScale = 1, dLetter = 6, lastA = 0;
  const camPos = new THREE.Vector3(0, 0, 13), camLook = new THREE.Vector3(0, 0, 0);
  let camInit = false;
  const camSnap = () => { camInit = false; };

  function resize() {
    const w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight;
    aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect; camera.updateProjectionMatrix();
    const visH = need(aspect);
    camZField = visH * 1.452;

    // escala del sobre para que quepa completo (con listón, flores y etiqueta)
    const envVisH = 2 * D_ENV * FOV_T, envVisW = envVisH * aspect;
    envScale = Math.min(0.86 * envVisW / 3.45, 0.78 * envVisH / 2.78);
    env.setScale(envScale);

    // distancia para la carta desplegada (la carta se adelanta 0,55 unidades)
    const worldH = env.letterH * envScale, worldW = env.letterW * envScale;
    dLetter = Math.max(worldH / 0.78, worldW / 0.82 / aspect) / (2 * FOV_T);

    if (!built) {
      built = true; lastA = aspect;
      field.cameraAspect = aspect;
      field.done = (performance.now() - t0) / 1000 > 13;
      field.build(visH);
      field.setMode(field.mode);
    } else if (Math.abs(aspect - lastA) / lastA > 0.2) {
      lastA = aspect;                         // se rehace el campo al girar el celular
      field.cameraAspect = aspect; field.done = true;
      field.build(visH);
    }
    lastA = aspect;
  }
  addEventListener('resize', resize);
  resize();

  // ===== Interacción =====
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
  box.addEventListener('pointermove', e => {
    const r = box.getBoundingClientRect();
    ptr.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    ptr.ty = -((e.clientY - r.top) / r.height - 0.5) * 2;
  });
  box.addEventListener('pointerleave', () => { ptr.tx = ptr.ty = 0; });

  box.addEventListener('pointerdown', e => {
    const r = box.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    const ny = -((e.clientY - r.top) / r.height - 0.5) * 2;
    const st = env.state;

    // ¿tocó el sobre?
    if (env.group.visible && (st === 'idle' || st === 'openIdle' || st === 'letter')) {
      ndc.set(nx, ny);
      camera.updateMatrixWorld();
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(env.group.children, true);
      if (hits.length) {
        if (st !== 'letter') env.triggerOpen();
        return;
      }
    }
    if (st === 'unfold' || st === 'letter' || st === 'fold') return;

    ptr.tx = nx; ptr.ty = ny;
    const vh = need(aspect);
    pulses.push({ x: nx * vh * aspect / 2, y: ny * vh / 2, t: (performance.now() - t0) / 1000 });
    if (pulses.length > 6) pulses.shift();
  });

  // ===== Frase, panel de administración y sobre =====
  { // grano fino contra el banding
    const nc = document.createElement('canvas'); nc.width = nc.height = 128;
    const nx = nc.getContext('2d'), im = nx.createImageData(128, 128);
    for (let i = 0; i < im.data.length; i += 4) { im.data[i] = im.data[i + 1] = im.data[i + 2] = Math.random() * 255; im.data[i + 3] = 255; }
    nx.putImageData(im, 0, 0);
    $('grain').style.backgroundImage = 'url(' + nc.toDataURL() + ')';
  }

  const DEF = {
    frase: 'Para ti, con todo mi cariño', pos: 'arriba', size: 6, color: '#ffe4ec', font: 'script', sobre: true, para: 'Mi cielo',
    carta: 'Hay flores que no se marchitan: las que se regalan con palabras.\n\nGracias por existir y por hacer más bonito cada día.', firma: 'Con amor'
  };
  const KEY = 'rosas_cfg_v4', fields = ['frase', 'pos', 'size', 'color', 'font', 'sobre', 'para', 'carta', 'firma'];
  let cfg = Object.assign({}, DEF), phraseOn = false, envShown = false, tm = 0;
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}

  // ----- Persistencia compartida (Supabase) -----
  // La clave "anon" es pública por diseño (RLS la protege); no es un secreto.
  const SUPA_URL = 'https://fufbgxaozodhnjlzhcve.supabase.co';
  const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ1ZmJneGFvem9kaG5qbHpoY3ZlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2NDcwMTIsImV4cCI6MjExMzIyMzAxMn0.M15EP7iG38HN-EnCAtNUlU02b7m9Xy0alLsb41gnIww';
  const SUPA_HDR = { apikey: SUPA_KEY, Authorization: 'Bearer ' + SUPA_KEY };
  async function loadRemoteCfg() {
    try {
      const res = await fetch(SUPA_URL + '/rest/v1/rosas_config?key=eq.main&select=value', { headers: SUPA_HDR, cache: 'no-store' });
      if (!res.ok) return null;
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length && rows[0] && rows[0].value && typeof rows[0].value === 'object') return rows[0].value;
      return null;
    } catch (e) { return null; }
  }
  async function saveRemoteCfg(data) {
    try {
      const res = await fetch(SUPA_URL + '/rest/v1/rosas_config', {
        method: 'POST',
        headers: Object.assign({}, SUPA_HDR, { 'content-type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify({ key: 'main', value: data })
      });
      return res.ok;
    } catch (e) { return false; }
  }

  function applyCfg() {
    const f = $('frase');
    f.className = 'p-' + cfg.pos + ' f-' + cfg.font + (phraseOn ? ' show' : '');
    f.style.setProperty('--fs', cfg.size);
    f.style.color = cfg.color;
    f.textContent = '';
    String(cfg.frase).split(/\s+/).filter(Boolean).forEach((w, i) => {
      const sp = document.createElement('span');
      sp.textContent = w + '\u00a0';
      sp.style.animationDelay = (0.3 + i * 0.18) + 's';
      f.appendChild(sp);
    });
    env.setLetter(cfg);
  }
  function fillForm() {
    fields.forEach(k => { const el = $('a-' + k); if (el.type === 'checkbox') el.checked = !!cfg[k]; else el.value = cfg[k]; });
  }
  function readForm() {
    fields.forEach(k => { const el = $('a-' + k); cfg[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value; });
  }
  const setStatus = t => { $('a-status').textContent = t; };
  fields.forEach(k => $('a-' + k).addEventListener('input', () => {
    readForm(); clearTimeout(tm); tm = setTimeout(applyCfg, 250); setStatus('');
  }));
  $('gear').addEventListener('click', () => {
    const pw = prompt('Contraseña de administración:');
    if (pw !== 'Elias1Mo') { if (pw !== null) alert('Contraseña incorrecta'); return; }
    $('admin').classList.toggle('open');
  });
  $('a-save').addEventListener('click', async () => {
    readForm(); applyCfg();
    try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {}
    // guardar también en Supabase para que se mantenga en cualquier navegador
    try {
      const ok = await saveRemoteCfg(cfg);
      setStatus(ok ? 'Guardado y compartido ✓' : 'Guardado en este navegador ✓');
    } catch (e) {
      setStatus('Guardado en este navegador ✓');
    }
  });
  $('a-test').addEventListener('click', () => {
    readForm(); applyCfg();
    env.reset(); env.show();
    envShown = true;
    $('admin').classList.remove('open');
  });
  $('a-reset').addEventListener('click', () => {
    cfg = Object.assign({}, DEF); fillForm(); applyCfg();
    setStatus('Restablecido: pulsa Guardar para conservarlo');
  });
  $('a-copy').addEventListener('click', async () => {
    readForm(); const j = JSON.stringify(cfg, null, 2);
    try { await navigator.clipboard.writeText(j); setStatus('Configuración copiada ✓'); }
    catch (e) { const ta = $('a-json'); ta.hidden = false; ta.value = j; ta.select(); setStatus('Copia manual: selecciona el texto de abajo'); }
  });

  // estado del sobre → interfaz
  function onEnvState(st) {
    const hint = $('sobre-hint'), close = $('c-cerrar');
    if (st === 'idle') { hint.hidden = false; hint.textContent = 'Toca el sello para abrir'; }
    else if (st === 'openIdle') { hint.hidden = false; hint.textContent = 'Toca el sobre para leer la carta'; }
    else hint.hidden = true;
    close.hidden = st !== 'letter';
    // la frase del campo se aparta mientras el sobre y la carta son protagonistas
    const ocultar = st !== 'hidden' && st !== 'idle' && st !== 'openIdle';
    $('frase').classList.toggle('apartar', ocultar);
  }
  $('c-cerrar').addEventListener('click', e => { e.stopPropagation(); env.closeLetter(); });

  function tick(time) {   // la frase entra a los 2 s; el sobre sale cuando ya florecieron todas
    if (!phraseOn && time > 2) { phraseOn = true; $('frase').classList.add('show'); }
    if (!envShown && cfg.sobre && time > 14) { envShown = true; env.show(); }
  }

  function resetUI() {
    phraseOn = envShown = false;
    $('frase').classList.remove('show');
    env.reset();
    pulses.length = 0;
    $('sobre-hint').hidden = true; $('c-cerrar').hidden = true;
    camInit = false;
  }
  function restart() {
    t0 = performance.now(); lastT = 0;
    resetUI();
    field.cameraAspect = aspect; field.done = false;
    field.build(need(aspect));
    field.setMode(field.mode);
  }

  fillForm(); applyCfg();
  // redibuja la carta cuando las fuentes caligráficas ya están listas
  if (document.fonts) {
    Promise.all([
      document.fonts.load("400 92px 'Great Vibes'"),
      document.fonts.load("500 46px 'Cormorant Garamond'")
    ]).catch(() => {}).then(() => { env.setLetter(cfg); });
    if (document.fonts.ready) document.fonts.ready.then(() => env.setLetter(cfg));
  }
  // cargar configuración guardada en Supabase (se mantiene donde sea que se abra)
  (async () => {
    try {
      const data = await loadRemoteCfg();
      if (data && typeof data === 'object') {
        Object.assign(cfg, data);
        try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {}
        fillForm(); applyCfg();
        env.setLetter(cfg);
      }
    } catch (e) {}
  })();

  $('gear').hidden = false;

  // ===== Bucle de animación =====
  let fn = 0, ema = 16, pr = renderer.getPixelRatio();
  let paused = false;

  function frame(now) {
    requestAnimationFrame(frame);
    const time = (now - t0) / 1000, dt = Math.min(0.05, Math.max(0, time - lastT));
    lastT = time;
    ema = ema * 0.95 + dt * 1000 * 0.05;
    tick(time);
    if (ema > 30 && pr > 1 && time > 2) { pr = Math.max(1, pr - 0.5); renderer.setPixelRatio(pr); resize(); ema = 16; }

    ptr.x += (ptr.tx - ptr.x) * 0.06;
    ptr.y += (ptr.ty - ptr.y) * 0.06;
    const vh = need(aspect);
    ptr.px = ptr.x * vh * aspect / 2;
    ptr.py = ptr.y * vh / 2;

    field.update(time, dt, ptr, pulses, vh);
    if (!paused) env.update(time, dt);
    updateLights(time);

    // ===== Cámara con transiciones suaves por modo =====
    const mode = env.camMode();
    let tx, ty, tz, lx, ly, lz, k;
    if (mode === 'field') {
      const dz = camZField * (1 - 0.28 * Math.pow(Math.max(0, 1 - time / 10), 2));
      tx = Math.sin(time * 0.2) * 0.4 + ptr.x * 0.7;
      ty = Math.cos(time * 0.17) * 0.25 + ptr.y * 0.5;
      tz = dz;
      lx = 0; ly = 0; lz = 0; k = 2.8;
    } else if (mode === 'envelope') {
      tx = ptr.x * 0.32; ty = 0.02 + ptr.y * 0.22; tz = Z_ENV + D_ENV;
      lx = 0; ly = -0.14; lz = Z_ENV; k = 3.2;
    } else {
      const LZ = Z_ENV + 0.55;
      const lookY = BASE_Y + 0.15 * envScale;
      tx = ptr.x * 0.14; ty = lookY + 0.04 + ptr.y * 0.1; tz = LZ + dLetter;
      lx = 0; ly = lookY; lz = LZ; k = 3.0;
    }
    const ck = camInit ? 1 - Math.exp(-dt * k) : 1;
    camInit = true;
    camPos.x += (tx - camPos.x) * ck; camPos.y += (ty - camPos.y) * ck; camPos.z += (tz - camPos.z) * ck;
    camLook.x += (lx - camLook.x) * ck; camLook.y += (ly - camLook.y) * ck; camLook.z += (lz - camLook.z) * ck;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    if (mode === 'field') camera.rotation.z += Math.sin(time * 0.15) * 0.01;

    // fondo oscuro detrás del sobre y niebla relativa a la cámara
    backdropOp += ((mode === 'field' ? 0 : 1) - backdropOp) * (1 - Math.exp(-dt * 2.2));
    backdrop.material.opacity = backdropOp;
    // niebla estable: se basa en la distancia de encuadre del campo, no en la
    // posición actual de la cámara (así las rosas no se tiñen al acercarse)
    const fogBase = mode === 'field' ? camZField : Math.max(2, camera.position.z);
    scene.fog.near = fogBase - 1.5;
    scene.fog.far = fogBase + 6.5;

    if (fn++ % 2 === 0) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  $('replay').addEventListener('click', restart);
  window.CampoRosas3D = {
    restart,
    modo: m => field.setMode(m),
    abrir: () => { env.reset(); env.show(); envShown = true; camSnap(); },
    cerrar: () => env.closeLetter(),
    estado: () => env.state,
    pausar: v => { paused = !!v; }
  };
})();
