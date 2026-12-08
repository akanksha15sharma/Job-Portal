# Job Portal

A React 19, Vite 8, and Tailwind CSS 4 frontend with sample jobs, profile editing and PDF résumé previews, personalized recommendations, saved jobs, an application tracker, and job alerts. Clerk provides sign-in and account controls. Jobs and user activity are browser-local; this project has no application backend.

## Local development

Use Node.js 22 (22.12 or newer within the 22.x line). With nvm, run `nvm use`.

```bash
npm ci
cp .env.example .env.local
# Set your EXISTING Clerk development publishable key in .env.local.
npm run dev
```

Do not replace an existing Clerk application or commit environment files. `.env` and `.env.*` are ignored, except for the empty `.env.example` template.

```bash
npm run lint
npm test
npm run build
npm run preview
```

`npm run build` checks the environment before creating `dist/`, then audits built assets for private credentials, server-only values, environment/account files, and source maps. Missing/invalid Clerk keys, unapproved public variables, and private keys in `VITE_*` variables fail the build with variable names only, without printing credentials. Vercel Production requires a `pk_live_` key by default. Local and Preview builds can use development keys.

### Free Vercel portfolio demo

The project can also use Vercel's default `*.vercel.app` production domain with the existing Clerk **development** instance for a portfolio demo. In Vercel Project Settings → Environment Variables, set `VITE_CLERK_PUBLISHABLE_KEY` to the development `pk_test_...` key and `VITE_CLERK_DEMO_MODE` to `true` for **Production**. Keep Vercel's system environment variables enabled so the build can check `VERCEL_PROJECT_PRODUCTION_URL`. The build accepts this combination only when that URL is a `*.vercel.app` host. Do not attach a custom domain while using demo authentication. A custom production domain or normal production authentication continues to require a Clerk `pk_live_...` key; the demo flag cannot bypass that check. Clerk development authentication is intended for demos, and its development banner and development-instance limitations remain visible.

The Vercel Hobby plan can deploy the existing GitHub repository through Vercel's Git integration. Use `main` as the production branch and configure the settings above before the first deployment. The first build will fail safely if the demo flag, development key, or default-domain setting is missing or inconsistent.

## Deploy the existing repository on Vercel

Import or link **akanksha15sharma/Job-Portal**, using `main` as the production branch. Do not create a new GitHub repository. If a Vercel project already uses this repository, update that project instead of creating a duplicate.

The checked-in `vercel.json` defines:

| Setting | Value |
| --- | --- |
| Framework | Vite |
| Root directory | Repository root (`.`) |
| Node.js | 22.x, declared in `package.json` |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| SPA fallback | Rewrite unmatched routes to `/index.html` |

Use rewrites, not redirects: React Router must receive the original pathname and query string. Static assets are served normally. Security headers disable content sniffing and framing; fingerprinted `/assets/` files are cached immutably. Public source maps are disabled. Account/environment files are excluded from CLI uploads through `.vercelignore`.

### Environment variables

Set values in **Vercel → Project → Settings → Environment Variables** before building. A change needs a new deployment because Vite replaces client variables during the build.

| Variable | Environment | Purpose |
| --- | --- | --- |
| `VITE_CLERK_PUBLISHABLE_KEY` | Production | `pk_live_...` for actual production authentication; `pk_test_...` only for the explicitly enabled `*.vercel.app` portfolio demo |
| `VITE_CLERK_DEMO_MODE` | Production | `true` only for the default-domain portfolio demo; omit or set `false` for actual production authentication |
| `VITE_CLERK_PUBLISHABLE_KEY` | Preview / Development | `pk_test_...` from the existing development instance |
| `VITE_SUPABASE_URL` | Optional | Not used by the current sample/localStorage flows |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Optional | Only an anon/publishable key; not used by current flows |

Everything prefixed `VITE_` is public browser configuration. A Clerk publishable key is intentionally public. **Never set `VITE_CLERK_SECRET_KEY`, service-role keys, passwords, or private tokens.** This frontend does not need a Clerk secret key or a Supabase service-role key. Future server-only secrets belong in a backend, without the `VITE_` prefix.

### Clerk production configuration

1. For actual production authentication, use the production instance of the existing Clerk application. Production Clerk needs a domain you own and access to its DNS records. The development instance is reserved for local, Preview, and explicitly configured portfolio-demo use.
2. Set that same domain on Vercel and configure the Clerk production domain, DNS records, and certificates in the Clerk dashboard.
3. Configure the production instance's sign-in methods and any required production OAuth credentials. Development users and provider credentials are not automatically copied to production.
4. Configure Clerk's application/home and allowed redirect URLs for the actual production origin. Keep localhost and temporary Preview URLs on the development instance. Do not use wildcard third-party redirect domains.
5. Add the production publishable key to Vercel's **Production** environment, redeploy, and verify a real sign-in and sign-out on the final domain.

The React provider uses `/dashboard` after sign-in, `/profile` after sign-up, and `/` after sign-out as fallback destinations. Explicit return destinations handled by Clerk remain supported. No server endpoints or protected backend data are implied by these frontend account controls.

### Release verification

After Vercel reports the Git commit as **Ready**, verify direct loads and refreshes for:

- `/`, `/dashboard`, `/jobs?q=React`, `/job/frontend-engineer`, and an unknown job ID.
- `/saved-jobs`, `/my-jobs`, `/profile`, `/alerts`, and `/notifications?filter=unread`.
- `/onboarding`, `/post-job`, and an unknown path (the application's 404 page).

Also verify sign-in modal and sign-out, mobile navigation and both themes, job search/filter URLs and browser history, Save/Apply persistence, tracker updates, profile/PDF validation, recommendations, and alert/unread synchronization across tabs. Verify `/logo.svg`, `/favicon.svg`, and fingerprinted assets load as assets rather than HTML.

localStorage is scoped to the site origin. Data saved on localhost or a Preview hostname does not automatically appear on the production hostname, and signing in does not sync browser-local data to an account or server. Résumés remain local. Applications are demos and alerts run only while the app is open; no applications or emails are sent.

## Official references

- [Vite on Vercel and SPA rewrites](https://vercel.com/docs/frameworks/frontend/vite)
- [Clerk production deployment requirements](https://clerk.com/docs/guides/development/deployment/production)
- [Clerk on Vercel](https://clerk.com/docs/guides/development/deployment/vercel)
- [Vite environment-variable exposure](https://vite.dev/guide/env-and-mode)
