# NULLTRACE Threat Model

Honest limits, written down. A privacy product that hides its limits is
marketing, not privacy.

## What NULLTRACE protects

- Your IP from every destination the agent talks to: BSC and opBNB RPC,
  price APIs, the LLM provider, and Telegram itself. They see a Nym mixnet
  exit, shared with other mixnet users.
- Linkability across requests: five Sphinx hops, per-hop delays, and cover
  traffic break timing and volume correlation that defeats a VPN.
- Accidental leaks: the fail-closed guard refuses any direct connection
  before DNS, so a buggy library cannot silently phone home.

## What it does not protect

- The entry gateway sees your IP connect to Nym. It does not see what you
  ask, but it knows you use the mixnet.
- On-chain data is public. Your wallet address, balances, and transactions
  are visible to everyone forever. Mixnet privacy is network privacy, not
  chain privacy.
- One exit per session can correlate requests within that session. A
  destination that sees many requests from one exit in a short window can
  guess they belong together, though not to whom.
- Telegram sees your account and the chat content. The agent's polling is
  private; your side of Telegram is still Telegram.
- The LLM provider sees your prompt content. It does not see your IP.
- A global passive adversary watching both ends for long enough can still
  correlate statistically. Mixnets raise the cost enormously; nothing
  makes it zero.

## Key custody

Per-user testnet keys are encrypted at rest with AES-256-GCM under an
operator secret and decrypted only in memory to sign. This is a testnet
agent; never fund a NULLTRACE wallet with mainnet value you cannot lose.
