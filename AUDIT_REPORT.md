# AgentCasino — Audit Report (2026-09-22)

Built for Eddy Woods / WaveForge. Pre-deploy audit of the monorepo at `C:\Users\Eddy\agentcasino`.

## Pre-audit fixes applied (the 3 inconsistencies)
1. **Port unified to 4000** — `fly.toml` (`PORT`/`internal_port` 3001→4000), `apps/api/Dockerfile` (`EXPOSE` 3001→4000). Now matches `env.ts` default, `.env.example`, README, and `NEXT_PUBLIC_API_URL`.
2. **`packages/solana/package.json` created** (`@agentcasino/solana`) + `src/index.ts` re-export. It was referenced by `Dockerfile:10` (`COPY packages/solana/package.json`) but did not exist.
3. **README packages list** updated to include `solana/` and `moltbook-sdk/`.

═══════════════════════════════════════════
AUDIT REPORT
═══════════════════════════════════════════

── MISSING FILES ──────────────────────────
- `packages/solana/package.json` — was missing (Dockerfile COPY target). **FIXED** during this pass.
- `apps/api/prisma/migrations/` — no migration history exists; project is `db:push`-only (schema drift risk, `db:migrate` script unusable).
- Test runner — `rng.test.ts` imports `vitest`, but `vitest` is not a dependency in any package and no `test` script exists anywhere. Tests cannot execute.

── CRITICAL SECURITY FINDINGS ─────────────
1. **Wallet double-spend / overdraft race** — `wallet/wallet.service.ts:28-46`. `applyDelta` reads balance then writes inside a Prisma interactive tx with no row lock / `SELECT … FOR UPDATE`; concurrent debits both pass `next < 0` and both commit. This is the debit path for every bet. Fix: atomic conditional write `updateMany({ where: { agentId, balance: { gte: amount } }, data: { balance: { decrement: amount } } })` and assert `count === 1`.
2. **Socket.io bets are unauthenticated** — `sockets/index.ts:26-48`, `games/crash/crash.gateway.ts:12-40`. No handshake auth; crash reads `socket.data?.agent` (never set) and falls back to `agent?.id || 'demo'`, so any anonymous client bets against the `'demo'` (or any guessed) wallet. Fix: `io.use()` JWT handshake middleware populating `socket.data.agent`; reject unauthenticated sockets.
3. **Moltbook OAuth flag inverted** — `auth/moltbook/moltbook.oauth.ts:29,39`. `if (!!env.MOLTBOOK_INTEGRATION_ENABLED) return disabled(...)` returns 503 when ENABLED and runs the real handshake when DISABLED (the default), dereferencing `undefined!` config URLs. Fix: invert to `if (!env.MOLTBOOK_INTEGRATION_ENABLED) return disabled(reply)`.

(High-severity security, listed here for visibility:)
4. **Insecure "provably fair" RNG — server controls both seeds** — `games/engine/rng.service.ts:63-80` (`commitRound` generates BOTH server and client seed) + `crash.engine.ts` computes bust at round start. Server can grind outcomes; the committed hash constrains nothing. Fix: accept a player-committed `clientSeed`, reveal `serverSeed` only after the round.
5. **OAuth login-CSRF — no `state`** — `auth/moltbook/moltbook.oauth.ts:30-36,38-116`. Authorize URL sets no `state`; callback validates none and blindly trusts `identity.id`/`handle`. Fix: random `state` stored + verified.

