window.RWModels = (() => {
  function mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      flatShading: opts.flat !== false,
      roughness: opts.roughness ?? 0.72,
      metalness: opts.metalness ?? 0.05,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      transparent: !!opts.transparent,
      opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide
    });
  }

  function makeGlow(colorHex = '#ffd166', size = 1.3, opacity = 0.6) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, colorHex);
    gr.addColorStop(0.45, colorHex + '88');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c), transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    sp.scale.set(size, size, 1);
    return sp;
  }

  // ==================== FOX (Mirip Referensi) ====================
  function createFox() {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const orange = mat('#f37b2d');
    const cream = mat('#fbe6cc');
    const darkBrown = mat('#4d2412');
    const redScarf = mat('#cf2727');
    const bagBrown = mat('#5c341a');
    const goldCore = mat('#e8ff78', { emissive: 0xccff33, emissiveIntensity: 1.5 });

    // Torso montok
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.50, 0.88, 8), orange);
    torso.position.y = 0.96;
    torso.castShadow = true;
    bodyPivot.add(torso);

    // Perut krem
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 7), cream);
    belly.scale.set(0.88, 1.1, 0.55);
    belly.position.set(0, 0.94, 0.25);
    bodyPivot.add(belly);

    // Tas selempang coklat (strap + tas di kiri)
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.98, 0.64), bagBrown);
    strap.rotation.z = -0.62;
    strap.position.set(0.08, 1.02, 0.06);
    bodyPivot.add(strap);

    const satchel = new THREE.Group();
    satchel.position.set(0.26, 0.86, 0.36);
    satchel.rotation.y = -0.45;
    const sBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.30, 0.16), bagBrown);
    const sFlap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.18), mat('#754522'));
    sFlap.position.y = 0.1;
    const sBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.2), mat('#9e6d42'));
    sBuckle.position.y = 0.02;
    satchel.add(sBox, sFlap, sBuckle);
    bodyPivot.add(satchel);

    // Kepala rubah low-poly
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.72, 0.04);
    bodyPivot.add(headPivot);

    const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.52, 1), orange);
    skull.scale.set(1.18, 0.95, 1.0);
    skull.castShadow = true;
    headPivot.add(skull);

    // Pipi krem lebar menyamping
    [-1, 1].forEach(side => {
      const fluff = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 4), cream);
      fluff.rotation.z = side * Math.PI / 2;
      fluff.rotation.y = side * 0.25;
      fluff.position.set(side * 0.5, -0.11, 0.16);
      headPivot.add(fluff);
    });

    // Moncong krem + hidung hitam
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.38, 6), cream);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.1, 0.44);
    headPivot.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), mat('#1a110c'));
    nose.position.set(0, -0.07, 0.63);
    headPivot.add(nose);

    // Mata oval gelap khas gambar
    const eyeMat = mat('#1c1512');
    [-1, 1].forEach(side => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 7), eyeMat);
      eye.scale.set(0.65, 1.45, 0.45);
      eye.position.set(side * 0.21, 0.05, 0.47);
      headPivot.add(eye);
    });

    // Telinga tegak ujung coklat tua
    [-1, 1].forEach(side => {
      const ear = new THREE.Group();
      const out = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.46, 4), orange);
      out.position.y = 0.22;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.20, 4), darkBrown);
      tip.position.y = 0.42;
      const inn = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.28, 4), cream);
      inn.position.set(0, 0.17, 0.05);
      ear.add(out, tip, inn);
      ear.position.set(side * 0.31, 0.40, 0);
      ear.rotation.z = -side * 0.14;
      headPivot.add(ear);
    });

    // Syal merah tebal + dua ujung menjuntai ke kanan
    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.13, 7, 12), redScarf);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, 1.36, 0.02);
    bodyPivot.add(scarfRing);

    const scarfTail = new THREE.Group();
    scarfTail.position.set(0.16, 1.32, -0.22);
    const st1 = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.58, 0.07), redScarf);
    st1.position.set(0.06, -0.24, -0.07);
    st1.rotation.x = 0.4;
    const st2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.40, 0.07), redScarf);
    st2.position.set(0.26, -0.18, -0.12);
    st2.rotation.x = 0.45;
    st2.rotation.z = -0.22;
    scarfTail.add(st1, st2);
    bodyPivot.add(scarfTail);

    // Lengan kiri & kanan (dengan paw coklat tua + lentera di kanan)
    const makeArm = (side, withLantern) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.46, 1.22, 0.06);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.44, 7), orange);
      upper.position.y = -0.18;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 7), darkBrown);
      paw.position.y = -0.42;
      shoulder.add(upper, paw);

      if (withLantern) {
        shoulder.rotation.x = -0.72;
        shoulder.rotation.z = -0.15;
        const lantern = new THREE.Group();
        lantern.position.set(-0.08, -0.58, 0.14);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 5, 8), darkBrown);
        ring.position.y = 0.1;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 4), darkBrown);
        cap.position.y = 0.14;
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 8), goldCore);
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.05, 0.21), darkBrown);
        base.position.y = -0.12;
        const glow = makeGlow('#eeff7a', 1.2, 0.65);
        const light = new THREE.PointLight('#ffe866', 2.0, 8);
        lantern.add(ring, cap, core, base, glow, light);
        shoulder.add(lantern);
        shoulder.userData.lantern = lantern;
      }
      return shoulder;
    };

    const armL = makeArm(-1, false);
    const armR = makeArm(1, true);
    bodyPivot.add(armL, armR);

    // Kaki pendek gemuk + sepatu coklat tua (dengan sendi paha & betis)
    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.21, 0.54, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.28, 7), orange);
      thigh.position.y = -0.12;
      const knee = new THREE.Group();
      knee.position.y = -0.26;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.24, 7), orange);
      shin.position.y = -0.1;
      const boot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), darkBrown);
      boot.scale.set(1.0, 0.72, 1.35);
      boot.position.set(0, -0.21, 0.06);
      knee.add(shin, boot);
      hip.add(thigh, knee);
      hip.userData.knee = knee;
      return hip;
    };

    const legL = makeLeg(-1);
    const legR = makeLeg(1);
    bodyPivot.add(legL, legR);

    // Ekor fluffy
    const tail = new THREE.Group();
    tail.position.set(0, 0.76, -0.34);
    const t1 = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.78, 5), orange);
    t1.rotation.x = -1.15;
    t1.position.set(0, 0.04, -0.34);
    const t2 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 5), cream);
    t2.rotation.x = -1.15;
    t2.position.set(0, 0.28, -0.70);
    tail.add(t1, t2);
    bodyPivot.add(tail);

    return { group: root, bodyPivot, headPivot, parts: { legL, legR, armL, armR, tail, scarfTail } };
  }

  // ==================== TIMY (Mirip Referensi) ====================
  function createTimy() {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const skin = mat('#f8d7be');
    const whiteShirt = mat('#f7f6f2');
    const sageGreen = mat('#8fa675');
    const sageDark = mat('#7b9162');
    const redCap = mat('#d62839');
    const hairBrown = mat('#6b3e26');
    const blackMat = mat('#20232a');
    const redSole = mat('#d62839');
    const goldCore = mat('#e8ff78', { emissive: 0xccff33, emissiveIntensity: 1.5 });

    // Torso kemeja putih longgar + kerah hitam
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.41, 0.72, 9), whiteShirt);
    torso.position.y = 1.02;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.045, 6, 10), blackMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.36;
    bodyPivot.add(collar);

    // Tali pinggang merah & hitam menjuntai
    const redStrap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.12), redCap);
    redStrap.position.set(-0.28, 0.56, 0.24);
    redStrap.rotation.z = 0.18;
    bodyPivot.add(redStrap);

    const beltBlack = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.09, 0.54), blackMat);
    beltBlack.position.set(0.02, 0.73, 0);
    beltBlack.rotation.z = -0.08;
    bodyPivot.add(beltBlack);

    // Celana cargo hijau sage baggy
    const pants = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.45, 0.42, 9), sageGreen);
    pants.position.y = 0.54;
    bodyPivot.add(pants);

    [-1, 1].forEach(side => {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.22), sageDark);
      pocket.position.set(side * 0.43, 0.48, 0.04);
      bodyPivot.add(pocket);
    });

    // Kepala chibi besar
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.72, 0.02);
    bodyPivot.add(headPivot);

    const face = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), skin);
    face.scale.set(1.04, 0.96, 0.96);
    face.castShadow = true;
    headPivot.add(face);

    // Mata chibi coklat besar + highlight putih
    const eyeMat = mat('#382018');
    const hlMat = mat('#ffffff', { emissive: 0xffffff, emissiveIntensity: 0.9 });
    [-1, 1].forEach(side => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.105, 9, 9), eyeMat);
      eye.scale.set(0.92, 1.22, 0.5);
      eye.position.set(side * 0.20, -0.02, 0.45);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), hlMat);
      hl.position.set(side * 0.18, 0.04, 0.50);
      const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 5, 5), hlMat);
      hl2.position.set(side * 0.22, -0.05, 0.50);
      headPivot.add(eye, hl, hl2);
    });

    // Rambut coklat: poni, samping bergelombang panjang, belakang
    const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), hairBrown);
    hairTop.scale.set(1.06, 0.95, 1.02);
    hairTop.position.set(0, 0.07, -0.08);
    headPivot.add(hairTop);

    // Poni depan
    const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.12), hairBrown);
    bangs.position.set(0.06, 0.24, 0.45);
    bangs.rotation.z = -0.1;
    headPivot.add(bangs);

    // Rambut samping panjang melengkung (kiri & kanan)
    const hairSideL = new THREE.Group();
    hairSideL.position.set(-0.44, -0.1, 0.08);
    const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.68, 6), hairBrown);
    l1.position.y = -0.32;
    const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.45, 6), hairBrown);
    l2.position.set(-0.08, -0.75, -0.02);
    l2.rotation.z = 0.28;
    hairSideL.add(l1, l2);
    headPivot.add(hairSideL);

    const hairSideR = new THREE.Group();
    hairSideR.position.set(0.44, -0.1, 0.08);
    const r1 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.68, 6), hairBrown);
    r1.position.y = -0.32;
    const r2 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.45, 6), hairBrown);
    r2.position.set(0.08, -0.75, -0.02);
    r2.rotation.z = -0.28;
    hairSideR.add(r1, r2);
    headPivot.add(hairSideR);

    const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.38, 0.72, 8), hairBrown);
    backHair.position.set(0, -0.44, -0.28);
    headPivot.add(backHair);

    // Topi baseball merah besar
    const capGroup = new THREE.Group();
    capGroup.position.set(0, 0.14, 0.02);
    const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.56, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), redCap);
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.46), redCap);
    capBrim.position.set(0, 0.02, 0.44);
    capBrim.rotation.x = 0.14;
    const capBtn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), redCap);
    capBtn.position.y = 0.52;
    capGroup.add(capDome, capBrim, capBtn);
    headPivot.add(capGroup);

    // Lengan baju putih longgar + tangan + lentera kecil di kanan
    const makeArm = (side, withLantern) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.43, 1.22, 0.04);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.46, 7), whiteShirt);
      sleeve.position.y = -0.18;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.10, 7, 7), skin);
      hand.position.y = -0.43;
      shoulder.add(sleeve, hand);
      if (withLantern) {
        shoulder.rotation.x = -0.65;
        shoulder.rotation.z = -0.12;
        const lantern = new THREE.Group();
        lantern.position.set(-0.06, -0.58, 0.12);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.12, 4), mat('#422414'));
        cap.position.y = 0.13;
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), goldCore);
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.18), mat('#422414'));
        base.position.y = -0.11;
        const glow = makeGlow('#eeff7a', 1.1, 0.6);
        const light = new THREE.PointLight('#ffe866', 1.8, 7.5);
        lantern.add(cap, core, base, glow, light);
        shoulder.add(lantern);
        shoulder.userData.lantern = lantern;
      }
      return shoulder;
    };

    const armL = makeArm(-1, false);
    const armR = makeArm(1, true);
    bodyPivot.add(armL, armR);

    // Kaki cargo + sneakers hitam merah
    const makeLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.21, 0.50, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.26, 7), sageGreen);
      thigh.position.y = -0.11;
      const knee = new THREE.Group();
      knee.position.y = -0.24;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.22, 7), sageGreen);
      shin.position.y = -0.09;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.38), blackMat);
      shoe.position.set(0, -0.24, 0.06);
      const toe = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.09, 0.14), redSole);
      toe.position.set(0, -0.21, 0.2);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.055, 0.39), mat('#dcdcdc'));
      sole.position.set(0, -0.32, 0.06);
      knee.add(shin, shoe, toe, sole);
      hip.add(thigh, knee);
      hip.userData.knee = knee;
      return hip;
    };

    const legL = makeLeg(-1);
    const legR = makeLeg(1);
    bodyPivot.add(legL, legR);

    return {
      group: root, bodyPivot, headPivot,
      parts: { legL, legR, armL, armR, hairSideL, hairSideR, scarfTail: null, tail: null }
    };
  }

  // ==================== WARGA BERAGAM ====================
  const VILLAGER_VARIANTS = [
    { hijab: '#e07a5f', top: '#3d405b', pants: '#2b2d42', skin: '#f4c9a8', hat: null, backpack: false, stick: false, child: false },
    { hijab: null,      top: '#ffffff', pants: '#d62828', skin: '#f7d3b5', hat: '#e63946', backpack: true,  stick: false, child: true },
    { hijab: '#d8cfc4', top: '#b08968', pants: '#5c4d42', skin: '#e6b896', hat: null, backpack: false, stick: true,  child: false },
    { hijab: null,      top: '#4a7c59', pants: '#4a5759', skin: '#d9a074', hat: 'straw', backpack: false, stick: false, child: false },
    { hijab: null,      top: '#f2c14e', pants: '#26547c', skin: '#c98e62', hat: 'capBlue', backpack: true,  stick: false, child: false },
    { hijab: null,      top: '#ff7b00', pants: '#2b2d42', skin: '#f2c6a0', hat: 'helm', backpack: true,  stick: false, child: false },
    { hijab: null,      top: '#3fa9c9', pants: '#e9c46a', skin: '#f7d6be', hat: 'sunhat', backpack: true,  stick: false, child: false },
    { hijab: null,      top: '#6d597a', pants: '#355070', skin: '#eab894', hat: null, backpack: false, stick: false, child: false }
  ];

  function createVillager(index) {
    const v = VILLAGER_VARIANTS[index % VILLAGER_VARIANTS.length];
    const group = new THREE.Group();
    const bodyPivot = new THREE.Group();
    group.add(bodyPivot);

    const skin = mat(v.skin), top = mat(v.top), pants = mat(v.pants);
    const scale = v.child ? 0.78 : 0.95;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.31, 0.60, 7), top);
    torso.position.y = 0.84;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.34, 0);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.30, 9, 8), skin);
    headPivot.add(face);

    const eyeMat = mat('#1a1410');
    [-1, 1].forEach(s => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), eyeMat);
      eye.position.set(s * 0.10, 0.02, 0.27);
      headPivot.add(eye);
    });

    if (v.hijab) {
      const hj = new THREE.Mesh(new THREE.SphereGeometry(0.34, 9, 8), mat(v.hijab));
      hj.position.set(0, 0.04, -0.04);
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.40, 0.45, 8), mat(v.hijab));
      drape.position.set(0, -0.26, -0.04);
      headPivot.add(hj, drape);
    } else {
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.315, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), mat('#2b1e16'));
      hair.position.y = 0.04;
      headPivot.add(hair);
    }

    if (v.hat === 'straw') {
      const brim = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.16, 8), mat('#e3c16f'));
      brim.position.y = 0.22;
      headPivot.add(brim);
    } else if (v.hat === 'capBlue') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.31, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), mat('#1d4e89'));
      cap.position.y = 0.09;
      headPivot.add(cap);
    } else if (v.hat === 'helm') {
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.33, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), mat('#ff7b00'));
      helm.position.y = 0.06;
      headPivot.add(helm);
    } else if (v.hat === 'sunhat') {
      const sun = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.52, 0.05, 10), mat('#f4e3b2'));
      sun.position.y = 0.18;
      headPivot.add(sun);
    } else if (v.hat) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.31, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(v.hat));
      cap.position.y = 0.08;
      headPivot.add(cap);
    }
    bodyPivot.add(headPivot);

    // Kaki
    const legGeo = new THREE.CylinderGeometry(0.095, 0.10, 0.50, 6);
    const legL = new THREE.Mesh(legGeo, pants);
    legL.position.set(-0.13, 0.27, 0);
    const legR = legL.clone();
    legR.position.x = 0.13;
    bodyPivot.add(legL, legR);

    // Lengan melambai
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.42, 6), skin);
    armR.position.set(0.34, 1.04, 0.05);
    armR.rotation.z = -0.8;
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.40, 6), skin);
    armL.position.set(-0.32, 0.84, 0.04);
    armL.rotation.z = 0.35;
    bodyPivot.add(armR, armL);

    if (v.backpack) {
      const bp = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.38, 0.18), mat('#4a4e69'));
      bp.position.set(0, 0.88, -0.25);
      bodyPivot.add(bp);
    }
    if (v.stick) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.82, 5), mat('#7c5a3c'));
      stick.position.set(-0.34, 0.40, 0.18);
      bodyPivot.add(stick);
    }
    if (v.child) {
      const kid = new THREE.Group();
      const kb = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.40, 6), mat('#f2c14e'));
      kb.position.y = 0.40;
      const kh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 6), mat('#f7d3b5'));
      kh.position.y = 0.72;
      kid.add(kb, kh);
      kid.position.set(-0.38, 0, -0.10);
      bodyPivot.add(kid);
    }

    const beacon = makeGlow('#ffd166', 0.95, 0.7);
    beacon.position.set(0, 1.95, 0);
    bodyPivot.add(beacon);

    group.scale.setScalar(scale);
    return { group, bodyPivot, headPivot, armR, legL, legR, beacon };
  }

  // ==================== PROPS LINGKUNGAN ====================
  function createCottage() {
    const g = new THREE.Group();
    const wall = mat('#e2c4a0'), timber = mat('#7c4724'), roofMat = mat('#b83b48');
    const glow = mat('#ffe082', { emissive: 0xffc83d, emissiveIntensity: 1.5 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.85, 2.2), wall);
    body.position.y = 0.92; body.castShadow = true; g.add(body);
    [-1, 1].forEach(s => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.9, 2.26), timber);
      beam.position.set(s * 1.2, 0.92, 0); g.add(beam);
    });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.3, 4), roofMat);
    roof.rotation.y = Math.PI / 4; roof.position.y = 2.5; g.add(roof);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.85, 0.36), mat('#9e8577'));
    chimney.position.set(0.62, 2.78, -0.32); g.add(chimney);

    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72, 0.1), timber);
    winFrame.position.set(0, 0.98, 1.12);
    const winGlow = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.54, 0.12), glow);
    winGlow.position.set(0, 0.98, 1.13);
    g.add(winFrame, winGlow);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.55, 8), mat('#6e4323'));
    barrel.position.set(1.45, 0.28, 0.84); g.add(barrel);
    return g;
  }

  function createLighthouse() {
    const g = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.88, 4.2, 8), mat('#ebe4ea'));
    tower.position.y = 2.1; g.add(tower);
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.24, 8), mat('#5c4356'));
    gallery.position.y = 4.25; g.add(gallery);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.64, 8), mat('#ffe57f', { emissive: 0xffcf40, emissiveIntensity: 1.7 }));
    lamp.position.y = 4.66; g.add(lamp);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.68, 8), mat('#a83c4c'));
    roof.position.y = 5.28; g.add(roof);
    const glow = makeGlow('#ffd166', 2.8, 0.55);
    glow.position.y = 4.68; g.add(glow);
    const baseHouse = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.2), mat('#e5d7c8'));
    baseHouse.position.set(-0.65, 0.5, 0.25);
    const baseRoof = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.64, 4), mat('#6d4858'));
    baseRoof.rotation.y = Math.PI / 4; baseRoof.position.set(-0.65, 1.26, 0.25);
    g.add(baseHouse, baseRoof);
    return g;
  }

  function createBlossomTree(scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 2.2, 7), mat('#633a22'));
    trunk.position.y = 1.1; g.add(trunk);
    const pinks = ['#f48fb1', '#f06292', '#f8bbd0', '#ec6d9b'];
    [[0,2.65,0,1.12],[-0.68,2.3,0.2,0.8],[0.68,2.35,-0.15,0.82],[0,2.25,0.68,0.76],[0.15,2.15,-0.68,0.72]].forEach(([x,y,z,r], i) => {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(pinks[i % 4]));
      m.position.set(x, y, z); g.add(m);
    });
    g.scale.setScalar(scale);
    return g;
  }

  function createPineTree(scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.1, 6), mat('#543520'));
    trunk.position.y = 0.55; g.add(trunk);
    const green = mat('#2e6b47');
    [[1.05,1.35,1.35],[0.82,1.18,2.15],[0.55,0.98,2.85]].forEach(([r,h,y]) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), green);
      cone.position.y = y; g.add(cone);
    });
    g.scale.setScalar(scale);
    return g;
  }

  function createLanternPost() {
    const g = new THREE.Group();
    const wood = mat('#5c3820');
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 3.2, 6), wood);
    post.position.y = 1.6;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.12, 0.12), wood);
    arm.position.set(-0.36, 3.02, 0);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.42, 0.30), mat('#ffe066', { emissive: 0xffc83d, emissiveIntensity: 1.9 }));
    lamp.position.set(-0.68, 2.62, 0);
    const glow = makeGlow('#ffca55', 1.7, 0.6);
    glow.position.set(-0.68, 2.62, 0);
    g.add(post, arm, lamp, glow);
    return g;
  }

  function createFenceSegment() {
    const g = new THREE.Group();
    const wood = mat('#8b5734');
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 0.16), wood);
    p1.position.y = 0.48;
    const p2 = p1.clone(); p2.position.x = 1.65;
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.08), wood);
    r1.position.set(0.82, 0.72, 0);
    const r2 = r1.clone(); r2.position.y = 0.36;
    g.add(p1, p2, r1, r2);
    return g;
  }

  // Semua rintangan dibangun dalam koordinat lokal:
  //   sumbu X = searah jalan, sumbu Z = melintang jalan (lebar lajur).
  // userData.top/bottom dipakai untuk tabrakan vertikal & harus cocok dengan bentuk visualnya.
  function createObstacle(type) {
    const g = new THREE.Group();
    if (type === 'rubble') {
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.72, 0.95), mat('#8d8779'));
      r1.position.y = 0.36; r1.rotation.set(0.2, 0.15, 0.12);
      const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.68), mat('#6e685b'));
      r2.position.set(0.2, 0.27, 0.3); r2.rotation.set(-0.15, 0.35, 0.2);
      const r3 = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.62), mat('#a29b8c'));
      r3.position.set(-0.12, 0.22, -0.3); r3.rotation.y = 0.25;
      g.add(r1, r2, r3);
      g.userData = { top: 0.86, bottom: 0, radius: 0.9 };
    } else if (type === 'barricade') {
      // Palang jalan bergaris: melintang satu lajur, bisa dilompati
      const orange = mat('#f26b1d'), white = mat('#f4f1ea'), leg = mat('#4b4f58');
      for (let i = 0; i < 5; i++) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.4), i % 2 === 0 ? orange : white);
        seg.position.set(0, 0.72, -0.72 + i * 0.36);
        g.add(seg);
      }
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 1.82), mat('#e8590c'));
      topBar.position.set(0, 0.72, 0);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 1.84), mat('#f4f1ea'));
      stripe.position.set(0, 0.72, 0);
      [-0.72, 0.72].forEach(z => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.56, 6), leg);
        post.position.set(0, 0.28, z);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.22), leg);
        foot.position.set(0, 0.05, z);
        g.add(post, foot);
      });
      g.add(topBar, stripe);
      g.userData = { top: 0.92, bottom: 0, radius: 1.0 };
    } else if (type === 'hanging') {
      // Papan roboh melintang satu lajur: berdiri = tertabrak, slide = aman, lompat tidak cukup.
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.8, 1.74), mat('#c9452f'));
      board.position.y = 1.9;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 1.76), mat('#f2c14e'));
      stripe.position.y = 1.9;
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.5, 6), mat('#5a3820'));
      pL.position.set(0, 1.25, -0.88);
      const pR = pL.clone(); pR.position.z = 0.88;
      g.add(board, stripe, pL, pR);
      g.userData = { top: 2.5, bottom: 1.5, radius: 0.9 };
    } else if (type === 'mud') {
      const patch = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.32, 0.1, 12), mat('#5c4328', { roughness: 0.25 }));
      patch.position.y = 0.07;
      const puddle = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.0, 0.12, 10), mat('#4a3520', { roughness: 0.15 }));
      puddle.position.y = 0.09;
      g.add(patch, puddle);
      g.userData = { radius: 1.25, isMud: true };
    } else if (type === 'sparks') {
      // Tiang listrik patah rendah & percikan di ujungnya; seluruhnya masuk radius tabrakan.
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 1.7, 6), mat('#6c757d'));
      pole.rotation.z = 1.25; pole.position.set(0, 0.42, 0);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.0), mat('#495057'));
      cross.position.set(0.72, 0.72, 0);
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 7), mat('#7fe0ff', { emissive: 0x38bdf8, emissiveIntensity: 2.4 }));
      spark.position.set(0.72, 0.76, 0);
      const glow = makeGlow('#7fe0ff', 1.3, 0.7);
      glow.position.copy(spark.position);
      g.add(pole, cross, spark, glow);
      g.userData = { top: 0.98, bottom: 0, radius: 0.95, sparkMesh: spark };
    }
    return g;
  }

  function createQuizBox() {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), mat('#f2a53d'));
    box.position.y = 1.35;
    const core = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.16, 1.16), mat('#ffd166', { emissive: 0xffc83d, emissiveIntensity: 1.2 }));
    core.position.y = 1.35;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.075, 6, 18), mat('#7fe0ff', { emissive: 0x4cc9f0, emissiveIntensity: 1.8 }));
    ring.position.y = 1.35; ring.rotation.x = Math.PI / 2;
    const glow = makeGlow('#ffd166', 2.4, 0.65);
    glow.position.y = 1.35;
    g.add(box, core, ring, glow);
    g.userData = { ring, core };
    return g;
  }

  function createFinishArch() {
    const g = new THREE.Group();
    const wood = mat('#5c3820');
    const gold = mat('#ffd166', { emissive: 0xffc83d, emissiveIntensity: 1.2 });
    const green = mat('#2ec486', { emissive: 0x2ec486, emissiveIntensity: 1.0 });

    [-3.2, 3.2].forEach(x => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 5.2, 8), wood);
      p.position.set(x, 2.6, 0);
      g.add(p);
    });
    const banner = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.15, 0.36), green);
    banner.position.set(0, 5.15, 0);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.18, 0.42), gold);
    trim.position.set(0, 5.15, 0);
    const glow = makeGlow('#7dffb0', 3.0, 0.6);
    glow.position.set(0, 5.2, 0);
    g.add(banner, trim, glow);
    return g;
  }

  return {
    createFox, createTimy, createVillager,
    createCottage, createLighthouse, createBlossomTree, createPineTree,
    createLanternPost, createFenceSegment, createObstacle, createQuizBox, createFinishArch
  };
})();