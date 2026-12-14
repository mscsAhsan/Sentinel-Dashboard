// Synthetic demo traffic so the dashboard can be explored before the real
// model files are added. Clearly labelled as demo data in the UI - these
// verdicts do NOT come from the trained models.

const FAMILIES = [
  ['BENIGN', 0.78],
  ['DoS Hulk', 0.06],
  ['PortScan', 0.05],
  ['DDoS', 0.04],
  ['Patator', 0.03],
  ['Bot', 0.02],
  ['Other attack', 0.02],
];

const ATTACKER_IPS = [
  '185.220.101.4', '91.191.209.198', '45.155.204.117', '193.32.162.88',
  '103.75.201.14', '89.248.165.72', '172.105.19.230', '64.62.197.165',
];
const BENIGN_IPS = [
  '192.168.1.24', '192.168.1.37', '192.168.1.52', '192.168.1.68',
  '192.168.1.81', '192.168.1.95', '192.168.1.110', '192.168.1.126',
];
const SERVER_IPS = ['10.0.0.5', '10.0.0.8', '10.0.0.12'];

function pickWeighted(rng) {
  let r = rng();
  for (const [name, w] of FAMILIES) {
    if (r < w) return name;
    r -= w;
  }
  return 'BENIGN';
}

function mulberry32(seed) {
  return function next() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDemoVerdicts(count = 900) {
  const rng = mulberry32(42);
  const verdicts = [];
  for (let i = 0; i < count; i += 1) {
    const verdict = pickWeighted(rng);
    const isAttack = verdict !== 'BENIGN';
    const srcIp = isAttack
      ? ATTACKER_IPS[Math.floor(rng() * ATTACKER_IPS.length)]
      : BENIGN_IPS[Math.floor(rng() * BENIGN_IPS.length)];
    verdicts.push({
      id: i,
      srcIp,
      dstIp: SERVER_IPS[Math.floor(rng() * SERVER_IPS.length)],
      srcPort: String(1024 + Math.floor(rng() * 64000)),
      dstPort: String([80, 443, 22, 21, 53, 8080][Math.floor(rng() * 6)]),
      timestamp: '',
      trueLabel: verdict,
      pAttack: isAttack ? 0.72 + rng() * 0.28 : rng() * 0.3,
      family: verdict === 'Other attack' ? 'BENIGN' : verdict,
      familyProb: 0.7 + rng() * 0.3,
      verdict,
      isAttack,
      topValues: null,
      demo: true,
    });
  }
  return verdicts;
}
