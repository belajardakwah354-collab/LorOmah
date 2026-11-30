// ============================================================================
// LorOmah — JADWAL PENGHUNI 24 JAM (disetujui Semut 2026-12-01)
// ----------------------------------------------------------------------------
// Format: [jam, [aktivitasIstri, tempatIstri], [aktivitasSuami, tempatSuami]]
// Aktivitas: sleep | wash | shower | cook | eat | work | fold | relax | sit | water | serve
// Mandi 2x sehari (05.00 & sore 16.00/17.00); ganti baju 2x sehari mengikuti mandi:
// set PAGI jam 05-16, set SORE jam 17-04 (diatur di js/people.js). Istri selalu berhijab.
// Tempat adalah kunci lokasi di js/people.js (PLACES).
// Jam mengikuti siklus siang-malam model: 4 menit waktu nyata = 24 jam.
// ============================================================================
window.LOROMAH_SCHEDULE = [
  [0,  ['sleep', 'bedW'], ['sleep', 'bedH']],
  [1,  ['sleep', 'bedW'], ['sleep', 'bedH']],
  [2,  ['sleep', 'bedW'], ['sleep', 'bedH']],
  [3,  ['sleep', 'bedW'], ['sleep', 'bedH']],
  [4,  ['sleep', 'bedW'], ['sleep', 'bedH']],
  [5,  ['shower', 'km2Shower'], ['shower', 'km1Shower']], // MANDI PAGI berdua + ganti set pagi
  [6,  ['cook', 'kitchen'], ['serve', 'diningH']], // istri masak sarapan, suami siapkan meja
  [7,  ['eat', 'diningW'], ['eat', 'diningH']], // SARAPAN BARENG
  [8,  ['wash', 'laundry'], ['work', 'desk']],  // istri beres dapur + cuci, suami kerja
  [9,  ['fold', 'laundry'], ['work', 'desk']],  // istri setrika/lipat baju
  [10, ['relax', 'balcony'], ['work', 'desk']], // istri santai di balkon
  [11, ['cook', 'kitchen'], ['work', 'desk']],  // istri masak makan siang
  [12, ['eat', 'diningW'], ['eat', 'diningH']], // MAKAN SIANG BARENG
  [13, ['sit', 'sofaW'], ['work', 'desk']],     // istri santai di sofa
  [14, ['sleep', 'bedW'], ['work', 'desk']],    // istri tidur siang, suami kerja
  [15, ['relax', 'balcony'], ['relax', 'balconyH']], // NGOPI SORE BARENG di balkon
  [16, ['shower', 'km2Shower'], ['water', 'terraceH']], // istri MANDI SORE, suami siram tanaman
  [17, ['cook', 'kitchen'], ['shower', 'km1Shower']], // istri masak malam, suami MANDI SORE + ganti set sore
  [18, ['eat', 'diningW'], ['eat', 'diningH']], // MAKAN MALAM BARENG
  [19, ['sit', 'sofaW'], ['sit', 'sofaH']],     // NONTON TV BARENG
  [20, ['fold', 'bedroomFold'], ['work', 'desk']], // suami kerja ringan, istri lipat baju
  [21, ['wash', 'km2W'], ['wash', 'km2H']],     // siap-siap tidur
  [22, ['sleep', 'bedW'], ['sleep', 'bedH']],   // TIDUR BARENG
  [23, ['sleep', 'bedW'], ['sleep', 'bedH']]
];
