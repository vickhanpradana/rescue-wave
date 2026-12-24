window.RWWorld = (() => {
  const MAP_LENGTH = 360;
  const ROAD_HALF = 3.9;     // setengah lebar visual pita jalan
  const WALK_HALF = 3.3;     // batas lajur yang boleh diinjak pemain
  const LANES = [0, -1.75, 1.75];
  const HAZARD_RADIUS = { rubble: 0.9, hanging: 0.9, barricade: 1.0, sparks: 0.95, mud: 1.25 };
  const OBSTACLE_POOLS = {
    easy: ['rubble', 'hanging', 'mud'],
    normal: ['rubble', 'hanging', 'mud', 'sparks', 'rubble'],
    hard: ['rubble', 'hanging', 'mud', 'sparks', 'barricade', 'hanging']
  };
  const CITIZEN_XS = [14, 22, 32, 42, 54, 66, 78, 90, 104, 116, 128, 140, 152, 164, 176, 188, 200, 212, 224, 236, 248, 260, 272, 284, 294, 304, 314, 324, 332];

  // Kurva jalan evakuasi mulus (S-curve landai)
  function getRoadZ(x) {
    return Math.sin(x * 0.022) * 6.5 + Math.sin(x * 0.052) * 2.0;
  }

  function getRoadSlope(x) {
    return 6.5 * 0.022 * Math.cos(x * 0.022) + 2.0 * 0.052 * Math.cos(x * 0.052);
  }

  function roadLen(x) {
    return Math.hypot(1, getRoadSlope(x));
  }

  // Titik pada lajur `lateral` (positif = kanan/+Z) di stasiun x.
  // Dikalikan panjang vektor tangen supaya jarak tegak lurus ke jalan benar-benar = lateral.
  function roadOffsetZ(x, lateral) {
    return getRoadZ(x) + lateral * roadLen(x);
  }

  function lateralAt(x, z) {
    return (z - getRoadZ(x)) / roadLen(x);
  }

  function clampToRoad(x, z, half = WALK_HALF) {
    const lat = Math.max(-half, Math.min(half, lateralAt(x, z)));
    return roadOffsetZ(x, lat);
  }

  // Rotasi Y agar sumbu X lokal objek sejajar arah jalan, dan sumbu Z lokal sejajar normal jalan.
  function roadYaw(x) {
    return -Math.atan(getRoadSlope(x));
  }

  // Rencana penempatan murni (tanpa Three.js) agar bisa diuji otomatis.
  function buildTrackLayout({ difficulty = 'normal', stepMin = 9.5, stepMax = 13.5 } = {}) {
    const citizens = CITIZEN_XS.map((x, idx) => {
      const lateral = ((idx % 3) - 1) * 1.45;
      return { x, lateral, z: roadOffsetZ(x, lateral), yaw: roadYaw(x) };
    });
    const qxs = difficulty === 'hard' ? [50, 115, 180, 245, 300] : [48, 120, 195, 272];
    const quizBoxes = qxs.map(x => ({ x, z: roadOffsetZ(x, 0), yaw: roadYaw(x) }));

    const pool = OBSTACLE_POOLS[difficulty] || OBSTACLE_POOLS.normal;
    const obstacles = [];
    let ox = 30, oi = 0, guard = 0;
    while (ox < 320 && guard++ < 120) {
      const type = pool[oi % pool.length];
      const radius = HAZARD_RADIUS[type];
      const firstLane = oi % LANES.length;
      for (let li = 0; li < LANES.length; li++) {
        const lane = LANES[(firstLane + li) % LANES.length];
        const z = roadOffsetZ(ox, lane);
        const clearOfCitizens = citizens.every(c => Math.hypot(ox - c.x, z - c.z) >= radius + 2.2);
        const clearOfQuiz = quizBoxes.every(q => Math.hypot(ox - q.x, z - q.z) >= radius + 2.6);
        const clearOfObstacles = obstacles.every(o => Math.abs(ox - o.x) >= 6.5);
        if (clearOfCitizens && clearOfQuiz && clearOfObstacles) {
          obstacles.push({ x: ox, z, lane, yaw: roadYaw(ox), type, radius });
          break;
        }
      }
      oi++;
      ox += stepMin + ((oi * 37) % 100) / 100 * (stepMax - stepMin);
    }
    return { citizens, quizBoxes, obstacles };
  }

  // Elevasi permukaan jalan (datar di pesisir, mendaki mulus ke puncak gunung x=330..355)
  function getRoadY(x) {
    const base = 0.5 + Math.sin(x * 0.025) * 0.25;
    if (x <= 220) return base;
    const t = Math.min(1, (x - 220) / 130);
    const smooth = t * t * (3 - 2 * t);
    return base + smooth * 16.5;
  }

  // Ketinggian terrain di sekitar jalan (jalan selalu di atas terrain agar tidak tertutup)
  function getGroundY(x, z) {
    const rz = getRoadZ(x);
    const ry = getRoadY(x);
    const d = Math.abs(z - rz);

    // Dinding pegunungan di balik plaza puncak: setelah titik kumpul (x>366)
    // tanah naik curam ke segala arah sehingga ujung peta tidak terlihat "terpotong".
    if (x > 366) {
      const ridge = Math.min((x - 366) * 1.2, 46);
      if (d <= 5.2) return ry - 0.14 + ridge;
      const off = d - 5.2;
      const side = z > rz ? Math.min(off * 0.3, 7) : Math.min(off * 0.4, 13);
      return ry - 0.14 + ridge + side;
    }

    if (d <= 4.8) return ry - 0.14; // di bawah pita jalan (diberi margin agar terrain tidak menutup tepi jalan)

    const off = d - 4.8;
    let y = ry - 0.14;

    if (z > rz + 4.8) {
      // Sisi kanan (+Z): turun landai ke pantai/laut
      y -= Math.min(off * 0.42, 11.5);
    } else {
      // Sisi kiri (-Z): bukit lembut / tebing
      y += Math.min(off * 0.32, 9.0);
      if (x > 240) y += off * 0.25;
    }
    return y;
  }

  // Ketinggian tempat pemain berpijak (mengikuti permukaan jalan)
  function getWalkY(x, z) {
    return getRoadY(x);
  }

  function init(containerEl) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#251b42');
    scene.fog = new THREE.FogExp2('#2e2250', 0.0045);

    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 480);
    const renderer = new THREE.WebGLRenderer({ antialias: !coarse, powerPreference: coarse ? 'default' : 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
    renderer.shadowMap.enabled = !coarse; // HP: matikan bayangan agar FPS lebih stabil
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    containerEl.appendChild(renderer.domElement);

    // Langit senja hangat (mengikuti posisi kamera tiap frame agar selalu melingkupi pemain)
    const SKY_R = 420;
    const skyGeo = new THREE.SphereGeometry(SKY_R, 32, 18);
    const pos = skyGeo.attributes.position;
    const cols = [];
    const cTop = new THREE.Color('#241a45'), cMid = new THREE.Color('#9c467c'), cHor = new THREE.Color('#ff9e6e');
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / SKY_R;
      if (y > 0.14) tmp.lerpColors(cMid, cTop, Math.min(1, (y - 0.14) / 0.72));
      else tmp.lerpColors(cHor, cMid, Math.max(0, (y + 0.22) / 0.36));
      cols.push(tmp.r, tmp.g, tmp.b);
    }
    skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
    sky.name = 'sky';
    scene.add(sky);

    // Lampu utama
    scene.add(new THREE.HemisphereLight('#ffb88c', '#243457', 0.95));
    const sun = new THREE.DirectionalLight('#ffd6a8', 1.35);
    sun.position.set(140, 190, 110);
    sun.castShadow = !coarse;
    sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
    sun.shadow.camera.near = 20; sun.shadow.camera.far = 520;
    sun.shadow.camera.left = -95; sun.shadow.camera.right = 95;
    sun.shadow.camera.top = 95; sun.shadow.camera.bottom = -95;
    sun.target.position.set(180, 0, 0);
    scene.add(sun, sun.target);

    // Terrain hijau/subur (diperpanjang hingga x=460 & x=-120 supaya lereng puncak menutup ujung peta)
    const segX = 160, segZ = 30;
    const terrGeo = new THREE.PlaneGeometry(580, 132, segX, segZ);
    terrGeo.rotateX(-Math.PI / 2);
    terrGeo.translate(170, 0, -6);
    const tPos = terrGeo.attributes.position;
    const tCols = [];
    const cGrass = new THREE.Color('#3f7e4c'), cHill = new THREE.Color('#2f653e');
    const cPeak = new THREE.Color('#777b90'), cSand = new THREE.Color('#dcc088');
    for (let i = 0; i < tPos.count; i++) {
      const x = tPos.getX(i), z = tPos.getZ(i);
      const y = getGroundY(x, z);
      tPos.setY(i, y);
      if (z > 14) tmp.lerpColors(cGrass, cSand, Math.min(1, (z - 14) / 12));
      else if (x > 295) tmp.lerpColors(cHill, cPeak, Math.min(1, (x - 295) / 65));
      else tmp.lerpColors(cGrass, cHill, Math.min(1, Math.max(0, (y + 1) / 14)));
      tCols.push(tmp.r, tmp.g, tmp.b);
    }
    terrGeo.setAttribute('color', new THREE.Float32BufferAttribute(tCols, 3));
    terrGeo.computeVertexNormals();
    const terrain = new THREE.Mesh(terrGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88 }));
    terrain.name = 'terrain';
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Pita jalan evakuasi yang bersih & horizontal (lebar 7.8), ujungnya berakhir di plaza puncak
    const roadW = 7.8;
    const steps = 150;
    const roadVerts = [];
    const roadIdx = [];
    const roadCols = [];
    const cRoad = new THREE.Color('#c48e61');
    const cEdge = new THREE.Color('#9e6b43');
    for (let i = 0; i <= steps; i++) {
      const x = -20 + (i / steps) * 382; // x = -20 .. 362
      const cz = getRoadZ(x), cy = getRoadY(x) + 0.05;
      // Vektor normal tegak lurus terhadap kurva di bidang XZ
      const dx = 1;
      const dz = (getRoadZ(x + 0.5) - getRoadZ(x - 0.5));
      const len = Math.hypot(dx, dz);
      const nx = -dz / len, nz = dx / len;

      // 4 verteks melintang: tepi kiri, tengah kiri, tengah kanan, tepi kanan
      roadVerts.push(
        x - nx * (roadW * 0.5), cy - 0.04, cz - nz * (roadW * 0.5),
        x - nx * (roadW * 0.41), cy,        cz - nz * (roadW * 0.41),
        x + nx * (roadW * 0.41), cy,        cz + nz * (roadW * 0.41),
        x + nx * (roadW * 0.5), cy - 0.04, cz + nz * (roadW * 0.5)
      );
      for (let k = 0; k < 4; k++) {
        const c = (k === 0 || k === 3) ? cEdge : cRoad;
        roadCols.push(c.r, c.g, c.b);
      }
      if (i < steps) {
        const b = i * 4, nb = (i + 1) * 4;
        roadIdx.push(b, nb, b + 1, b + 1, nb, nb + 1);
        roadIdx.push(b + 1, nb + 1, b + 2, b + 2, nb + 1, nb + 2);
        roadIdx.push(b + 2, nb + 2, b + 3, b + 3, nb + 2, nb + 3);
      }
    }
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
    roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(roadCols, 3));
    roadGeo.setIndex(roadIdx);
    roadGeo.computeVertexNormals();
    const roadMat = new THREE.MeshStandardMaterial({
      vertexColors: true, flatShading: true, roughness: 0.9, side: THREE.DoubleSide
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.name = 'road';
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);

    // Batu stepping stone di tengah jalan (berhenti sedikit sebelum gapura)
    for (let x = 2; x < 344; x += 4.2) {
      const slab = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.52, 0.08, 6),
        new THREE.MeshStandardMaterial({ color: '#dbb08a', flatShading: true, roughness: 0.85 })
      );
      slab.position.set(x, getRoadY(x) + 0.11, roadOffsetZ(x, Math.sin(x * 1.1) * 0.45));
      slab.scale.set(1.2, 1, 0.85);
      scene.add(slab);
    }

    // Laut tenang di sisi kanan (+Z) — diperluas agar tepiannya selalu tertutup kabut
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(1000, 700, 24, 12).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#1f7f9c', flatShading: true, roughness: 0.28, metalness: 0.15 })
    );
    ocean.position.set(200, -2.6, 150);
    ocean.name = 'ocean';
    scene.add(ocean);

    // ==== AREA FINISH: gapura + plaza titik kumpul di puncak ====
    // Gapura sedikit di depan titik kemenangan (victory di x=348) agar pemain berhenti
    // rapi sebelum gapura, tidak menembus tiangnya.
    const arch = RWModels.createFinishArch();
    arch.position.set(350, getRoadY(350) + 0.1, getRoadZ(350));
    arch.rotation.y = roadYaw(350) - Math.PI / 2;
    scene.add(arch);

    // Plaza batu bundar (titik kumpul evakuasi) di ujung jalan
    const plazaY = getRoadY(356) + 0.05;
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(6.5, 6.9, 0.16, 24),
      new THREE.MeshStandardMaterial({ color: '#c9b391', flatShading: true, roughness: 0.9 })
    );
    plaza.position.set(356, plazaY, getRoadZ(356));
    plaza.name = 'plaza';
    plaza.receiveShadow = true;
    scene.add(plaza);
    const plazaRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.55, 0.1, 6, 36),
      new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: 0xffc83d, emissiveIntensity: 0.9 })
    );
    plazaRing.rotation.x = Math.PI / 2;
    plazaRing.position.set(356, plazaY + 0.14, getRoadZ(356));
    scene.add(plazaRing);

    // Dua tiang bendera penanda titik kumpul di tepi plaza
    [[-2.9, '#e63946'], [2.9, '#3a86ff']].forEach(([lat, flagColor]) => {
      const pz = roadOffsetZ(360.5, lat);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.09, 3.6, 6),
        new THREE.MeshStandardMaterial({ color: '#5c3820' })
      );
      pole.position.set(360.5, plazaY + 1.8, pz);
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.5, 0.9),
        new THREE.MeshStandardMaterial({ color: flagColor, emissive: flagColor, emissiveIntensity: 0.35, flatShading: true })
      );
      flag.position.set(360.5, plazaY + 3.25, pz + 0.48);
      scene.add(pole, flag);
    });

    // Pinus membingkai pendakian terakhir menuju plaza
    [[346, -5.6], [353, -6.1], [360, -5.8], [345, 5.9]].forEach(([px, lat]) => {
      const pz = roadOffsetZ(px, lat);
      const p = RWModels.createPineTree(1.15 + (px % 3) * 0.12);
      p.position.set(px, getGroundY(px, pz) - 0.12, pz);
      scene.add(p);
    });

    // Mercusuar ikonik di pulau karang di sisi kanan (berdiri di permukaan laut, bukan melayang)
    [[36, 22, 1.15], [175, 24, 0.95]].forEach(([lx, lzOff, sc]) => {
      const lz = roadOffsetZ(lx, lzOff);
      const rock = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 3.0, 1.8, 9),
        new THREE.MeshStandardMaterial({ color: '#5d6470', flatShading: true, roughness: 0.95 })
      );
      rock.position.set(lx, -3.3, lz);
      scene.add(rock);
      const lh = RWModels.createLighthouse();
      lh.position.set(lx, -2.42, lz);
      lh.scale.setScalar(sc);
      scene.add(lh);
    });

    // Penataan scenery rapi di sepanjang sisi kiri & kanan jalan, selalu berpijak di permukaan tanah
    for (let x = 4; x < 338; x += 10) {
      const seed = Math.abs(Math.sin(x * 3.7) * 10) % 1;

      // Sisi kiri (-Z): rumah cottage / pohon sakura / pinus
      if (x < 250) {
        if (seed < 0.32) {
          const c = RWModels.createCottage();
          const cz = roadOffsetZ(x, -8.5 - (x % 2) * 1.6);
          c.position.set(x, getGroundY(x, cz) - 0.06, cz);
          c.rotation.y = roadYaw(x) + 0.55;
          scene.add(c);
        } else if (seed < 0.7) {
          const t = RWModels.createBlossomTree(0.95 + (x % 3) * 0.12);
          const tz = roadOffsetZ(x, -6.6 - (x % 2) * 1.2);
          t.position.set(x, getGroundY(x, tz) - 0.12, tz);
          scene.add(t);
        } else {
          const p = RWModels.createPineTree(1.0 + (x % 3) * 0.14);
          const pz = roadOffsetZ(x, -7.2);
          p.position.set(x, getGroundY(x, pz) - 0.12, pz);
          scene.add(p);
        }
      } else {
        // Jalur pendakian gunung: pinus rapat mengikuti kontur lereng
        const side = x % 2 === 0 ? -1 : 1;
        const p = RWModels.createPineTree(1.1 + (x % 3) * 0.16);
        const pz = roadOffsetZ(x, side * 6.2);
        p.position.set(x, getGroundY(x, pz) - 0.16, pz);
        scene.add(p);
      }

      // Lentera jalan di sisi kanan setiap 20m, lengan lampu mengarah ke jalan
      if (x < 335 && x % 20 === 4) {
        const lp = RWModels.createLanternPost();
        const lz = roadOffsetZ(x, 4.72);
        lp.position.set(x, getGroundY(x, lz) - 0.04, lz);
        lp.rotation.y = roadYaw(x) - Math.PI / 2;
        scene.add(lp);
      }

      // Pagar kayu di tepi kanan jalan, sejajar arah jalan
      if (x < 240 && x % 20 === 14) {
        const f = RWModels.createFenceSegment();
        const fz = roadOffsetZ(x, 4.55);
        f.position.set(x, getGroundY(x, fz) - 0.04, fz);
        f.rotation.y = roadYaw(x);
        scene.add(f);
      }
    }

    // Kunang-kunang halus
    const fCount = 90;
    const fGeo = new THREE.BufferGeometry();
    const fPos = new Float32Array(fCount * 3);
    const fData = [];
    for (let i = 0; i < fCount; i++) {
      const fx = Math.random() * MAP_LENGTH;
      const fz = getRoadZ(fx) + (Math.random() - 0.5) * 16;
      const fy = getRoadY(fx) + 1.2 + Math.random() * 4.0;
      fPos[i * 3] = fx; fPos[i * 3 + 1] = fy; fPos[i * 3 + 2] = fz;
      fData.push({ x: fx, y: fy, z: fz, phase: Math.random() * 6, sp: 0.8 + Math.random() });
    }
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    const fireflies = new THREE.Points(fGeo, new THREE.PointsMaterial({
      color: '#ffe57f', size: 0.38, transparent: true, opacity: 0.88,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    scene.add(fireflies);

    return {
      scene, camera, renderer, sky, fireflies: { points: fireflies, data: fData },
      MAP_LENGTH, ROAD_HALF, WALK_HALF, getRoadZ, getRoadY, getGroundY, getWalkY,
      getRoadSlope, roadOffsetZ, lateralAt, clampToRoad, roadYaw, buildTrackLayout
    };
  }

  return {
    init, MAP_LENGTH, ROAD_HALF, WALK_HALF, LANES, HAZARD_RADIUS, getRoadZ, getRoadY, getGroundY, getWalkY,
    getRoadSlope, roadLen, roadOffsetZ, lateralAt, clampToRoad, roadYaw, buildTrackLayout
  };
})();