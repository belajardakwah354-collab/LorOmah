// ============================================================================
// LorOmah — PENGHUNI SUAMI-ISTRI (figur, lokasi, rute jalan, animasi)
// ----------------------------------------------------------------------------
// Dipakai app.js lewat: window.LorOmahPeople.create(env)
// env = { THREE, addBox, MAT, HOUSE, scene, registerLabel, steamPuffs }
// Aktivitas & jamnya datang dari js/schedule.js (window.LOROMAH_SCHEDULE).
// Penghuni JALAN sendiri antar-ruangan (termasuk naik-turun tangga) memakai
// router waypoint sederhana: beda lantai -> lewat tangga barat, tembus
// partisi hanya di celah pintu, ke balkon/teras lewat pintunya.
// ============================================================================
window.LorOmahPeople = (function () {
  'use strict';

  function create(env) {
    const THREE = env.THREE, addBox = env.addBox, MAT = env.MAT, HOUSE = env.HOUSE;
    const scene = env.scene, registerLabel = env.registerLabel, steamPuffs = env.steamPuffs;
    const sfx = env.sfx || null;
    const personLabel = env.personLabel || null;
    const doors = env.doors || null;
    const ACT_LABELS = { sleep: 'Tidur', wash: 'Di Kamar Mandi', shower: 'Mandi', cook: 'Masak', eat: 'Makan', work: 'Kerja', fold: 'Lipat Baju', relax: 'Santai', sit: 'Nonton TV', water: 'Siram Tanaman', serve: 'Siapkan Meja' };
    const labelPos = new THREE.Vector3();
    const F1 = HOUSE.f1Y, F2 = HOUSE.f2Y;

    // ---- Lokasi aktivitas: pos = titik berdiri/duduk, face = arah hadap (rad) ----
    // Tempat tidur punya bedside (titik di samping kasur) + lie (posisi rebahan).
    const PLACES = {
      kitchen:     { pos: [-0.84, F1, -1.00], face: 0 },
      diningW:     { pos: [-0.86, F1, 0.48],  face: Math.PI },
      diningH:     { pos: [-0.24, F1, 1.48],  face: 0 },
      laundry:     { pos: [1.60, F1, 0.30],   face: -Math.PI / 2 },
      km1:         { pos: [1.85, F1, -0.55],  face: 0 },
      terraceW:    { pos: [-0.80, 0, 2.75],   face: Math.PI },
      terraceH:    { pos: [0.25, 0, 2.70],    face: Math.PI },
      desk:        { pos: [0.74, F2, -0.05],  face: Math.PI / 2 },
      sofaW:       { pos: [-1.55, F2, 0.05],  face: -Math.PI / 2 },
      sofaH:       { pos: [-1.55, F2, 0.62],  face: -Math.PI / 2 },
      balcony:     { pos: [-1.35, F2, 2.35],  face: Math.PI },
      balconyH:    { pos: [-0.90, F2, 2.35],  face: Math.PI },
      km2W:        { pos: [2.30, F2, -0.78],  face: -Math.PI / 2 },
      km2H:        { pos: [1.72, F2, -1.45],  face: 0 },
      bedroomFold: { pos: [1.05, F2, -0.35],  face: -Math.PI / 2 },
      km2Shower:   { pos: [2.18, F2, -1.28],  face: 0 },
      km1Shower:   { pos: [2.10, F1, -1.28],  face: 0 },
      bedW: { pos: [1.02, F2, 0.30], face: -Math.PI / 2, lie: [1.45, F2 + 0.50, -0.02] },
      bedH: { pos: [1.02, F2, 1.05], face: -Math.PI / 2, lie: [2.15, F2 + 0.50, -0.02] }
    };

    // ---- Figur low-poly dengan sendi pinggul, lutut, bahu ----
    function makePerson(cfg) {
      const g = new THREE.Group();
      const skin = new THREE.MeshStandardMaterial({ color: 0xe8b08a, roughness: 0.7 });
      const shirt = new THREE.MeshStandardMaterial({ color: cfg.shirt, roughness: 0.85 });
      const pants = new THREE.MeshStandardMaterial({ color: cfg.pants, roughness: 0.9 });
      const hairM = new THREE.MeshStandardMaterial({ color: cfg.hair, roughness: 0.8 });
      function makeLeg(side) {
        const hip = new THREE.Group(); hip.position.set(0.09 * side, 0.54, 0); g.add(hip);
        addBox(hip, 0.10, 0.28, 0.10, pants, 0, -0.13, 0, false);
        const knee = new THREE.Group(); knee.position.set(0, -0.27, 0); hip.add(knee);
        addBox(knee, 0.09, 0.28, 0.09, pants, 0, -0.13, 0, false);
        addBox(knee, 0.09, 0.05, 0.16, hairM, 0, -0.27, -0.03, false);
        return { hip, knee };
      }
      const legL = makeLeg(-1), legR = makeLeg(1);
      if (cfg.skirt) addBox(g, 0.36, 0.30, 0.30, shirt, 0, 0.66, 0, false);
      addBox(g, 0.34, 0.52, 0.20, shirt, 0, 0.82, 0, false);
      const head = new THREE.Group(); head.position.set(0, 1.12, 0); g.add(head);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skin); skull.position.y = 0.10; head.add(skull);
      let hijabMat = null;
      if (cfg.hijab) {
        // HIJAB: menutup rambut, leher, dan dada atas — menggantikan rambut & sanggul
        hijabMat = new THREE.MeshStandardMaterial({ color: cfg.hijab, roughness: 0.9 });
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.128, 14, 12), hijabMat);
        cap.position.set(0, 0.115, 0.012); cap.scale.set(1, 1.02, 1); head.add(cap);
        const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.20, 0.26, 14, 1, true), hijabMat);
        drape.position.set(0, -0.06, 0.01); head.add(drape);
        const chest = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.30, 0.03), hijabMat);
        chest.position.set(0, -0.22, -0.105); chest.rotation.x = 0.10; head.add(chest);
      } else {
        const hair = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), hairM); hair.position.set(0, 0.145, 0.018); hair.scale.set(1, 0.72, 1); head.add(hair);
        if (cfg.skirt) { const bun = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), hairM); bun.position.set(0, 0.16, 0.10); head.add(bun); }
      }
      function makeArm(side) {
        const pivot = new THREE.Group(); pivot.position.set(0.205 * side, 1.02, 0); g.add(pivot);
        addBox(pivot, 0.07, 0.44, 0.07, shirt, 0, -0.19, 0, false);
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), skin); hand.position.set(0, -0.40, 0); pivot.add(hand);
        return pivot;
      }
      return { group: g, head, armL: makeArm(-1), armR: makeArm(1), legL, legR, shirtMat: shirt, hijabMat };
    }

    function setSit(pp, sit) {
      const a = sit ? -1.45 : 0, b = sit ? 1.45 : 0;
      pp.legL.hip.rotation.x = a; pp.legR.hip.rotation.x = a;
      pp.legL.knee.rotation.x = b; pp.legR.knee.rotation.x = b;
    }
    function faceAngle(dx, dz) { return Math.atan2(-dx, -dz); }
    function turnToward(pp, target, dt) {
      let diff = target - pp.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      pp.group.rotation.y += diff * Math.min(1, dt * 7);
    }
    function floorOf(y) { return y > 2 ? 2 : 1; }

    // ---- Router: bangun antrean waypoint dari posisi sekarang ke target ----
    function buildPath(from, to) {
      const path = [];
      let cur = { x: from[0], y: from[1], z: from[2] };
      const push = (x, y, z, tag) => { path.push(tag ? [x, y, z, tag] : [x, y, z]); cur = { x, y, z }; };
      // Keluar/masuk lewat pintu depan bila salah satu titik di luar (teras)
      const outCur = cur.z > 1.93 && cur.y < 2, outTo = to[2] > 1.93 && to[1] < 2;
      if (outCur && floorOf(to[1]) === 1 && !outTo) push(-1.47, F1, 1.55, 'door');
      // Beda lantai: lewat tangga barat (x=-2.50)
      if (floorOf(cur.y) !== floorOf(to[1])) {
        if (floorOf(cur.y) === 2) {
          if (cur.x > -1.85) push(-1.90, F2, -1.15);
          push(-2.50, F2, -1.45, 'stair');
          push(-2.50, F1, 1.50, 'stair');
          push(-1.70, F1, 1.00);
        } else {
          if (cur.x > -1.65 && cur.z < 1.45) push(-1.70, F1, 1.00);
          push(-2.50, F1, 1.50, 'stair');
          push(-2.50, F2, -1.45, 'stair');
          push(-1.90, F2, -1.15);
        }
      }
      // Satu lantai: tembus partisi hanya di celah pintu
      if (floorOf(cur.y) === 1 && floorOf(to[1]) === 1) {
        if ((cur.x < 0.8) !== (to[0] < 0.8)) { // partisi servis Lt.1, celah di z ~0.05
          push(cur.x < 0.8 ? 0.35 : 1.25, F1, 0.05);
          push(cur.x < 0.8 ? 1.25 : 0.35, F1, 0.05);
        }
        if ((cur.z > 1.93) !== (to[2] > 1.93)) push(-1.47, cur.y, 1.60, 'door'); // pintu depan
      }
      if (floorOf(cur.y) === 2 && floorOf(to[1]) === 2) {
        if ((cur.x < 0) !== (to[0] < 0)) { // partisi Lt.2, celah pintu di z ~-1.00
          push(cur.x < 0 ? -0.45 : 0.45, F2, -1.00);
          push(cur.x < 0 ? 0.45 : -0.45, F2, -1.00);
        }
        if ((cur.z > 1.93) !== (to[2] > 1.93)) { push(-1.35, F2, 1.30, 'door'); push(-1.35, F2, 2.00); } // pintu balkon
      }
      push(to[0], to[1], to[2]);
      return path;
    }

    const systems = [];
    let wifeSys = null;

    // SET BAJU: pagi (05-16) & sore (17-04) — ganti 2x sehari, selalu sesudah mandi
    const OUTFITS = {
      Istri:  { pagi: { shirt: 0x0d9488, hijab: 0x0f766e }, sore: { shirt: 0x9f4b6e, hijab: 0xe7a6b7 } },
      Suami:  { pagi: { shirt: 0x2563eb }, sore: { shirt: 0x166534 } }
    };
    function applyOutfit(sys, hourInt) {
      const setName = (hourInt >= 5 && hourInt < 17) ? 'pagi' : 'sore';
      if (sys.outfit === setName) return;
      sys.outfit = setName;
      const o = OUTFITS[sys.name][setName];
      sys.pp.shirtMat.color.setHex(o.shirt);
      if (sys.pp.hijabMat && o.hijab) sys.pp.hijabMat.color.setHex(o.hijab);
    }

    function startTravel(sys, act, placeKey) {
      const place = PLACES[placeKey];
      const pp = sys.pp;
      if (sys.lying) { // bangun dari kasur dulu
        sys.lying = false;
        pp.group.rotation.x = 0;
        pp.group.position.set(sys.bedside[0], F2, sys.bedside[2]);
      }
      const from = [pp.group.position.x, pp.group.position.y, pp.group.position.z];
      sys.queue = buildPath(from, place.pos);
      sys.mode = 'walk';
      sys.pendingAct = act;
      sys.pendingPlace = place;
      sys.placeKey = placeKey;
      sys.speed = 1.35;
      setSit(pp, false);
    }

    function arrive(sys) {
      const pp = sys.pp, act = sys.pendingAct, place = sys.pendingPlace;
      sys.mode = 'act'; sys.actNow = act;
      pp.legL.hip.rotation.x = 0; pp.legR.hip.rotation.x = 0;
      pp.legL.knee.rotation.x = 0; pp.legR.knee.rotation.x = 0;
      pp.armL.rotation.x = 0; pp.armR.rotation.x = 0;
      if (act === 'sleep' && place.lie) {
        sys.lying = true; sys.bedside = place.pos;
        pp.group.position.set(place.lie[0], place.lie[1], place.lie[2]);
        pp.group.rotation.set(Math.PI / 2, 0, 0); // rebahan telentang, kepala ke +Z
      }
    }

    // Efek tetesan air shower: 12 titik air jatuh berulang di bilik kaca
    const showerFx = [];
    function makeShowerDrops(x, yTop, z, placeKey) {
      const grp = new THREE.Group(); const drops = [];
      const dm = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.75 });
      for (let i = 0; i < 12; i++) {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), dm);
        d.position.set(x + (Math.random() - 0.5) * 0.3, yTop - Math.random() * 1.5, z + (Math.random() - 0.5) * 0.3);
        grp.add(d); drops.push({ m: d, off: Math.random() });
      }
      grp.visible = false; scene.add(grp);
      showerFx.push({ grp, drops, yTop, placeKey });
    }

    function buildPeople(startHour) {
      makeShowerDrops(2.55, F2 + 1.95, -1.32, 'km2Shower');
      makeShowerDrops(2.50, F1 + 1.95, -1.32, 'km1Shower');
      const wife = makePerson({ shirt: 0x0d9488, pants: 0x334155, hair: 0x1f2937, skirt: true, hijab: 0x0f766e });
      scene.add(wife.group);
      const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.07, 16), MAT.charcoalMetal);
      pan.position.set(-0.84, F1 + 0.93, -1.57); scene.add(pan);
      for (let i = 0; i < 3; i++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.045 + i * 0.012, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
        puff.position.set(-0.84, F1 + 1.05, -1.57); scene.add(puff);
        steamPuffs.push({ mesh: puff, offset: i / 3 });
      }
      if (personLabel) personLabel.register('wife', 'Istri', '#0d9488');
      wifeSys = { pp: wife, name: 'Istri', labelId: 'wife', who: 1, mode: 'act', actNow: 'relax', queue: [], hour: -1, lying: false };
      systems.push(wifeSys);

      const husband = makePerson({ shirt: 0x2563eb, pants: 0x1e293b, hair: 0x111827 });
      scene.add(husband.group);
      if (personLabel) personLabel.register('husband', 'Suami', '#2563eb');
      systems.push({ pp: husband, name: 'Suami', labelId: 'husband', who: 2, mode: 'act', actNow: 'relax', queue: [], hour: -1, lying: false });

      // Posisikan langsung di tempat sesuai jam mulai
      const entry = window.LOROMAH_SCHEDULE[Math.floor(startHour) % 24];
      systems.forEach((sys) => {
        const pair = entry[sys.who];
        const place = PLACES[pair[1]];
        sys.hour = Math.floor(startHour) % 24;
        sys.pp.group.position.set(place.pos[0], place.pos[1], place.pos[2]);
        sys.pp.group.rotation.y = place.face;
        applyOutfit(sys, sys.hour);
        sys.pendingAct = pair[0]; sys.pendingPlace = place; sys.placeKey = pair[1];
        arrive(sys);
      });
    }

    function poseAct(sys, pt) {
      const pp = sys.pp, act = sys.actNow;
      if (act === 'sleep') return; // sudah rebahan
      setSit(pp, act === 'work' || act === 'sit' || act === 'eat');
      pp.armL.rotation.z = 0; pp.armR.rotation.z = 0;
      if (act === 'cook') {
        pp.armR.rotation.x = 0.85 + Math.sin(pt * 2.4) * 0.20;
        pp.armR.rotation.z = Math.cos(pt * 2.4) * 0.16;
        pp.armL.rotation.x = 0.35;
        pp.head.rotation.y = Math.sin(pt * 0.6) * 0.10; pp.head.rotation.x = 0;
      } else if (act === 'work') {
        pp.armR.rotation.x = 0.78 + Math.sin(pt * 7.0) * 0.07;
        pp.armL.rotation.x = 0.78 + Math.cos(pt * 7.0) * 0.07;
        pp.head.rotation.x = 0.10 + Math.sin(pt * 0.9) * 0.035; pp.head.rotation.y = 0;
      } else if (act === 'eat') {
        pp.armR.rotation.x = 0.62 + Math.sin(pt * 1.6) * 0.18; // menyuap
        pp.armL.rotation.x = 0.30;
        pp.head.rotation.x = 0.12 + Math.sin(pt * 1.6) * 0.05; pp.head.rotation.y = 0;
      } else if (act === 'shower') {
        pp.armR.rotation.x = 2.55 + Math.sin(pt * 2.2) * 0.18; // tangan ke atas: keramas/guyur
        pp.armL.rotation.x = 0.85 + Math.cos(pt * 2.2) * 0.15; // sabunan
        pp.head.rotation.x = -0.12; pp.head.rotation.y = Math.sin(pt * 0.8) * 0.10;
      } else if (act === 'wash' || act === 'water') {
        pp.armR.rotation.x = 0.62 + Math.sin(pt * 3.2) * 0.10;
        pp.armL.rotation.x = 0.62 + Math.cos(pt * 3.2) * 0.10;
        pp.head.rotation.x = 0.18; pp.head.rotation.y = 0;
      } else if (act === 'fold' || act === 'serve') {
        pp.armR.rotation.x = 0.55 + Math.sin(pt * 1.8) * 0.22;
        pp.armL.rotation.x = 0.55 + Math.cos(pt * 1.8) * 0.22;
        pp.head.rotation.x = 0.10; pp.head.rotation.y = 0;
      } else if (act === 'sit') {
        pp.armR.rotation.x = 0.28; pp.armL.rotation.x = 0.28;
        pp.head.rotation.y = Math.sin(pt * 0.5) * 0.08; pp.head.rotation.x = 0;
      } else { // relax
        const s = Math.sin(pt * 0.45);
        pp.armR.rotation.x = 0.06; pp.armL.rotation.x = 0.06;
        pp.armR.rotation.z = s > 0.92 ? -0.9 : -0.06;
        pp.armL.rotation.z = s > 0.92 ? 0.9 : 0.06;
        pp.head.rotation.x = 0; pp.head.rotation.y = 0;
      }
      if (sys.pendingPlace) turnToward(pp, sys.pendingPlace.face, 0.016);
    }

    function updatePeople(dt, pt, hourFloat) {
      const hourInt = Math.floor(hourFloat) % 24;
      const entry = window.LOROMAH_SCHEDULE[hourInt];
      for (const sys of systems) {
        if (sys.hour !== hourInt) {
          sys.hour = hourInt;
          applyOutfit(sys, hourInt);
          const pair = entry[sys.who];
          startTravel(sys, pair[0], pair[1]);
        }
        const pp = sys.pp;
        if (sys.mode === 'walk') {
          if (!sys.queue.length) { arrive(sys); continue; }
          const tgt = sys.queue[0], pos = pp.group.position;
          const dx = tgt[0] - pos.x, dy = tgt[1] - pos.y, dz = tgt[2] - pos.z;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          const sp = (sys.speed || 1.35) * dt;
          if (Math.abs(dx) + Math.abs(dz) > 0.01) turnToward(pp, faceAngle(dx, dz), dt);
          if (dist <= Math.max(sp, 0.02)) {
            pos.set(tgt[0], tgt[1], tgt[2]); sys.queue.shift();
            if (!sys.queue.length) arrive(sys);
          } else {
            pos.x += dx / dist * sp; pos.y += dy / dist * sp; pos.z += dz / dist * sp;
            const sw = Math.sin(pt * 8.5);
            if (sfx && sys.prevSw !== undefined && Math.sign(sw) !== Math.sign(sys.prevSw)) {
              sfx.footstep(tgt[3] === 'stair' || Math.abs(tgt[1] - pos.y) > 0.4);
            }
            sys.prevSw = sw;
            pp.legL.hip.rotation.x = sw * 0.55; pp.legR.hip.rotation.x = -sw * 0.55;
            pp.legL.knee.rotation.x = Math.max(0, -sw) * 0.75; pp.legR.knee.rotation.x = Math.max(0, sw) * 0.75;
            pp.armL.rotation.x = -sw * 0.38; pp.armR.rotation.x = sw * 0.38;
          }
        } else {
          poseAct(sys, pt);
        }
      }
      // SFX: kumpulkan keadaan aktivitas lalu serahkan ke mesin suara
      if (sfx) {
        const st = { cooking: false, washing: false, watering: false, typing: false, eating: false, tv: false, folding: false, sleeping: false, morning: hourInt >= 5 && hourInt < 7, day: hourInt >= 7 && hourInt < 17 };
        for (const s2 of systems) {
          if (s2.mode !== 'act') continue;
          if (s2.actNow === 'cook') st.cooking = true;
          else if (s2.actNow === 'wash' || s2.actNow === 'shower') st.washing = true;
          else if (s2.actNow === 'water') st.watering = true;
          else if (s2.actNow === 'work') st.typing = true;
          else if (s2.actNow === 'eat') st.eating = true;
          else if (s2.actNow === 'fold') st.folding = true;
          else if (s2.actNow === 'sleep') st.sleeping = true;
          else if (s2.actNow === 'sit' && (s2.placeKey === 'sofaW' || s2.placeKey === 'sofaH')) st.tv = true;
        }
        sfx.update(st);
      }
      // Pintu hidup: gerakkan semua pintu mengikuti kedekatan penghuni; bunyi klik saat status berubah
      if (doors) {
        const flips = doors.update(dt, systems.map((s4) => s4.pp.group.position));
        if (flips > 0 && sfx) sfx.doorClick();
      }
      // Label mengikuti figur: posisi di atas kepala + teks aktivitas terkini
      if (personLabel) {
        for (const s3 of systems) {
          const gp = s3.pp.group.position;
          labelPos.set(gp.x, gp.y + (s3.lying ? 0.62 : 1.66), gp.z);
          const txt = s3.name + ' — ' + (s3.mode === 'walk' ? 'Jalan' : (ACT_LABELS[s3.actNow] || 'Beraktivitas'));
          personLabel.update(s3.labelId, labelPos, txt);
        }
      }
      // Efek air shower: nyala hanya di KM yang sedang dipakai mandi
      for (const fx of showerFx) {
        const on = systems.some((s2) => s2.mode === 'act' && s2.actNow === 'shower' && s2.placeKey === fx.placeKey);
        fx.grp.visible = on;
        if (on) for (const d of fx.drops) {
          const cyc = (pt * 0.55 + d.off) % 1;
          d.m.position.y = fx.yTop - cyc * 1.55;
        }
      }
      // Uap panci hanya saat istri benar-benar masak
      const cooking = wifeSys && wifeSys.mode === 'act' && wifeSys.actNow === 'cook';
      for (let i = 0; i < steamPuffs.length; i++) {
        const s = steamPuffs[i]; s.mesh.visible = !!cooking;
        if (!cooking) continue;
        const cyc = (pt * 0.22 + s.offset) % 1;
        s.mesh.position.y = F1 + 1.02 + cyc * 0.42;
        s.mesh.position.x = -0.84 + Math.sin(pt * 1.5 + s.offset * 6.28) * 0.03;
        s.mesh.material.opacity = 0.38 * (1 - cyc);
        const sc = 0.7 + cyc * 0.9; s.mesh.scale.set(sc, sc, sc);
      }
    }

    return { buildPeople, updatePeople };
  }

  return { create };
})();
