// ============================================================================
// LorOmah — RINCIAN BIAYA PEMBANGUNAN (RAB kasar, disetujui Semut 2026-12-01)
// ----------------------------------------------------------------------------
// Estimasi harga Jawa Timur 2026, kelas menengah, rumah 6x4 m 2 lantai (48 m2).
// TIDAK termasuk harga tanah & izin PBG. Ubah angka di sini, modal biaya di
// aplikasi akan mengikuti (total & harga per m2 dihitung otomatis di app.js).
// amount dalam Rupiah penuh.
// ============================================================================
window.LOROMAH_COST = {
  reservePct: 5, // cadangan biaya tak terduga (%)
  items: [
    ['Persiapan & galian', 'Pembersihan lahan, galian pondasi, buang tanah', 6000000],
    ['Pondasi', 'Batu kali + sloof beton bertulang', 18000000],
    ['Struktur beton', 'Kolom, balok, slab 2 lantai, tangga beton', 52000000],
    ['Dinding', 'Bata merah, plester, aci, roster beton', 34000000],
    ['Atap & dak', 'Atap metal monopitch + dak beton toren', 21000000],
    ['Plafon', 'Gypsum 2 lantai + lis', 7000000],
    ['Lantai', 'Keramik utama + granit tile 2 kamar mandi', 13000000],
    ['Kusen & kaca', 'Pintu, jendela, kaca balkon + railing kaca', 16000000],
    ['Plumbing', 'Toren 750L, pompa + booster, bio septic tank, sumur resapan, grease trap, bak kontrol, pipa air bersih/panas/kotor/hujan', 18000000],
    ['Kelistrikan', '2200VA, panel 8 grup + ELCB + SPD, grounding, titik lampu & stop kontak', 9000000],
    ['AC & water heater', '2 unit AC 1 PK + water heater listrik KM 2', 11000000],
    ['Sanitair', '2 KM: kloset duduk, wastafel, shower, kaca shower', 8000000],
    ['Dapur', 'Kitchen set L + meja marmer + sink + kompor tanam', 12000000],
    ['Balkon nongkrong', 'Decking jati, railing kaca samping, kursi santai', 6000000],
    ['Tangga', 'Anak tangga kayu jati + railing + tangga monyet dak', 5000000],
    ['Cat & finishing', 'Cat interior/eksterior + waterproofing dak & KM', 10000000]
  ]
};
