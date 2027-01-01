// Routing report generator: the four sections the Nym track asks for,
// produced from the agent's own flow log.
export function routingReport({ flows, directIp, mixnetIp, blocked }) {
  const rows = flows.map(f => `| ${f.name} | ${f.target} | ${f.route} | ${f.ms} ms |`).join('\n');
  return `# NULLTRACE Routing Report

## 1. Outbound flows
| Flow | Target | Route | Latency |
|---|---|---|---|
${rows}

## 2. Source IP evidence
- Direct: ${directIp}
- Via Nym mixnet: ${mixnetIp}

## 3. Bypass check
Direct connections refused by the fail-closed guard: ${blocked.length}
${blocked.map(b => `- ${b.type}: ${b.host}`).join('\n') || '- none attempted'}

## 4. Latency
${flows.map(f => `- ${f.name}: ${f.ms} ms via ${f.route}`).join('\n')}
`;
}

// Telegram HTML version: same four sections, formatted for chat.
export function routingReportHtml({ flows, directIp, mixnetIp, blocked }, esc) {
  const flowLines = flows.map(f =>
    `• <b>${esc(f.name)}</b> → <code>${esc(f.target)}</code>\n  ${esc(f.route)} · ${f.ms} ms`).join('\n');
  const blockedLines = blocked.length
    ? blocked.map(b => `• ${esc(b.type)}: <code>${esc(b.host)}</code>`).join('\n')
    : '• none attempted';
  return `<b>NULLTRACE Routing Report</b>\n\n` +
    `<b>1. Outbound flows</b>\n${flowLines || '• none yet'}\n\n` +
    `<b>2. Source IP evidence</b>\n• Direct: <code>${esc(directIp)}</code>\n• Via Nym mixnet: <code>${esc(mixnetIp)}</code>\n\n` +
    `<b>3. Bypass check</b>\nDirect connections refused by the fail-closed guard: <b>${blocked.length}</b>\n${blockedLines}\n\n` +
    `<b>4. Latency</b>\n${flows.map(f => `• ${esc(f.name)}: ${f.ms} ms via ${esc(f.route)}`).join('\n') || '• none yet'}`;
}
