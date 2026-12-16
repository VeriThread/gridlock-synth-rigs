# GRIDLOCK // SYNTH-RIGS

**Not mining. Just receipts.** Production-shaped mock prototype of an ad-funded idle rig game. No real ads/offers/money/payout in this build — every $ is simulated.

## Run
```bash
npm install
npm test
npm start
```
Open http://localhost:3000. Health: `/health`. Dev drawer: `/?dev=1`.

## v2 (2026-12-15, Grok/Copilot/Claude/Gemini synthesis)
- Guest auto-session (cookie), starter rig already ticking; idle soft credits accrue server-side, 10h cap, no late penalty
- One primary CTA (guided first Core → first contract → first settle → quest), compact status strip, pending/cashable split
- Bottom tabs: Rig / Contracts / Pot / Ranks (simulated rivals, ranked by Power never spend)
- Wear reduces Effective Power; repair cost scales with wear; Eco/Balanced/Overdrive real tradeoffs (power/heat/wear-per-settle)
- Settle once per UTC day with receipt reveal; mock contracts daily-capped
- **Hybrid pot:** 40% completer + 20% community pot = 60% players, 25% margin, 15% reversal reserve
- Ledger+receipts merged with Pending/Cashable/Reversed/Receipts filters; reversals shown, never deleted
- Synergy preview + linked-bay highlights, quests, mock cosmetics shop (style only, zero power), shareable receipt
- Pages: `/help` (how money works, honest rate), `/receipts` (sample public receipts), `/corrections`
- Founder-test exclusion flag enforced in code ($0 credited, no cash-out); private `/api/admin` stub (ADMIN_TOKEN)
- Metrics events (`/api/metrics`, per-state event log); reduced-motion + optional haptics

## Architecture
- Frontend: static mobile-first game in `public/`
- Backend: Node HTTP API in `src/server.js`; rules in `src/game.js`
- Storage: memory fallback; Postgres when `DATABASE_URL` is set (`game_state`, `postbacks`); old states migrated on read
- Auth: guest cookie placeholder; founder test via UI toggle / `POST /api/demo-login`
- Postbacks: `POST /api/postbacks/:network`, HMAC-SHA256 `x-signature` over raw JSON using `POSTBACK_SECRET`; `test:true` allowed outside production. Idempotent by `tx_id`, records reversal status, credits nothing.
- Railway: Dockerfile + `railway.json`, healthcheck `/health`, `PORT` from platform. Live: https://gridlock-synth-rigs-production.up.railway.app/

## Economy guardrails
Holds: video 7d, install 30d, survey 45d, trial 60d. Mock cash-out minimum $5. No dark patterns: no near-miss, no expiring earned rewards, no streak punishment, no paid power.

## Launch gates
Own domain, entity/tax/payment route, written network approval disclosing USDC cash-outs (ayeT/Prodege first — only ones expressly allowing monetary rewards), counsel review, real auth/KYC/fraud controls, beta validation. Founder must never complete live offers on own walls for cashable rewards.
