# LorOmah — Desain Rumah 3D 6m × 4m (2 Lantai)

Visualisasi 3D interaktif rumah tinggal **6,0 m × 4,0 m, 2 lantai (48 m²)** lengkap dengan arsitektur, pengairan (plumbing), dan kelistrikan **2200 VA**.

Cukup buka `index.html` di browser (butuh internet — Three.js & Tailwind dimuat dari CDN), atau aktifkan GitHub Pages dari repo ini.

## Fitur

- Model 3D Three.js: putar, zoom, geser; preset kamera (fasad, isometri, tiap ruangan, fokus MEP)
- Toggle: atap, lantai 2, cutaway dinding, X-Ray MEP, label & dimensi, mode siang/malam
- Layer Plumbing: air bersih, air panas, air kotor, septic/limbah, air hujan — dengan animasi aliran
- Layer Kelistrikan: penerangan, stop kontak, beban khusus — dengan animasi aliran
- Blueprint 2D (modal): denah arsitektur Lt.1 & Lt.2, diagram elevasi plumbing, tabel panel listrik

## Penyempurnaan (versi ini)

**Kelistrikan — panel 6 grup → 8 grup dedicated**
- Dulu Grup 5 menggabungkan 2 AC dalam 1 MCB 6A: 2 AC 1 PK ≈ 1.800W melebihi kapasitas 6A (1.320W) → rawan trip. Sekarang AC Kamar Tidur (Grup 5) dan AC Ruang Santai (Grup 6) masing-masing dedicated, maks. 1 PK.
- Dulu Grup 6 menggabungkan Water Heater + Pompa. Sekarang Water Heater dedicated (Grup 7, + ELCB 30mA sendiri) dan Pompa/Booster/Radar Toren dedicated (Grup 8).
- Ditambah SPD (surge protector) di panel, catatan grounding ≤ 5Ω, dan outdoor AC kedua di model 3D (dulu 2 indoor hanya punya 1 outdoor).

**Plumbing**
- Ditambah **Vent Stack 2"** dari shaft kloset menembus atap — tanpa vent, siraman menyedot perangkap air (siphon) dan bau septic balik ke kamar mandi.
- Ditambah **Bak Kontrol + Cleanout** di halaman dan **Gate Valve per lantai + Check Valve** sesudah pompa pada spesifikasi.
- Bio Septic Tank digeser ke depan-kiri, berjauhan (±3,7m) dari Sumur Resapan di depan-kanan. Resapan hanya untuk grey water.

**Teknis web**
- Overlay loading + pesan error yang jelas kalau CDN/library 3D gagal dimuat (dulu layar kosong tanpa penjelasan), pesan `<noscript>`, dan meta description.

## Spesifikasi ringkas

| Item | Nilai |
|---|---|
| Lahan bangunan | 6,0 × 4,0 m |
| Lantai | 2 lantai, total 48 m² |
| Daya PLN | 2200 VA, MCB utama 10A |
| Panel | 8 grup MCB + ELCB 30mA + SPD |
| Toren | 750 L di dak |
| Septic | Bio Septic Tank 1000 L |
| Water Heater | Listrik 15–30 L di KM lantai 2 |

> Catatan: visualisasi & perhitungan awal untuk perencanaan. Sebelum pembangunan, verifikasi ulang gambar kerja, beban listrik, dan instalasi dengan arsitek/tukang listrik & plumbing berlisensi setempat (standar PUIL/SNI).

## Penyempurnaan v2 — atap, akses toren, penghuni & siklus 24 jam

- **Bagian atas tidak berlubang lagi:** ditambah plafon rata Lt.2, infill depan/belakang, dan gable trapesium kiri-kanan mengikuti kemiringan atap (dulu dinding rata 6,20m sedangkan atap miring melayang di atasnya). Dek atap miring kini berlubang rapi di atas dak — tidak lagi menembus toren.
- **Akses membersihkan toren:** tangga monyet baja di KM2 (Lt.2) naik ke manhole plafon 70×70 yang sejajar dengan manhole dak; tutup dak terbuka berengsel, dak diberi parapet + railing pengaman.
- **Penghuni suami-istri beraktivitas:** istri memasak di dapur Lt.1 (tangan mengaduk, uap panci naik), suami bekerja di meja komputer baru di kamar Lt.2 (duduk mengetik, layar monitor menyala).
- **Siklus 24 jam:** jam model berjalan terus (60 detik = 24 jam, indikator jam di badge status). Matahari terbit–terbenam bergerak, langit berubah warna, bintang muncul malam hari, lampu rumah menyala otomatis saat gelap. Bisa dimatikan lewat toggle "Siklus 24 Jam Siang–Malam"; toggle Siang/Malam manual menonaktifkan siklus.

