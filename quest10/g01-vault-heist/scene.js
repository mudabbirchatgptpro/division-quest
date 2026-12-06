// VAULT HEIST 3D scene: neon bank vault, laser grids, vault door, Laser Guardian, secret painting.
import * as THREE from 'three';

export function createScene(canvas, hooks) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060f);
  scene.fog = new THREE.FogExp2(0x05060f, 0.045);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);
  const camBase = new THREE.Vector3(0, 2.0, 9.2);
  camera.position.copy(camBase);

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0x6a7bff, 0x0a0614, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(3, 8, 6); scene.add(key);
  const accent = new THREE.PointLight(0x2ef2d0, 40, 18, 1.6); accent.position.set(0, 3.2, 1.5); scene.add(accent);
  const vaultGlow = new THREE.PointLight(0xffc93c, 0, 14, 1.4); vaultGlow.position.set(0, 2.2, -1.6); scene.add(vaultGlow);
  const alarmLight = new THREE.SpotLight(0xff2244, 0, 30, 0.5, 0.4, 1); alarmLight.position.set(0, 6.5, 0); scene.add(alarmLight); scene.add(alarmLight.target);

  // ---------- materials ----------
  const steel = new THREE.MeshStandardMaterial({ color: 0x8892b0, metalness: 0.92, roughness: 0.28 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x232842, metalness: 0.85, roughness: 0.35 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 1, roughness: 0.22, emissive: 0x3a2400, emissiveIntensity: 0.6 });
  const neon = new THREE.MeshBasicMaterial({ color: 0x2ef2d0 });
  const neon2 = new THREE.MeshBasicMaterial({ color: 0xff4fd8 });

  // ---------- room ----------
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0b0e1f, metalness: 0.8, roughness: 0.25 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), floorMat); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const grid = new THREE.GridHelper(60, 60, 0x2ef2d0, 0x1b2a4a); grid.position.y = 0.01; grid.material.transparent = true; grid.material.opacity = 0.35; scene.add(grid);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(30, 14, 0.5), new THREE.MeshStandardMaterial({ color: 0x0f1328, metalness: 0.6, roughness: 0.6 }));
  backWall.position.set(0, 7, -2.6); scene.add(backWall);
  // wall panels with neon trim
  const trims = [];
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) < 1) continue;
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.2, 6, 0.2), darkSteel); p.position.set(i * 2.6, 3.4, -2.3); scene.add(p);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, 5.4, 0.05), i % 2 ? neon : neon2); t.position.set(i * 2.6 + 1.05 * Math.sign(i), 3.4, -2.18); scene.add(t); trims.push(t);
  }
  const ceilStrip = new THREE.Mesh(new THREE.BoxGeometry(18, 0.08, 0.08), neon); ceilStrip.position.set(0, 7.1, -2.2); scene.add(ceilStrip); trims.push(ceilStrip);
  const floorStrip = new THREE.Mesh(new THREE.BoxGeometry(18, 0.05, 0.05), neon); floorStrip.position.set(0, 0.05, -2.2); scene.add(floorStrip); trims.push(floorStrip);

  // gold bar stacks on pedestals
  function goldStack(x, z) {
    const g = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 1.0, 6), darkSteel); ped.position.y = 0.5; g.add(ped);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.025, 6, 6), neon); ring.rotation.x = Math.PI / 2; ring.rotation.z = Math.PI / 6; ring.position.y = 1.0; g.add(ring); trims.push(ring);
    const bar = new THREE.BoxGeometry(0.5, 0.18, 0.24);
    const rows = [[3, 0], [2, 1], [1, 2]];
    rows.forEach(([n, lvl]) => { for (let k = 0; k < n; k++) { const b = new THREE.Mesh(bar, gold); b.position.set((k - (n - 1) / 2) * 0.52, 1.1 + lvl * 0.19, 0); g.add(b); } });
    g.position.set(x, 0, z); scene.add(g); return g;
  }
  const stacks = [goldStack(-4.6, 0.2), goldStack(4.6, 0.2)];

  // ---------- vault door ----------
  const doorPivot = new THREE.Group(); doorPivot.position.set(-1.75, 2.6, -2.0); scene.add(doorPivot);
  const door = new THREE.Group(); door.position.set(1.75, 0, 0); doorPivot.add(door);
  const doorFrame = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.22, 20, 64), steel); doorFrame.position.set(0, 2.6, -2.05); scene.add(doorFrame);
  const frameGlow = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.035, 8, 96), new THREE.MeshBasicMaterial({ color: 0x2ef2d0 })); frameGlow.position.copy(doorFrame.position); scene.add(frameGlow);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1.8, 48), new THREE.MeshBasicMaterial({ color: 0xffd76a })); hole.position.set(0, 2.6, -2.2); scene.add(hole);
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.78, 0.32, 64), steel); disk.rotation.x = Math.PI / 2; door.add(disk);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.36, 64), darkSteel); inner.rotation.x = Math.PI / 2; door.add(inner);
  const doorRing = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.04, 8, 64), new THREE.MeshBasicMaterial({ color: 0x2ef2d0 })); doorRing.position.z = 0.19; door.add(doorRing);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 12), gold); bolt.rotation.x = Math.PI / 2; bolt.position.set(Math.cos(a) * 1.56, Math.sin(a) * 1.56, 0.2); door.add(bolt); }
  const wheel = new THREE.Group(); wheel.position.z = 0.25; door.add(wheel);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 32), gold); hub.rotation.x = Math.PI / 2; wheel.add(hub);
  for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 10), steel); sp.rotation.z = i * Math.PI / 3; wheel.add(sp);
    [1, -1].forEach(s => { const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), gold); knob.position.set(-Math.sin(i * Math.PI / 3) * 0.95 * s, Math.cos(i * Math.PI / 3) * 0.95 * s, 0); wheel.add(knob); }); }
  // dial ticks texture ring
  const tickCanvas = document.createElement('canvas'); tickCanvas.width = tickCanvas.height = 512; const tc = tickCanvas.getContext('2d');
  tc.translate(256, 256); for (let i = 0; i < 60; i++) { tc.rotate(Math.PI / 30); tc.fillStyle = i % 5 ? '#6f7aa8' : '#3ff8ff'; tc.fillRect(-3, -250, 6, i % 5 ? 26 : 46); }
  const ticks = new THREE.Mesh(new THREE.CircleGeometry(1.32, 64), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tickCanvas), transparent: true }));
  ticks.position.z = 0.185; door.add(ticks);

  // ---------- lasers ----------
  const laserMat = new THREE.MeshBasicMaterial({ color: 0xff2255, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const laserGlowMat = new THREE.MeshBasicMaterial({ color: 0xff2255, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
  const laserLayers = [];
  for (let L = 0; L < 3; L++) {
    const g = new THREE.Group(); g.position.z = -0.9 + L * 0.35; scene.add(g);
    for (let k = 0; k < 3; k++) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 9, 6), laserMat.clone());
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 9, 8), laserGlowMat.clone());
      const b = new THREE.Group(); b.add(beam, glow); b.rotation.z = Math.PI / 2 + (L - 1) * 0.35 + (k - 1) * 0.12; b.position.y = 1.0 + k * 1.25 + L * 0.3; g.add(b);
    }
    g.userData = { on: 1, target: 1, phase: L * 1.7 };
    laserLayers.push(g);
  }

  // ---------- painting (SECRET) ----------
  const pCanvas = document.createElement('canvas'); pCanvas.width = 256; pCanvas.height = 320;
  function drawPainting(eyes) {
    const c = pCanvas.getContext('2d');
    const gr = c.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, '#24184a'); gr.addColorStop(1, '#0d2a3a'); c.fillStyle = gr; c.fillRect(0, 0, 256, 320);
    c.fillStyle = '#f5d27a'; c.beginPath(); c.arc(190, 70, 30, 0, 7); c.fill(); // moon
    c.fillStyle = '#0a0a14'; // cat silhouette (Rolf)
    c.beginPath(); c.ellipse(128, 235, 62, 58, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(128, 160, 42, 0, 7); c.fill();
    c.beginPath(); c.moveTo(92, 140); c.lineTo(98, 98); c.lineTo(118, 126); c.fill();
    c.beginPath(); c.moveTo(164, 140); c.lineTo(158, 98); c.lineTo(138, 126); c.fill();
    c.strokeStyle = '#0a0a14'; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); c.moveTo(186, 260); c.quadraticCurveTo(236, 250, 222, 196); c.stroke();
    c.fillStyle = eyes ? '#7dff6b' : '#3a6b33'; c.beginPath(); c.ellipse(112, 158, 8, eyes ? 6 : 2, 0, 0, 7); c.ellipse(144, 158, 8, eyes ? 6 : 2, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.75)'; c.font = 'bold 18px Futura, sans-serif'; c.textAlign = 'center'; c.fillText('"ROLF, 1897"', 128, 306);
  }
  drawPainting(true);
  const pTex = new THREE.CanvasTexture(pCanvas); pTex.colorSpace = THREE.SRGBColorSpace;
  const painting = new THREE.Group();
  const pFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.66, 0.08), gold.clone()); painting.add(pFrame);
  const pArt = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.46), new THREE.MeshBasicMaterial({ map: pTex })); pArt.position.z = 0.045; painting.add(pArt);
  painting.position.set(-6.15, 4.35, -2.05); painting.rotation.z = 0.06; scene.add(painting);
  const keypad = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), new THREE.MeshBasicMaterial({ color: 0x7dff6b, transparent: true, opacity: 0 }));
  keypad.position.set(-6.15, 4.35, -2.12); scene.add(keypad);
  let paintingEnabled = false, paintingClicks = 0, paintingOpen = false, hoverPainting = false;

  // ---------- Laser Guardian (boss) ----------
  const guardian = new THREE.Group(); guardian.position.set(0, 9, -0.2); guardian.scale.setScalar(0.85); guardian.visible = false; scene.add(guardian);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.85, 48, 48), new THREE.MeshStandardMaterial({ color: 0x1a1f33, metalness: 0.9, roughness: 0.2 })); guardian.add(eye);
  const iris = new THREE.Mesh(new THREE.CircleGeometry(0.42, 48), new THREE.MeshBasicMaterial({ color: 0xff2255 })); iris.position.z = 0.84; guardian.add(iris);
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.16, 32), new THREE.MeshBasicMaterial({ color: 0xffffff })); pupil.position.z = 0.85; guardian.add(pupil);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.87, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2b3150, metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide }));
  lid.rotation.x = -Math.PI / 2 - 1.4; guardian.add(lid);
  const gRings = [];
  const ringCols = [0xffd23f, 0x3ff8ff, 0xff4fd8];
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.25 + i * 0.32, 0.05, 10, 96), new THREE.MeshBasicMaterial({ color: ringCols[i], transparent: true })); r.userData = { on: 1, spin: 0.6 + i * 0.35 }; guardian.add(r); gRings.push(r); }
  const gLight = new THREE.PointLight(0xff2255, 0, 12, 1.5); guardian.add(gLight);
  // Guardian attack beam (fired at the player on a wrong answer)
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.5, 6, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2255, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.rotation.x = Math.PI / 2 + 0.25; beam.visible = false; scene.add(beam);
  let guardianMode = 'off', guardianSleep = 0;

  // ---------- particles ----------
  const dustGeo = new THREE.BufferGeometry(); const N = 260; const dpos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { dpos[i * 3] = (Math.random() - 0.5) * 16; dpos[i * 3 + 1] = Math.random() * 7; dpos[i * 3 + 2] = (Math.random() - 0.5) * 8; }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x9fe8ff, size: 0.035, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);
  const sparkTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const bursts = [];
  function burst(pos, color, count = 80, speed = 5, size = 0.18) {
    const geo = new THREE.BufferGeometry(); const p = new Float32Array(count * 3); const v = [];
    for (let i = 0; i < count; i++) { p[i * 3] = pos.x; p[i * 3 + 1] = pos.y; p[i * 3 + 2] = pos.z; const d = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() * 0.8).normalize().multiplyScalar(speed * (0.4 + Math.random())); v.push(d); }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ color, size, map: sparkTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts = new THREE.Points(geo, m); scene.add(pts); bursts.push({ pts, v, life: 1.4 });
  }

  // ---------- state & animation ----------
  const st = { shake: 0, doorOpen: 0, doorTarget: 0, wheelSpin: 0, alarm: 0, color: new THREE.Color(0x2ef2d0), mouse: new THREE.Vector2(), t: 0, hitstop: 0, flashRed: 0, gKick: 0, gLunge: 0, beam: 0 };
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  window.addEventListener('resize', resize); resize();
  window.addEventListener('pointermove', e => {
    st.mouse.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
    if (!paintingEnabled || paintingOpen) { if (hoverPainting) { hoverPainting = false; canvas.style.cursor = ''; } return; }
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
    const hit = e.target === canvas && ray.intersectObject(painting, true).length > 0;
    if (hit !== hoverPainting) { hoverPainting = hit; canvas.style.cursor = hit ? 'pointer' : ''; hooks.onPaintingHover && hooks.onPaintingHover(hit); }
  });
  canvas.addEventListener('click', e => {
    if (!paintingEnabled || paintingOpen) return;
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
    if (ray.intersectObject(painting, true).length) {
      paintingClicks++; painting.userData.wobble = 1;
      hooks.onPaintingClick && hooks.onPaintingClick(paintingClicks);
      if (paintingClicks >= 3) { paintingOpen = true; canvas.style.cursor = ''; burst(painting.position.clone().add(new THREE.Vector3(0.5, 0, 0.3)), 0x7dff6b, 120, 3, 0.16); }
    }
  });

  const clock = new THREE.Clock();
  let paused = false;
  function frame() {
    if (paused) { clock.getDelta(); requestAnimationFrame(frame); return; }
    let dt = Math.min(clock.getDelta(), 0.05);
    if (st.hitstop > 0) { st.hitstop -= dt; dt *= 0.05; }
    st.t += dt; const t = st.t;
    // camera sway + parallax + shake
    const sx = (Math.random() - 0.5) * st.shake, sy = (Math.random() - 0.5) * st.shake;
    camera.position.set(camBase.x + Math.sin(t * 0.25) * 0.25 + st.mouse.x * 0.6 + sx, camBase.y + Math.sin(t * 0.33) * 0.08 - st.mouse.y * 0.3 + sy, camBase.z);
    camera.lookAt(0 + st.mouse.x * 0.3, 2.05, -2);
    st.shake *= Math.pow(0.0015, dt);
    // door
    st.doorOpen += (st.doorTarget - st.doorOpen) * Math.min(1, dt * 3.2);
    doorPivot.rotation.y = -st.doorOpen * 1.75;
    vaultGlow.intensity = st.doorOpen * 60;
    st.wheelSpin *= Math.pow(0.2, dt); wheel.rotation.z += st.wheelSpin * dt + dt * 0.1;
    // lasers
    laserLayers.forEach((g, i) => { const u = g.userData; u.on += (u.target - u.on) * Math.min(1, dt * 6);
      g.visible = u.on > 0.02; g.position.y = Math.sin(t * 0.9 + u.phase) * 0.35;
      g.children.forEach((b, k) => { b.children[0].material.opacity = 0.9 * u.on * (0.75 + 0.25 * Math.sin(t * 20 + k)); b.children[1].material.opacity = 0.22 * u.on * (1 + st.flashRed * 2); }); });
    st.flashRed *= Math.pow(0.05, dt);
    // alarm
    alarmLight.intensity = st.alarm > 0.01 ? 120 * st.alarm * (0.5 + 0.5 * Math.sin(t * 12)) : 0;
    alarmLight.target.position.set(Math.sin(t * 3) * 6, 0, Math.cos(t * 3) * 3);
    // trims pulse with stage color
    accent.color.copy(st.color); frameGlow.material.color.copy(st.color); doorRing.material.color.copy(st.color);
    trims.forEach((m, i) => { if (m.material === neon) m.material.color.copy(st.color); });
    grid.material.color && grid.material.color.copy(st.color);
    accent.intensity = 34 + Math.sin(t * 2) * 6;
    // dust
    const a = dust.geometry.attributes.position; for (let i = 0; i < N; i++) { a.array[i * 3 + 1] += dt * 0.12; if (a.array[i * 3 + 1] > 7) a.array[i * 3 + 1] = 0; } a.needsUpdate = true;
    // stacks bob
    stacks.forEach((s, i) => s.rotation.y = Math.sin(t * 0.4 + i) * 0.15);
    // painting
    painting.visible = true;
    const w = painting.userData.wobble || 0; painting.userData.wobble = w * Math.pow(0.02, dt);
    painting.rotation.z = paintingOpen ? THREE.MathUtils.lerp(painting.rotation.z, -0.6, dt * 3) : 0.06 + Math.sin(t * 30) * 0.08 * w + paintingClicks * 0.07;
    if (paintingOpen) { painting.position.x = THREE.MathUtils.lerp(painting.position.x, -7.2, dt * 2); keypad.material.opacity = Math.min(0.85, keypad.material.opacity + dt); }
    const blink = (t % 5.3) < 0.15; if (painting.userData.blink !== blink) { painting.userData.blink = blink; drawPainting(!blink); pTex.needsUpdate = true; }
    pFrame.material.emissiveIntensity = hoverPainting ? 2.2 : 0.6;
    // guardian
    if (guardian.visible) {
      const targetY = guardianMode === 'intro' || guardianMode === 'on' ? 4.15 : (guardianMode === 'sleep' ? 3.8 : 9);
      guardian.position.y += (targetY - guardian.position.y) * Math.min(1, dt * 2);
      st.gKick *= Math.pow(0.02, dt); st.gLunge *= Math.pow(0.05, dt);
      guardian.position.x = Math.sin(t * 0.7) * 0.6 + (Math.random() - 0.5) * st.gKick * 0.6;
      guardian.position.z = -0.2 - st.gKick * 1.2 + st.gLunge * 2.2;
      guardian.scale.setScalar(1.05 + st.gLunge * 0.25 - st.gKick * 0.12);
      beam.visible = st.beam > 0.02; if (beam.visible) { st.beam *= Math.pow(0.04, dt); beam.material.opacity = st.beam; beam.position.copy(guardian.position).add(new THREE.Vector3(0, -1.2, 2.6)); } guardian.rotation.y = st.mouse.x * 0.4; guardian.rotation.x = st.mouse.y * 0.25;
      gRings.forEach((r, i) => { r.rotation.x += dt * r.userData.spin; r.rotation.y += dt * r.userData.spin * 0.7; r.material.opacity += ((r.userData.on ? 1 : 0.06) - r.material.opacity) * Math.min(1, dt * 5); });
      guardianSleep += ((guardianMode === 'sleep' ? 1 : 0) - guardianSleep) * Math.min(1, dt * 1.5);
      lid.rotation.x = -Math.PI / 2 - 1.4 + guardianSleep * 1.4;
      iris.material.color.setHSL(0.97, 1, 0.55 - guardianSleep * 0.4);
      gLight.intensity = (1 - guardianSleep) * (25 + Math.sin(t * 6) * 8);
      pupil.scale.setScalar(1 + Math.sin(t * 3) * 0.15);
    }
    // bursts
    for (let i = bursts.length - 1; i >= 0; i--) { const b = bursts[i]; b.life -= dt; const p = b.pts.geometry.attributes.position;
      b.v.forEach((v, k) => { v.y -= 6 * dt; p.array[k * 3] += v.x * dt; p.array[k * 3 + 1] += v.y * dt; p.array[k * 3 + 2] += v.z * dt; }); p.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, b.life / 1.4); if (b.life <= 0) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(i, 1); } }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  const doorCenter = new THREE.Vector3(0, 2.6, -1.4);
  return {
    setColor(hex) { st.color.set(hex); },
    setPaused(p) { paused = !!p; },
    shake(a = 0.25) { st.shake = Math.max(st.shake, a); },
    hitstop(s = 0.08) { st.hitstop = s; },
    spinWheel(v = 8) { st.wheelSpin = v; },
    setLasers(n) { laserLayers.forEach((g, i) => g.userData.target = i < n ? 1 : 0); },
    laserFlash() { st.flashRed = 1; laserLayers.forEach(g => { if (g.userData.target) g.userData.on = 1.6; }); },
    openDoor() { st.doorTarget = 1; burst(doorCenter, 0xffd23f, 140, 6, 0.22); burst(doorCenter, 0xffffff, 60, 4, 0.12); },
    closeDoor() { st.doorTarget = 0; },
    sparkle(color = 0x3ff8ff, n = 50) { burst(doorCenter.clone().add(new THREE.Vector3(0, 0, 1.5)), color, n, 4, 0.14); },
    setAlarm(v) { st.alarm = v; },
    enablePainting(on) { paintingEnabled = on; },
    paintingFound() { return paintingOpen; },
    guardian(mode) { if (mode === 'show') { guardian.visible = true; guardianMode = 'intro'; gRings.forEach(r => r.userData.on = 1); } else guardianMode = mode; },
    guardianRings(n) { gRings.forEach((r, i) => r.userData.on = i < n ? 1 : 0); },
    guardianHit() { burst(guardian.position.clone(), 0xff4fd8, 110, 6, 0.2); burst(guardian.position.clone(), 0xffffff, 40, 3, 0.12); st.shake = 0.4; st.gKick = 1; st.hitstop = 0.08; },
    guardianAttack() { st.gLunge = 1; st.beam = 1; st.flashRed = 1.5; st.shake = 0.6; burst(guardian.position.clone().add(new THREE.Vector3(0, -0.6, 1.5)), 0xff2255, 90, 7, 0.2); },
    guardianTaunt() { st.gLunge = 0.4; burst(guardian.position.clone(), 0xff2255, 30, 2, 0.12); },
    guardianBurst() { for (let i = 0; i < 4; i++) setTimeout(() => burst(guardian.position.clone(), [0xffd23f, 0x3ff8ff, 0xff4fd8, 0xffffff][i], 160, 7, 0.22), i * 180); },
  };
}
