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

## Run
```bash
npm install
node src/probe.mjs        # tunnel + exit IP + BSC RPC proof
cp .env.example .env      # add TELEGRAM_BOT_TOKEN from @BotFather
node --env-file=.env src/bot.mjs
```

Bot commands: `/balance <address>`, `/price`, `/block`, `/status`,
`/report` (routing report generated from the agent's own flow log),
`/wallet` (agent testnet wallet and balance), `/send <address> <amount>`
(testnet tBNB, signed locally, broadcast through the mixnet).

## How it works
- `src/probe.mjs` — tunnel, exit-IP echo, BSC RPC through the mixnet
- `src/guard.mjs` — fail-closed guard: direct DNS/TCP refused after arming
- `src/report.mjs` — four-section routing report from the flow log
- `src/agent.mjs` — agent core: tunnel, guard, flow log, viem over mixFetch
- `src/bot.mjs` — Telegram bot (grammY)

MIT

## Routing report

Full four-part report with live numbers: [ROUTING_REPORT.md](ROUTING_REPORT.md). Website: https://nialthony.github.io/nulltrace/

## On-chain identity

NULLTRACE is ERC-8004 agent **#3536** in the BSC testnet identity registry (`0x8004A818BFB912233c491871b3d84c89A494BD9e`), registered with a transaction broadcast through the Nym mixnet: https://testnet.bscscan.com/tx/0x40bcc754f667ff57236d39a9d34cc2f81f8cb7488d94f3d6be1dd3b46327801c
