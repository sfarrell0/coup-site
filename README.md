# Coup

Mobile-first Coup with trained agents, spectator mode and decision replay. Each mode downloads its model on demand. Inference runs locally.

Run `npx wrangler dev` from the repository root for a local game and leaderboard. A static server pointed at browser/ supports offline scoring only.

## Deployment

Cloudflare Workers Builds deploys main to coup.samfarrell.dev. Run `npx wrangler deploy` from the root to deploy manually. Keep wrangler.json and its SQLite Durable Object migrations with the Worker.

The optional leaderboard accepts self-reported results. A random device identifier, match identifier, mode, nickname and win flag are submitted after opting in. Today resets at midnight in America/Los_Angeles. Five games qualify a player for win-rate sorting. Clearing browser storage starts a separate record. Past scores remain public after opting out.
