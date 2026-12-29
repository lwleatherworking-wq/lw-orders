# LW Orders

The order manager for LW Leatherworking.

- `public/` is the app itself, used on the PC and inside the Android app.
- `src/` is the online service behind it. It runs on Cloudflare Workers, talks to Shopify and keeps devices in step.
- `android/` is the Android app. GitHub builds it and puts each version on the Releases page.

No orders, customer details or keys are stored in this repository. Keys live in GitHub's Actions secrets.

## What's new

The app's **More → What's new** page lists every change, from `CHANGES` near `renderChanges` in `public/app.js`. When you change the app, add a plain-English line there: under the new app version if the Android app is rebuilt, otherwise under an "Online" entry.

Google Drive backups use the GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET Actions secrets (optional). The OAuth client's redirect URI is https://lw-orders.lwleatherworking.workers.dev/google/back, and its consent screen must be "In production" (Google Auth Platform → Audience → Publish app), or Google ends the connection after 7 days.

## Customer emails

A script the owner pastes into Google Apps Script (`src/gmail-script.js`) posts emails to `/mail/in` with its own key; the service never has access to the mailbox. `src/mail.js` stores them in the FILES database, outside the nightly backups because the originals stay in Gmail. `public/mail.js` decides which quote or order each conversation belongs to.
