// ============================================================================
// LorOmah — SFX PROSEDURAL (WebAudio, tanpa file audio)
// ----------------------------------------------------------------------------
// Semua suara disintesis di browser: langkah kaki, tangga, desis masak, air,
// ketikan, denting makan, gumaman TV, napas tidur + jangkrik, kicau pagi,
// angin siang. Dipanggil dari js/people.js lewat update(state) tiap frame
// dan footstep()/doorClick() sebagai event.
// Aturan browser: AudioContext baru boleh jalan setelah sentuhan pertama,
// jadi konteks dibuat saat pointer/key pertama pengguna.
// ============================================================================
window.LorOmahSFX = (function () {
  'use strict';

  let ctx = null, master = null, noiseBuf = null;
  let enabled = true;
  const loops = {}; // nama -> { stop() }

  function ensureCtx() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = enabled ? 0.9 : 0;
      master.connect(ctx.destination);
      const len = ctx.sampleRate;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { return false; }
  }
  window.addEventListener('pointerdown', ensureCtx, { passive: true });
  window.addEventListener('keydown', ensureCtx);

  function noiseSrc() { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s; }
  function env(node, t0, a, peak, dec) {
    node.gain.setValueAtTime(0.0001, t0);
    node.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + a);
    node.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec);
  }

  // ---- One-shot: langkah kaki (tangga = lebih berat & rendah) ----
  function footstep(stairs) {
    if (!ctx || !enabled) return;
    const t0 = ctx.currentTime;
    const n = noiseSrc(); const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = stairs ? 380 : 520;
    const ng = ctx.createGain(); env(ng, t0, 0.004, stairs ? 0.16 : 0.10, stairs ? 0.11 : 0.07);
    n.connect(nf); nf.connect(ng); ng.connect(master); n.start(t0); n.stop(t0 + 0.25);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(stairs ? 68 : 92, t0);
    o.frequency.exponentialRampToValueAtTime(40, t0 + 0.10);
    const og = ctx.createGain(); env(og, t0, 0.004, stairs ? 0.20 : 0.12, 0.10);
    o.connect(og); og.connect(master); o.start(t0); o.stop(t0 + 0.2);
  }

  // ---- One-shot: klik pintu ----
  function doorClick() {
    if (!ctx || !enabled) return;
    const t0 = ctx.currentTime;
    [0, 0.09].forEach((off, i) => {
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = i ? 900 : 1250;
      const g = ctx.createGain(); env(g, t0 + off, 0.002, 0.05, 0.03);
      o.connect(g); g.connect(master); o.start(t0 + off); o.stop(t0 + off + 0.08);
    });
  }

  // ---- Pembangun loop per aktivitas ----
  const builders = {
    sizzle() { // desis wajan + aduk sesekali
      const n = noiseSrc(); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 6200; f.Q.value = 0.6;
      const g = ctx.createGain(); g.gain.value = 0.035;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 6.5;
      const lg = ctx.createGain(); lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain);
      n.connect(f); f.connect(g); g.connect(master); n.start(); lfo.start();
      const iv = setInterval(() => { // bunyi spatula mengaduk
        if (!ctx) return; const t0 = ctx.currentTime;
        const s = noiseSrc(); const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.setValueAtTime(900, t0);
        sf.frequency.exponentialRampToValueAtTime(500, t0 + 0.18);
        const sg = ctx.createGain(); env(sg, t0, 0.02, 0.05, 0.18);
        s.connect(sf); sf.connect(sg); sg.connect(master); s.start(t0); s.stop(t0 + 0.3);
      }, 3400 + Math.random() * 2000);
      return { stop() { clearInterval(iv); try { n.stop(); lfo.stop(); } catch (e) {} g.disconnect(); } };
    },
    water() { // air mengalir (cuci / KM)
      const n = noiseSrc(); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 780;
      const g = ctx.createGain(); g.gain.value = 0.055;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.7;
      const lg = ctx.createGain(); lg.gain.value = 190; lfo.connect(lg); lg.connect(f.frequency);
      n.connect(f); f.connect(g); g.connect(master); n.start(); lfo.start();
      return { stop() { try { n.stop(); lfo.stop(); } catch (e) {} g.disconnect(); } };
    },
    spray() { // semprotan siram tanaman
      const n = noiseSrc(); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2900; f.Q.value = 0.5;
      const g = ctx.createGain(); g.gain.value = 0.04;
      n.connect(f); f.connect(g); g.connect(master); n.start();
      return { stop() { try { n.stop(); } catch (e) {} g.disconnect(); } };
    },
    typing() { // klik keyboard acak + klik mouse sesekali
      const iv = setInterval(() => {
        if (!ctx || !enabled) return; const t0 = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 1500 + Math.random() * 700;
        const g = ctx.createGain(); env(g, t0, 0.001, 0.022, 0.018);
        o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.05);
        if (Math.random() < 0.12) { const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 2100; const g2 = ctx.createGain(); env(g2, t0 + 0.05, 0.001, 0.035, 0.02); o2.connect(g2); g2.connect(master); o2.start(t0 + 0.05); o2.stop(t0 + 0.12); }
      }, 110);
      return { stop() { clearInterval(iv); } };
    },
    eat() { // denting sendok/piring sesekali
      const iv = setInterval(() => {
        if (!ctx || !enabled) return; const t0 = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 2300 + Math.random() * 900;
        const g = ctx.createGain(); env(g, t0, 0.001, 0.045, 0.09);
        o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.15);
      }, 2900);
      return { stop() { clearInterval(iv); } };
    },
    tv() { // gumaman TV samar
      const n = noiseSrc(); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
      const g = ctx.createGain(); g.gain.value = 0.016;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.35;
      const lg = ctx.createGain(); lg.gain.value = 0.007; lfo.connect(lg); lg.connect(g.gain);
      n.connect(f); f.connect(g); g.connect(master); n.start(); lfo.start();
      return { stop() { try { n.stop(); lfo.stop(); } catch (e) {} g.disconnect(); } };
    },
    fold() { // gesekan kain sesekali
      const iv = setInterval(() => {
        if (!ctx || !enabled) return; const t0 = ctx.currentTime;
        const s = noiseSrc(); const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1150;
        const sg = ctx.createGain(); env(sg, t0, 0.05, 0.028, 0.16);
        s.connect(sf); sf.connect(sg); sg.connect(master); s.start(t0); s.stop(t0 + 0.3);
      }, 3800);
      return { stop() { clearInterval(iv); } };
    },
    sleep() { // napas berdua + jangkrik malam
      const mkBreath = (rate, depth) => {
        const n = noiseSrc(); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 460;
        const g = ctx.createGain(); g.gain.value = 0.012;
        const lfo = ctx.createOscillator(); lfo.frequency.value = rate;
        const lg = ctx.createGain(); lg.gain.value = depth; lfo.connect(lg); lg.connect(g.gain);
        n.connect(f); f.connect(g); g.connect(master); n.start(); lfo.start();
        return [n, lfo, g];
      };
      const a = mkBreath(0.21, 0.010), b = mkBreath(0.17, 0.008);
      const iv = setInterval(() => { // jangkrik: 3 denyut
        if (!ctx || !enabled) return; const t0 = ctx.currentTime;
        for (let i = 0; i < 3; i++) {
          const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 4200;
          const g = ctx.createGain(); env(g, t0 + i * 0.09, 0.008, 0.010, 0.05);
          o.connect(g); g.connect(master); o.start(t0 + i * 0.09); o.stop(t0 + i * 0.09 + 0.08);
        }
      }, 1400);
      return { stop() { clearInterval(iv); [a, b].forEach(([n, l, g]) => { try { n.stop(); l.stop(); } catch (e) {} g.disconnect(); }); } };
    },
    birds() { // kicau pagi acak
      const iv = setInterval(() => {
        if (!ctx || !enabled || Math.random() < 0.3) return; const t0 = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'sine';
        const f0 = 2600 + Math.random() * 500;
        o.frequency.setValueAtTime(f0, t0);
        o.frequency.exponentialRampToValueAtTime(f0 * 1.25, t0 + 0.07);
        o.frequency.exponentialRampToValueAtTime(f0 * 0.95, t0 + 0.14);
        const g = ctx.createGain(); env(g, t0, 0.01, 0.026, 0.15);
        o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.25);
      }, 1500);
      return { stop() { clearInterval(iv); } };
    },
    breeze() { // angin siang samar
      const n = noiseSrc(); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300;
      const g = ctx.createGain(); g.gain.value = 0.011;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
      const lg = ctx.createGain(); lg.gain.value = 0.005; lfo.connect(lg); lg.connect(g.gain);
      n.connect(f); f.connect(g); g.connect(master); n.start(); lfo.start();
      return { stop() { try { n.stop(); lfo.stop(); } catch (e) {} g.disconnect(); } };
    }
  };

  // state: { cooking, washing, watering, typing, eating, tv, folding, sleeping, morning, day }
  const map = { cooking: 'sizzle', washing: 'water', watering: 'spray', typing: 'typing', eating: 'eat', tv: 'tv', folding: 'fold', sleeping: 'sleep', morning: 'birds', day: 'breeze' };
  function update(state) {
    if (!ctx || !enabled) return;
    for (const key of Object.keys(map)) {
      const name = map[key], want = !!state[key];
      if (want && !loops[name]) loops[name] = builders[name]();
      if (!want && loops[name]) { loops[name].stop(); delete loops[name]; }
    }
  }

  function setEnabled(on) {
    enabled = !!on;
    if (master && ctx) master.gain.setTargetAtTime(enabled ? 0.9 : 0, ctx.currentTime, 0.1);
    if (!enabled) { for (const k of Object.keys(loops)) { loops[k].stop(); delete loops[k]; } }
  }

  return { footstep, doorClick, update, setEnabled, isEnabled: () => enabled };
})();
