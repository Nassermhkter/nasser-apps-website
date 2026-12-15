# Nasser Apps

Personal app storefront and administration dashboard for Nasser Apps.

## Stack

- Node.js and Express for local development.
- Static storefront and admin UI in `index.html`, `admin.html`, and their JavaScript/CSS assets.
- Supabase Auth, PostgreSQL, and Storage integration.
- Cloudflare R2 private object storage for APK releases.
- Vercel serverless API routes under `api/`.

## Requirements

- Node.js 20 or newer.
- npm.
- A configured Supabase project for live data and admin authentication.
- Cloudflare R2 credentials for R2 upload/download tests.

## Local development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in the local values. Never commit `.env`.

3. Build the static output and start the local Express server:

   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000`.

The local server mounts the same API handler modules used by Vercel. Request bodies are intentionally left as raw streams so the shared JSON parser and telemetry signature validation behave consistently.

## Build and syntax checks

```bash
npm run lint
npm run build
```

The build runs the syntax checks before writing the static output to `dist/`.

## Important environment variables

| Variable | Purpose |
|---|---|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Public key used by the browser and server-side public reads |
| `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SECRET_KEY` | Server-only access for protected analytics and administrative operations |
| `R2_ENDPOINT` | Cloudflare account S3 endpoint; bucket-specific paths are normalized to the account origin |
| `R2_ACCESS_KEY_ID` | R2 S3 access key ID |
| `R2_SECRET_ACCESS_KEY` | R2 S3 secret access key |
| `R2_BUCKET_NAME` | Private R2 bucket name |
| `R2_REGION` | Normally `auto` |
| `ANALYTICS_HASH_PEPPER` | Optional server-side privacy hash pepper |
| `ANDROID_APP_REGISTRY_JSON` | Optional override for the trusted Android app registry |

Do not expose server-side keys in frontend files, browser responses, or Git commits.

## APK storage and download flow

- New APK uploads use short-lived, server-generated R2 presigned URLs.
- The R2 bucket must remain private.
- The browser upload origin must be included in the bucket CORS policy.
- The admin upload flow verifies the uploaded object's size before saving its download link.
- If the R2 browser upload cannot complete, the admin flow falls back to the existing Supabase Storage upload path and verifies the object before accepting it.
- Existing Supabase APK URLs remain valid.
- Public app-update responses continue to return the canonical `/api/download` route.

## Vercel deployment

- Build command: `npm run build`.
- Output directory: `dist`.
- Serverless API routes are discovered from `api/`.
- Configure the required Supabase and R2 environment variables in Vercel for the appropriate environments.
- Deploy a Preview first, verify upload and download flows, then promote the verified commit to Production.

## Safety

- Keep Supabase APK objects until every corresponding R2 replacement has been verified.
- Do not publish a version until its APK has been uploaded and verified.
- Do not make the R2 bucket public.
- Do not commit real environment values or credentials.