## Penyempurnaan v3 — penghuni jalan-jalan + Menu Cetak Biru

- **Penghuni tidak diam lagi:** suami & istri punya rutinitas keliling rumah dengan animasi jalan (kaki berayun, lutut menekuk, tangan berayun, badan berbalik halus). Istri: masak → antar ke meja makan → cuci di laundry → **naik tangga** → santai di balkon → duduk di sofa → **turun tangga** → kembali masak. Suami: kerja di komputer → santai → ke KM → turun tangga → makan → bantu masak di dapur → naik tangga → kembali kerja. Uap panci hanya muncul saat istri benar-benar masak.
- **Menu Desain Cetak Biru** di panel kontrol: tombol langsung ke Denah Lt.1–2, Pengairan, dan Kelistrikan (membuka blueprint di tab yang sesuai), plus tombol **🖨 Cetak** di modal blueprint dengan CSS print (hanya blueprint yang tercetak).

## v4 — Jadwal 24 jam + kode dipecah per file

- **Kode dipecah biar enak dikembangkan** (tanpa build step, tetap statis di Vercel):
  `index.html` (markup) · `css/style.css` · `js/app.js` (scene 3D + UI) ·
  `js/people.js` (figur, lokasi, router jalan, animasi) · `js/schedule.js` (data jadwal).
- **Penghuni hidup mengikuti jam model** (jadwal disetujui Semut): siklus diperlambat jadi
  4 menit = 24 jam (10 detik per jam). Tiap jam berganti, suami & istri jalan sendiri ke
  tempat aktivitasnya — lewat tangga untuk beda lantai, lewat celah pintu untuk tembus partisi.
  Momen bareng: sarapan 07, makan siang 12, makan malam 18 (duduk berhadapan di meja makan),
  ngopi sore 15 di balkon, nonton TV 19 di sofa, tidur bareng 22–04 (rebahan berdua di kasur,
  lampu malam otomatis). Istri juga tidur siang jam 14.

## v5 — SFX prosedural penghuni

- File baru `js/sfx.js`: semua suara disintesis WebAudio di browser (tanpa file audio).
  Langkah kaki mengikuti ayunan kaki; naik/turun tangga bunyinya lebih berat per anak tangga;
  klik pintu; desis wajan + aduk saat masak; air mengalir saat cuci/di KM; semprotan saat
  siram tanaman; klik keyboard saat kerja; denting sendok saat makan; gesekan kain saat lipat
  baju; gumaman TV saat nonton bareng; napas berdua + jangkrik saat tidur; kicau burung
  05.00–07.00; angin samar di siang hari.
- Toggle **Suara SFX Penghuni** di panel. Suara mulai setelah sentuhan pertama (aturan browser).

## v6 — Balkon nongkrong + lis perbatasan lantai

- **Balkon jadi tempat nongkrong:** railing kaca samping barat & timur (sebelumnya cuma depan),
  decking 5 papan kayu jati, 2 kursi santai berbantal + meja kopi bundar dengan 2 cangkir,
  3 tanaman pot di sudut, lampu gantung tali 9 bohlam melengkung + cahaya malam hangat.
  Spot berdiri penghuni saat santai/ngopi sore tidak tertutup perabot.
- **Perbatasan Lt.1–Lt.2 dirapikan:** lis fascia kayu gelap keliling tepi slab (timur, belakang,
  barat, depan, dan keliling balkon) menutup sambungan dinding–slab; tepi void tangga diberi
  lis juga supaya bukaannya terlihat jadi, bukan potongan slab mentah.

## v7 — Audit bocor menyeluruh

- **Water Heater tidak punya suplai air bersih** (cuma pipa keluar) → ditambah cabang dari shaft.
- **Titik air KM 1** (shower, kloset, wastafel) tidak bercabang dari downcomer → ditambah 2 cabang.
- **Toren tidak punya overflow** → ditambah pipa luber dari bibir toren turun ke dak.
- **Bak Kontrol cuma pajangan:** tidak ada pipa grey water yang lewat → ketiga jalur air kotor
  (KM, dapur via grease trap, mesin cuci) kini dirutekan lewat Bak Kontrol sebelum Sumur Resapan.
- **Celah geometri:** slot 0.11 di atas roster beton Lt.1 ditutup strip dinding; tinggi tepi
  belakang gable disamakan dengan infill belakang (0.06 → 0.14) supaya sudut atap belakang rapat.
- Sisanya lolos audit: dinding & sudut rapat, atap/dak/plafon tertutup, talang di sisi rendah
  atap (belakang), vent stack menembus di area dak terbuka, septic jauh dari resapan.

## v8 — Istri berhijab, mandi 2x sehari, ganti baju 2x sehari (jadwal revisi disetujui Semut)

