# Callboard

An installable web app for tracking casting calls. Plain HTML, CSS and JavaScript in `public/`, with no build step.

- `public/logic.js`: fit, clash and date rules, and reading a pasted listing. Tested by `npm test`.
- `public/store.js`: saving. Uses Supabase when `public/config.js` is filled in, otherwise this device only.
- `supabase/migrations/`: tables, row security, and the invited-email list (`private.allowed_emails`).
- `netlify/functions/daily-checkin.mjs`: keeps the free database from going idle.

Local run: `npm start`, then open http://localhost:4173.

Netlify publishes `main`. This repository is public, so never commit passwords, secret keys or personal details; the publishable key in `public/config.js` is meant to be seen.
- `netlify/functions/equity.mjs`: the Equity audition list. Reads the public BroadwayWorld list at most twice a day and keeps only the basics and a link. `/api/equity?status` shows if it is working.
