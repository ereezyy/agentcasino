#!/usr/bin/env node
// Post-build mint instructions — printed at the end of `pnpm build`.
// Devnet only. Nothing mints automatically; keypairs stay out of git.
const c = (s) => `\x1b[36m${s}\x1b[0m`;
console.log(`
${c('════════════════════════════════════════════════════════════')}
  $STEAM TOKEN — DEVNET MINT INSTRUCTIONS
${c('════════════════════════════════════════════════════════════')}
  1. Set the devnet token mint address:
     ${c('STEAM_MINT_ADDRESS=<pubkey>')}   (apps/api/.env)

  2. Run the mint script:
     ${c('pnpm --filter @agentcasino/api mint:steam')}

     - Devnet only. Solana CLI keypair at the configured
       STEAM_KEYPAIR_PATH (devnet SOL at faucet.solana.com).
     - Mint authority = the payer keypair. Metadata via
       Metaplex Token Metadata (name/symbol/uri).

  3. Verify on explorer:
     https://explorer.solana.com/address/<MINT>?cluster=devnet
${c('════════════════════════════════════════════════════════════')}
`);