- **Istri berhijab:** kerudung menutup rambut, leher, dan dada atas; dipakai terus.
- **Mandi 2x sehari:** 05.00 berdua (istri KM 2, suami KM 1) dan sore (istri 16.00 KM 2,
  suami 17.00 KM 1) — aksi 'shower' baru (tangan ke atas keramas) + efek tetesan air di bilik
  shower yang dipakai + SFX air. Jam 06.00 suami kini menyiapkan meja makan.
- **Ganti baju 2x sehari** sesudah mandi: set PAGI (05–16) istri gamis+hijab tosca, suami
  kemeja biru; set SORE (17–04) istri gamis+hijab dusty pink, suami kaos hijau tua.
  Warna material figur diganti otomatis mengikuti jam.

## v9 — Menu Rincian Biaya (RAB) + label mengikuti penghuni

- **Menu Rincian Biaya** di panel: modal berisi 16 item pekerjaan (data di `js/cost.js`),
  subtotal Rp246 jt + cadangan 5% = **total ±Rp258,3 jt (±Rp5,38 jt/m²)**; total dihitung
  otomatis dari data; ada tombol cetak. Estimasi Jatim 2026 kelas menengah, tanah & PBG
  tidak termasuk.
- **Label Suami/Istri kini mengikuti figurnya** ke mana pun (naik-turun tangga, pindah
  lantai, rebahan di kasur) dan teksnya hidup sesuai aktivitas: "Istri — Masak",
  "Suami — Jalan", "Istri — Tidur", dst.

## v10 — Pintu membuka & menutup

- 4 pintu hidup, membuka otomatis saat penghuni mendekat (radius 1,15 m) dan menutup
  halus setelah lewat: **pintu depan** (ayun ke dalam, engsel + gagang baru), **pintu balkon**
  (kaca geser: panel timur bergeser menumpuk panel tetap), **pintu KM 1** dan **pintu KM 2**
  (daun baru di celah partisi, ayun ke dalam KM).
- Bunyi klik SFX kini dipicu perubahan status pintu yang sebenarnya (buka & tutup),
  menggantikan klik waypoint lama.

## v11 — Lampu balkon tidak ngambang + presisi perairan & kelistrikan

- **Lampu gantung balkon**: palang lampu kini ditopang 2 tiang dari lantai balkon di kedua
  ujungnya; tiap bohlam punya tangkai gantung pendek dari palang — tidak lagi melayang.
- **Audit presisi MEP** (ujung pipa/kabel dicek satu-satu vs posisi fixture aslinya):
  - Air panas KM 2 kini sampai ke kepala shower dinding timur (dulu berhenti melayang).
  - Air panas KM 1 kini turun shaft dan naik ke kepala shower KM 1 (dulu berhenti di udara).
  - Shower KM 1 & KM 2 kini punya cabang air bersih sendiri sampai kepala shower
    (dulu cabang KM cuma kloset & wastafel).
  - Umpan kloset KM 1 turun sampai ketinggian tangki (dulu berhenti 0,5 m di atasnya).
  - Kelistrikan dinyatakan presisi tanpa perubahan: ujung kabel tepat di lampu plafon,
    TV, kulkas, mesin cuci, kedua AC, water heater, dan booster toren.

## v12 — Jalur ke toren beneran bisa dilewati + semua nyambung + TANPA AC

- **Toren tidak lagi menutup manhole**: toren digeser ke timur (x 2,45, nempel parapet),
  manhole dak + plafon + tutupnya digeser ke barat (pusat 1,62) SEJAJAR tangga monyet
  (x 1,60). Jalur: naik tangga → keluar manhole → jalan sisi selatan toren → bersihkan toren.
  Pipa inlet/outlet/overflow toren ikut digeser; booster pindah ke selatan toren.
- **Floor drain KM 1** kini bercabang ke shaft air kotor (dulu tidak terhubung).
- **Drainase dak**: lubang drain di sudut dak + pipa tegak dinding timur turun ke tanah —
  air overflow toren kini punya jalan keluar, tidak menggenang.
- **Tetesan shower** KM 1 & KM 2 kini jatuh di dalam bilik, bukan di garis kaca.
- **AC DIHAPUS TOTAL** (keputusan Semut): unit indoor/outdoor hilang, grup MCB AC dicabut,
  panel jadi **6 grup** (blueprint, label 3D, tabel MCB & RAB disesuaikan). RAB baru:
  subtotal Rp238,5 jt + cadangan 5% = **total ±Rp250,4 jt (±Rp5,22 jt/m²)**.

## v13 — Pintu depan pindah ke pojok kanan

- Atas perintah Semut (jalur jalan di sisi timur hanya 1,3 m, posisi lain sempit):
  **pintu depan kini di pojok kanan fasad** (x 1,90..2,80), tukar posisi dengan roster
  beton yang pindah ke barat (bekas lubang pintu lama). Jendela tengah tetap.
