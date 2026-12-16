# GRIDLOCK // SYNTH-RIGS

Production-shaped mock prototype of an ad-funded idle rig game. Fake mining, transparent reward-pot receipts, no real ads/offers/money/payout in this build.

## Run
```bash
npm install
npm test
npm start
```
Open http://localhost:3000. Health: `/health`.

## Architecture
- Frontend: static mobile-first game in `public/`
- Backend: Node HTTP API in `src/server.js`
- Game rules: `src/game.js` (grid, synergies, heat/throttle, sqrt Effective Power, mock contracts, pot split, pending ledger)
- Storage: memory fallback; Postgres when `DATABASE_URL` is set (`game_state`, `postbacks`)
- Auth: demo placeholder only (`POST /api/demo-login`)
- Postbacks: `POST /api/postbacks/:network`, HMAC-SHA256 `x-signature` over raw JSON using `POSTBACK_SECRET`; `test:true` allowed outside production. Idempotent by `tx_id`, records reversal status, credits nothing.
- Railway: Dockerfile + `railway.json`, healthcheck `/health`, `PORT` from platform.

## Economy guardrails
Offer gross split: 60% player pending, 25% company margin, 15% reversal reserve. Holds: video 7d, install 30d, survey 45d, trial 60d. Mock cash-out minimum $5.

## Launch gates
Own domain, entity/tax/payment route, written network approval disclosing USDC cash-outs, counsel review, real auth/KYC/fraud controls, and beta validation. Founder may play/mock-test but must not complete live offers on own walls for cashable rewards.
