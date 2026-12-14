// AI Analyst assistant.
// Privacy rule from the proposal: only AGGREGATED statistics are sent to the
// LLM - counts, top families, top source IPs. Raw flows never leave the browser.
// Without an API key, a local template engine answers from the same aggregates.

export function summariseStats(verdicts, analyst) {
  const total = verdicts.length;
  const attacks = verdicts.filter((v) => v.isAttack);
  const byFamily = {};
  const byIp = {};
  for (const v of attacks) {
    byFamily[v.verdict] = (byFamily[v.verdict] || 0) + 1;
    byIp[v.srcIp] = (byIp[v.srcIp] || 0) + 1;
  }
  const topFamilies = Object.entries(byFamily).sort((a, b) => b[1] - a[1]);
  const topIps = Object.entries(byIp).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const confirmed = Object.values(analyst || {}).filter((s) => s === 'confirmed').length;
  const dismissed = Object.values(analyst || {}).filter((s) => s === 'dismissed').length;
  return {
    total,
    attackCount: attacks.length,
    benignCount: total - attacks.length,
    attackRate: total ? attacks.length / total : 0,
    topFamilies,
    topIps,
    confirmed,
    dismissed,
  };
}

function statsText(stats, demo) {
  const fam = stats.topFamilies.map(([f, c]) => `${f}: ${c}`).join(', ') || 'none';
  const ips = stats.topIps.map(([ip, c]) => `${ip} (${c} alerts)`).join(', ') || 'none';
  return [
    `Flows analysed: ${stats.total}`,
    `Attacks detected: ${stats.attackCount} (${(stats.attackRate * 100).toFixed(1)}%)`,
    `Benign flows: ${stats.benignCount}`,
    `Attack families: ${fam}`,
    `Top source IPs: ${ips}`,
    `Analyst-confirmed alerts: ${stats.confirmed}, dismissed as false alarms: ${stats.dismissed}`,
    demo ? 'Note: this is synthetic demo data, not real model output.' : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function templateAnswer(question, stats, demo) {
  const q = question.toLowerCase();
  const topFam = stats.topFamilies[0];
  const topIp = stats.topIps[0];
  if (stats.total === 0) {
    return 'No traffic has been analysed yet. Upload a flow CSV on the Analyse page (or load the demo data), then ask me again.';
  }
  if (q.includes('summar') || q.includes('overview') || q.includes('report') || q.includes('hour')) {
    return `Summary: ${stats.total.toLocaleString()} flows analysed, ${stats.attackCount.toLocaleString()} attacks (${(stats.attackRate * 100).toFixed(1)}%). ${
      topFam ? `The dominant threat is ${topFam[0]} with ${topFam[1].toLocaleString()} alerts.` : 'No attack family dominates.'
    } ${topIp ? `Most alerts come from ${topIp[0]} (${topIp[1].toLocaleString()}).` : ''} ${
      demo ? 'This is synthetic demo data.' : ''
    }`;
  }
  if (q.includes('ip') || q.includes('block') || q.includes('source')) {
    if (!topIp) return 'No attacking source IPs in the current data.';
    const list = stats.topIps.map(([ip, c]) => `- ${ip}: ${c.toLocaleString()} alerts`).join('\n');
    return `Top attacking source IPs:\n${list}\nRecommendation: rate-limit ${topIp[0]} first and watch whether alerts drop; block it if the attack continues. The system never blocks automatically - the analyst decides.`;
  }
  if (q.includes('false') || q.includes('alarm') || q.includes('accuracy') || q.includes('trust')) {
    const judged = stats.confirmed + stats.dismissed;
    return judged
      ? `Of the alerts you judged, ${stats.confirmed} were confirmed and ${stats.dismissed} dismissed as false alarms (${((stats.dismissed / judged) * 100).toFixed(0)}% false-alarm share among judged alerts). On the held-out test days the binary model raised roughly 2-17 false alarms per 1,000 benign flows depending on the threshold.`
      : 'No alerts have been confirmed or dismissed yet. Use the Confirm / Dismiss buttons on alerts and I will track the false-alarm rate here. On the held-out test days the model raised roughly 2-17 false alarms per 1,000 benign flows depending on the threshold.';
  }
  if (q.includes('recommend') || q.includes('action') || q.includes('do') || q.includes('next')) {
    return `Recommended actions:\n1. ${topIp ? `Rate-limit ${topIp[0]}, the top source (${topIp[1].toLocaleString()} alerts).` : 'Keep monitoring.'}\n2. ${
      topFam ? `Investigate the ${topFam[0]} activity first - it is the largest family.` : 'No dominant family to investigate.'
    }\n3. Confirm or dismiss a sample of alerts so the false-alarm rate can be measured.\n4. Remember the known blind spots: Bot and Infiltration attacks were not detected as unseen attacks in testing.`;
  }
  if (q.includes('bot') || q.includes('infiltration') || q.includes('miss') || q.includes('blind')) {
    return 'Known blind spots from the evaluation: Bot was the weakest family (few flows, overlaps benign traffic), and Bot plus Infiltration were not detected at all when they appeared as unseen attacks on the Thursday-Friday test days. Treat a clean dashboard as "no known-pattern attacks", not proof of safety.';
  }
  return `Current picture: ${stats.attackCount.toLocaleString()} attacks out of ${stats.total.toLocaleString()} flows (${(stats.attackRate * 100).toFixed(1)}%). ${
    topFam ? `Largest family: ${topFam[0]} (${topFam[1].toLocaleString()}).` : ''
  } Ask me for a summary, top source IPs, false-alarm rate, or recommended actions. (Add a Cohere API key in Models & Settings for free-form AI answers.)`;
}

export async function askAnalyst(question, stats, { apiKey, demo }) {
  if (!apiKey) {
    return { text: templateAnswer(question, stats, demo), source: 'template' };
  }
  const system = [
    'You are the AI analyst assistant inside Sentinel, an explainable network intrusion detection dashboard.',
    'Answer concisely and practically for a security analyst. You only receive aggregated statistics, never raw flows.',
    'The detector suggests actions but never blocks automatically; the analyst decides.',
    'Known limitations: Bot and Infiltration attacks may be missed as unseen attacks; headline scores may partly reflect an attacker-host shortcut in the CIC-IDS2017 dataset.',
    '',
    'Current aggregated statistics:',
    statsText(stats, demo),
  ].join('\n');

  const res = await fetch('https://api.cohere.com/v2/chat', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'command-a-03-2025',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: question },
      ],
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Cohere API error ${res.status}. Check the API key in Models & Settings. ${detail.slice(0, 160)}`);
  }
  const data = await res.json();
  const text =
    data?.message?.content?.map((c) => c.text).filter(Boolean).join('\n') ||
    data?.text ||
    'The AI analyst returned an empty answer.';
  return { text, source: 'cohere' };
}