- Pintu tetap hidup (engsel di kusen barat lubang baru); sudut buka dibatasi 83° agar
  daun pintu tidak menabrak mesin cuci di dalam.
- Jalur jalan penghuni ke teras disesuaikan ke pintu baru; denah Lt.1 di blueprint
  ikut diperbarui (roster di barat, tanda PINTU DEPAN di pojok kanan).

## v14 — Koreksi: pintu depan di pojok KIRI

- Koreksi Semut: pintu depan di **pojok kiri** fasad (x −2,90..−2,00), bukan kanan.
  Engsel di kusen timur lubang, daun membuka ke dalam; tetap pintu hidup.
- Roster beton kembali ke posisi asal di timur (ventilasi ruang cuci); bekas lubang
  pintu kanan & roster barat v13 ditutup jadi dinding solid; aksen batu pindah ke
  segmen tengah-barat. Jalur penghuni ke teras & denah blueprint disesuaikan lagi.

## v15 — Presisi: tidak ada yang bolong

Audit celah keliling (dari screenshot close-up pintu Semut) — ditutup semua:
- Slot vertikal 0,08 m di sisi timur lubang pintu depan (sisa geser v14) → strip kusen.
- Daun pintu depan diperlebar 0,82 → 0,88 m (celah tepi tinggal 0,01 m, wajar).
- Ambang atas pintu depan diturunkan (celah atas daun 0,04 → 0,02 m).
- Kaca jendela tengah diperbesar sampai tepinya masuk kusen (dulu celah keliling 0,035 m).
- Grid roster dirapatkan ke dinding bawah & tepi lubang (dulu celah 0,02–0,05 m).
- **Bolong di atas pintu KM 1 & KM 2 ditutup ambang** (dulu lubang partisi terbuka
  penuh sampai plafon karena tidak ada header di atas daun pintu).

## v16 — Perbaikan berkedip-kedip (flicker)

- Pita bayangan diagonal yang berkedip di dinding dekat dak = *shadow acne*:
  peta bayangan matahari diperhalus 1024 → 2048, ditambah `shadow.bias −0,0004`
  dan `shadow.normalBias 0,03` — bayangan kini stabil saat kamera digerakkan.
- Sambungan infill atap dengan puncak dinding Lt.2 (dulu sebidang persis di
  y 6,20 = z-fighting) kini bertumpuk 0,01 m — garis sambung tidak lagi bergetar.

## v17 — Kursi balkon presisi

- Senderan kursi santai diperbaiki total: dulu miring KE DEPAN dan pangkalnya
  melayang lepas dari dudukan; kini pangkal senderan menempel di tepi belakang
  dudukan dan miring ke belakang seperti kursi santai beneran, bantalnya
  menempel rata di muka senderan.
- Kaki kursi kini menapak pas di permukaan decking (dulu tenggelam 0,023 m);
  pot tanaman ikut diangkat menapak pas.

## v18 — Audit tabrakan menyeluruh (dari awal) + perbaikan

Dihitung ulang dari kode, semua perabot/fixture/ayunan pintu/titik berdiri:

**Tabrakan — diperbaiki:**
- Senderan kursi balkon masuk ke tembok/pintu kaca → set kursi digeser +0,24 ke
  selatan, meja kopi ke tengah celah baru, pot digeser dari kursi & tembok.
- Pintu depan: ayunan ke dalam PASTI menabrak anak tangga bawah (tangga mulai
  z 1,42, daun 0,88) → kini membuka ke LUAR ke teras; poros naik 0,015 agar daun
  tidak menggesek dek teras.
- KWh meter di fasad menutupi daun pintu depan baru → pindah ke dinding samping
  barat (feeder, grounding & label mengikuti).
- Pintu KM 2: ayunan ke dalam menabrak wastafel → kini membuka ke luar ke ruang
  keluarga (lintasan bersih dari kursi meja kerja & lemari).
- Wastafel KM 1: sudutnya masuk lintasan ayun pintu KM 1 → digeser ke utara.
- Daun pintu KM 1 & KM 2 menggesek ubin KM → poros naik 0,03, daun 2,06.
- Vent stack menembus badan toren → belok di rongga plafon, keluar di (1,95,−1,85).
- Melayang: daun meja makan (kini berkaki 4), monitor meja kerja, sink dapur,
  TV ruang keluarga — semua kini menapak/rapat.

**Lolos audit (tidak diubah):** dapur L & kulkas, mesin cuci & kabinet laundry,
kloset & bilik shower KM 1/2, sofa L & TV kamar, kasur & lemari, tangga monyet &
manhole, toren & booster di dak, meja kopi & titik ngopi penghuni, panel geser balkon.
