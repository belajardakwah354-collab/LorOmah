// ============================================================================
// LorOmah — JADWAL PENGHUNI 24 JAM (disetujui Semut 2026-12-01)
// ----------------------------------------------------------------------------
// Format: [jam, [aktivitasIstri, tempatIstri], [aktivitasSuami, tempatSuami]]
// Aktivitas: sleep | wash | cook | eat | work | fold | relax | sit | water
// Tempat adalah kunci lokasi di js/people.js (PLACES).
// Jam mengikuti siklus siang-malam model: 4 menit waktu nyata = 24 jam.
// ============================================================================
window.LOROMAH_SCHEDULE = [
  [0,  ['sleep', 'bedW'], ['sleep', 'bedH']],
  [1,  ['sleep', 'bedW'], ['sleep', 'bedH']],
  [2,  ['sleep', 'bedW'], ['sleep', 'bedH']],
  [3,  ['sleep', 'bedW'], ['sleep', 'bedH']],
  [4,  ['sleep', 'bedW'], ['sleep', 'bedH']],
  [5,  ['wash', 'km2W'],  ['wash', 'km1']],   // bangun, ke kamar mandi
  [6,  ['cook', 'kitchen'], ['wash', 'km2H']], // istri masak sarapan, suami mandi/siap
  [7,  ['eat', 'diningW'], ['eat', 'diningH']], // SARAPAN BARENG
  [8,  ['wash', 'laundry'], ['work', 'desk']],  // istri beres dapur + cuci, suami kerja
  [9,  ['fold', 'laundry'], ['work', 'desk']],  // istri setrika/lipat baju
  [10, ['relax', 'balcony'], ['work', 'desk']], // istri santai di balkon
  [11, ['cook', 'kitchen'], ['work', 'desk']],  // istri masak makan siang
  [12, ['eat', 'diningW'], ['eat', 'diningH']], // MAKAN SIANG BARENG
  [13, ['sit', 'sofaW'], ['work', 'desk']],     // istri santai di sofa
  [14, ['sleep', 'bedW'], ['work', 'desk']],    // istri tidur siang, suami kerja
  [15, ['relax', 'balcony'], ['relax', 'balconyH']], // NGOPI SORE BARENG di balkon
  [16, ['water', 'terraceW'], ['relax', 'terraceH']], // siram tanaman + bantu di teras
  [17, ['cook', 'kitchen'], ['wash', 'km2H']],  // istri masak malam, suami mandi
  [18, ['eat', 'diningW'], ['eat', 'diningH']], // MAKAN MALAM BARENG
  [19, ['sit', 'sofaW'], ['sit', 'sofaH']],     // NONTON TV BARENG
  [20, ['fold', 'bedroomFold'], ['work', 'desk']], // suami kerja ringan, istri lipat baju
  [21, ['wash', 'km2W'], ['wash', 'km2H']],     // siap-siap tidur
  [22, ['sleep', 'bedW'], ['sleep', 'bedH']],   // TIDUR BARENG
  [23, ['sleep', 'bedW'], ['sleep', 'bedH']]
];
