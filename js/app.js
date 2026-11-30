    (function () {
      'use strict';

      // =========================================================================
      // 1. ARCHITECTURAL CONSTANTS & STATE
      // X = -3.0..+3.0 (Lebar Depan-Belakang 6.0m)
      // Z = -2.0..+2.0 (Kedalaman Samping 4.0m)
      // Y: Ground=0, Lt.1=0.15..3.15, Slab=3.15..3.30, Lt.2=3.30..6.20, Roof=6.20+
      // =========================================================================
      const HOUSE = {
        W: 6.0, D: 4.0, wallT: 0.14,
        f1Y: 0.15, f1H: 3.00, slabT: 0.15,
        f2Y: 3.30, f2H: 2.90, roofBaseY: 6.20
      };

      const state = {
        showRoof: true,
        showFloor2: true,
        cutaway: false,
        xray: false,
        showLabels: true,
        nightMode: false,
        cycle24: true, sfxOn: true,
        cycleHour: 7.0,
        showPlumbing: false,
        showElectrical: false,
        plumbSub: { bersih: true, panas: true, kotor: true, limbah: true, hujan: true },
        elecSub: { penerangan: true, stopkontak: true, khusus: true },
        panelOpen: window.innerWidth >= 640
      };

      let scene, camera, renderer, controls;
      let roofGroup, floor2Group, floor1Group, exteriorBaseGroup, dimensionGroup, starsPoints;
      let plumbingGroup, electricalGroup;
      const plumbGroups = {};
      const elecGroups = {};

      const cutawayHideMeshes = [];
      const xrayMaterials = [];
      const nightLights = [];
      const emissiveFixtures = [];
      const labelItems = [];
      const flowParticles = []; // { mesh, curve, speed, offset, groupKey, category }
      let peopleSys = null; // sistem penghuni dari js/people.js (dibuat saat init)
      const doorItems = []; // pintu hidup: diisi builder lantai, digerakkan updateDoors
      const steamPuffs = [];

      const camAnim = {
        active: false, startTime: 0, duration: 800,
        fromPos: new THREE.Vector3(), toPos: new THREE.Vector3(),
        fromTarget: new THREE.Vector3(), toTarget: new THREE.Vector3()
      };

      let hemiLight, sunLight, fillLight;

      // =========================================================================
      // 2. PROCEDURAL TEXTURES & MATERIALS
      // =========================================================================
      function createWoodTexture(baseHex, grainHex, plankLines = true, rx = 2, ry = 2) {
        const c = document.createElement('canvas'); c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = grainHex;
        for (let i = 0; i < 90; i++) {
          ctx.globalAlpha = 0.06 + Math.random() * 0.08;
          ctx.lineWidth = 1 + Math.random() * 1.8;
          const y = Math.random() * 256;
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y + (Math.random() - 0.5) * 6); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (plankLines) {
          ctx.strokeStyle = 'rgba(45,25,12,0.22)'; ctx.lineWidth = 1.5;
          for (let i = 0; i < 6; i++) {
            const py = (i * 256) / 6;
            ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(256, py); ctx.stroke();
          }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(rx, ry);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      function createTileTexture(bgHex, groutHex, tiles = 6, rx = 2, ry = 2) {
        const c = document.createElement('canvas'); c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = bgHex; ctx.fillRect(0, 0, 256, 256);
        const step = 256 / tiles;
        ctx.strokeStyle = groutHex; ctx.lineWidth = 2;
        for (let i = 0; i <= tiles; i++) {
          const p = i * step;
          ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(rx, ry);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      let MAT = {};
      function buildMaterials() {
        const floor1TileTex = createTileTexture('#eceae4', '#d1cec6', 4, 4, 3);
        const bathTileTex = createTileTexture('#dbe4ee', '#b0c4d8', 6, 2, 2);
        const oakFloorTex = createWoodTexture('#c89d6c', '#8c5e35', true, 4, 3);
        const teakTex = createWoodTexture('#a87344', '#6b4222', false, 2, 2);
        const darkWoodTex = createWoodTexture('#6e4b30', '#402816', false, 1.5, 1.5);
        const pavingTex = createTileTexture('#c5c3bc', '#9c9990', 6, 5, 2.5);

        MAT = {
          wallExt: new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.88 }),
          wallInt: new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 0.9 }),
          wallStone: new THREE.MeshStandardMaterial({ color: 0x8a8882, roughness: 0.92 }),
          concrete: new THREE.MeshStandardMaterial({ color: 0xc9c6be, roughness: 0.9 }),
          slabEdge: new THREE.MeshStandardMaterial({ color: 0xd8d5ce, roughness: 0.82 }),
          floor1Tile: new THREE.MeshStandardMaterial({ map: floor1TileTex, roughness: 0.35 }),
          bathTile: new THREE.MeshStandardMaterial({ map: bathTileTex, roughness: 0.3 }),
          oakFloor: new THREE.MeshStandardMaterial({ map: oakFloorTex, roughness: 0.45 }),
          teakWood: new THREE.MeshStandardMaterial({ map: teakTex, roughness: 0.55 }),
          darkWood: new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.5 }),
          charcoalMetal: new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.4, metalness: 0.6 }),
          roofMetal: new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.48, metalness: 0.5 }),
          chrome: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.9 }),
          stainless: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.75 }),
          whiteCeramic: new THREE.MeshStandardMaterial({ color: 0xfcfcfc, roughness: 0.2 }),
          marbleTop: new THREE.MeshStandardMaterial({ color: 0xf7f7f5, roughness: 0.2 }),
          cabinetWhite: new THREE.MeshStandardMaterial({ color: 0xf5f5f2, roughness: 0.45 }),
          glass: new THREE.MeshPhysicalMaterial({ color: 0xd9eef8, transparent: true, opacity: 0.32, roughness: 0.06, depthWrite: false }),
          mirror: new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.04, metalness: 0.95 }),
          sofaFabric: new THREE.MeshStandardMaterial({ color: 0xb8b4aa, roughness: 0.9 }),
          cushionWarm: new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.88 }),
          cushionTeal: new THREE.MeshStandardMaterial({ color: 0x4f7f82, roughness: 0.88 }),
          rug: new THREE.MeshStandardMaterial({ color: 0xdfd7cb, roughness: 0.95 }),
          bedSheet: new THREE.MeshStandardMaterial({ color: 0xfafaf8, roughness: 0.85 }),
          bedBlanket: new THREE.MeshStandardMaterial({ color: 0x6b8e9b, roughness: 0.88 }),
          leafGreen: new THREE.MeshStandardMaterial({ color: 0x3b7a42, roughness: 0.65 }),
          paving: new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.88 }),
          grass: new THREE.MeshStandardMaterial({ color: 0x7ba15b, roughness: 0.95 }),
          rosterConcrete: new THREE.MeshStandardMaterial({ color: 0xdcd9d0, roughness: 0.85 }),

          // MEP Plumbing Materials
          pipeBersih: new THREE.MeshStandardMaterial({ color: 0x00b4d8, roughness: 0.25, metalness: 0.15, emissive: 0x004e64, emissiveIntensity: 0.25 }),
          pipePanas: new THREE.MeshStandardMaterial({ color: 0xff6b35, roughness: 0.25, metalness: 0.15, emissive: 0x7c2d12, emissiveIntensity: 0.3 }),
          pipeKotor: new THREE.MeshStandardMaterial({ color: 0x2ec4b6, roughness: 0.3, metalness: 0.1, emissive: 0x115e59, emissiveIntensity: 0.2 }),
          pipeLimbah: new THREE.MeshStandardMaterial({ color: 0xa45a2a, roughness: 0.35, metalness: 0.1, emissive: 0x451a03, emissiveIntensity: 0.2 }),
          pipeHujan: new THREE.MeshStandardMaterial({ color: 0x3a86ff, roughness: 0.25, metalness: 0.15, emissive: 0x1e3a8a, emissiveIntensity: 0.25 }),

          // MEP Electrical Materials
          wirePenerangan: new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.3, emissive: 0xb45309, emissiveIntensity: 0.35 }),
          wireStopKontak: new THREE.MeshStandardMaterial({ color: 0xef476f, roughness: 0.3, emissive: 0x881337, emissiveIntensity: 0.35 }),
          wireKhusus: new THREE.MeshStandardMaterial({ color: 0xb5179e, roughness: 0.3, emissive: 0x581c87, emissiveIntensity: 0.4 }),
          wireGround: new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.3, emissive: 0x14532d, emissiveIntensity: 0.35 })
        };

        // Materials that become semi-transparent in X-Ray MEP Mode
        [
          MAT.wallExt, MAT.wallInt, MAT.wallStone, MAT.concrete, MAT.slabEdge,
          MAT.floor1Tile, MAT.bathTile, MAT.oakFloor, MAT.paving, MAT.grass,
          MAT.roofMetal, MAT.rosterConcrete
        ].forEach((m) => xrayMaterials.push(m));
      }

      // =========================================================================
      // 3. HELPER BUILDERS
      // =========================================================================
      function addBox(parent, w, h, d, mat, x, y, z, shadow = true, tag = null) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(x, y, z);
        if (shadow) { mesh.castShadow = true; mesh.receiveShadow = true; }
        parent.add(mesh);
        if (tag === 'cutawayHide') cutawayHideMeshes.push(mesh);
        return mesh;
      }

      function createEmissiveGlow(parent, geometry, colorHex, x, y, z, baseEmissive = 0.25, nightEmissive = 2.2) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0xfff8eb, emissive: new THREE.Color(colorHex), emissiveIntensity: baseEmissive, roughness: 0.3
        });
        const mesh = new THREE.Mesh(geometry, mat);
        mesh.position.set(x, y, z);
        parent.add(mesh);
        emissiveFixtures.push({ mat, dayIntensity: baseEmissive, nightIntensity: nightEmissive });
        return mesh;
      }

      function addNightPointLight(parent, color, x, y, z, nightIntensity, distance = 5.5) {
        const light = new THREE.PointLight(color, 0.0, distance, 1.8);
        light.position.set(x, y, z);
        parent.add(light);
        nightLights.push({ light, nightIntensity });
        return light;
      }

      // Helper to build a smooth 3D pipe/conduit path + animated flow particles
      function addPipeRun(parent, pointsArr, radius, mat, particleColor, category, groupKey, speed = 0.28, numParticles = 3) {
        const vecs = pointsArr.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
        const curve = new THREE.CurvePath();
        for (let i = 0; i < vecs.length - 1; i++) {
          curve.add(new THREE.LineCurve3(vecs[i], vecs[i + 1]));
        }
        const totalLen = curve.getLength();
        const segs = Math.max(12, Math.round(totalLen * 10));
        const tubeGeo = new THREE.TubeGeometry(curve, segs, radius, 8, false);
        const tube = new THREE.Mesh(tubeGeo, mat);
        parent.add(tube);

        // Add joints/elbows at corners
        for (let i = 1; i < vecs.length - 1; i++) {
          const joint = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.25, 8, 8), mat);
          joint.position.copy(vecs[i]);
          parent.add(joint);
        }

        // Animated Flow Particles
        const pMat = new THREE.MeshBasicMaterial({ color: particleColor });
        const pGeo = new THREE.SphereGeometry(radius * 1.55, 8, 8);
        for (let i = 0; i < numParticles; i++) {
          const pMesh = new THREE.Mesh(pGeo, pMat);
          parent.add(pMesh);
          flowParticles.push({
            mesh: pMesh,
            curve,
            speed: speed / Math.max(1.2, totalLen * 0.45),
            offset: i / numParticles,
            category,
            groupKey
          });
        }
      }

      // =========================================================================
      // 4. ENVIRONMENT, GARDEN, STARS & 3D DIMENSION LINES
      // =========================================================================
      function buildEnvironment() {
        exteriorBaseGroup = new THREE.Group();
        scene.add(exteriorBaseGroup);

        // Ground plane (y = 0)
        const grass = new THREE.Mesh(new THREE.PlaneGeometry(32, 32), MAT.grass);
        grass.rotation.x = -Math.PI / 2;
        grass.position.y = -0.02;
        grass.receiveShadow = true;
        exteriorBaseGroup.add(grass);

        // Front Paving Apron (z = +2.0 to +4.5)
        addBox(exteriorBaseGroup, 8.6, 0.04, 2.5, MAT.paving, 0, -0.01, 3.25, false);

        // Front Terrace Step
        addBox(exteriorBaseGroup, 3.1, 0.14, 0.85, MAT.concrete, -0.65, 0.07, 2.425, true);
        addBox(exteriorBaseGroup, 2.96, 0.02, 0.78, MAT.teakWood, -0.65, 0.145, 2.425, true);

        // Night Starfield
        const starCount = 400;
        const starPos = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount; i++) {
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.random() * Math.PI * 0.44;
          const rad = 36 + Math.random() * 12;
          starPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
          starPos[i * 3 + 1] = rad * Math.cos(phi) + 4;
          starPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
        starsPoints = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, transparent: true, opacity: 0.85 }));
        starsPoints.visible = false;
        scene.add(starsPoints);
      }

      function buildDimensionLines() {
        dimensionGroup = new THREE.Group();
        scene.add(dimensionGroup);
        const tickMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

        function addDimBar(x1, z1, x2, z2) {
          const y = 0.05;
          const len = Math.hypot(x2 - x1, z2 - z1);
          const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.025, 0.045), tickMat);
          bar.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
          bar.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
          dimensionGroup.add(bar);
        }

        addDimBar(-3.0, 3.65, 3.0, 3.65);
        addDimBar(-3.0, -2.55, 3.0, -2.55);
        addDimBar(3.65, -2.0, 3.65, 2.0);

        registerLabel('Lebar Depan: 6.0 m', new THREE.Vector3(0, 0.22, 3.90), 'dim', 'always');
        registerLabel('Lebar Belakang: 6.0 m', new THREE.Vector3(0, 0.22, -2.80), 'dim', 'always');
        registerLabel('Samping: 4.0 m', new THREE.Vector3(3.98, 0.22, 0), 'dim', 'always');
      }

      // =========================================================================
      // 5. LANTAI 1 (6.0m x 4.0m)
      // =========================================================================
      function buildFloor1() {
        floor1Group = new THREE.Group();
        scene.add(floor1Group);
        const Y0 = HOUSE.f1Y, H = HOUSE.f1H, T = HOUSE.wallT;

        // Foundation & Floor
        addBox(floor1Group, 6.0, 0.15, 4.0, MAT.concrete, 0, 0.075, 0, true);
        addBox(floor1Group, 5.88, 0.012, 3.88, MAT.floor1Tile, 0, Y0 + 0.006, 0, false);
        addBox(floor1Group, 2.13, 0.010, 1.83, MAT.bathTile, 1.865, Y0 + 0.014, -1.015, false);

        // Left & Back Walls
        addBox(floor1Group, T, H, 4.0, MAT.wallExt, -2.93, Y0 + H / 2, 0, true);
        addBox(floor1Group, 5.72, H, T, MAT.wallExt, 0, Y0 + H / 2, -1.93, true);

        // Right Wall (Cutaway)
        addBox(floor1Group, T, H, 4.0, MAT.wallExt, 2.93, Y0 + H / 2, 0, true, 'cutawayHide');

        // Front Wall (Cutaway)
        const f1Front = new THREE.Group();
        // PINTU DEPAN di POJOK KIRI (x -2.90..-2.00) — koreksi Semut: kiri, bukan kanan
        addBox(f1Front, 0.10, H, T, MAT.wallExt, -2.95, Y0 + H / 2, 1.93, true);
        addBox(f1Front, 0.90, H - 2.20, T, MAT.wallExt, -2.45, Y0 + 2.60, 1.93, true);
        // Pintu depan HIDUP: engsel di kusen timur lubang, daun ke barat, membuka ke dalam
        const frontDoorPivot = new THREE.Group();
        frontDoorPivot.position.set(-2.00, Y0 + 0.015, 1.93);
        f1Front.add(frontDoorPivot);
        addBox(frontDoorPivot, 0.88, 2.18, 0.055, MAT.teakWood, -0.44, 1.10, 0, true);
        addBox(frontDoorPivot, 0.10, 0.03, 0.03, MAT.charcoalMetal, -0.80, 1.05, -0.05, false); // gagang
        doorItems.push({ kind: 'swing', pivot: frontDoorPivot, center: [-2.45, 1.93], openAngle: 1.85, cur: 0, open: false }); // membuka ke LUAR: audit tabrakan — ayunan ke dalam pasti menabrak anak tangga bawah (tangga mulai z 1,42, daun 0,88)
        // Aksen batu pindah ke segmen solid bekas roster barat (x -1.47)
        addBox(f1Front, 0.96, H - 0.04, 0.04, MAT.wallStone, -1.47, Y0 + H / 2, 2.01, true);
        addBox(f1Front, 0.08, H, T, MAT.wallExt, -1.96, Y0 + H / 2, 1.93, true); // pengisi kusen timur pintu (audit bolong: dulu slot 0,08 terbuka penuh)
        // Segmen solid di bekas lubang pintu/roster lama (x -1.92..-1.02)
        addBox(f1Front, 0.90, H, T, MAT.wallExt, -1.47, Y0 + H / 2, 1.93, true);
        // Dining Window
        addBox(f1Front, 0.26, H, T, MAT.wallExt, -0.89, Y0 + H / 2, 1.93, true);
        addBox(f1Front, 1.44, 0.65, T, MAT.wallExt, -0.04, Y0 + 0.325, 1.93, true);
        addBox(f1Front, 1.44, H - 2.22, T, MAT.wallExt, -0.04, Y0 + 2.61, 1.93, true);
        addBox(f1Front, 1.48, 1.58, 0.02, MAT.glass, -0.04, Y0 + 1.46, 1.93, false); // diperbesar: tepi kaca masuk ke kusen, tidak ada celah keliling
        // Roster Beton Ruang Cuci (kembali ke posisi asal di timur)
        addBox(f1Front, 0.28, H, T, MAT.wallExt, 0.82, Y0 + H / 2, 1.93, true);
        addBox(f1Front, 1.80, 0.85, T, MAT.wallExt, 1.86, Y0 + 0.425, 1.93, true);
        addBox(f1Front, 1.80, H - 2.45, T, MAT.wallExt, 1.86, Y0 + 2.725, 1.93, true);
        addBox(f1Front, 0.18, H, T, MAT.wallExt, 2.85, Y0 + H / 2, 1.93, true);
        addBox(f1Front, 1.80, 0.13, T, MAT.wallExt, 1.86, Y0 + 2.39, 1.93, true); // penutup slot di atas roster (audit bocor: celah tertutup)
        for (let r = 0; r < 6; r++) {
          for (let c = 0; c < 7; c++) {
            addBox(f1Front, 0.22, 0.03, 0.12, MAT.rosterConcrete, 1.08 + c * 0.26, Y0 + 0.96 + r * 0.25, 1.93, false);
            addBox(f1Front, 0.03, 0.22, 0.12, MAT.rosterConcrete, 1.08 + c * 0.26, Y0 + 0.96 + r * 0.25, 1.93, false);
          }
        }
        floor1Group.add(f1Front);
        cutawayHideMeshes.push(f1Front);

        // Service Partition Wall at x = +0.80 & Bathroom Partition at z = -0.10
        addBox(floor1Group, 0.11, H, 1.55, MAT.wallInt, 0.80, Y0 + H / 2, -1.125, true);
        addBox(floor1Group, 0.11, H, 1.48, MAT.wallInt, 0.80, Y0 + H / 2, 1.19, true);
        addBox(floor1Group, 1.32, H, 0.11, MAT.wallInt, 2.26, Y0 + H / 2, -0.10, true);
        // Pintu KM 1 HIDUP: engsel di x=1.60, membuka ke dalam KM
        const km1DoorPivot = new THREE.Group();
        km1DoorPivot.position.set(1.60, Y0 + 0.03, -0.10); // +0,03: daun tidak lagi menggesek ubin KM (audit tabrakan)
        floor1Group.add(km1DoorPivot);
        addBox(km1DoorPivot, 0.74, 2.06, 0.05, MAT.teakWood, -0.37, 1.03, 0, true);
        addBox(km1DoorPivot, 0.03, 0.03, 0.10, MAT.charcoalMetal, -0.68, 1.05, -0.05, false);
        doorItems.push({ kind: 'swing', pivot: km1DoorPivot, center: [1.23, -0.10], openAngle: -1.80, cur: 0, open: false });
        addBox(floor1Group, 0.74, H - 2.10, 0.11, MAT.wallInt, 1.23, Y0 + 2.55, -0.10, true); // ambang atas pintu KM 1 (audit bolong: dulu terbuka sampai plafon)

        // Staircase (Left x = -2.50)
        for (let i = 0; i < 14; i++) {
          addBox(floor1Group, 0.72, 0.045, 0.22, MAT.teakWood, -2.50, Y0 + (i + 1) * (3.15 / 14), 1.42 - (i + 0.5) * (2.84 / 14), true);
        }
        // Under-stair cabinet
        addBox(floor1Group, 0.68, 1.4, 1.4, MAT.cabinetWhite, -2.50, Y0 + 0.7, -0.55, true);

        // Dining Table + 4 Chairs
        addBox(floor1Group, 1.32, 0.048, 0.78, MAT.teakWood, -0.55, Y0 + 0.75, 0.98, true);
        [[-1.10, 0.70], [0.00, 0.70], [-1.10, 1.26], [0.00, 1.26]].forEach(([lx, lz]) => {
          addBox(floor1Group, 0.06, 0.726, 0.06, MAT.darkWood, lx, Y0 + 0.363, lz, false); // kaki meja (audit: daun meja dulu melayang tanpa kaki)
        });
        [[-0.86, 0.48], [-0.24, 0.48], [-0.86, 1.48], [-0.24, 1.48]].forEach(([cx, cz]) => {
          addBox(floor1Group, 0.40, 0.46, 0.40, MAT.sofaFabric, cx, Y0 + 0.23, cz, true);
        });
        createEmissiveGlow(floor1Group, new THREE.SphereGeometry(0.06, 10, 10), 0xffcb80, -0.55, Y0 + 2.15, 0.98, 0.35);
        addNightPointLight(floor1Group, 0xffc87a, -0.55, Y0 + 2.15, 0.98, 1.3, 6.0);

        // Kitchen L-Set, Stove, Sink, Fridge
        addBox(floor1Group, 2.06, 0.82, 0.56, MAT.teakWood, -0.95, Y0 + 0.41, -1.58, true);
        addBox(floor1Group, 2.08, 0.045, 0.60, MAT.marbleTop, -0.95, Y0 + 0.84, -1.57, true);
        addBox(floor1Group, 0.56, 0.82, 0.88, MAT.teakWood, -1.70, Y0 + 0.41, -0.86, true);
        addBox(floor1Group, 0.68, 0.03, 0.42, MAT.charcoalMetal, -0.84, Y0 + 0.88, -1.57, true);
        addBox(floor1Group, 0.42, 0.02, 0.54, MAT.stainless, -1.69, Y0 + 0.83, -0.86, false);
        addBox(floor1Group, 0.62, 1.74, 0.60, MAT.stainless, 0.42, Y0 + 0.87, -1.54, true);
        addNightPointLight(floor1Group, 0xffe0b2, -0.65, Y0 + 2.45, -1.05, 1.0, 5.0);

        // Laundry: Washing Machine + Folding Table
        addBox(floor1Group, 0.58, 0.85, 0.60, MAT.whiteCeramic, 2.54, Y0 + 0.435, 0.92, true);
        addBox(floor1Group, 0.56, 0.82, 0.68, MAT.teakWood, 2.54, Y0 + 0.41, 0.26, true);

        // KM 1: Toilet, Sink + LED Mirror, Glass Shower
        addBox(floor1Group, 0.38, 0.42, 0.44, MAT.whiteCeramic, 1.42, Y0 + 0.22, -1.58, true);
        addBox(floor1Group, 0.34, 0.24, 0.48, MAT.teakWood, 1.02, Y0 + 0.72, -1.00, true); // digeser ke utara: sudutnya dulu masuk lintasan ayun pintu KM 1
        addBox(floor1Group, 0.02, 2.0, 1.05, MAT.glass, 2.02, Y0 + 1.02, -1.32, false);
        const led1 = new THREE.TorusGeometry(0.24, 0.015, 8, 24); led1.rotateY(Math.PI / 2);
        createEmissiveGlow(floor1Group, led1, 0xe0f2fe, 0.87, Y0 + 1.40, -0.92, 0.4, 2.4);
        addNightPointLight(floor1Group, 0xfff2d6, 1.85, Y0 + 2.65, -1.05, 0.9, 4.0);

        // Labels Lt.1
        registerLabel('Ruang Makan', new THREE.Vector3(-0.65, Y0 + 1.35, 1.05), 'room', 'floor1', '#f59e0b');
        registerLabel('Dapur', new THREE.Vector3(-0.65, Y0 + 1.55, -1.05), 'room', 'floor1', '#ea580c');
        registerLabel('Ruang Cuci', new THREE.Vector3(1.85, Y0 + 1.45, 0.95), 'room', 'floor1', '#0d9488');
        registerLabel('KM 1', new THREE.Vector3(1.85, Y0 + 1.55, -1.05), 'room', 'floor1', '#0284c7');
      }

      // =========================================================================
      // 6. LANTAI 2 (6.0m x 4.0m + Balkon + KM Dalam)
      // =========================================================================
      function buildFloor2() {
        floor2Group = new THREE.Group();
        scene.add(floor2Group);
        const Y0 = HOUSE.f2Y, H = HOUSE.f2H, T = HOUSE.wallT;

        // Slab with Stair Void
        addBox(floor2Group, 5.10, HOUSE.slabT, 4.0, MAT.slabEdge, 0.45, 3.225, 0, true);
        addBox(floor2Group, 0.90, HOUSE.slabT, 0.55, MAT.slabEdge, -2.55, 3.225, -1.725, true);
        addBox(floor2Group, 0.90, HOUSE.slabT, 0.55, MAT.slabEdge, -2.55, 3.225, 1.725, true);
        addBox(floor2Group, 4.98, 0.015, 3.88, MAT.oakFloor, 0.41, Y0 + 0.008, 0, false);

        // === LIS FASCIA PERBATASAN LT.1 - LT.2: pita aksen keliling tepi slab, menutup sambungan dinding Lt.1 -> slab -> dinding Lt.2 ===
        (function buildSlabFascia() {
          const fm = MAT.darkWood, fy = 3.24, fh = 0.22;
          addBox(floor2Group, 0.06, fh, 4.04, fm, 3.02, fy, 0, true);        // timur
          addBox(floor2Group, 6.10, fh, 0.06, fm, 0, fy, -2.02, true);       // belakang
          addBox(floor2Group, 0.06, fh, 4.04, fm, -3.02, fy, 0, true);       // barat
          addBox(floor2Group, 2.80, fh, 0.06, fm, 1.66, fy, 2.02, true);     // depan (timur balkon)
          addBox(floor2Group, 3.38, fh, 0.06, fm, -1.35, fy, 2.88, true);    // depan balkon
          addBox(floor2Group, 0.06, fh, 0.92, fm, -3.02, fy, 2.43, true);    // sisi barat balkon
          addBox(floor2Group, 0.06, fh, 0.92, fm, 0.32, fy, 2.43, true);     // sisi timur balkon
          // Lis tepi void tangga (bukaan tangga jadi terlihat rapi, bukan potongan slab mentah)
          addBox(floor2Group, 0.05, 0.17, 2.90, fm, -2.10, 3.225, 0, false);
          addBox(floor2Group, 0.90, 0.17, 0.05, fm, -2.55, 3.225, -1.45, false);
          addBox(floor2Group, 0.90, 0.17, 0.05, fm, -2.55, 3.225, 1.45, false);
        })();

        // Exterior Walls Lt.2
        addBox(floor2Group, T, H, 4.0, MAT.wallExt, -2.93, Y0 + H / 2, 0, true);
        addBox(floor2Group, 5.72, H, T, MAT.wallExt, 0, Y0 + H / 2, -1.93, true);
        addBox(floor2Group, T, H, 4.0, MAT.wallExt, 2.93, Y0 + H / 2, 0, true, 'cutawayHide');

        // Front Wall Lt.2 (Cutaway)
        const f2Front = new THREE.Group();
        addBox(f2Front, 0.50, H, T, MAT.wallExt, -2.61, Y0 + H / 2, 1.93, true);
        for (let i = 0; i < 4; i++) addBox(f2Front, 0.045, 2.8, 0.07, MAT.teakWood, -2.82 + i * 0.12, Y0 + H / 2, 2.02, true);
        addBox(f2Front, 1.07, 2.22, 0.02, MAT.glass, -1.805, Y0 + 1.13, 1.93, false); // panel kaca tetap (barat)
        const balconyLeaf = addBox(f2Front, 1.07, 2.22, 0.03, MAT.glass, -0.735, Y0 + 1.13, 1.96, false); // panel GESER (timur)
        addBox(f2Front, 0.04, 2.22, 0.045, MAT.charcoalMetal, -0.22, Y0 + 1.13, 1.96, false); // rel tepi panel geser
        doorItems.push({ kind: 'slide', mesh: balconyLeaf, center: [-1.27, 1.93], closedX: -0.735, openX: -1.70, cur: -0.735, open: false });
        addBox(f2Front, 2.18, H - 2.28, T, MAT.wallExt, -1.27, Y0 + 2.59, 1.93, true);
        addBox(f2Front, 0.60, H, T, MAT.wallExt, 0.12, Y0 + H / 2, 1.93, true);
        addBox(f2Front, 2.04, 0.72, T, MAT.wallExt, 1.44, Y0 + 0.36, 1.93, true);
        addBox(f2Front, 2.00, 1.50, 0.02, MAT.glass, 1.44, Y0 + 1.50, 1.93, false);
        addBox(f2Front, 2.04, H - 2.28, T, MAT.wallExt, 1.44, Y0 + 2.59, 1.93, true);
        addBox(f2Front, 0.48, H, T, MAT.wallExt, 2.70, Y0 + H / 2, 1.93, true);
        for (let i = 0; i < 5; i++) addBox(f2Front, 0.04, 2.1, 0.08, MAT.teakWood, 2.05 + i * 0.15, Y0 + 1.50, 2.05, true);
        floor2Group.add(f2Front);
        cutawayHideMeshes.push(f2Front);

        // Partition Wall X = 0.0
        addBox(floor2Group, 0.11, H, 0.58, MAT.wallInt, 0.0, Y0 + H / 2, -1.64, true);
        addBox(floor2Group, 0.11, H, 2.58, MAT.wallInt, 0.0, Y0 + H / 2, 0.64, true);

        // Balcony Front
        addBox(floor2Group, 3.26, HOUSE.slabT, 0.85, MAT.slabEdge, -1.35, 3.225, 2.425, true);
        addBox(floor2Group, 3.20, 0.90, 0.02, MAT.glass, -1.35, Y0 + 0.46, 2.82, false);
        addBox(floor2Group, 3.26, 0.045, 0.05, MAT.charcoalMetal, -1.35, Y0 + 0.94, 2.82, true);

        // === BALKON NONGKRONG: railing samping, decking kayu, kursi santai + meja kopi, tanaman, lampu gantung ===
        (function buildBalconyHangout() {
          // Railing kaca samping barat & timur + pegangan atasnya
          addBox(floor2Group, 0.02, 0.90, 0.80, MAT.glass, -2.96, Y0 + 0.46, 2.42, false);
          addBox(floor2Group, 0.02, 0.90, 0.80, MAT.glass, 0.26, Y0 + 0.46, 2.42, false);
          addBox(floor2Group, 0.05, 0.045, 0.85, MAT.charcoalMetal, -2.96, Y0 + 0.94, 2.42, true);
          addBox(floor2Group, 0.05, 0.045, 0.85, MAT.charcoalMetal, 0.26, Y0 + 0.94, 2.42, true);
          // Decking kayu: 5 papan memanjang di atas slab balkon
          for (let i = 0; i < 5; i++) addBox(floor2Group, 3.14, 0.022, 0.13, MAT.teakWood, -1.35, Y0 + 0.012, 2.10 + i * 0.165, false);
          // Kursi santai (dudukan + senderan miring + kaki) menghadap depan
          function loungeChair(cx) {
            addBox(floor2Group, 0.52, 0.07, 0.50, MAT.teakWood, cx, Y0 + 0.30, 2.54, true); // digeser +0,24 ke selatan (audit tabrakan)
            addBox(floor2Group, 0.52, 0.09, 0.44, MAT.cushionTeal, cx, Y0 + 0.36, 2.55, false);
            // Senderan PRESISI: pangkalnya menempel di tepi belakang dudukan (z 2.07, setinggi dudukan),
            // miring ke BELAKANG 0.38 rad (dulu miring ke depan & pangkalnya melayang lepas dari dudukan)
            const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.58, 0.06), MAT.teakWood);
            back.position.set(cx, Y0 + 0.61, 2.20); back.rotation.x = -0.38; // puncak senderan kini z 2,06: bebas 0,06 dari muka tembok (dulu masuk ke dalam tembok) back.castShadow = true; floor2Group.add(back);
            const backPad = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.05), MAT.cushionTeal);
            backPad.position.set(cx, Y0 + 0.63, 2.25); backPad.rotation.x = -0.38; floor2Group.add(backPad);
            // Kaki menapak pas di atas decking (permukaan decking Y0+0.023) sampai ke bawah dudukan
            addBox(floor2Group, 0.06, 0.27, 0.06, MAT.darkWood, cx - 0.21, Y0 + 0.155, 2.72, false);
            addBox(floor2Group, 0.06, 0.27, 0.06, MAT.darkWood, cx + 0.21, Y0 + 0.155, 2.72, false);
            addBox(floor2Group, 0.06, 0.27, 0.06, MAT.darkWood, cx - 0.21, Y0 + 0.155, 2.38, false);
            addBox(floor2Group, 0.06, 0.27, 0.06, MAT.darkWood, cx + 0.21, Y0 + 0.155, 2.38, false);
          }
          loungeChair(-2.30); loungeChair(-0.30);
          // Meja kopi bundar di antara kursi + 2 cangkir
          const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.035, 20), MAT.teakWood);
          tableTop.position.set(-1.30, Y0 + 0.44, 2.60); tableTop.castShadow = true; floor2Group.add(tableTop);
          addBox(floor2Group, 0.05, 0.42, 0.05, MAT.darkWood, -1.30, Y0 + 0.21, 2.60, false);
          const mugMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
          [[-1.42, 2.54], [-1.19, 2.66]].forEach(([mx, mz]) => {
            const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.07, 12), mugMat);
            mug.position.set(mx, Y0 + 0.495, mz); floor2Group.add(mug);
          });
          // Tanaman pot di sudut-sudut balkon
          const potMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 });
          const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.9 });
          function plant(px, pz, s) {
            const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * s, 0.10 * s, 0.24 * s, 12), potMat);
            pot.position.set(px, Y0 + 0.02 + 0.12 * s, pz); pot.castShadow = true; floor2Group.add(pot);
            const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.17 * s, 10, 8), leafMat);
            c1.position.set(px, Y0 + 0.02 + 0.36 * s, pz); floor2Group.add(c1);
            const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.12 * s, 10, 8), leafMat);
            c2.position.set(px + 0.10 * s, Y0 + 0.02 + 0.28 * s, pz + 0.05 * s); floor2Group.add(c2);
          }
          plant(-2.80, 2.62, 1.0); plant(0.12, 2.60, 1.0); plant(-2.80, 2.16, 0.75); // posisi audit: bebas dari kursi & tembok
          // Lampu gantung tali (string lights) di sepanjang depan balkon + cahaya malam hangat.
          // FIX NGAMBANG: palang kini DITOPANG 2 tiang dari lantai balkon di kedua ujungnya,
          // dan tiap bohlam punya tangkai gantung pendek dari palang (tidak lagi melayang).
          addBox(floor2Group, 0.05, 2.02, 0.05, MAT.charcoalMetal, -2.88, Y0 + 1.01, 2.80, true); // tiang barat
          addBox(floor2Group, 0.05, 2.02, 0.05, MAT.charcoalMetal, 0.18, Y0 + 1.01, 2.80, true);  // tiang timur
          addBox(floor2Group, 3.10, 0.016, 0.016, MAT.charcoalMetal, -1.35, Y0 + 2.02, 2.80, false);
          const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
          for (let i = 0; i < 9; i++) {
            const bx = -2.85 + i * 0.375;
            const sag = Math.sin((i / 8) * Math.PI) * 0.10;
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.08 + sag, 6), MAT.charcoalMetal);
            stem.position.set(bx, Y0 + 1.98 - sag / 2, 2.80); floor2Group.add(stem);
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), bulbMat);
            bulb.position.set(bx, Y0 + 1.92 - sag, 2.80); floor2Group.add(bulb);
          }
          addNightPointLight(floor2Group, 0xffb46b, -1.35, Y0 + 1.80, 2.45, 1.1, 5.5);
        })();

        // Ruang Santai Keluarga (Sofa L, Coffee Table, TV + WPC)
        addBox(floor2Group, 0.68, 0.34, 1.65, MAT.sofaFabric, -1.62, Y0 + 0.21, 0.32, true);
        addBox(floor2Group, 0.65, 0.34, 0.62, MAT.sofaFabric, -0.96, Y0 + 0.21, 0.84, true);
        addBox(floor2Group, 0.04, 0.72, 1.24, MAT.charcoalMetal, -0.075, Y0 + 1.28, 0.35, true); // rapat ke dinding partisi
        addNightPointLight(floor2Group, 0xffca80, -1.05, Y0 + 2.40, 0.25, 1.2, 6.0);

        // Kamar Tidur Utama (Queen Bed, Wardrobe, Nakas, TV)
        addBox(floor2Group, 1.24, 2.55, 0.52, MAT.teakWood, 0.78, Y0 + 1.28, -1.60, true);
        addBox(floor2Group, 1.98, 0.36, 1.60, MAT.bedSheet, 1.85, Y0 + 0.22, 0.68, true);
        addBox(floor2Group, 1.16, 0.38, 1.62, MAT.bedBlanket, 1.47, Y0 + 0.23, 0.68, true);
        addBox(floor2Group, 0.04, 0.68, 1.18, MAT.charcoalMetal, 0.08, Y0 + 1.32, 0.68, true);
        addNightPointLight(floor2Group, 0xffc175, 1.50, Y0 + 2.25, 0.65, 1.1, 5.5);

        // KM Dalam (KM 2: 1.5m x 1.5m at X=+1.5..+3.0, Z=-2.0..-0.5)
        addBox(floor2Group, 1.36, 0.016, 1.36, MAT.bathTile, 2.18, Y0 + 0.016, -1.18, false);
        addBox(floor2Group, 1.44, H, 0.11, MAT.wallInt, 2.18, Y0 + H / 2, -0.50, true);
        addBox(floor2Group, 0.11, H, 0.60, MAT.wallInt, 1.50, Y0 + H / 2, -1.60, true);
        // Pintu KM 2 HIDUP: engsel di ujung dinding z=-0.50, membuka ke LUAR ke ruang keluarga (audit tabrakan: ayunan ke dalam menabrak wastafel KM 2)
        const km2DoorPivot = new THREE.Group();
        km2DoorPivot.position.set(1.50, Y0 + 0.03, -0.52);
        floor2Group.add(km2DoorPivot);
        addBox(km2DoorPivot, 0.05, 2.06, 0.78, MAT.teakWood, 0, 1.03, -0.39, true);
        addBox(km2DoorPivot, 0.10, 0.03, 0.03, MAT.charcoalMetal, -0.05, 1.05, -0.70, false);
        doorItems.push({ kind: 'swing', pivot: km2DoorPivot, center: [1.50, -0.91], openAngle: 1.80, cur: 0, open: false });
        addBox(floor2Group, 0.11, H - 2.10, 0.80, MAT.wallInt, 1.50, Y0 + 2.50, -0.91, true); // ambang atas pintu KM 2 (audit bolong: dulu terbuka sampai plafon)
        addBox(floor2Group, 0.36, 0.40, 0.42, MAT.whiteCeramic, 1.85, Y0 + 0.22, -1.62, true);
        addBox(floor2Group, 0.02, 2.0, 0.72, MAT.glass, 2.18, Y0 + 1.03, -1.50, false);
        addBox(floor2Group, 0.56, 0.24, 0.34, MAT.teakWood, 2.32, Y0 + 0.72, -0.73, true);
        const led2 = new THREE.TorusGeometry(0.24, 0.014, 8, 24);
        createEmissiveGlow(floor2Group, led2, 0xe0f2fe, 2.32, Y0 + 1.40, -0.57, 0.4, 2.4);
        addNightPointLight(floor2Group, 0xfff2d6, 2.20, Y0 + 2.55, -1.18, 0.9, 4.0);

        // === MEJA KOMPUTER DI KAMAR (sudut kerja, menempel dinding partisi) ===
        addBox(floor2Group, 0.55, 0.05, 1.10, MAT.teakWood, 0.42, Y0 + 0.74, -0.05, true);   // daun meja
        addBox(floor2Group, 0.50, 0.72, 0.05, MAT.darkWood, 0.42, Y0 + 0.37, -0.55, true);
        addBox(floor2Group, 0.50, 0.72, 0.05, MAT.darkWood, 0.42, Y0 + 0.37, 0.45, true);
        const monitor = addBox(floor2Group, 0.04, 0.34, 0.52, MAT.charcoalMetal, 0.22, Y0 + 0.935, -0.05, false); // diturunkan menapak di daun meja (audit: dulu melayang)
        const screenMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, emissive: 0x3b82f6, emissiveIntensity: 0.9, roughness: 0.3 });
        addBox(floor2Group, 0.015, 0.30, 0.48, screenMat, 0.245, Y0 + 0.935, -0.05, false);   // layar menyala
        addBox(floor2Group, 0.16, 0.02, 0.42, MAT.charcoalMetal, 0.48, Y0 + 0.78, -0.05, false); // keyboard
        addBox(floor2Group, 0.42, 0.30, 0.42, MAT.cushionTeal, 0.78, Y0 + 0.29, -0.05, true);     // kursi (dudukan+senderan diisi figur)
        addBox(floor2Group, 0.05, 0.48, 0.42, MAT.cushionTeal, 0.97, Y0 + 0.48, -0.05, true);

        // === PLAFON LT.2 (PENUTUP LUBANG ATAS) — dulu tidak ada plafon: dari luar atap terlihat berlubang & dari dalam langsung tembus atap ===
        // Plafon rata di Y0+H-0.06 menutup seluruh Lt.2, KECUALI lubang manhole 0.70x0.70 di atas KM2 (pusat 2.18,-1.18) untuk tangga ke dak toren.
        (function buildCeiling() {
          const cy = Y0 + H - 0.06, ct = 0.12;
          // Lubang DIGESER BARAT (pusat 1.62): sejajar tangga monyet (x 1.60) & tidak tertutup toren lagi
          addBox(floor2Group, 4.27, ct, 4.0, MAT.wallInt, -0.865, cy, 0, false);            // barat s/d tepi lubang (x -3.0..1.27)
          addBox(floor2Group, 1.03, ct, 2.83, MAT.wallInt, 2.485, cy, 0.585, false);          // timur, selatan lubang
          addBox(floor2Group, 1.03, ct, 0.47, MAT.wallInt, 2.485, cy, -1.765, false);         // timur, utara lubang
          // Rangka manhole: lis kayu di tepi lubang
          addBox(floor2Group, 0.78, 0.05, 0.06, MAT.teakWood, 1.62, cy - 0.02, -1.56, false);
          addBox(floor2Group, 0.78, 0.05, 0.06, MAT.teakWood, 1.62, cy - 0.02, -0.80, false);
        })();

        // === TANGGA MONYET DI KM2 -> MANHOLE -> DAK TOREN (akses bersihkan toren) ===
        (function buildRoofLadder() {
          const railMat = MAT.charcoalMetal;
          addBox(floor2Group, 0.05, 2.86, 0.05, railMat, 1.60, Y0 + 1.45, -1.46, false);
          addBox(floor2Group, 0.05, 2.86, 0.05, railMat, 1.60, Y0 + 1.45, -0.90, false);
          for (let i = 0; i < 9; i++) addBox(floor2Group, 0.04, 0.04, 0.56, railMat, 1.60, Y0 + 0.32 + i * 0.30, -1.18, false);
        })();

        registerLabel('Ruang Santai', new THREE.Vector3(-1.05, Y0 + 1.55, 0.25), 'room', 'floor2', '#10b981');
        registerLabel('Tangga ke Dak Toren', new THREE.Vector3(1.60, Y0 + 2.20, -1.18), 'room', 'floor2', '#e11d48');
        registerLabel('Kamar Tidur', new THREE.Vector3(1.50, Y0 + 1.65, 0.75), 'room', 'floor2', '#8b5cf6');
        registerLabel('KM Dalam (KM 2)', new THREE.Vector3(2.25, Y0 + 1.55, -1.25), 'room', 'floor2', '#0284c7');
        registerLabel('Balkon Nongkrong', new THREE.Vector3(-1.35, Y0 + 1.15, 2.48), 'room', 'floor2', '#0ea5e9');
      }

      // =========================================================================
      // 7. ROOF (Monopitch + Dak Beton Belakang-Kanan untuk Toren)
      // =========================================================================
      function buildRoof() {
        roofGroup = new THREE.Group();
        scene.add(roofGroup);
        const baseY = HOUSE.roofBaseY;
        const slopeAngle = Math.atan2(0.85, 4.0);

        // === DAK BETON BELAKANG-KANAN UNTUK TOREN (x: +1.3..+3.0, z: -2.0..-0.4) ===
        // DISEMPURNAKAN: dak kini berlubang manhole 0.70x0.70 (pusat 2.18,-1.18, sejajar lubang plafon KM2)
        // supaya orang bisa naik dari tangga monyet KM2, membuka tutup manhole, lalu berdiri di dak membersihkan toren.
        // Lubang manhole dak DIGESER BARAT (x 1.30..1.97) — toren kini di timur, jalur orang bebas
        addBox(roofGroup, 1.70, 0.16, 0.47, MAT.concrete, 2.15, baseY + 0.08, -1.765, true);
        addBox(roofGroup, 1.70, 0.16, 0.43, MAT.concrete, 2.15, baseY + 0.08, -0.615, true);
        addBox(roofGroup, 1.03, 0.16, 0.70, MAT.concrete, 2.485, baseY + 0.08, -1.18, true);
        // Tutup manhole dak: posisi TERBUKA bersandar (engsel di tepi utara lubang)
        const hatchLid = addBox(roofGroup, 0.72, 0.045, 0.72, MAT.charcoalMetal, 1.62, baseY + 0.50, -1.70, true);
        hatchLid.rotation.x = -0.9;
        // Parapet dak (pengaman) tepi belakang & timur + railing tepi selatan dak
        addBox(roofGroup, 1.75, 0.50, 0.08, MAT.concrete, 2.15, baseY + 0.41, -1.99, true);
        addBox(roofGroup, 0.08, 0.50, 1.65, MAT.concrete, 2.99, baseY + 0.41, -1.20, true);
        for (let i = 0; i < 5; i++) addBox(roofGroup, 0.045, 0.85, 0.045, MAT.charcoalMetal, 1.38 + i * 0.40, baseY + 0.58, -0.38, false);
        addBox(roofGroup, 1.70, 0.05, 0.05, MAT.charcoalMetal, 2.15, baseY + 1.00, -0.38, false);
        registerLabel('Dak Toren + Manhole', new THREE.Vector3(1.62, baseY + 1.15, -1.18), 'room', 'floor2', '#0ea5e9');

        // === PENUTUP CELAH ATAP (dulu BERLUBANG: dinding Lt.2 rata 6.20m, atap miring melayang di atasnya) ===
        // Infill depan (persegi, mengikuti tinggi tepi depan atap) & belakang (tipis)
        addBox(roofGroup, 6.0, 0.91, T2(), MAT.wallExt, 0, baseY + 0.445, 1.93, true); // -0,01: sambungan bertumpuk, anti z-fighting
        addBox(roofGroup, 6.0, 0.14, T2(), MAT.wallExt, 0, baseY + 0.06, -1.93, true); // -0,01: idem
        function T2() { return 0.14; }
        // Gable segitiga/trapezium di sisi kiri & kanan mengikuti kemiringan atap
        (function gables() {
          const matSide = MAT.wallExt.clone(); matSide.side = THREE.DoubleSide;
          function make(sign) {
            const s = new THREE.Shape();
            if (sign > 0) { // sisi timur x=+2.93, sumbu bentuk = -Z dunia
              s.moveTo(-2, baseY); s.lineTo(2, baseY); s.lineTo(2, baseY + 0.14); s.lineTo(-2, baseY + 0.91); s.closePath();
              const m = new THREE.Mesh(new THREE.ShapeGeometry(s), matSide);
              m.rotation.y = Math.PI / 2; m.position.x = 2.93; m.castShadow = true; roofGroup.add(m);
            } else {        // sisi barat x=-2.93, sumbu bentuk = +Z dunia
              s.moveTo(-2, baseY); s.lineTo(2, baseY); s.lineTo(2, baseY + 0.91); s.lineTo(-2, baseY + 0.14); s.closePath();
              const m = new THREE.Mesh(new THREE.ShapeGeometry(s), matSide);
              m.rotation.y = -Math.PI / 2; m.position.x = -2.93; m.castShadow = true; roofGroup.add(m);
            }
          }
          make(1); make(-1);
        })();

        // === ATAP MIRING UTAMA — kini BERLUBANG RAPI di atas dak (bukan menembus toren) ===
        // Dek disusun 2 segmen per lapis: segmen barat penuh + segmen timur hanya di selatan lubang dak.
        const roofDeck = new THREE.Group();
        roofDeck.position.set(0, baseY + 0.56, 0.35);
        roofDeck.rotation.x = -slopeAngle;
        const openX = 1.30, openZ = -0.65; // tepi lubang dak pada koordinat lokal dek
        [[7.06, 0.05, 5.82, MAT.teakWood, -0.09], [7.16, 0.16, 5.92, MAT.charcoalMetal, 0.01], [7.18, 0.05, 5.96, MAT.roofMetal, 0.11]].forEach(([W, Hh, D, mat, yy]) => {
          const wA = openX + W / 2, cxA = (-W / 2 + openX) / 2;
          addBox(roofDeck, wA, Hh, D, mat, cxA, yy, 0, true);
          const wB = W / 2 - openX, cxB = (openX + W / 2) / 2;
          const dB = D / 2 - openZ, czB = (openZ + D / 2) / 2;
          addBox(roofDeck, wB, Hh, dB, mat, cxB, yy, czB, true);
        });
        // Flashing / lis penutup tepi lubang dak pada dek miring
        addBox(roofDeck, 0.07, 0.20, 2.31, MAT.charcoalMetal, openX, 0.02, (-2.96 + openZ) / 2 + 0.35 - 0.35, true);
        roofGroup.add(roofDeck);
      }

      // =========================================================================
      // 7B. PENGHUNI: sekarang di js/people.js + js/schedule.js (jadwal 24 jam)
      // =========================================================================
      // 8. DESAIN PENGAIRAN (PLUMBING) 3D + ANIMATED FLOW PARTICLES
      // =========================================================================
      function buildPlumbing() {
        plumbingGroup = new THREE.Group();
        plumbingGroup.visible = false;
        scene.add(plumbingGroup);

        ['bersih', 'panas', 'kotor', 'limbah', 'hujan'].forEach((k) => {
          plumbGroups[k] = new THREE.Group();
          plumbingGroup.add(plumbGroups[k]);
        });

        // --- 1. AIR BERSIH (Cyan #00b4d8) ---
        const gBersih = plumbGroups.bersih;
        // Meteran PDAM & Pompa Air di halaman depan kanan (x: +2.65, z: +2.55)
        addBox(gBersih, 0.32, 0.24, 0.22, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 }), 2.65, 0.14, 2.55, true);
        // Toren / Tangki Air 750L di atas dak belakang-kanan (x: +2.25, y: 6.36, z: -1.30)
        const toren = new THREE.Mesh(
          new THREE.CylinderGeometry(0.46, 0.48, 1.05, 22),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.25, metalness: 0.1 })
        );
        toren.position.set(2.45, 6.88, -1.30); // DIGESER TIMUR: tidak lagi menutup manhole
        toren.castShadow = true;
        gBersih.add(toren);
        // Booster Pump next to Toren
        addBox(gBersih, 0.24, 0.22, 0.28, MAT.charcoalMetal, 2.80, 6.48, -0.72, true); // booster: pindah ke selatan toren (posisi lama ketabrak toren)

        // Pipe: PDAM -> naik vertikal ke Toren
        addPipeRun(gBersih, [[2.65, 0.14, 2.55], [2.84, 0.14, 2.55], [2.84, 0.14, -1.80], [2.84, 7.25, -1.80], [2.45, 7.25, -1.30]], 0.032, MAT.pipeBersih, 0x7dd3fc, 'plumb', 'bersih', 0.35, 4);
        // Pipe: Toren -> Shaft Plumbing turun ke KM 2 & KM 1
        addPipeRun(gBersih, [[2.45, 6.42, -1.30], [2.76, 6.42, -1.78], [2.76, 3.85, -1.78], [2.76, 1.05, -1.78]], 0.034, MAT.pipeBersih, 0x7dd3fc, 'plumb', 'bersih', 0.32, 4);
        // Cabang KM 2 (Shower, Kloset, Wastafel, Water Heater)
        addPipeRun(gBersih, [[2.76, 4.35, -1.78], [1.85, 4.35, -1.78], [1.85, 3.70, -1.65]], 0.024, MAT.pipeBersih, 0x7dd3fc, 'plumb', 'bersih', 0.25, 2);
        addPipeRun(gBersih, [[2.76, 4.10, -1.78], [2.76, 4.10, -0.68], [2.32, 4.10, -0.68]], 0.024, MAT.pipeBersih, 0x7dd3fc, 'plumb', 'bersih', 0.25, 2);
        // Cabang suplai Water Heater (AUDIT BOCOR: dulu WH cuma punya pipa keluar, tidak ada air bersih masuk)
        addPipeRun(gBersih, [[2.76, 5.35, -1.78], [2.23, 5.35, -1.78]], 0.022, MAT.pipeBersih, 0x7dd3fc, 'plumb', 'bersih', 0.2, 1);
        // Cabang titik air KM 1: shower, kloset, wastafel (dulu downcomer lewat saja tanpa cabang)
        addPipeRun(gBersih, [[2.76, 1.05, -1.78], [2.12, 1.05, -1.60], [1.45, 1.05, -1.60], [1.45, 0.45, -1.58]], 0.024, MAT.pipeBersih, 0x7dd3fc, 'plumb', 'bersih', 0.25, 2);
        // Cabang shower KM 1 (PRESISI: dulu shower KM 1 tidak punya cabang air bersih sama sekali)
        addPipeRun(gBersih, [[2.76, 1.05, -1.78], [2.80, 1.05, -1.32], [2.80, 2.15, -1.32]], 0.022, MAT.pipeBersih, 0x7dd3fc, 'plumb', 'bersih', 0.2, 1);
        // Cabang shower KM 2 (PRESISI: dulu cabang KM 2 cuma kloset & wastafel, shower tidak terhubung)
        addPipeRun(gBersih, [[2.76, 4.35, -1.78], [2.80, 4.35, -1.32], [2.80, 5.35, -1.32]], 0.022, MAT.pipeBersih, 0x7dd3fc, 'plumb', 'bersih', 0.2, 1);
        addPipeRun(gBersih, [[2.12, 1.05, -1.60], [1.05, 1.00, -0.95]], 0.020, MAT.pipeBersih, 0x7dd3fc, 'plumb', 'bersih', 0.2, 1);
        // Pipa overflow toren -> buang ke dak (dulu tidak ada: toren luber = bocor ke mana-mana)
        addPipeRun(gBersih, [[2.75, 7.22, -1.05], [2.95, 7.22, -0.55], [2.95, 6.44, -0.55]], 0.020, MAT.pipeBersih, 0x7dd3fc, 'plumb', 'bersih', 0.15, 1);
        // Cabang KM 1 -> Ruang Cuci (Mesin Cuci)
        addPipeRun(gBersih, [[2.76, 1.05, -1.78], [2.76, 1.05, 0.92], [2.58, 0.95, 0.92]], 0.026, MAT.pipeBersih, 0x7dd3fc, 'plumb', 'bersih', 0.28, 3);
        // Cabang KM 1 -> Dapur (Kitchen Sink dinding belakang)
        addPipeRun(gBersih, [[2.76, 1.05, -1.78], [-1.72, 1.05, -1.78], [-1.72, 1.05, -0.86]], 0.026, MAT.pipeBersih, 0x7dd3fc, 'plumb', 'bersih', 0.28, 3);

        // --- 2. AIR PANAS (Oranye Merah #ff6b35) ---
        const gPanas = plumbGroups.panas;
        // Water Heater Listrik di dinding KM 2 (x: +2.05, y: 5.35, z: -1.80)
        const wh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.44, 16),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 })
        );
        wh.rotation.z = Math.PI / 2;
        wh.position.set(2.05, 5.35, -1.78);
        gPanas.add(wh);
        // Pipe: WH -> Shower KM 2 & turun ke Shower KM 1
        addPipeRun(gPanas, [[2.05, 5.20, -1.78], [2.80, 5.20, -1.78], [2.80, 5.20, -1.32], [2.80, 5.35, -1.32]], 0.022, MAT.pipePanas, 0xfdba74, 'plumb', 'panas', 0.25, 2);
        addPipeRun(gPanas, [[2.66, 5.20, -1.78], [2.66, 1.20, -1.78], [2.80, 1.20, -1.32], [2.80, 2.15, -1.32]], 0.022, MAT.pipePanas, 0xfdba74, 'plumb', 'panas', 0.25, 3);

        // --- 3. AIR KOTOR / GREY WATER (Hijau Tosca #2ec4b6) ---
        const gKotor = plumbGroups.kotor;
        // Grease Trap (Bak Perangkap Lemak) di bawah/belakang dapur (x: -1.70, y: -0.22, z: -1.55)
        addBox(gKotor, 0.52, 0.42, 0.42, new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.4 }), -1.70, -0.22, -1.55, false);
        // Sumur Resapan di halaman depan (x: +1.85, y: -0.55, z: +2.85)
        const resapan = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 0.95, 20),
          new THREE.MeshStandardMaterial({ color: 0x115e59, roughness: 0.5 })
        );
        resapan.position.set(1.85, -0.55, 2.85);
        gKotor.add(resapan);

        // Pipe: KM 2 floor drain -> Shaft -> KM 1 -> Sumur Resapan
        addPipeRun(gKotor, [[2.35, 3.25, -1.45], [2.68, 3.25, -1.72], [2.68, -0.25, -1.72], [2.30, -0.32, 1.55], [0.0, -0.28, 1.55], [1.85, -0.45, 2.85]], 0.042, MAT.pipeKotor, 0x99f6e4, 'plumb', 'kotor', 0.30, 4); // AUDIT: kini lewat Bak Kontrol
        // Pipe: Kitchen Sink -> Grease Trap -> gabung ke Sumur Resapan
        addPipeRun(gKotor, [[-1.69, 0.85, -0.86], [-1.70, -0.22, -1.55], [-0.90, -0.30, 1.55], [0.0, -0.28, 1.55], [1.85, -0.45, 2.85]], 0.038, MAT.pipeKotor, 0x99f6e4, 'plumb', 'kotor', 0.26, 3); // AUDIT: grease trap -> Bak Kontrol -> resapan
        // Floor drain KM 1 -> shaft air kotor (AUDIT NYAMBUNG: dulu lantai KM 1 tidak terhubung sama sekali)
        const fd1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.014, 12), MAT.charcoalMetal);
        fd1.position.set(2.45, 0.16, -1.45); gKotor.add(fd1);
        addPipeRun(gKotor, [[2.45, 0.10, -1.45], [2.68, 0.05, -1.72]], 0.032, MAT.pipeKotor, 0x99f6e4, 'plumb', 'kotor', 0.2, 1);
        // Pipe: Mesin Cuci -> Sumur Resapan
        addPipeRun(gKotor, [[2.54, 0.20, 0.92], [1.20, -0.20, 1.35], [0.0, -0.28, 1.55], [1.85, -0.45, 2.85]], 0.035, MAT.pipeKotor, 0x99f6e4, 'plumb', 'kotor', 0.26, 2); // AUDIT: kini lewat Bak Kontrol

        // --- 4. AIR LIMBAH / BLACK WATER (Cokelat Tua #a45a2a) ---
        const gLimbah = plumbGroups.limbah;
        // Bio Septic Tank (silinder oranye modern tertanam di halaman depan-kiri/tengah: x: +0.35, y: -0.65, z: +2.85)
        const septic = new THREE.Mesh(
          new THREE.CylinderGeometry(0.48, 0.48, 1.15, 20),
          new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4 })
        );
        septic.rotation.z = Math.PI / 2;
        septic.position.set(-1.85, -0.65, 2.85); // DISEMPURNAKAN: digeser ke depan-kiri, jauh dari sumur resapan (+1.85)
        gLimbah.add(septic);
        // Vent pipe on Septic Tank
        addPipeRun(gLimbah, [[-1.45, -0.20, 2.85], [-1.45, 0.45, 2.85]], 0.022, MAT.pipeLimbah, 0xfdba74, 'plumb', 'limbah', 0.15, 1);
        // Vent Stack utama 2" dari shaft kloset naik menembus atap (anti-siphon & anti-bau)
        addPipeRun(gLimbah, [[2.56, 3.22, -1.60], [2.56, 6.10, -1.60], [1.95, 6.10, -1.85], [1.95, 7.05, -1.85]], 0.028, MAT.pipeLimbah, 0xfdba74, 'plumb', 'limbah', 0.12, 1); // audit tabrakan: jalur lurus lama menembus badan toren — kini belok di rongga plafon & keluar di (1.95,-1.85), bebas 0,26 dari toren
        // Bak Kontrol grey/black water di halaman depan-tengah
        addBox(gLimbah, 0.42, 0.32, 0.42, new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.6 }), 0.0, -0.28, 1.55, false);

        // Pipe 4": Kloset KM 2 -> Shaft lurus -> Kloset KM 1 -> Bio Septic Tank
        addPipeRun(gLimbah, [[1.85, 3.30, -1.62], [2.56, 3.22, -1.68], [2.56, -0.45, -1.68], [1.42, -0.50, -1.58], [-1.85, -0.65, 2.85]], 0.055, MAT.pipeLimbah, 0xfcd34d, 'plumb', 'limbah', 0.24, 4);

        // --- 5. AIR HUJAN (Biru Tua #3a86ff) ---
        const gHujan = plumbGroups.hujan;
        // Talang atap belakang & pipa tegak sudut belakang-kiri turun ke drainase depan
        addPipeRun(gHujan, [[3.10, 6.20, -2.05], [-3.08, 6.15, -2.05], [-3.08, 0.08, -2.05], [-3.08, 0.05, 3.10]], 0.042, MAT.pipeHujan, 0x93c5fd, 'plumb', 'hujan', 0.35, 4);
        // Drainase dak toren (AUDIT NYAMBUNG: dulu overflow buang ke dak tapi dak tidak terhubung ke mana-mana = nggenang)
        const dakDrain = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.014, 12), MAT.charcoalMetal);
        dakDrain.position.set(2.90, 6.375, -0.55); gHujan.add(dakDrain);
        addPipeRun(gHujan, [[2.90, 6.40, -0.55], [3.03, 6.40, -0.55], [3.03, 0.06, -0.55], [3.03, 0.04, 0.35]], 0.036, MAT.pipeHujan, 0x93c5fd, 'plumb', 'hujan', 0.3, 3);

        // MEP Plumbing 3D Labels
        registerLabel('Toren Air 750L', new THREE.Vector3(2.45, 7.65, -1.30), 'room', 'plumbing', '#00b4d8');
        registerLabel('Bio Septic Tank', new THREE.Vector3(-1.85, -0.05, 2.95), 'room', 'plumbing', '#a45a2a');
        registerLabel('Vent Stack 2"', new THREE.Vector3(1.95, 7.25, -1.85), 'room', 'plumbing', '#e11d48');
        registerLabel('Bak Kontrol', new THREE.Vector3(0.0, 0.05, 1.55), 'room', 'plumbing', '#475569');
        registerLabel('Sumur Resapan', new THREE.Vector3(1.85, -0.05, 2.95), 'room', 'plumbing', '#2ec4b6');
        registerLabel('Grease Trap', new THREE.Vector3(-1.70, 0.15, -1.55), 'room', 'plumbing', '#2ec4b6');
        registerLabel('Water Heater', new THREE.Vector3(2.05, 5.75, -1.78), 'room', 'plumbing', '#ff6b35');
      }

      // =========================================================================
      // 9. DESAIN KELISTRIKAN (ELECTRICAL) 3D + ANIMATED PULSE PARTICLES
      // =========================================================================
      function buildElectrical() {
        electricalGroup = new THREE.Group();
        electricalGroup.visible = false;
        scene.add(electricalGroup);

        ['penerangan', 'stopkontak', 'khusus'].forEach((k) => {
          elecGroups[k] = new THREE.Group();
          electricalGroup.add(elecGroups[k]);
        });

        // Main Devices (always visible when electricalGroup is active)
        // 1. KWh Meter PLN (2200 VA) di dinding SAMPING BARAT (audit tabrakan: posisi lama di fasad menutupi daun pintu depan pojok kiri)
        addBox(electricalGroup, 0.12, 0.34, 0.26, new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 }), -3.03, 1.75, 1.65, true);
        // Grounding Rod (Hijau) tertanam di tanah depan-kiri
        addPipeRun(electricalGroup, [[-3.03, 1.58, 1.65], [-3.03, -0.95, 1.75]], 0.022, MAT.wireGround, 0x86efac, 'elec', 'penerangan', 0.2, 2);

        // 2. Box MCB Utama di dinding dalam dekat tangga Lantai 1 (x: -2.82, y: 1.85, z: +1.65)
        addBox(electricalGroup, 0.10, 0.36, 0.28, new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3 }), -2.82, 1.85, 1.65, true);
        // Main Feeder KWh -> MCB
        addPipeRun(electricalGroup, [[-2.97, 1.75, 1.65], [-2.82, 1.85, 1.65]], 0.028, MAT.wirePenerangan, 0xffffff, 'elec', 'penerangan', 0.4, 2);

        // (Semut 2026-12-01: rumah ini TANPA AC — unit indoor/outdoor & grup AC dihapus, panel jadi 6 grup)

        // --- 1. JALUR PENERANGAN (Kuning Emas #ffd166) ---
        const gLamp = elecGroups.penerangan;
        // Plafon Lt.1 (y = 3.05) dari MCB ke Ruang Makan, Dapur, Cuci, KM 1
        addPipeRun(gLamp, [[-2.82, 1.85, 1.65], [-2.82, 3.05, 1.65], [-0.55, 3.05, 0.98], [-0.65, 3.05, -1.05], [1.85, 3.05, -1.05], [1.85, 3.05, 0.95]], 0.020, MAT.wirePenerangan, 0xfef08a, 'elec', 'penerangan', 0.35, 5);
        // Naik ke Plafon Lt.2 (y = 6.08) ke Ruang Santai, Kamar Tidur, KM 2
        addPipeRun(gLamp, [[-2.82, 3.05, 1.65], [-2.82, 6.08, 1.65], [-1.05, 6.08, 0.25], [1.50, 6.08, 0.65], [2.20, 6.08, -1.18]], 0.020, MAT.wirePenerangan, 0xfef08a, 'elec', 'penerangan', 0.35, 5);

        // --- 2. JALUR STOP KONTAK UMUM (Merah Coral #ef476f) ---
        const gStop = elecGroups.stopkontak;
        // Lt.1: MCB -> Dapur (Kulkas & Meja) -> Mesin Cuci
        addPipeRun(gStop, [[-2.82, 1.85, 1.65], [-2.82, 2.92, 1.65], [-2.82, 2.92, -1.82], [0.42, 2.92, -1.82], [0.42, 0.55, -1.82]], 0.020, MAT.wireStopKontak, 0xfda4af, 'elec', 'stopkontak', 0.32, 4);
        addPipeRun(gStop, [[0.42, 2.92, -1.82], [2.82, 2.92, -1.82], [2.82, 2.92, 0.92], [2.82, 0.85, 0.92]], 0.020, MAT.wireStopKontak, 0xfda4af, 'elec', 'stopkontak', 0.32, 3);
        // Lt.2: MCB -> TV Ruang Santai & Nakas Kamar Tidur
        addPipeRun(gStop, [[-2.82, 2.92, 1.65], [-2.82, 5.95, 1.65], [-0.10, 5.95, 0.35], [-0.10, 0.95 + 3.30, 0.35]], 0.020, MAT.wireStopKontak, 0xfda4af, 'elec', 'stopkontak', 0.32, 3);
        addPipeRun(gStop, [[-0.10, 5.95, 0.35], [2.82, 5.95, 0.68], [2.82, 3.85, 0.68]], 0.020, MAT.wireStopKontak, 0xfda4af, 'elec', 'stopkontak', 0.32, 3);

        // --- 3. JALUR BEBAN KHUSUS (Ungu/Magenta #b5179e) ---
        const gKhusus = elecGroups.khusus;
        // Dedicated per beban (DISEMPURNAKAN: dulu 2 AC segrup & WH+Pompa segrup = rawan trip)
        // Grup 5: MCB -> Water Heater KM 2 saja
        addPipeRun(gKhusus, [[-2.82, 5.82, 1.65], [-2.82, 5.82, -1.80], [2.05, 5.35, -1.80]], 0.022, MAT.wireKhusus, 0xf0abfc, 'elec', 'khusus', 0.34, 3);
        // Grup 6: MCB -> Pompa / Booster / Radar Toren saja
        addPipeRun(gKhusus, [[-2.82, 5.82, -1.80], [2.80, 6.48, -0.72]], 0.022, MAT.wireKhusus, 0xf0abfc, 'elec', 'khusus', 0.30, 2);

        // MEP Electrical 3D Labels
        registerLabel('KWh Meter 2200VA', new THREE.Vector3(-3.03, 2.15, 1.75), 'room', 'electrical', '#f59e0b');
        registerLabel('Box MCB (6 Grup)', new THREE.Vector3(-2.70, 2.25, 1.65), 'room', 'electrical', '#0ea5e9');
        registerLabel('Grounding Rod', new THREE.Vector3(-3.03, -0.25, 1.85), 'room', 'electrical', '#22c55e');
      }

      // =========================================================================
      // 10. LABELS, VISIBILITY, X-RAY & DAY/NIGHT MODE
      // =========================================================================
      const labelsLayer = document.getElementById('labels-layer');
      function registerLabel(text, position3D, type, tag, dotColor = '#14b8a6') {
        const el = document.createElement('div');
        el.className = type === 'dim' ? 'dim-label' : 'room-label';
        el.innerHTML = type === 'room' ? `<span class="dot" style="background:${dotColor}"></span><span>${text}</span>` : text;
        labelsLayer.appendChild(el);
        labelItems.push({ el, pos: position3D.clone(), type, tag });
      }

      // Label mengikuti penghuni (Suami/Istri): posisi & teks diperbarui tiap frame dari people.js
      const followLabels = {};
      function registerFollowLabel(id, text, dotColor) {
        const el = document.createElement('div');
        el.className = 'room-label';
        el.innerHTML = `<span class="dot" style="background:${dotColor}"></span><span>${text}</span>`;
        labelsLayer.appendChild(el);
        const item = { el, pos: new THREE.Vector3(), type: 'room', tag: 'person', lastText: text };
        labelItems.push(item);
        followLabels[id] = item;
      }
      function updateFollowLabel(id, pos, text) {
        const item = followLabels[id];
        if (!item) return;
        item.pos.copy(pos);
        if (text && item.lastText !== text) { item.lastText = text; item.el.children[1].textContent = text; }
      }

      // Pintu hidup: membuka bila ada penghuni dalam radius 1.15 m (bidang XZ), menutup setelahnya.
      // Mengembalikan jumlah pintu yang berubah status (untuk bunyi klik di people.js).
      function updateDoors(dt, positions) {
        let flips = 0;
        for (const d of doorItems) {
          let near = false;
          for (const p of positions) {
            const dx = p.x - d.center[0], dz = p.z - d.center[1];
            if (dx * dx + dz * dz < 1.15 * 1.15) { near = true; break; }
          }
          if (near !== d.open) { d.open = near; flips++; }
          const target = d.kind === 'swing' ? (d.open ? d.openAngle : 0) : (d.open ? d.openX : d.closedX);
          const diff = target - d.cur;
          if (Math.abs(diff) > 0.001) {
            d.cur += diff * Math.min(1, dt * 5.5);
            if (d.kind === 'swing') d.pivot.rotation.y = d.cur; else d.mesh.position.x = d.cur;
          }
        }
        return flips;
      }

      const tempProj = new THREE.Vector3();
      function updateLabels() {
        const w = window.innerWidth, h = window.innerHeight;
        for (let i = 0; i < labelItems.length; i++) {
          const item = labelItems[i];
          let visible = state.showLabels;
          if (visible) {
            if (item.tag === 'person') { /* label penghuni selalu tampil selama label aktif */ }
            else if (item.tag === 'floor2' && !state.showFloor2) visible = false;
            if (item.tag === 'floor1' && state.showFloor2 && state.showRoof && !state.cutaway && !state.xray) visible = false;
            if (item.tag === 'plumbing' && !state.showPlumbing) visible = false;
            if (item.tag === 'electrical' && !state.showElectrical) visible = false;
          }
          if (!visible) { item.el.style.opacity = '0'; continue; }
          tempProj.copy(item.pos).project(camera);
          if (tempProj.z > 1) { item.el.style.opacity = '0'; continue; }
          item.el.style.left = `${(tempProj.x * 0.5 + 0.5) * w}px`;
          item.el.style.top = `${(-tempProj.y * 0.5 + 0.5) * h}px`;
          item.el.style.opacity = '1';
        }
      }

      function applyXRay() {
        xrayMaterials.forEach((m) => {
          m.transparent = state.xray;
          m.opacity = state.xray ? 0.20 : 1.0;
          m.depthWrite = !state.xray;
          m.needsUpdate = true;
        });
      }

      function applyVisibilityState() {
        floor2Group.visible = state.showFloor2;
        roofGroup.visible = state.showFloor2 && state.showRoof;
        dimensionGroup.visible = state.showLabels;
        plumbingGroup.visible = state.showPlumbing;
        electricalGroup.visible = state.showElectrical;

        Object.keys(plumbGroups).forEach((k) => { plumbGroups[k].visible = state.plumbSub[k]; });
        Object.keys(elecGroups).forEach((k) => { elecGroups[k].visible = state.elecSub[k]; });
        cutawayHideMeshes.forEach((obj) => { obj.visible = !state.cutaway; });

        applyXRay();

        document.getElementById('track-roof').classList.toggle('active', state.showRoof && state.showFloor2);
        document.getElementById('track-floor2').classList.toggle('active', state.showFloor2);
        document.getElementById('track-cutaway').classList.toggle('active', state.cutaway);
        document.getElementById('track-xray').classList.toggle('active-purple', state.xray);
        document.getElementById('track-labels').classList.toggle('active', state.showLabels);
        document.getElementById('track-night').classList.toggle('active', state.nightMode);
        var tc = document.getElementById('track-cycle'); if (tc) tc.classList.toggle('active-amber', state.cycle24);
        var ts = document.getElementById('track-sfx'); if (ts) ts.classList.toggle('active-teal', state.sfxOn);
        document.getElementById('track-plumbing').classList.toggle('active-cyan', state.showPlumbing);
        document.getElementById('track-electrical').classList.toggle('active-amber', state.showElectrical);

        document.getElementById('plumbing-sub').classList.toggle('hidden', !state.showPlumbing);
        document.getElementById('electrical-sub').classList.toggle('hidden', !state.showElectrical);
      }

      function applyDayNightMode() {
        const isNight = state.nightMode;
        document.getElementById('status-badge').textContent = isNight ? 'Malam' : 'Siang';
        if (starsPoints) starsPoints.visible = isNight;

        if (isNight) {
          scene.background = new THREE.Color(0x070d1a);
          scene.fog = new THREE.FogExp2(0x070d1a, 0.018);
          hemiLight.intensity = 0.35;
          sunLight.intensity = 0.25;
          fillLight.intensity = 0.12;
        } else {
          scene.background = new THREE.Color(0xdbeefe);
          scene.fog = new THREE.FogExp2(0xdbeefe, 0.014);
          hemiLight.intensity = 0.78;
          sunLight.intensity = 1.15;
          fillLight.intensity = 0.32;
        }

        nightLights.forEach((nl) => { nl.light.intensity = isNight ? nl.nightIntensity : 0.0; });
        emissiveFixtures.forEach((ef) => { ef.mat.emissiveIntensity = isNight ? ef.nightIntensity : ef.dayIntensity; });
        applyVisibilityState();
      }

      // =========================================================================
      // 10B. SIKLUS 24 JAM — jam berjalan, matahari/bulan bergerak, lampu otomatis
      // =========================================================================
      const _nightBg = new THREE.Color(0x070d1a), _dayBg = new THREE.Color(0xdbeefe);
      function updateCycle24(dt) {
        if (!state.cycle24 || !scene || !sunLight) return;
        state.cycleHour = (state.cycleHour + dt * 24 / 240) % 24; // 4 menit = 24 jam (10 detik per jam, biar aktivitas penghuni keburu kelihatan)
        const h = state.cycleHour;
        const dayF = THREE.MathUtils.clamp(Math.sin((h - 6) / 12 * Math.PI), 0, 1);
        const ang = (h - 6) / 12 * Math.PI;
        sunLight.position.set(Math.cos(ang) * 13, Math.max(Math.sin(ang), -0.3) * 15 + 2.5, 9);
        sunLight.intensity = 0.10 + 1.08 * dayF;
        hemiLight.intensity = 0.22 + 0.56 * dayF;
        fillLight.intensity = 0.10 + 0.22 * dayF;
        const bg = _nightBg.clone().lerp(_dayBg, Math.pow(dayF, 0.65));
        scene.background = bg;
        if (scene.fog) scene.fog.color.copy(bg);
        if (starsPoints) starsPoints.visible = dayF < 0.25;
        const dark = dayF < 0.35;
        nightLights.forEach((nl) => { nl.light.intensity = dark ? nl.nightIntensity * (1 - dayF * 1.6) : 0; });
        emissiveFixtures.forEach((ef) => { ef.mat.emissiveIntensity = dark ? ef.nightIntensity : ef.dayIntensity; });
        const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
        const phase = h < 5 ? 'Malam' : h < 11 ? 'Pagi' : h < 15 ? 'Siang' : h < 18 ? 'Sore' : h < 19 ? 'Senja' : 'Malam';
        const txt = phase + ' ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
        const badge = document.getElementById('status-badge');
        if (badge && badge.textContent !== txt) badge.textContent = txt;
      }

      // =========================================================================
      // 11. CAMERA PRESETS
      // =========================================================================
      const CAMERA_PRESETS = {
        front: { pos: [0.0, 3.8, 12.0], target: [0.0, 3.0, 0.0], roof: true, floor2: true, cutaway: false, xray: false },
        persp: { pos: [8.8, 6.2, 9.6], target: [0.0, 2.8, 0.1], roof: true, floor2: true, cutaway: false, xray: false },
        f1_dining_kitchen: { pos: [-1.4, 4.2, 5.2], target: [-0.65, 1.1, 0.0], roof: false, floor2: false, cutaway: true, xray: false },
        f1_laundry_bath: { pos: [5.4, 4.2, 4.6], target: [1.85, 1.1, 0.0], roof: false, floor2: false, cutaway: true, xray: false },
        f2_lounge: { pos: [-1.4, 6.8, 6.0], target: [-0.95, 4.2, 0.1], roof: false, floor2: true, cutaway: true, xray: false },
        f2_bedroom: { pos: [5.4, 6.8, 5.4], target: [1.55, 4.2, 0.55], roof: false, floor2: true, cutaway: true, xray: false },
        f2_ensuite: { pos: [4.8, 6.2, -3.2], target: [2.15, 4.2, -1.18], roof: false, floor2: true, cutaway: true, xray: false },
        mep_plumbing: { pos: [7.6, 5.4, 7.6], target: [1.6, 2.6, 0.2], roof: true, floor2: true, cutaway: false, xray: true, plumb: true },
        mep_electrical: { pos: [-7.2, 5.2, 7.8], target: [-0.8, 2.8, 0.4], roof: true, floor2: true, cutaway: false, xray: true, elec: true }
      };

      function focusCamera(key) {
        const p = CAMERA_PRESETS[key];
        if (!p) return;
        state.showRoof = p.roof;
        state.showFloor2 = p.floor2;
        state.cutaway = p.cutaway;
        state.xray = !!p.xray;
        if (p.plumb) state.showPlumbing = true;
        if (p.elec) state.showElectrical = true;
        applyVisibilityState();

        camAnim.active = true;
        camAnim.startTime = performance.now();
        camAnim.fromPos.copy(camera.position);
        camAnim.toPos.set(p.pos[0], p.pos[1], p.pos[2]);
        camAnim.fromTarget.copy(controls.target);
        camAnim.toTarget.set(p.target[0], p.target[1], p.target[2]);

        document.querySelectorAll('.btn-cam').forEach((btn) => {
          btn.classList.toggle('active-cam', btn.dataset.cam === key);
        });
      }

      // =========================================================================
      // 12. UI EVENT LISTENERS
      // =========================================================================
      function setupUI() {
        const panel = document.getElementById('control-panel');
        const toggleText = document.getElementById('panel-toggle-text');
        function syncPanel() {
          panel.style.opacity = state.panelOpen ? '1' : '0';
          panel.style.transform = state.panelOpen ? 'scale(1)' : 'scale(0.92)';
          panel.style.pointerEvents = state.panelOpen ? 'auto' : 'none';
          toggleText.textContent = state.panelOpen ? 'Sembunyikan' : 'Kontrol';
        }
        syncPanel();

        document.getElementById('panel-toggle-btn').addEventListener('click', () => { state.panelOpen = !state.panelOpen; syncPanel(); });
        document.getElementById('toggle-roof').addEventListener('click', () => { state.showRoof = !state.showRoof; if (state.showRoof) state.showFloor2 = true; applyVisibilityState(); });
        document.getElementById('toggle-floor2').addEventListener('click', () => { state.showFloor2 = !state.showFloor2; if (!state.showFloor2) state.showRoof = false; applyVisibilityState(); });
        document.getElementById('toggle-cutaway').addEventListener('click', () => { state.cutaway = !state.cutaway; applyVisibilityState(); });
        document.getElementById('toggle-xray').addEventListener('click', () => { state.xray = !state.xray; applyVisibilityState(); });
        document.getElementById('toggle-labels').addEventListener('click', () => { state.showLabels = !state.showLabels; applyVisibilityState(); });
        document.getElementById('toggle-night').addEventListener('click', () => { state.cycle24 = false; state.nightMode = !state.nightMode; applyDayNightMode(); applyVisibilityState(); });
        document.getElementById('toggle-cycle').addEventListener('click', () => { state.cycle24 = !state.cycle24; if (state.cycle24) state.nightMode = false; applyVisibilityState(); });
        document.getElementById('toggle-sfx').addEventListener('click', () => { state.sfxOn = !state.sfxOn; if (window.LorOmahSFX) window.LorOmahSFX.setEnabled(state.sfxOn); applyVisibilityState(); });

        // MEP Toggles (auto-enable X-Ray when turned ON for instant clarity)
        document.getElementById('toggle-plumbing').addEventListener('click', () => {
          state.showPlumbing = !state.showPlumbing;
          if (state.showPlumbing) state.xray = true;
          else if (!state.showElectrical) state.xray = false;
          applyVisibilityState();
        });
        document.getElementById('toggle-electrical').addEventListener('click', () => {
          state.showElectrical = !state.showElectrical;
          if (state.showElectrical) state.xray = true;
          else if (!state.showPlumbing) state.xray = false;
          applyVisibilityState();
        });

        // Sub-toggles
        document.querySelectorAll('[data-plumb]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const k = btn.dataset.plumb;
            state.plumbSub[k] = !state.plumbSub[k];
            btn.classList.toggle('active', state.plumbSub[k]);
            applyVisibilityState();
          });
        });
        document.querySelectorAll('[data-elec]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const k = btn.dataset.elec;
            state.elecSub[k] = !state.elecSub[k];
            btn.classList.toggle('active', state.elecSub[k]);
            applyVisibilityState();
          });
        });

        document.querySelectorAll('.btn-cam').forEach((btn) => {
          btn.addEventListener('click', () => {
            focusCamera(btn.dataset.cam);
            if (window.innerWidth < 640) { state.panelOpen = false; syncPanel(); }
          });
        });

        // 2D Blueprint Modal & Tabs
        const modal = document.getElementById('blueprint-modal');
        document.getElementById('open-blueprint-btn').addEventListener('click', () => { modal.classList.remove('hidden'); modal.classList.add('flex'); });
        document.querySelectorAll('[data-bpmenu]').forEach((btn) => {
          btn.addEventListener('click', () => {
            modal.classList.remove('hidden'); modal.classList.add('flex');
            const tabBtn = document.querySelector('.bp-tab[data-tab="' + btn.dataset.bpmenu + '"]');
            if (tabBtn) tabBtn.click();
            if (window.innerWidth < 640) { state.panelOpen = false; syncPanel(); }
          });
        });
        document.getElementById('print-blueprint-btn').addEventListener('click', () => { window.print(); });

        // --- Modal Rincian Biaya (RAB) dari js/cost.js ---
        const costModal = document.getElementById('cost-modal');
        const fmtRp = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
        (function renderCost() {
          const data = window.LOROMAH_COST; if (!data) return;
          const tbody = document.getElementById('cost-table-body');
          let subtotal = 0;
          tbody.innerHTML = data.items.map((it, i) => {
            subtotal += it[2];
            return `<tr class="border-b border-slate-100"><td class="py-2 pr-2 text-slate-400">${i + 1}</td><td class="py-2 pr-2"><div class="font-semibold text-slate-800">${it[0]}</div><div class="text-[11px] text-slate-500">${it[1]}</div></td><td class="py-2 text-right font-semibold text-slate-800 whitespace-nowrap">${fmtRp(it[2])}</td></tr>`;
          }).join('');
          const reserve = subtotal * data.reservePct / 100;
          document.getElementById('cost-subtotal').textContent = fmtRp(subtotal);
          document.getElementById('cost-reserve-label').textContent = `Cadangan tak terduga (${data.reservePct}%)`;
          document.getElementById('cost-reserve').textContent = fmtRp(reserve);
          document.getElementById('cost-total').textContent = fmtRp(subtotal + reserve);
          document.getElementById('cost-perm2').textContent = '± ' + fmtRp((subtotal + reserve) / 48) + ' per m² (48 m²)';
        })();
        document.getElementById('open-cost-btn').addEventListener('click', () => { costModal.classList.remove('hidden'); costModal.classList.add('flex'); if (window.innerWidth < 640) { state.panelOpen = false; syncPanel(); } });
        document.getElementById('close-cost-btn').addEventListener('click', () => { costModal.classList.add('hidden'); costModal.classList.remove('flex'); });
        costModal.addEventListener('click', (e) => { if (e.target === costModal) { costModal.classList.add('hidden'); costModal.classList.remove('flex'); } });
        document.getElementById('print-cost-btn').addEventListener('click', () => { window.print(); });
        document.getElementById('close-blueprint-btn').addEventListener('click', () => { modal.classList.add('hidden'); modal.classList.remove('flex'); });
        modal.addEventListener('click', (e) => { if (e.target === modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); } });

        document.querySelectorAll('.bp-tab').forEach((tab) => {
          tab.addEventListener('click', () => {
            const target = tab.dataset.tab;
            document.querySelectorAll('.bp-tab').forEach((t) => t.classList.toggle('active', t === tab));
            ['arch', 'plumb', 'elec'].forEach((id) => {
              document.getElementById('tab-' + id).classList.toggle('hidden', id !== target);
            });
          });
        });
      }

      // =========================================================================
      // 13. INITIALIZATION & 60FPS ANIMATION LOOP
      // =========================================================================
      function initScene() {
        try {
          const container = document.getElementById('canvas-container');
          scene = new THREE.Scene();
          scene.background = new THREE.Color(0xdbeefe);
          scene.fog = new THREE.FogExp2(0xdbeefe, 0.014);

          camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
          camera.position.set(8.8, 6.2, 9.6);

          renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
          renderer.setSize(window.innerWidth, window.innerHeight);
          renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
          renderer.shadowMap.enabled = true;
          renderer.shadowMap.type = THREE.PCFSoftShadowMap;
          renderer.outputEncoding = THREE.sRGBEncoding;
          container.appendChild(renderer.domElement);

          controls = new THREE.OrbitControls(camera, renderer.domElement);
          controls.enableDamping = true;
          controls.dampingFactor = 0.065;
          controls.maxPolarAngle = Math.PI / 2 + 0.12; // allow slight under-ground view in X-Ray
          controls.minDistance = 2.8;
          controls.maxDistance = 28.0;
          controls.target.set(0, 2.8, 0.1);
          controls.update();
          controls.addEventListener('start', () => { camAnim.active = false; });

          hemiLight = new THREE.HemisphereLight(0xebf5ff, 0xb5aa98, 0.78);
          scene.add(hemiLight);

          sunLight = new THREE.DirectionalLight(0xfff9ed, 1.15);
          sunLight.position.set(11, 17, 13);
          sunLight.castShadow = true;
          sunLight.shadow.mapSize.width = 2048;
          sunLight.shadow.mapSize.height = 2048;
          sunLight.shadow.bias = -0.0004;      // anti shadow-acne (pita diagonal berkedip di dinding)
          sunLight.shadow.normalBias = 0.03;   // anti kedip di tepi bayangan saat kamera bergerak
          const d = 10.5;
          sunLight.shadow.camera.left = -d; sunLight.shadow.camera.right = d;
          sunLight.shadow.camera.top = d; sunLight.shadow.camera.bottom = -d;
          scene.add(sunLight);

          fillLight = new THREE.DirectionalLight(0xc7dfff, 0.32);
          fillLight.position.set(-10, 8, -10);
          scene.add(fillLight);

          buildMaterials();
          buildEnvironment();
          buildDimensionLines();
          buildFloor1();
          buildFloor2();
          buildRoof();
          buildPlumbing();
          buildElectrical();
          peopleSys = window.LorOmahPeople.create({ THREE, addBox, MAT, HOUSE, scene, registerLabel, steamPuffs, sfx: window.LorOmahSFX, personLabel: { register: registerFollowLabel, update: updateFollowLabel }, doors: { update: updateDoors } });
          peopleSys.buildPeople(state.cycleHour);

          applyDayNightMode();
          setupUI();

          window.addEventListener('resize', () => {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
          });
        } catch (err) {
          console.error('Error initializing 3D scene:', err);
          var ov = document.getElementById('load-overlay'); if (ov) { ov.style.display = 'flex'; ov.textContent = 'Model 3D gagal dimuat di perangkat ini. Coba refresh / browser lain.'; }
        }
      }

      let lastTime = performance.now();
      function animate(now) {
        requestAnimationFrame(animate);
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        if (camAnim.active) {
          const t = Math.min((now - camAnim.startTime) / camAnim.duration, 1);
          const ease = 1 - Math.pow(1 - t, 3);
          camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, ease);
          controls.target.lerpVectors(camAnim.fromTarget, camAnim.toTarget, ease);
          if (t >= 1) camAnim.active = false;
        }

        // Animate MEP Flow Particles
        if (state.showPlumbing || state.showElectrical) {
          for (let i = 0; i < flowParticles.length; i++) {
            const p = flowParticles[i];
            const isActive = (p.category === 'plumb' && state.showPlumbing && state.plumbSub[p.groupKey]) ||
                             (p.category === 'elec' && state.showElectrical && state.elecSub[p.groupKey]);
            p.mesh.visible = isActive;
            if (isActive) {
              p.offset = (p.offset + p.speed * dt) % 1.0;
              p.curve.getPointAt(p.offset, p.mesh.position);
            }
          }
        }

        const pt = now * 0.001;
        if (peopleSys) peopleSys.updatePeople(dt, pt, state.cycleHour);
        updateCycle24(dt);
        controls.update();
        renderer.render(scene, camera);
        updateLabels();
      }

      window.onload = function () {
        var overlay = document.getElementById('load-overlay');
        if (typeof THREE === 'undefined' || typeof THREE.OrbitControls === 'undefined') {
          if (overlay) overlay.textContent = 'Gagal memuat library 3D dari CDN. Cek koneksi internet lalu refresh halaman ini.';
          return;
        }
        initScene();
        if (overlay) overlay.style.display = 'none';
        requestAnimationFrame(animate);
      };
    })();
