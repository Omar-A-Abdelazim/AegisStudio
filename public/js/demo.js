// Demo packets generated in the browser (never sent to Firebase).
window.DemoData = (function () { var module = { exports: {} };

// Demo packets for trying the website before the boards are connected.
// Same shape as what the ESP32 sends. Numbers are illustrative, not measured.
function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const METHODS = ['NONE', 'XTEA', 'AES-CTR', 'AES-CCM'];
const ENC = { 'NONE': 0.01, 'XTEA': 0.21, 'AES-CTR': 0.18, 'AES-CCM': 0.42 };
const AIR = { 'NONE': 14.10, 'XTEA': 14.30, 'AES-CTR': 14.50, 'AES-CCM': 14.80 };
const RETRY_PATTERN = [2, 0, 1, 3, 2, 0, 1, 2, 4, 1, 0, 2, 3, 1, 2, 0, 1, 2, 3, 1];
const HEXLEN = { 'NONE': 8, 'XTEA': 16, 'AES-CTR': 8, 'AES-CCM': 12 };

function build() {
  const rand = rng(2026);
  const out = [];
  const hex = (n) => { let s = ''; for (let i = 0; i < n; i++) s += '0123456789ABCDEF'[Math.floor(rand() * 16)]; return s; };
  const digits = () => String(1000 + Math.floor(rand() * 9000));
  let seq = 100;
  // 8 bursts of 20: every method on both channels
  METHODS.forEach((m, mi) => {
    [115, 6].forEach((ch) => {
      for (let i = 0; i < 20; i++) {
        seq++;
        const retries = ch === 115 ? (rand() < 0.05 ? 1 : 0) : RETRY_PATTERN[(i + mi * 3) % 20];
        const lost = ch === 6 && ((i * 7 + mi * 5) % 19 === 0);
        out.push({
          node: 1, dir: 'TX', channel: ch, method: m, seq, epoch: 0,
          msg: digits(), hex: hex(HEXLEN[m]),
          enc_ms: +(ENC[m] + (rand() - 0.5) * 0.04).toFixed(2),
          air_ms: +(AIR[m] + 12 * retries + (rand() - 0.5) * 0.6).toFixed(2),
          retries: lost ? 4 : retries, status: lost ? 'TIMEOUT' : 'ACK', mode: 'burst', idx: i + 1, total: 20
        });
      }
    });
  });
  // security tests: 5 attempts per attack per method (RX view, node 2)
  const attacks = ['tamper', 'oldkey', 'replay'];
  METHODS.forEach((m) => {
    attacks.forEach((atk) => {
      if (atk === 'oldkey' && m === 'NONE') return; // no key to be old
      for (let i = 0; i < 5; i++) {
        seq++;
        let status = 'ACK';
        if (atk === 'replay') status = 'REPLAY_BLOCKED';
        else if (m === 'AES-CCM') status = 'BAD_TAG';
        if (atk === 'tamper') {
          // like the boards: Node A reports the message it sent, Node B reports what it received
          out.push({ node: 1, dir: 'TX', channel: 115, method: m, seq, epoch: 0, msg: '2451', hex: hex(HEXLEN[m]),
            enc_ms: ENC[m], air_ms: AIR[m], retries: 0, status: 'ACK', mode: 'tamper' });
        }
        out.push({
          node: 2, dir: 'RX', channel: 115, method: m, seq, epoch: 0,
          msg: status === 'ACK' ? (atk === 'tamper' ? (m === 'XTEA' ? '\u00a4k7?' : '3451') : (m === 'XTEA' ? '????' : '2451')) : '',
          hex: hex(HEXLEN[m]), enc_ms: +(ENC[m] + 0.03).toFixed(2), air_ms: +(AIR[m] + 0.1).toFixed(2),
          retries: 0, status, mode: atk === 'tamper' ? '' : atk
        });
      }
    });
  });
  // counter reset (*9#): seq restarts, epoch goes to 1
  seq = 0;
  for (let i = 0; i < 3; i++) {
    seq++;
    out.push({ node: 1, dir: 'TX', channel: 115, method: 'AES-CCM', seq, epoch: 1, msg: digits(), hex: hex(12),
      enc_ms: 0.42, air_ms: +(14.7 + rand() * 0.3).toFixed(2), retries: 0, status: 'ACK', mode: 'single' });
  }
  return out;
}
module.exports = { build };

return module.exports; })();
