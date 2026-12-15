# Nasser Apps

Nasser Apps is a personal application storefront with an administration dashboard, Supabase-backed content management, and private Cloudflare R2 storage for APK releases.

## Technology

- Node.js and Express for local development.
- Static storefront and administrator UI.
- Supabase Auth, PostgreSQL, and Storage.
- Cloudflare R2 private object storage for APK files.
- Vercel serverless API routes.
- GitHub for source control.

## Requirements

- Node.js 20 or newer.
- npm.
- Supabase project credentials.
- Cloudflare R2 credentials for APK upload and download tests.

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your local values. Do not commit the `.env` file.

3. Start the local server:

   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000`.

The local Express server mounts the same API modules used by Vercel, including the R2 upload, verification, and download handlers. Request bodies are not pre-parsed so the shared `readJsonBody` helper and telemetry signature verification can read the raw request stream.

## Build and checks

Run the syntax checks:

```bash
npm run lint
```

Create the static build:

```bash
npm run build
```

The build runs lint first, then copies the storefront and admin files into `dist/`.

## Environment variables

| Variable | Purpose |
|---|---|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Public key used for browser/public reads |
| `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SECRET_KEY` | Server-only access for protected analytics operations |
| `R2_ENDPOINT` | Cloudflare account S3 endpoint |
| `R2_ACCESS_KEY_ID` | R2 S3 access key ID |
| `R2_SECRET_ACCESS_KEY` | R2 S3 secret access key |
| `R2_BUCKET_NAME` | Private R2 bucket name |
| `R2_REGION` | Normally `auto` |
| `ANALYTICS_HASH_PEPPER` | Optional server-side privacy hash pepper |
| `APP_TELEMETRY_SIGNING_SECRET` | Optional single-app telemetry signing secret |
| `APP_TELEMETRY_SIGNING_KEYS` | Optional JSON map of app IDs to telemetry signing secrets |
| `ANDROID_APP_REGISTRY_JSON` | Optional trusted Android app registry override |

Never expose service-role keys, R2 credentials, or telemetry signing secrets in browser JavaScript or public responses.

## APK upload and download

- The admin panel creates short-lived, server-generated R2 upload URLs.
- APK files are uploaded directly from the browser to the private R2 bucket.
- The admin upload flow verifies the uploaded object size before the release can be saved.
- If R2 upload cannot complete, the admin flow uses the existing Supabase TUS upload path as a verified fallback.
- Existing Supabase APK URLs remain supported.
- Automatic app updates continue to use the canonical `/api/app-update` and `/api/download` endpoints.
- Keep the R2 bucket private. Browser uploads require the production and Preview origins in the bucket CORS policy.

## Vercel

- Build command: `npm run build`.
- Output directory: `dist`.
- API handlers are in `api/`.
- Configure Supabase and R2 environment variables in the Vercel environments where the code will run.
- Deploy and test a Preview before promoting changes to Production.

## Release safety

- Never publish an APK version until its upload and object-size verification have succeeded.
- Do not delete old Supabase APK objects while any published release still references them.
- Do not change Android package names or trusted app IDs as part of a storage migration.
- Do not commit `.env`, credentials, or generated local files.
