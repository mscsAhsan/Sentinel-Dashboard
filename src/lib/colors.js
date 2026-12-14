export const FAMILY_COLORS = {
  BENIGN: '#34d399',
  'DoS Hulk': '#fb4d6d',
  DDoS: '#f97316',
  PortScan: '#fbbf24',
  Patator: '#a78bfa',
  Bot: '#38bdf8',
  'Other attack': '#f472b6',
};

export function familyColor(name) {
  return FAMILY_COLORS[name] || '#94a3b8';
}
