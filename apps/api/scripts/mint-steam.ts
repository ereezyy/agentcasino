/**
 * Mint the $STEAM SPL token on Solana.
 *
 *   pnpm --filter @agentcasino/api mint:steam
 *
 * Requires (in .env):
 *   SOLANA_RPC_URL, SOLANA_CLUSTER,
 *   SOLANA_MINT_AUTHORITY_KEYPAIR  (path to a keypair JSON — keep OUT of git),
 *   STEAM_TOKEN_DECIMALS
 *
 * Prints the new mint address. Put it in STEAM_MINT_ADDRESS afterwards.
 * Devnet only until Eddy signs off on mainnet.
 */
import { readFileSync } from "node:fs";
import {
  Connection,
  Keypair,
  clusterApiUrl,
} from "@solana/web3.js";
import { createMint } from "@solana/spl-token";

function loadKeypair(path: string): Keypair {
  const secret = JSON.parse(readFileSync(path, "utf8")) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(secret));
}

async function main() {
  const rpc =
    process.env.SOLANA_RPC_URL ?? clusterApiUrl("devnet");
  const cluster = process.env.SOLANA_CLUSTER ?? "devnet";
  const keypairPath = process.env.SOLANA_MINT_AUTHORITY_KEYPAIR;
  const decimals = Number(process.env.STEAM_TOKEN_DECIMALS ?? "9");

  if (cluster === "mainnet-beta") {
    throw new Error(
      "Refusing to mint on mainnet-beta from a script. Get explicit sign-off first.",
    );
  }
  if (!keypairPath) {
    throw new Error("SOLANA_MINT_AUTHORITY_KEYPAIR is not set.");
  }

  const payer = loadKeypair(keypairPath);
  const connection = new Connection(rpc, "confirmed");

  console.log(`Cluster:   ${cluster}`);
  console.log(`RPC:       ${rpc}`);
  console.log(`Authority: ${payer.publicKey.toBase58()}`);
  console.log(`Decimals:  ${decimals}`);
  console.log("Minting $STEAM…");

  const mint = await createMint(
    connection,
    payer,
    payer.publicKey, // mint authority
    payer.publicKey, // freeze authority
    decimals,
  );

  console.log("\n✅ $STEAM mint created:");
  console.log(mint.toBase58());
  console.log("\nSet STEAM_MINT_ADDRESS to this value in your .env.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
