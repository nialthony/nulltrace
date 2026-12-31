![NULLTRACE](assets/banner-github-1280x640.png)

# NULLTRACE

**Your agent. No trace.**

A private Telegram AI agent for BNB Chain. Every outbound request the
agent makes, BNB Chain RPC, price APIs, transaction broadcast, even the
LLM call, is routed through the Nym mixnet. A fail-closed bypass guard
refuses any direct connection that would leak your IP, and the agent
generates its own routing report as proof.

Built for the BNB Chain Privacy Hackathon, Nym Network track.

## Verified live (2026-12-31)
- Mixnet tunnel up in ~40 s (`@nymproject/mix-fetch` 3.1.2)
- Exit IP via mixnet differs from direct IP
- BSC `eth_blockNumber` answered through the mixnet in ~5.7 s

## Run the probe
```bash
npm install
node src/probe.mjs
```

## How it works
- `src/probe.mjs` — tunnel, exit-IP echo, BSC RPC through the mixnet
- `src/guard.mjs` — fail-closed guard: direct DNS/TCP refused after arming
- `src/report.mjs` — four-section routing report from the flow log

MIT