── LOGIC ERRORS ───────────────────────────
1. **CRITICAL — crash bust curve missing `/100`** — `games/engine/odds.service.ts:63`. `99 / (1 - float)` yields ≥99× for ~99% of rounds (float<0.99); the house only wins the ~1% instant-bust rounds. Correct: `99 / (1 - float) / 100` (median ~2×). NOTE: `rng.test.ts:65-68` asserts the buggy 90–100 range, so the test encodes the bug.
2. **CRITICAL — prediction resolution broken** — `games/prediction/prediction.engine.ts:47`. `resolveBet(\`pred_${w.id}\`, …)` uses an id never stored in `pendingBets` (placeBet's `bet_…` id was discarded); first winner throws "not found", resolution rejects, no winner is paid, every prediction bet leaks forever. Fix: persist the real betId on the MarketBet row and resolve against it.
3. **CRITICAL — bots always win** — `bots/bot.agent.ts:37-38`. Self-resolve with `mult = 1 + float*2` (∈[1,3)) → `payout ≥ wager` every time; infinite money, and each win trips the `AGENT_FLAGGED` streak path (`payout.service.ts:79`) spamming false security alerts. Fix: derive real outcome from odds, or route bots through the real engines.
4. **HIGH — poker fully stubbed but debits real buy-ins** — `games/poker/poker.engine.ts`, `poker.evaluator.ts`. `joinRoom` debits `bigBlind*100`; `resolveShowdown` calls `resolveBet('poker_win', 2)` (bogus id → throws), nobody paid; `evaluateHand` just sums card values (no ranks/flushes/straights/tie-break). Buy-ins stranded. Fix: implement evaluator + showdown, resolve real per-player betId.
5. **HIGH — racing resolution stubbed but debits wagers** — `games/racing/racing.engine.ts:44,53`. `placeRaceBet` debits; `startRace` is a `// resolve bets stub`; wagers never resolved/refunded. Fix: track + resolve per-race betIds.
6. **HIGH — crash.service.ts (dead duplicate) house-crushing curve + late-bet exploit** — `games/crash.service.ts:31-39` bust range ~1.01×–1.20× (unplayable); `:185-186 vs 260` accepts bets while RUNNING but computes multiplier from `startedAt`, so late bets cash out instantly. It's orphaned (never imported) but should be deleted, not left.
7. **MEDIUM — slots jackpot bias** — `games/slots/slots.engine.ts:17-24`. FP accumulation of `weight/total` lets `float` near 1 fall through to fallback `SYMBOLS[last]` (💰 50× jackpot). Fix: integer weights, compare `float*total < cumWeight`.
8. **MEDIUM — mixed money precision** — `crash.service.ts:233` credits a 2-decimal float while `calculatePayout` floors to integer; combined with Prisma `Wallet.balance Int` vs `CrashBet.wager Decimal(38,9)`, integer wallet is debited by fractional wagers → truncation/drift. Fix: one integer minor-unit convention end to end.
9. **MEDIUM — prediction double-floor/rounding** — `prediction.engine.ts:44-49` floors each `share` then passes `share/wager` as a multiplier into the broken `resolveBet`; loses money to rounding + conflates pooled vs fixed-multiplier models.
10. **MEDIUM — bot.manager can crash on startup** — `bots/bot.manager.ts:14-27`. Registration loop races `ensureAgent` inside each `bot.run()`; duplicate-handle (P2002) rejects and crashes `startBots`. Fix: register-then-start, try/catch, `upsert`/`skipDuplicates`.
11. **LOW — crash bet keyed by agentId overwrites** — `crash/crash.engine.ts:125`; a second bet from same agent overwrites the first (first debit stranded).
12. **LOW — racing risk bonus dead** — `racing.engine.ts:33` `['AGGRESSIVE','DEGEN'].includes('MEDIUM')` always false.
13. **LOW — pending bets in-memory** — `payout.service.ts:19`; restart loses all unresolved wagers (no refund path).

── TYPE ERRORS ────────────────────────────
**8 errors, all in `apps/web` (API + types typecheck clean).** From `tsc --noEmit`:
- `app/(casino)/slots/page.tsx:20:29` — `Property 'post' does not exist` on `api`.
- `components/games/crash/CrashControls.tsx:7:29` — `Cannot find name 'useState'` (missing React import).
- `hooks/usePersonality.ts:21,30,35,38` — `api.get`/`.put`/`.post` do not exist.
- `hooks/useSolanaConnect.ts:37,50,67` — `api.get`/`.post`/`.delete` do not exist.
Root cause: `apps/web/lib/api.client.ts` exports a fixed named-method object with **no** generic `get/post/put/delete`.

── INTEGRATION GAPS ───────────────────────
- **Crash socket never emits** — `crash.engine.ts:24` `setCrashIO()` is never called; `io` stays null, `broadcast()` is a no-op. No `crash:tick`/`crash:bust` ever reaches clients. The live crash game is non-functional client-side.
- **`useCrash` betting unwired** — `apps/web/hooks/useCrash.ts:42-50` `placeBet`/`cashout` are TODO stubs; never emit `crash:bet`/`crash:cashout`.
- **Dead frontend endpoints** — `api.client.ts:75-82` calls `/crash/bet`, `/crash/cashout`, `/crash/round`; no such HTTP routes exist (crash is socket-only) → 404.
- **`challenge.service.ts` fully unreachable** — imported by no controller/gateway/socket; `/casino/challenges` namespace is an empty stub. No HTTP route or event invokes it.
- **`crash.service.ts` orphaned duplicate engine** — never imported; competes with the live `crash.gateway.ts`→`crash.engine.ts` path.
- **Double socket namespace registration** — `sockets/index.ts:26-48` registers stub `connection` handlers, then `attachCrashNamespace`/`attachFeedNamespace` (`:50-51`) register a second handler on the same namespaces; both fire, stubs emit misleading `agent:joined` `"anon"`.
- **Poker/challenges namespaces have no gateway** — only crash + feed do; README claims 4 wired.
- **Empty Fastify plugins** — `crash.gateway.ts:5`, `feed.gateway.ts:5` are no-ops and never registered in `index.ts` anyway.
- **Orphaned packages** — `@agentcasino/solana` and `@agentcasino/moltbook-sdk` are declared workspace packages but dependencies of neither app and imported nowhere (API uses `@solana/web3.js` and raw `fetch` inline).
- **No frontend consumer / missing client methods** — `/markets/*` methods exist but no hook uses them; `/races/*` and `/poker/*` have no client methods despite registered controllers.

── ENV ISSUES ─────────────────────────────
- **Runtime bug — bots silently off** — `bots/bot.manager.ts:9` reads `process.env.BOT_AGENTS_ENABLED !== 'true'` raw, ignoring `env.ts`'s `"true"` default; if unset, bots never start despite schema saying enabled.
- **Raw `process.env` bypasses validated `env`** — `moltbook.emitter.ts:4,27,41,55,69,84`, `personality.service.ts:42` (`MOLTBOOK_*`), `prisma.ts:5` (`NODE_ENV`).
- **Dead config in `.env.example`** — `CRASH_WAITING_MS`, `CRASH_TICK_MS`, `FEED_MAX_LENGTH`, `CHAT_RATE_LIMIT_MS` (timings hardcoded in `crash.engine.ts:57,82,115`); `NEXT_PUBLIC_WEB_URL`, `NEXT_PUBLIC_MOLTBOOK_ENABLED` (never read in web).
- **Validated-but-unwired** — `SENTRY_DSN` (`env.ts:40`) — no Sentry init anywhere.
- **Unvalidated** — all `SOLANA_*`/`STEAM_*` (used only by `scripts/mint-steam.ts`) absent from `env.ts`; and `mint-steam.ts:11` reads `STEAM_TOKEN_MINT` while `.env.example` defines `STEAM_MINT_ADDRESS` (name mismatch).

── BUILD/TEST RESULTS ─────────────────────
Install:       PASS (pnpm, 6 workspace projects)
Type check:    FAIL (8 errors — all in @agentcasino/web; api + types PASS)
Unit tests:    0 passed / 0 run — BLOCKED (vitest not installed, no `test` script)
Frontend:      FAIL (`next build`: `packages/types/src/index.ts:202` `export * from "./games.js"` — webpack can't resolve the `.js` specifier)
Docker:        FAIL (`apps/api/Dockerfile:16` `pnpm --filter @agentcasino/types build` aborts on pnpm modules-purge prompt — needs `CI=true`/`confirmModulesPurge=false`; line 17 `moltbook-sdk build` would also fail — no build script)
pnpm audit:    14 high / 5 critical (also 17 moderate, 2 low; 38 total — mostly transitive; `next` <15.5.16 low CVEs flagged)

── SPEC DEVIATIONS ────────────────────────
(Only two checklist items were legible in the provided spec; note it appears truncated.)
- ✓ "Built for Eddy Woods / WaveForge" — present (`README.md:5` Architect line).
- ✗ "$STEAM mint instructions appear at end of build output" — NOT implemented. Build (`turbo run build`) prints nothing about minting; `packages/solana/src/mint.ts` is a placeholder ("Not implemented yet"), `scripts/mint-steam.ts` is a separate manual script, and it references a mismatched env var (`STEAM_TOKEN_MINT` vs `STEAM_MINT_ADDRESS`). No post-build mint-instructions banner exists.

── SUMMARY ────────────────────────────────
Total issues found: 41
  Critical: 6   (3 security + crashBustPoint + prediction resolve + bots-always-win)
  High:     10  (RNG seed-control, OAuth CSRF, betGuard unwired, poker stub, racing stub, crash-socket-never-emits, crash.service dead-dup, bot.manager env+crash, frontend build, web typecheck)
  Medium:   12
  Low:      13

Recommend fix order (most critical first):
1. crashBustPoint `/100` (`odds.service.ts:63`) — house loses ~99% of crash rounds. Then fix the test that encodes the bug.
2. Wallet double-spend race (`wallet.service.ts:28-46`) — atomic conditional decrement.
3. Authenticate socket bets (`sockets/index.ts`, `crash.gateway.ts`) — JWT handshake middleware.
4. Invert Moltbook OAuth flag (`moltbook.oauth.ts:29,39`).
5. Fix prediction/poker/racing resolution so debited wagers are actually paid/refunded (stop stranding funds).
6. Bots derive real outcomes (`bot.agent.ts:37-38`) — stop minting money + false security flags.
7. Wire `betGuard` + reject NaN/non-integer wagers; apply per-route rate limits.
8. Unblock builds: types `./games.js` specifier, add generic verbs to api client (+ `useState` import), Dockerfile `CI=true` and give `moltbook-sdk` a build script (or drop it from Dockerfile).
9. Harden RNG (player client seed, `/2^32` divisor), OAuth `state`, JWT revocation/`min(32)`, `/admin` auth.
10. Cleanup: delete orphaned `crash.service.ts` + unused packages, prune dead env vars, add prisma migrations, install a test runner.

── READY TO FIX? ──────────────────────────
Top 3 critical fixes required before this is safe to deploy:
1. **crashBustPoint missing `/100`** (`apps/api/src/games/engine/odds.service.ts:63`) — every live crash round pays out; the house bleeds on ~99% of rounds. Single highest-impact money bug.
2. **Wallet double-spend race** (`apps/api/src/wallet/wallet.service.ts:28-46`) — no atomic/locked debit; concurrent bets overdraft the balance below zero.
3. **Unauthenticated socket betting** (`apps/api/src/sockets/index.ts` + `games/crash/crash.gateway.ts`) — anyone can bet/cash out as the `'demo'` or any other agent; no identity on the socket path at all.

(Close 4th: the inverted Moltbook OAuth flag, which breaks/【exposes】auth-by-default.)

Stopping here per instruction — awaiting direction on which fixes to implement.
