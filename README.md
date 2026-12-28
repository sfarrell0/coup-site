# Coup

A mobile-first, client-side game with trained AI opponents, spectator mode and decision replay. Each mode downloads its own model on demand.

Run `python -m http.server 8047 --directory browser --bind 127.0.0.1` and open http://127.0.0.1:8047/.

## Cloudflare Pages

Connect the main branch. Use no framework preset, build command `exit 0`, and output directory `browser`. Add coup.samfarrell.dev under Custom domains after the first successful deployment.

The browser directory contains the complete static release. Photo credits appear in the training panel.
