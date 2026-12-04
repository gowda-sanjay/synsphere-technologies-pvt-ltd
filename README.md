# Synsphere Technologies

Premium B2B technology website for Synsphere Technologies Pvt Ltd. Built with React, Vite, Framer Motion, React Router, Lucide React and Supabase.

## Run locally

```bash
npm install
copy .env.example .env
npm run dev
```

The public site can run without Supabase credentials; database-backed statistics and project sections show empty states when no data is available. Add `VITE_SUPABASE_URL` and the browser-safe `VITE_SUPABASE_ANON_KEY` to enable public Supabase queries and inserts. `VITE_SUPABASE_PUBLISHABLE_KEY` is supported as a fallback. Never expose a `service_role` key in frontend or Netlify environment variables.

## Supabase

Run `supabase/schema.sql` in the Supabase SQL editor. It creates `enquiries`, `projects`, `services`, `contacts` and `website_statistics`, enables RLS, provisions the enquiry attachment bucket, allows public enquiry/contact inserts, and allows public reads of projects, services and website statistics. The current admin policies allow-list the authenticated email `sanjaygowdaca5@gmail.com`; they do not use a custom admin table or `app_metadata.role`.

`/login` and `/signup` use Supabase email/password authentication. `/dashboard` shows the signed-in user's own account details. No user profile database table is required. `/admin/login` uses the existing admin-only sign-in and `/admin/dashboard` loads enquiries and projects, filters/searches enquiries, updates statuses, and supports project create/edit/delete through authenticated Supabase queries.

Configure Supabase Auth's site URL and redirect allow-list for both the local development origin and the production domain. Public signup and contact submissions require the Supabase project to be configured and the schema/policies above to be applied.

## Careers application verification

Set `VITE_TURNSTILE_SITE_KEY` to the public Cloudflare Turnstile site key for local and production hostnames. The site key is intended for browser use; never put the Turnstile secret in a `VITE_` variable.

Configure these values as server-side Supabase Edge Function secrets, not frontend build variables:

- `TURNSTILE_SECRET_KEY`
- `TURNSTILE_ALLOWED_HOSTNAMES` (comma-separated exact hostnames)
- `JOB_APPLICATION_RATE_LIMIT_SECRET` (at least 32 characters)
- `SUPABASE_SECRET_KEYS` with a `default` secret key, or the supported legacy `SUPABASE_SERVICE_ROLE_KEY`

The submission function rejects missing or invalid CAPTCHA tokens and checks Turnstile success, action, and hostname. It also fails closed if required server configuration or rate limiting is unavailable. Do not bypass these checks.

## Production

```bash
npm run lint
npm run build
```

Netlify is the configured hosting platform (`netlify.toml` sets `npm run build`, publishes `dist`, and provides SPA fallback routing). Set `VITE_SUPABASE_URL` and either `VITE_SUPABASE_ANON_KEY` or `VITE_SUPABASE_PUBLISHABLE_KEY` in the Netlify site environment before deploying; these are public browser credentials protected by Supabase RLS, not secret service-role credentials. `VITE_COMPANY_EMAIL` and `VITE_COMPANY_PHONE` are optional. Never add a Supabase `service_role` key to frontend code or Netlify client build variables.

For deployment, configure the Supabase Auth site URL and redirect allow-list for the local origin and production domain, ensure email/password sign-up and email confirmation settings match the intended onboarding, apply the current `supabase/schema.sql`, and provision the allow-listed admin account. After deploying, add the production URL to Supabase Auth redirects and test sign-up, sign-in, contact submissions, public content reads, and admin access.

This JavaScript project has no standalone type-check script. The Privacy Policy and Terms routes are explicitly marked drafts and must be completed and reviewed by the company and qualified legal counsel before publication. Also confirm the official domain/metadata and brand assets, Supabase Auth redirects, database schema/policies, admin access, and Edge Function secrets in the production projects.
