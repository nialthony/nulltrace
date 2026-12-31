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
