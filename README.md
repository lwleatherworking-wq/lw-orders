# LW Orders

LW Orders is the order manager for LW Leatherworking. `public/` is the app, `src/` is the online service behind it. It runs on Cloudflare Workers and keeps the phone and PC in step.

No orders, customer details or keys are stored in this repository. Keys live in GitHub's Actions secrets and are passed to Cloudflare when the service is published.
