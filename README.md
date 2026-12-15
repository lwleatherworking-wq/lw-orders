# LW Orders

The order manager for LW Leatherworking.

- `public/` is the app itself, used on the PC and inside the Android app.
- `src/` is the online service behind it. It runs on Cloudflare Workers, talks to Shopify and keeps devices in step.
- `android/` is the Android app. GitHub builds it and puts each version on the Releases page.

No orders, customer details or keys are stored in this repository. Keys live in GitHub's Actions secrets.
