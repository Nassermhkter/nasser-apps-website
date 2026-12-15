# Nasser Apps

Personal application storefront with an administrator dashboard, Supabase-backed content management, and private Cloudflare R2 storage for APK releases.

## Technology
- Node.js and Express for local development.
- Static HTML, CSS, and JavaScript storefront and admin interface.
- Supabase Auth and PostgreSQL for application catalog and settings.
- Private Cloudflare R2 object storage for APK releases.
- Vercel serverless API routes and static production deployment.

## Local setup
Requirements: Node.js 20+ and npm.

1. Install dependencies: `npm install`.
2. Copy `.env.example` to `.env` and add the required values.
3. Start the local server: `npm run dev`.
4. Open `http://localhost:3000`.

Never commit `.env` or real credentials.

## Build and validation
- `npm run lint` checks JavaScript syntax for server, API, and browser modules.
- `npm run build` runs lint and creates the static `dist/` output.
- Vercel build command: `npm run build`.
- Vercel output directory: `dist`.

## Environment variables
| Variable | Purpose |
|---|---|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Public browser key for permitted reads/auth |
| `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SECRET_KEY` | Server-only privileged operations |
| `R2_ENDPOINT` | Cloudflare account S3 endpoint |
| `R2_ACCESS_KEY_ID` | R2 access key ID |
| `R2_SECRET_ACCESS_KEY` | R2 secret access key |
| `R2_BUCKET_NAME` | Private APK bucket |
| `R2_REGION` | Normally `auto` |
| `ANALYTICS_HASH_PEPPER` | Optional analytics privacy pepper |
| `APP_TELEMETRY_SIGNING_SECRET` | Optional telemetry signing secret |
| `APP_TELEMETRY_SIGNING_KEYS` | Optional JSON map of app IDs to signing secrets |
| `ANDROID_APP_REGISTRY_JSON` | Optional trusted Android app registry override |

Never expose service-role keys, R2 credentials, or telemetry secrets in browser JavaScript or public responses.

## APK uploads and downloads
- Admin creates short-lived, server-generated R2 upload URLs.
- APK files upload directly from the browser to the private R2 bucket.
- The upload flow verifies object size before publishing a release.
- Existing Supabase APK URLs remain supported.
- Canonical download and update endpoints remain `/api/download` and `/api/app-update`.
- Keep the R2 bucket private and configure its CORS policy for the production and preview origins.

## Supabase migrations
Run only the migration explicitly required for a feature from the Supabase SQL Editor after reviewing it. Committing a SQL file to GitHub does not execute it in Supabase. Do not expose privileged keys or bypass RLS.

## Release safety
- Test a Vercel Preview before promoting a release to Production.
- Verify catalog loading, admin authentication, social links, design settings, APK upload verification, downloads, and update checks.
- Never remove old APK objects while published releases still reference them.
- Do not change app IDs, package names, database IDs, or existing download URLs as part of performance work.
