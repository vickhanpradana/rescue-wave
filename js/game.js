(() => {
  'use strict';
  const { MAP_LENGTH, getRoadZ, getRoadY, getWalkY, roadOffsetZ, lateralAt, clampToRoad, roadYaw, buildTrackLayout, WALK_HALF, getRoadSlope } = RWWorld;
  const FINISH_X = 348;
  const IS_COARSE = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  const QUESTIONS = [
    { q: 'Saat gempa bumi terjadi di dalam ruangan, apa yang harus segera dilakukan?', o: ['Berlindung di bawah meja kokoh & lindungi kepala', 'Berlari keluar menggunakan lift', 'Berdiri dekat jendela kaca', 'Menyalakan semua listrik'], c: 0, e: 'Lindungi kepala di bawah meja kokoh, lalu evakuasi lewat tangga darurat setelah guncangan berhenti.' },
    { q: 'Saat peringatan dini tsunami berbunyi, ke arah mana warga harus mengungsi?', o: ['Ke arah pantai', 'Ke tempat lebih tinggi & jauh dari pantai (Puncak/Bukit)', 'Tetap di rumah tepi pantai', 'Ke basement gedung'], c: 1, e: 'Segera menuju tempat tinggi minimal 30m di atas permukaan laut atau jalur evakuasi vertikal.' },
    { q: 'Apa tanda alam yang bisa muncul sebelum tsunami datang?', o: ['Air laut tiba-tiba surut jauh', 'Langit berwarna hijau', 'Angin berhenti total', 'Bintang terlihat terang'], c: 0, e: 'Air laut surut mendadak adalah tanda bahaya. Segera jauhi pantai tanpa menunggu sirene.' },
    { q: 'Apa isi penting dari Tas Siaga Bencana?', o: ['Pakaian pesta', 'Air minum, makanan tahan lama, obat, senter, dokumen penting', 'Barang elektronik mahal', 'Hanya uang tunai'], c: 1, e: 'Tas siaga berisi kebutuhan dasar bertahan hidup minimal 3×24 jam.' },
    { q: 'Saat banjir melanda, hal apa yang WAJIB dihindari?', o: ['Berjalan di arus air deras & menyentuh kabel listrik', 'Berdiam di lantai atas', 'Mengikuti arahan petugas', 'Menyiapkan pelampung'], c: 0, e: 'Arus deras bisa menyapu tubuh, dan kabel listrik di air berisiko sengatan fatal.' },
    { q: 'Nomor telepon darurat nasional di Indonesia adalah...', o: ['112', '999', '100', '108'], c: 0, e: '112 adalah nomor darurat nasional gratis dari ponsel.' },
    { q: 'Apa itu titik kumpul (muster point)?', o: ['Tempat berkumpul aman setelah evakuasi', 'Tempat membeli kebutuhan', 'Tempat parkir', 'Gudang barang'], c: 0, e: 'Titik kumpul memudahkan pendataan warga dan mencegah kembali ke area berbahaya.' },
    { q: 'Jika gempa terjadi di luar ruangan, apa yang harus dilakukan?', o: ['Masuk ke gedung terdekat', 'Menjauh dari bangunan, tiang listrik, dan pohon besar', 'Berlari ke tengah jalan raya', 'Duduk menempel dinding'], c: 1, e: 'Puing, kaca, dan tiang rubuh adalah ancaman utama di luar ruangan.' },
    { q: 'Mengapa tidak boleh berhenti mengambil barang saat evakuasi tsunami?', o: ['Waktu emas evakuasi sangat singkat & nyawa prioritas utama', 'Karena barang akan rusak', 'Karena polisi melarang', 'Karena terlalu berat'], c: 0, e: 'Gelombang tsunami bisa datang dalam hitungan menit; keselamatan nyawa paling utama.' },
    { q: 'Apa fungsi sistem peringatan dini (early warning system)?', o: ['Memberi peringatan agar warga punya waktu evakuasi', 'Menghentikan gempa', 'Menghitung korban', 'Memperbaiki bangunan'], c: 0, e: 'Peringatan dini memperpanjang waktu emas untuk evakuasi.' }
  ];

  const DIFFS = {
    easy:   { label: 'EASY',   lives: 4, speed: 8.8,  stepMin: 12.0, stepMax: 16.5, quizTime: 25, scoreMul: 1.0 },
    normal: { label: 'NORMAL', lives: 3, speed: 9.8,  stepMin: 9.5,  stepMax: 13.5, quizTime: 18, scoreMul: 1.4 },
    hard:   { label: 'HARD',   lives: 3, speed: 10.8, stepMin: 7.2,  stepMax: 10.6, quizTime: 12, scoreMul: 2.0 }
  };

  let world = null;
  let menuShowcase = null;
  let miniPreviews = { fox: null, timy: null };

  let selectedChar = 'fox';
  let selectedDiff = 'normal';
  let gameState = 'menu'; // menu | intro_overview | intro_speech | playing | quiz | victory | gameover
  let diff = DIFFS.normal;

  let hero = null;
  let player = { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, onGround: true, sliding: false, slideT: 0, heading: 0, speedCur: 0, mudSlowT: 0, boostT: 0 };
  let trail = [{ x: 0, z: 0 }];
  let crowd = [];
  let citizens = [];
  let obstacles = [];
  let quizBoxes = [];
  let particles = [];

  let lives = 3, maxLives = 3, rescued = 0, totalCitizens = 0, quizCorrect = 0, quizPoints = 0, score = 0;
  let invuln = 0, stun = 0, shakeT = 0, timeSec = 0;

  // Kamera orbit
  let camYaw = 0, camPitch = 0.30, camDist = 8.8;
  let dragging = false, lastMouse = { x: 0, y: 0 };
  let camPointerId = null, camManualT = 0;
  let joystick = { active: false, pointerId: null, dx: 0, dy: 0 };

  let introTimer = 0, speechChars = 0, speechFull = '';
  let activeQuiz = null, quizTimer = 0, questionPool = [];
  let victoryCountTimer = null, quizCloseTimer = null, quizPenaltyTimer = null;
  const keys = {};

  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
    if (gameState === 'playing') {
      if (e.code === 'Space') doJump();
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') doSlide();
    }
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });

  function resetInputs() {
    for (const k in keys) keys[k] = false;
    dragging = false; camPointerId = null;
    resetJoystick();
  }
  window.addEventListener('blur', resetInputs);
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetInputs(); });

  // ================= LIVE 3D PREVIEW MENU =================
  function initMenuPreviews() {
    const stageEl = document.getElementById('menu-stage-3d');
    const w = stageEl.clientWidth || 360, h = stageEl.clientHeight || 280;
    const renderer = new THREE.WebGLRenderer({ antialias: !IS_COARSE, alpha: true, powerPreference: IS_COARSE ? 'default' : 'high-performance' });
    renderer.setSize(w, h); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_COARSE ? 1.25 : 2));
    renderer.shadowMap.enabled = !IS_COARSE;
    stageEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 50);
    camera.position.set(0, 1.55, 5.1);
    camera.lookAt(0, 1.02, 0);

    scene.add(new THREE.HemisphereLight('#fff0d8', '#282442', 1.15));
    const dl = new THREE.DirectionalLight('#ffd166', 1.45); dl.position.set(3, 5, 4); scene.add(dl);
    const rim = new THREE.DirectionalLight('#7fe0ff', 0.8); rim.position.set(-3, 2, -3); scene.add(rim);

    // Panggung bundar
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.32, 0.18, 14),
      new THREE.MeshStandardMaterial({ color: '#4d7c54', flatShading: true, roughness: 0.85 })
    );
    disc.position.y = -0.1; scene.add(disc);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.2, 0.05, 6, 24),
      new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: 0xffb703, emissiveIntensity: 0.6 })
    );
    ring.rotation.x = Math.PI / 2; ring.position.y = -0.06; scene.add(ring);

    menuShowcase = { scene, camera, renderer, hero: null, spinBoost: 1 };
    setupMiniCanvas('fox', document.getElementById('prev-fox'));
    setupMiniCanvas('timy', document.getElementById('prev-timy'));
    refreshMenuHero();
  }

  function setupMiniCanvas(type, canvasEl) {
    // Di HP hemat: cukup 2 konteks WebGL (game + showcase). Kartu karakter pakai ilustrasi 2D.
    if (IS_COARSE) {
      const g = canvasEl.getContext('2d');
      if (!g) return;
      const cw = canvasEl.width, ch = canvasEl.height;
      const grd = g.createRadialGradient(cw / 2, ch / 2, 10, cw / 2, ch / 2, cw * 0.65);
      grd.addColorStop(0, 'rgba(255,224,150,0.28)');
      grd.addColorStop(1, 'rgba(16,14,30,0.15)');
      g.fillStyle = grd; g.fillRect(0, 0, cw, ch);
      g.font = '76px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(type === 'fox' ? '🦊' : '🧢', cw / 2, ch / 2 + 4);
      miniPreviews[type] = null;
      return;
    }
    const w = canvasEl.clientWidth || 200, h = canvasEl.clientHeight || 130;
    const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true });
    renderer.setSize(w, h, false); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = false;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 40);
    camera.position.set(0, 1.45, 4.8); camera.lookAt(0, 0.98, 0);
    scene.add(new THREE.HemisphereLight('#ffe8c2', '#2a2540', 1.2));
    const dl = new THREE.DirectionalLight('#ffd166', 1.4); dl.position.set(2.5, 4, 3.5); scene.add(dl);

    const obj = (type === 'fox') ? RWModels.createFox() : RWModels.createTimy();
    scene.add(obj.group);
    miniPreviews[type] = { renderer, scene, camera, obj, t: Math.random() * 10 };
  }

  function refreshMenuHero() {
    if (menuShowcase.hero) menuShowcase.scene.remove(menuShowcase.hero.group);
    menuShowcase.hero = (selectedChar === 'fox') ? RWModels.createFox() : RWModels.createTimy();
    menuShowcase.scene.add(menuShowcase.hero.group);
    menuShowcase.spinBoost = 2.5;
    document.getElementById('showcase-name').textContent = selectedChar === 'fox' ? 'FOX' : 'TIMY';
    document.getElementById('showcase-quote').textContent = selectedChar === 'fox'
      ? '“Saya Fox! Saya akan menyelamatkan warga yang terjebak bencana!”'
      : '“Saya Timy! Ayo pimpin warga menuju puncak gunung evakuasi!”';
  }

  // ================= START GAME =================
  function startGame() {
    if (window.RWAudio) window.RWAudio.start();
    const { scene } = world;
    diff = DIFFS[selectedDiff];
    maxLives = diff.lives; lives = diff.lives;
    rescued = 0; quizCorrect = 0; quizPoints = 0; score = 0;
    invuln = 0; stun = 0; shakeT = 0; timeSec = 0;
    camYaw = Math.atan(getRoadSlope(2)); camPitch = 0.30; camDist = 8.8; camManualT = 0;
    questionPool = [];
    clearInterval(victoryCountTimer); clearTimeout(quizCloseTimer); clearTimeout(quizPenaltyTimer);
    victoryCountTimer = quizCloseTimer = quizPenaltyTimer = null;
    activeQuiz = null; resetInputs();

    clearEntities();

    if (hero) scene.remove(hero.group);
    hero = (selectedChar === 'fox') ? RWModels.createFox() : RWModels.createTimy();
    scene.add(hero.group);

    player = {
      x: 2, z: roadOffsetZ(2, 0), y: getRoadY(2),
      vx: 0, vz: 0, vy: 0, onGround: true, sliding: false, slideT: 0,
      heading: Math.PI / 2, speedCur: 0, mudSlowT: 0, boostT: 0
    };
    trail = [{ x: player.x, z: player.z }];
    spawnMapContent();

    document.getElementById('menu-screen').style.display = 'none';
    document.getElementById('victory-modal').classList.remove('show');
    document.getElementById('gameover-modal').classList.remove('show');
    document.getElementById('quiz-modal').classList.remove('show');
    document.getElementById('hud-top').classList.add('active');
    document.getElementById('checklist-card').classList.add('active');
    document.getElementById('hud-diff-label').textContent = diff.label;
    document.getElementById('hud-total').textContent = totalCitizens;
    updateHUD(); updateChecklist();

    gameState = 'intro_overview';
    introTimer = 0;
    document.getElementById('intro-banner').classList.add('show');
    document.getElementById('speech-bubble').classList.remove('show');
  }

  function clearEntities() {
    const { scene } = world;
    citizens.forEach(c => scene.remove(c.obj.group));
    crowd.forEach(c => scene.remove(c.obj.group));
    obstacles.forEach(o => scene.remove(o.mesh));
    quizBoxes.forEach(q => scene.remove(q.mesh));
    particles.forEach(p => scene.remove(p.mesh));
    citizens = []; crowd = []; obstacles = []; quizBoxes = []; particles = [];
  }

  function spawnMapContent() {
    const { scene } = world;
    const layout = buildTrackLayout({ difficulty: selectedDiff, stepMin: diff.stepMin, stepMax: diff.stepMax });
    totalCitizens = layout.citizens.length;

    // Warga tersebar di lajur masing-masing, menghadap ke arah pemain datang
    layout.citizens.forEach((c, idx) => {
      const obj = RWModels.createVillager(idx);
      obj.group.position.set(c.x, getRoadY(c.x) + 0.02, c.z);
      obj.group.rotation.y = c.yaw - Math.PI / 2;
      scene.add(obj.group);
      citizens.push({ x: c.x, z: c.z, obj, rescued: false, phase: Math.random() * 6 });
    });

    // Rintangan: sudah dijamin tidak menimpa warga/kotak kuis, berada di dalam lajur, dan sejajar jalan
    layout.obstacles.forEach(o => {
      const mesh = RWModels.createObstacle(o.type);
      mesh.position.set(o.x, getRoadY(o.x) + 0.02, o.z);
      mesh.rotation.y = o.yaw;
      scene.add(mesh);
      obstacles.push({
        x: o.x, z: o.z, lane: o.lane, yaw: o.yaw, type: o.type, radius: o.radius,
        mesh, hit: false, sparkTimer: Math.random() * 2
      });
    });

    // Box Kuis
    layout.quizBoxes.forEach(q => {
      const mesh = RWModels.createQuizBox();
      mesh.position.set(q.x, getRoadY(q.x) + 0.02, q.z);
      mesh.rotation.y = q.yaw;
      scene.add(mesh);
      quizBoxes.push({ x: q.x, z: q.z, mesh, used: false });
    });
  }

  function doJump() {
    if (gameState !== 'playing' || !player.onGround || player.sliding) return;
    player.vy = selectedChar === 'fox' ? 9.2 : 8.7;
    player.onGround = false;
    if (window.RWAudio) window.RWAudio.sfxJump();
    spawnDust(player.x, player.y, player.z, 5);
  }

  function doSlide() {
    if (gameState !== 'playing' || player.sliding) return;
    player.sliding = true;
    player.slideT = 0.65;
    if (!player.onGround) player.vy = Math.min(player.vy, -9.5);
    if (window.RWAudio) window.RWAudio.sfxSlide();
    spawnDust(player.x, player.y, player.z, 6);
  }

  // ================= UPDATE GAMEPLAY =================
  function updateGame(dt) {
    if (invuln > 0) invuln -= dt;
    if (stun > 0) stun -= dt;
    if (shakeT > 0) shakeT -= dt;

    let inputF = 0, inputR = 0;
    if (keys['KeyW'] || keys['ArrowUp']) inputF += 1;
    if (keys['KeyS'] || keys['ArrowDown']) inputF -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) inputR += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) inputR -= 1;
    if (joystick.active) { inputR += joystick.dx; inputF -= joystick.dy; }
    const len = Math.hypot(inputF, inputR);
    if (len > 1) { inputF /= len; inputR /= len; }

    // Kamera perlahan mengikuti arah tikungan jalan agar menekan "maju" tetap di lajur
    if (camManualT > 0) camManualT -= dt;
    else if (!dragging) {
      const targetYaw = Math.atan(getRoadSlope(player.x));
      let dyaw = targetYaw - camYaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      camYaw += dyaw * Math.min(1, dt * 2.2);
    }

    const fwdX = Math.cos(camYaw), fwdZ = Math.sin(camYaw);
    const rightX = -Math.sin(camYaw), rightZ = Math.cos(camYaw);

    let spd = diff.speed;
    if (selectedChar === 'fox') spd *= 1.03;
    if (stun > 0) spd *= 0.28;
    if (player.mudSlowT > 0) { player.mudSlowT -= dt; spd *= 0.46; }
    if (player.boostT > 0) { player.boostT -= dt; spd *= 1.2; }

    const mx = (fwdX * inputF + rightX * inputR) * spd;
    const mz = (fwdZ * inputF + rightZ * inputR) * spd;
    player.vx += (mx - player.vx) * Math.min(1, dt * 12);
    player.vz += (mz - player.vz) * Math.min(1, dt * 12);
    player.x += player.vx * dt;
    player.z += player.vz * dt;

    // Batasi di lebar jalan memakai jarak tegak lurus terhadap kurva jalan
    player.z = clampToRoad(player.x, player.z, WALK_HALF);
    if (player.x < 0) player.x = 0;
    if (player.x > 350) player.x = 350;

    // Fisika lompat
    const baseY = getWalkY(player.x, player.z);
    if (!player.onGround) {
      player.vy -= 25 * dt;
      player.y += player.vy * dt;
      if (player.y <= baseY) {
        player.y = baseY;
        player.vy = 0;
        player.onGround = true;
        spawnDust(player.x, player.y, player.z, 4);
      }
    } else {
      player.y += (baseY - player.y) * Math.min(1, dt * 16);
    }

    if (player.sliding) {
      player.slideT -= dt;
      if (player.slideT <= 0) player.sliding = false;
      if (Math.random() < 0.3) spawnDust(player.x, player.y, player.z, 1);
    }
    player.speedCur = Math.hypot(player.vx, player.vz);
    animateHero(hero, player, dt, timeSec, player.speedCur);
    updateTrail();

    // Warga
    for (const c of citizens) {
      if (c.rescued) continue;
      c.phase += dt * 6;
      c.obj.bodyPivot.position.y = Math.abs(Math.sin(c.phase)) * 0.08;
      c.obj.armR.rotation.z = -0.75 + Math.sin(c.phase * 1.5) * 0.35;
      const d = Math.hypot(c.x - player.x, c.z - player.z);
      if (d < 1.9 && Math.abs(player.y - getRoadY(c.x)) < 2.4) {
        c.rescued = true;
        rescued++;
        score += Math.round(150 * diff.scoreMul * (selectedChar === 'timy' ? 1.15 : 1.0));
        if (window.RWAudio) window.RWAudio.sfxRescue();
        spawnBurst(c.x, getRoadY(c.x) + 1.1, c.z, '#ffd166', 12);
        c.obj.bodyPivot.remove(c.obj.beacon);
        crowd.push({ obj: c.obj, citizen: c, phase: Math.random() * 6, zOff: ((crowd.length % 3) - 1) * 0.5 });
        updateHUD(); updateChecklist();
      }
    }

    // Animasi percikan (tetap hidup walau pemain sedang kebal)
    for (const o of obstacles) {
      if (o.type === 'sparks' && o.mesh.userData.sparkMesh) {
        o.sparkTimer += dt;
        o.mesh.userData.sparkMesh.scale.setScalar(0.85 + Math.sin(o.sparkTimer * 14) * 0.25);
      }
    }

    // Rintangan: bentuk tabrakan mengikuti bentuk visual masing-masing
    for (const o of obstacles) {
      if (o.type === 'mud') {
        if (player.onGround && Math.hypot(o.x - player.x, o.z - player.z) < 1.35) player.mudSlowT = 1.0;
        continue;
      }
      if (o.hit || invuln > 0) continue;
      const dx = Math.abs(player.x - o.x);
      const dLat = Math.abs(lateralAt(player.x, player.z) - o.lane);
      let touching;
      if (o.type === 'hanging') {
        // Papan melintang lajur: hanya kena di dekat bidang papan, bukan lingkaran penuh
        touching = dx < 0.55 && dLat < 0.98;
      } else {
        // Kotak tabrakan mengikuti bentuk rintangan (lebih tipis searah jalan daripada lebarnya)
        touching = dx < o.radius * 0.68 && dLat < o.radius + 0.1;
      }
      if (!touching) continue;
      const pTop = player.y + (player.sliding ? 1.0 : 2.0);
      const pBot = player.y;
      const oBase = getRoadY(o.x);
      const oTop = oBase + (o.mesh.userData.top ?? 1);
      const oBot = oBase + (o.mesh.userData.bottom ?? 0);
      if (pTop > oBot && pBot < oTop) {
        o.hit = true;
        hitHazard(o.type === 'hanging' ? 'Menabrak papan roboh! Slide untuk melewatinya.' : 'Menabrak rintangan!');
        if (gameState !== 'playing') return;
        break;
      }
    }

    // Box Kuis
    for (const qb of quizBoxes) {
      if (qb.used) continue;
      qb.mesh.userData.ring.rotation.z += dt * 2.5;
      qb.mesh.position.y = getRoadY(qb.x) + Math.sin(timeSec * 3 + qb.x) * 0.14;
      if (Math.hypot(qb.x - player.x, qb.z - player.z) < 1.85) {
        qb.used = true;
        world.scene.remove(qb.mesh);
        spawnBurst(qb.x, getRoadY(qb.x) + 1.3, qb.z, '#7fe0ff', 14);
        openQuizModal();
        return;
      }
    }

    updateCrowdFollow(dt);
    updateParticles(dt);

    if (player.x >= FINISH_X) { triggerVictory(); return; }

    const pct = Math.min(100, (player.x / FINISH_X) * 100);
    document.getElementById('map-progress-fill').style.width = pct.toFixed(1) + '%';
    document.getElementById('hud-dist').textContent = `${Math.min(Math.floor(player.x), FINISH_X)} m / ${MAP_LENGTH} m`;
    document.getElementById('hud-stage-name').textContent =
      player.x < 110 ? 'Pesisir Desa' :
      player.x < 235 ? 'Hutan Sakura' : 'Pendakian Puncak';
  }

  function hitHazard(reason) {
    lives--; invuln = 1.6; stun = 0.45; shakeT = 0.35;
    if (window.RWAudio) window.RWAudio.sfxHit();
    spawnBurst(player.x, player.y + 1.0, player.z, '#ff8a5c', 16);
    scatterCrowd(2);
    updateHUD();
    if (lives <= 0) triggerGameOver(reason);
  }

  // Warga terakhir yang tercecer kembali ke posisi semula dan bisa diselamatkan lagi.
  // Jumlah rescued selalu sama dengan jumlah warga yang benar-benar mengikuti pemain.
  function scatterCrowd(n) {
    for (let i = 0; i < n && crowd.length > 0; i++) {
      const m = crowd.pop();
      const c = m.citizen;
      world.scene.remove(m.obj.group);
      if (!c) { rescued = Math.max(0, rescued - 1); continue; }
      c.rescued = false;
      rescued = Math.max(0, rescued - 1);
      m.obj.group.position.set(c.x, getRoadY(c.x) + 0.02, c.z);
      m.obj.group.rotation.y = roadYaw(c.x) - Math.PI / 2;
      m.obj.bodyPivot.position.y = 0;
      m.obj.bodyPivot.rotation.set(0, 0, 0);
      if (m.obj.beacon && !m.obj.bodyPivot.children.includes(m.obj.beacon)) m.obj.bodyPivot.add(m.obj.beacon);
      world.scene.add(m.obj.group);
    }
    updateChecklist();
  }

  function updateTrail() {
    const last = trail[trail.length - 1];
    if (!last || Math.hypot(last.x - player.x, last.z - player.z) > 0.18) {
      trail.push({ x: player.x, z: player.z });
    } else { last.x = player.x; last.z = player.z; }
    while (trail.length > 2 && trail[0].x < player.x - 52) trail.shift();
  }

  function sampleTrailXZ(tx) {
    if (trail.length === 0) return { x: tx, z: getRoadZ(tx) };
    if (tx <= trail[0].x) return trail[0];
    const last = trail[trail.length - 1];
    if (tx >= last.x) return last;
    for (let i = 0; i < trail.length - 1; i++) {
      const a = trail[i], b = trail[i + 1];
      if (a.x <= tx && b.x >= tx) {
        const f = (tx - a.x) / Math.max(0.001, b.x - a.x);
        return { x: tx, z: a.z + (b.z - a.z) * f };
      }
    }
    return last;
  }

  function updateCrowdFollow(dt) {
    for (let i = 0; i < crowd.length; i++) {
      const m = crowd[i];
      const tx = player.x - (i + 1) * 0.86;
      const pt = sampleTrailXZ(tx);
      const tz = pt.z + m.zOff;
      const ty = getRoadY(pt.x);
      m.phase += dt * 12;
      m.obj.group.position.x += (pt.x - m.obj.group.position.x) * Math.min(1, dt * 16);
      m.obj.group.position.z += (tz - m.obj.group.position.z) * Math.min(1, dt * 16);
      m.obj.group.position.y = ty + 0.02 + Math.abs(Math.sin(m.phase)) * 0.12;
      m.obj.group.rotation.y = Math.PI / 2 + roadYaw(pt.x);
      const sw = Math.sin(m.phase) * 0.55;
      m.obj.legL.rotation.x = sw;
      m.obj.legR.rotation.x = -sw;
      m.obj.armR.rotation.z = -0.45 + Math.sin(m.phase) * 0.3;
    }
  }

  // ================= ANIMASI HALUS (TIDAK KAKU) =================
  function animateHero(h, pl, dt, t, spd, idleMode = false) {
    if (!h) return;
    const moving = spd > 0.5 || idleMode === 'run';
    const freq = 11.0 + Math.min(spd, 11) * 0.45;

    h.group.position.set(pl.x, pl.y, pl.z);
    if (!idleMode) {
      if (spd > 0.5) {
        const targetYaw = -Math.atan2(pl.vz, pl.vx) + Math.PI / 2;
        let d = targetYaw - pl.heading;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        pl.heading += d * Math.min(1, dt * 12);
      } else {
        let d = (-Math.PI / 2 - pl.heading);
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        pl.heading += d * Math.min(1, dt * 8);
      }
      h.group.rotation.y = pl.heading;
    }

    const bp = h.bodyPivot;
    const p = h.parts;

    if (!idleMode && pl.sliding) {
      bp.rotation.x = -1.1;
      bp.position.y = 0.28;
      if (p.legL) { p.legL.rotation.x = 0.45; if (p.legL.userData.knee) p.legL.userData.knee.rotation.x = 0.6; }
      if (p.legR) { p.legR.rotation.x = 0.25; if (p.legR.userData.knee) p.legR.userData.knee.rotation.x = 0.4; }
      if (p.armL) p.armL.rotation.x = 0.5;
      return;
    }

    bp.position.y = moving ? Math.abs(Math.sin(t * freq)) * 0.085 : Math.sin(t * 2.2) * 0.025;
    bp.rotation.x = moving ? 0.14 : 0;
    bp.rotation.z = moving ? Math.sin(t * freq) * 0.035 : 0;

    // Kaki dengan tekukan lutut halus
    const stride = moving ? Math.sin(t * freq) : Math.sin(t * 2.2) * 0.08;
    if (p.legL && p.legR) {
      p.legL.rotation.x = stride * 0.78;
      p.legR.rotation.x = -stride * 0.78;
      if (p.legL.userData.knee) p.legL.userData.knee.rotation.x = Math.max(0, -stride) * 0.9 + 0.1;
      if (p.legR.userData.knee) p.legR.userData.knee.rotation.x = Math.max(0, stride) * 0.9 + 0.1;
    }

    // Lengan kiri berayun, kanan memegang lentera dengan pendulum
    if (p.armL) {
      p.armL.rotation.x = moving ? -stride * 0.85 : Math.sin(t * 2.2) * 0.08;
      p.armL.rotation.z = moving ? 0.08 : 0.04;
    }
    if (p.armR) {
      p.armR.rotation.x = -0.68 + (moving ? stride * 0.18 : Math.sin(t * 2.5) * 0.05);
      p.armR.rotation.z = -0.14;
      if (p.armR.userData.lantern) {
        p.armR.userData.lantern.rotation.x = moving ? Math.sin(t * freq - 0.8) * 0.22 : Math.sin(t * 2.2) * 0.08;
      }
    }

    // Kepala mengangguk lembut & pandangan ke depan
    if (h.headPivot) {
      h.headPivot.rotation.x = moving ? Math.sin(t * freq * 2) * 0.035 : Math.sin(t * 2.2) * 0.03;
      h.headPivot.position.y = 1.72 + (moving ? Math.sin(t * freq * 2) * 0.03 : 0);
    }

    // Secondary motion: ekor rubah, syal, rambut Timy
    if (p.tail) {
      p.tail.rotation.y = Math.sin(t * (moving ? 8.5 : 3)) * 0.38;
      p.tail.rotation.x = (moving ? 0.12 : 0) + Math.sin(t * 6) * 0.06;
    }
    if (p.scarfTail) {
      p.scarfTail.rotation.x = 0.22 + (moving ? 0.35 : 0.05) + Math.sin(t * (moving ? 11 : 3)) * 0.18;
    }
    if (p.hairSideL && p.hairSideR) {
      const sway = Math.sin(t * (moving ? 10 : 2.5)) * 0.12;
      p.hairSideL.rotation.z = sway;
      p.hairSideR.rotation.z = -sway;
    }
  }

  // ================= PARTIKEL =================
  // Geometry & material partikel dipakai ulang supaya tidak menumpuk memori di HP
  let dustGeo = null, dustMat = null, burstGeo = null;
  const burstMats = {};
  function spawnDust(x, y, z, n) {
    if (!dustGeo) {
      dustGeo = new THREE.SphereGeometry(0.10, 5, 5);
      dustMat = new THREE.MeshStandardMaterial({ color: '#d8c2a0', flatShading: true });
    }
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(dustGeo, dustMat);
      mesh.position.set(x + (Math.random() - 0.5) * 0.5, y + 0.12, z + (Math.random() - 0.5) * 0.5);
      world.scene.add(mesh);
      particles.push({ mesh, vx: -player.vx * 0.25 - 0.6 - Math.random() * 0.8, vy: 0.8 + Math.random(), vz: (Math.random() - 0.5), life: 0.4, maxLife: 0.4 });
    }
  }

  function spawnBurst(x, y, z, color, count = 12) {
    if (!burstGeo) burstGeo = new THREE.IcosahedronGeometry(0.12, 0);
    if (!burstMats[color]) {
      burstMats[color] = new THREE.MeshStandardMaterial({ color, flatShading: true, emissive: color, emissiveIntensity: 0.7 });
    }
    const m = burstMats[color];
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(burstGeo, m);
      mesh.position.set(x, y, z);
      world.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const sp = 1.8 + Math.random() * 3.2;
      particles.push({ mesh, vx: Math.cos(a) * sp, vy: 2 + Math.random() * 3.5, vz: Math.sin(a) * sp, life: 0.65, maxLife: 0.65 });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { world.scene.remove(p.mesh); particles.splice(i, 1); continue; }
      p.vy -= 9.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
    }
  }

  // ================= KUIS =================
  function openQuizModal() {
    gameState = 'quiz';
    if (window.RWAudio) window.RWAudio.sfxQuiz();
    if (questionPool.length === 0) questionPool = QUESTIONS.slice().sort(() => Math.random() - 0.5);
    const raw = questionPool.pop();
    activeQuiz = { q: raw, answered: false };
    quizTimer = diff.quizTime;

    document.getElementById('quiz-question').textContent = raw.q;
    document.getElementById('quiz-timer-pill').textContent = `⏱️ ${quizTimer}s`;
    const fb = document.getElementById('quiz-feedback');
    fb.className = 'quiz-feedback'; fb.innerHTML = '';

    const optWrap = document.getElementById('quiz-options');
    optWrap.innerHTML = '';
    raw.o.forEach((txt, idx) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-opt';
      btn.textContent = `${String.fromCharCode(65 + idx)}. ${txt}`;
      btn.onclick = () => answerQuiz(idx);
      optWrap.appendChild(btn);
    });
    document.getElementById('quiz-modal').classList.add('show');
  }

  function answerQuiz(idx) {
    if (!activeQuiz || activeQuiz.answered) return;
    activeQuiz.answered = true;
    const q = activeQuiz.q;
    const ok = (idx === q.c);
    const btns = document.querySelectorAll('#quiz-options .quiz-opt');
    btns.forEach((b, i) => {
      b.disabled = true;
      if (i === q.c) b.classList.add('correct');
      else if (i === idx) b.classList.add('wrong');
    });
    const fb = document.getElementById('quiz-feedback');
    if (ok) {
      quizCorrect++;
      const bonus = Math.round(600 * diff.scoreMul * (selectedChar === 'timy' ? 1.15 : 1.0));
      quizPoints += bonus; score += bonus;
      if (lives < maxLives + 1) lives++;
      player.boostT = 3.0;
      fb.className = 'quiz-feedback show ok';
      fb.innerHTML = `<b>✓ Benar! +${bonus} poin · +1 Nyawa!</b><br>${q.e}`;
      spawnBurst(player.x, player.y + 1.2, player.z, '#7dffb0', 18);
    } else {
      fb.className = 'quiz-feedback show err';
      fb.innerHTML = `<b>✗ Kurang tepat.</b><br>${q.e}`;
      clearTimeout(quizPenaltyTimer);
      quizPenaltyTimer = setTimeout(() => {
        quizPenaltyTimer = null;
        if (gameState === 'quiz') {
          lives--; scatterCrowd(1); updateHUD();
          if (lives <= 0) { closeQuizModal(); triggerGameOver('Gagal menjawab kuis kesiapsiagaan.'); }
        }
      }, 400);
    }
    updateChecklist(); updateHUD();
    clearTimeout(quizCloseTimer);
    quizCloseTimer = setTimeout(() => {
      quizCloseTimer = null;
      if (gameState === 'quiz') closeQuizModal();
    }, 2400);
  }

  function closeQuizModal() {
    clearTimeout(quizPenaltyTimer); clearTimeout(quizCloseTimer);
    quizPenaltyTimer = quizCloseTimer = null;
    document.getElementById('quiz-modal').classList.remove('show');
    activeQuiz = null;
    if (lives > 0) { gameState = 'playing'; invuln = Math.max(invuln, 0.8); }
  }

  // ================= VICTORY & GAMEOVER =================
  function triggerVictory() {
    gameState = 'victory';
    if (window.RWAudio) window.RWAudio.sfxVictory();
    spawnBurst(player.x, player.y + 1.4, player.z, '#7dffb0', 28);

    const finalScore = Math.round(score + 500 + lives * 200 * diff.scoreMul);
    document.getElementById('victory-sub').textContent =
      `${selectedChar === 'fox' ? 'Fox' : 'Timy'} berhasil memimpin ${rescued} warga mencapai Puncak Gunung Evakuasi!`;
    const ratio = totalCitizens > 0 ? rescued / totalCitizens : 0;
    let stars = 1;
    if (ratio >= 0.4 && lives >= 2) stars = 2;
    if (ratio >= 0.65 && lives >= 2) stars = 3;
    document.getElementById('victory-stars').textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);

    document.getElementById('vic-rescued').textContent = `${rescued}/${totalCitizens}`;
    document.getElementById('vic-quiz').textContent = `${quizCorrect} (+${quizPoints})`;
    document.getElementById('vic-dist').textContent = `${MAP_LENGTH} m`;
    document.getElementById('vic-lives').textContent = lives;
    updateChecklist(); // centang misi "Capai puncak gunung"

    const fill = document.getElementById('victory-score-fill');
    const num = document.getElementById('victory-score-num');
    fill.style.width = '0%'; num.textContent = '0';
    document.getElementById('victory-modal').classList.add('show');
    setTimeout(() => {
      const ref = selectedDiff === 'hard' ? 18000 : selectedDiff === 'normal' ? 12000 : 8500;
      fill.style.width = Math.max(20, Math.min(100, (finalScore / ref) * 100)).toFixed(1) + '%';
    }, 100);

    let cur = 0;
    const inc = Math.max(1, Math.ceil(finalScore / 40));
    clearInterval(victoryCountTimer);
    victoryCountTimer = setInterval(() => {
      cur += inc;
      if (cur >= finalScore) {
        cur = finalScore;
        clearInterval(victoryCountTimer); victoryCountTimer = null;
      }
      num.textContent = cur.toLocaleString('id-ID');
    }, 24);
  }

  function triggerGameOver(reason) {
    gameState = 'gameover';
    document.getElementById('go-reason').textContent = reason;
    document.getElementById('go-rescued').textContent = rescued;
    document.getElementById('go-dist').textContent = Math.floor(player.x) + ' m';
    document.getElementById('go-score').textContent = Math.round(score).toLocaleString('id-ID');
    document.getElementById('gameover-modal').classList.add('show');
  }

  function backToMenu() {
    gameState = 'menu';
    clearInterval(victoryCountTimer); clearTimeout(quizCloseTimer); clearTimeout(quizPenaltyTimer);
    victoryCountTimer = quizCloseTimer = quizPenaltyTimer = null;
    activeQuiz = null; dragging = false; camPointerId = null; resetJoystick();
    clearEntities();
    document.getElementById('map-progress-fill').style.width = '0%';
    document.getElementById('victory-modal').classList.remove('show');
    document.getElementById('gameover-modal').classList.remove('show');
    document.getElementById('quiz-modal').classList.remove('show');
    document.getElementById('hud-top').classList.remove('active');
    document.getElementById('checklist-card').classList.remove('active');
    document.getElementById('intro-banner').classList.remove('show');
    document.getElementById('speech-bubble').classList.remove('show');
    document.getElementById('menu-screen').style.display = 'flex';
  }

  function updateHUD() {
    document.getElementById('hud-rescued').textContent = rescued;
    document.getElementById('hud-score').textContent = Math.round(score).toLocaleString('id-ID');
    const hearts = document.getElementById('hud-hearts');
    hearts.innerHTML = '';
    for (let i = 0; i < Math.max(maxLives, lives); i++) {
      const s = document.createElement('span');
      s.className = 'heart' + (i < lives ? '' : ' lost');
      s.textContent = '❤️';
      hearts.appendChild(s);
    }
  }

  function updateChecklist() {
    document.getElementById('chk-2').className = 'check-row' + (rescued >= 6 ? ' done' : '');
    document.getElementById('chk-3').className = 'check-row' + (quizCorrect >= 1 ? ' done' : '');
    document.getElementById('chk-4').className = 'check-row' + (gameState === 'victory' ? ' done' : '');
  }

  // ================= INTRO OVERVIEW & SPEECH =================
  function updateIntroOverview(dt) {
    introTimer += dt;
    const t = Math.min(1, introTimer / 3.2);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const cx = 10 + ease * 310;
    world.camera.position.set(cx - 35, 78 - ease * 20, 44);
    world.camera.lookAt(cx + 25, getRoadY(cx + 25) + 3, getRoadZ(cx + 25) * 0.4);
    if (t >= 1) {
      document.getElementById('intro-banner').classList.remove('show');
      startSpeechIntro();
    }
  }

  function startSpeechIntro() {
    gameState = 'intro_speech';
    introTimer = 0;
    speechFull = selectedChar === 'fox'
      ? 'Saya Fox! Saya akan menyelamatkan warga yang masih terjebak bencana di sini!'
      : 'Saya Timy! Ayo bantu warga yang terjebak bencana menuju puncak gunung!';
    speechChars = 0;
    document.getElementById('speech-avatar').textContent = selectedChar === 'fox' ? '🦊' : '🧢';
    document.getElementById('speech-name').textContent = selectedChar === 'fox' ? 'Fox' : 'Timy';
    document.getElementById('speech-text').textContent = '';
    document.getElementById('speech-bubble').classList.add('show');
  }

  function updateSpeechIntro(dt) {
    introTimer += dt;
    const tc = Math.floor(introTimer * 32);
    if (tc > speechChars) {
      speechChars = Math.min(speechFull.length, tc);
      document.getElementById('speech-text').textContent = speechFull.slice(0, speechChars);
      if (window.RWAudio && speechChars % 4 === 0) window.RWAudio.sfxSpeak();
    }
    const desiredX = player.x - Math.cos(camYaw) * camDist;
    const desiredZ = player.z - Math.sin(camYaw) * camDist;
    world.camera.position.x += (desiredX - world.camera.position.x) * Math.min(1, dt * 5);
    world.camera.position.y += (player.y + 3.8 - world.camera.position.y) * Math.min(1, dt * 5);
    world.camera.position.z += (desiredZ - world.camera.position.z) * Math.min(1, dt * 5);
    world.camera.lookAt(player.x + 2.5, player.y + 1.6, player.z);

    if (hero) animateHero(hero, player, dt, timeSec, 0, 'idle');

    if (introTimer > 3.0) {
      document.getElementById('speech-bubble').classList.remove('show');
      gameState = 'playing';
    }
  }

  function updatePlayingCamera(dt) {
    const desiredX = player.x - Math.cos(camYaw) * camDist;
    const desiredZ = player.z - Math.sin(camYaw) * camDist;
    const desiredY = player.y + 3.9 + Math.sin(camPitch) * 3.2;
    const sh = shakeT > 0 ? shakeT * 0.45 : 0;

    world.camera.position.x += (desiredX - world.camera.position.x) * Math.min(1, dt * 7.5);
    world.camera.position.y += (desiredY - world.camera.position.y) * Math.min(1, dt * 7.5);
    world.camera.position.z += (desiredZ - world.camera.position.z) * Math.min(1, dt * 7.5);
    world.camera.position.x += (Math.random() - 0.5) * sh;

    world.camera.lookAt(
      player.x + Math.cos(camYaw) * 4.2,
      player.y + 1.75,
      player.z + Math.sin(camYaw) * 4.2
    );
  }

  // ================= EVENTS =================
  function resetJoystick() {
    joystick.active = false; joystick.pointerId = null; joystick.dx = 0; joystick.dy = 0;
    const knob = document.getElementById('joystick-knob');
    if (knob) knob.style.transform = 'translate3d(0,0,0)';
    const base = document.getElementById('joystick-base');
    if (base) base.classList.remove('active');
  }

  function updateJoystick(e) {
    const base = document.getElementById('joystick-base');
    const knob = document.getElementById('joystick-knob');
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const travel = rect.width * 0.33;
    let dx = (e.clientX - cx) / travel, dy = (e.clientY - cy) / travel;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    joystick.dx = dx; joystick.dy = dy;
    if (knob) knob.style.transform = `translate3d(${(dx * travel).toFixed(1)}px, ${(dy * travel).toFixed(1)}px, 0)`;
  }

  function bindControls() {
    const dom = world.renderer.domElement;
    dom.addEventListener('pointerdown', e => {
      if (gameState !== 'playing') return;
      if (camPointerId !== null) return;
      camPointerId = e.pointerId; dragging = true; lastMouse = { x: e.clientX, y: e.clientY };
      try { dom.setPointerCapture(e.pointerId); } catch (_) {}
    });
    dom.addEventListener('pointermove', e => {
      if (!dragging || e.pointerId !== camPointerId || gameState !== 'playing') return;
      camYaw -= (e.clientX - lastMouse.x) * 0.006;
      camManualT = 2.0;
      camPitch = Math.max(-0.05, Math.min(0.85, camPitch + (e.clientY - lastMouse.y) * 0.004));
      lastMouse = { x: e.clientX, y: e.clientY };
    });
    const endCam = e => { if (e.pointerId === camPointerId) { dragging = false; camPointerId = null; } };
    dom.addEventListener('pointerup', endCam);
    dom.addEventListener('pointercancel', endCam);

    // Joystick virtual (kiri bawah)
    const base = document.getElementById('joystick-base');
    if (base) {
      base.addEventListener('pointerdown', e => {
        if (gameState !== 'playing' || joystick.active) return;
        e.preventDefault();
        joystick.active = true; joystick.pointerId = e.pointerId;
        base.classList.add('active');
        try { base.setPointerCapture(e.pointerId); } catch (_) {}
        updateJoystick(e);
      });
      base.addEventListener('pointermove', e => {
        if (!joystick.active || e.pointerId !== joystick.pointerId) return;
        e.preventDefault();
        updateJoystick(e);
      });
      const endJoy = e => { if (e.pointerId === joystick.pointerId) resetJoystick(); };
      base.addEventListener('pointerup', endJoy);
      base.addEventListener('pointercancel', endJoy);
      base.addEventListener('lostpointercapture', endJoy);
    }

    // Tombol aksi sentuh (kanan bawah)
    const bindPress = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', e => {
        if (gameState !== 'playing') return;
        e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
        el.classList.add('pressed');
        fn();
      });
      const up = () => el.classList.remove('pressed');
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
      el.addEventListener('contextmenu', e => e.preventDefault());
    };
    bindPress('btn-jump', doJump);
    bindPress('btn-slide', doSlide);
  }

  function bindUI() {
    document.querySelectorAll('.char-card').forEach(card => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.char-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedChar = card.dataset.char;
        refreshMenuHero();
      });
    });
    document.querySelectorAll('.diff-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedDiff = btn.dataset.diff;
      });
    });
    document.getElementById('btn-start').addEventListener('click', startGame);
    document.getElementById('btn-guide').addEventListener('click', () => document.getElementById('guide-modal').classList.add('show'));
    document.getElementById('btn-close-guide').addEventListener('click', () => document.getElementById('guide-modal').classList.remove('show'));
    document.getElementById('btn-mute').addEventListener('click', () => {
      if (window.RWAudio) {
        window.RWAudio.start();
        const m = window.RWAudio.toggleMute();
        document.getElementById('btn-mute').textContent = m ? '🔇' : '🔊';
      }
    });
    document.getElementById('btn-home').addEventListener('click', () => {
      if ((gameState === 'playing' || gameState === 'quiz') &&
          !window.confirm('Kembali ke menu utama? Progres misi akan hilang.')) return;
      backToMenu();
    });
    document.getElementById('btn-retry').addEventListener('click', startGame);
    document.getElementById('btn-back-menu').addEventListener('click', backToMenu);
    document.getElementById('btn-vic-retry').addEventListener('click', startGame);
    document.getElementById('btn-vic-menu').addEventListener('click', backToMenu);
  }

  // ================= MENU PREVIEW LOOP =================
  function updateMenuPreviews(dt) {
    if (menuShowcase && menuShowcase.hero) {
      const { scene, camera, renderer, hero: h } = menuShowcase;
      h.group.rotation.y += dt * (0.65 + menuShowcase.spinBoost * 2.5);
      menuShowcase.spinBoost = Math.max(0, menuShowcase.spinBoost - dt * 1.6);
      const dummy = { x: 0, z: 0, y: 0, heading: 0, sliding: false, speedCur: 0 };
      animateHero(h, dummy, dt, timeSec, 0, 'idle');
      h.group.position.y = 0.02 + Math.abs(Math.sin(timeSec * 2.4)) * 0.04;
      renderer.render(scene, camera);
    }
    ['fox', 'timy'].forEach(type => {
      const p = miniPreviews[type];
      if (!p) return;
      p.t += dt;
      const sel = (type === selectedChar);
      p.obj.group.rotation.y = Math.sin(p.t * (sel ? 1.6 : 0.8)) * 0.55 + (sel ? 0.25 : 0);
      const dummy = { x: 0, z: 0, y: 0, heading: 0, sliding: false, speedCur: 0 };
      animateHero(p.obj, dummy, dt, p.t, 0, 'idle');
      p.obj.group.position.y = sel ? 0.08 + Math.abs(Math.sin(p.t * 4)) * 0.08 : 0;
      p.renderer.render(p.scene, p.camera);
    });
  }

  // ================= LOOP =================
  let lastTs = 0;
  function animate(ts) {
    requestAnimationFrame(animate);
    if (!lastTs) lastTs = ts;
    let dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    timeSec += dt;

    // Kontrol sentuh hanya tampil & aktif saat benar-benar bermain
    const touchEl = document.getElementById('touch-controls');
    if (touchEl) {
      const show = gameState === 'playing';
      if (touchEl.classList.contains('active') !== show) {
        touchEl.classList.toggle('active', show);
        if (!show) resetJoystick();
      }
    }

    // Kubah langit selalu mengikuti kamera (horizontal) agar tidak ada "tepi langit" yang terlihat
    if (world && world.sky) {
      world.sky.position.set(world.camera.position.x, 0, world.camera.position.z);
    }

    if (world && world.fireflies) {
      const pos = world.fireflies.points.geometry.attributes.position;
      for (let i = 0; i < world.fireflies.data.length; i++) {
        const f = world.fireflies.data[i];
        pos.setY(i, f.y + Math.sin(timeSec * f.sp + f.phase) * 0.4);
      }
      pos.needsUpdate = true;
    }

    if (gameState === 'menu') {
      updateMenuPreviews(dt);
      world.camera.position.set(-10 + Math.sin(timeSec * 0.15) * 6, 11, 14);
      world.camera.lookAt(18, 2, 0);
      world.renderer.render(world.scene, world.camera);
      return;
    }

    if (gameState === 'intro_overview') updateIntroOverview(dt);
    else if (gameState === 'intro_speech') updateSpeechIntro(dt);
    else if (gameState === 'playing') {
      updateGame(dt);
      updatePlayingCamera(dt);
    } else if (gameState === 'quiz') {
      if (activeQuiz && !activeQuiz.answered) {
        quizTimer -= dt;
        document.getElementById('quiz-timer-pill').textContent = `⏱️ ${Math.max(0, Math.ceil(quizTimer))}s`;
        if (quizTimer <= 0) answerQuiz(-1);
      }
      updatePlayingCamera(dt);
    } else if (gameState === 'victory' || gameState === 'gameover') {
      updateParticles(dt);
      updatePlayingCamera(dt);
    }

    world.renderer.render(world.scene, world.camera);
  }

  function handleResize() {
    if (!world) return;
    const w = window.innerWidth, h = window.innerHeight;
    world.camera.aspect = w / h;
    world.camera.updateProjectionMatrix();
    world.renderer.setSize(w, h);
    if (menuShowcase) {
      const el = document.getElementById('menu-stage-3d');
      const sw = el.clientWidth || 360, sh = el.clientHeight || 260;
      menuShowcase.camera.aspect = sw / sh;
      menuShowcase.camera.updateProjectionMatrix();
      menuShowcase.renderer.setSize(sw, sh);
      menuShowcase.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_COARSE ? 1.25 : 2));
    }
    ['fox', 'timy'].forEach(type => {
      const p = miniPreviews[type];
      if (!p) return;
      const canvasEl = p.renderer.domElement;
      const cw = canvasEl.clientWidth || 200, ch = canvasEl.clientHeight || 130;
      p.camera.aspect = cw / ch;
      p.camera.updateProjectionMatrix();
      p.renderer.setSize(cw, ch, false);
    });
  }

  function boot() {
    world = RWWorld.init(document.getElementById('canvas-container'));
    initMenuPreviews();
    bindControls();
    bindUI();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', () => setTimeout(handleResize, 250));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', handleResize);
    // Hook baca-saja untuk pengujian otomatis (tidak dipakai gameplay).
    window.RWDebug = {
      world: () => world,
      state: () => ({
        gameState, selectedChar, selectedDiff, lives, maxLives, rescued, totalCitizens, score,
        camYaw, camPitch, crowd: crowd.length,
        player: { x: player.x, y: player.y, z: player.z, vy: player.vy, onGround: player.onGround, sliding: player.sliding, lateral: lateralAt(player.x, player.z) },
        obstacles: obstacles.map(o => ({ x: o.x, z: o.z, lane: o.lane, type: o.type, hit: o.hit })),
        citizens: citizens.map(c => ({ x: c.x, z: c.z, rescued: c.rescued }))
      })
    };
    requestAnimationFrame(animate);
  }

  boot();
})();