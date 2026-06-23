# replit-saas-starter

Fork this on Replit. Click Run. You have a working SaaS skeleton in 30 seconds.

[![Fork on Replit](https://replit.com/badge/github/pressense/replit-saas-starter)](https://replit.com/new/github/pressense/replit-saas-starter)

---

## What's included

A minimal but complete SaaS foundation built on a stack any Node.js developer can read in 15 minutes. No magic. No hidden abstractions. Every routing decision, every SQL query, and every session write is in two files: `server.js` and `db.js`.

| Layer | Technology |
|---|---|
| Server | Node.js 20 + Express 4 |
| Templates | EJS |
| Styling | Tailwind CSS via CDN |
| Database | SQLite (better-sqlite3) |
| Auth | express-session + bcrypt |
| Config | dotenv |

### Pages and routes

| Route | Description |
|---|---|
| `GET /` | Landing page with hero section |
| `GET /signup` | Signup form |
| `POST /signup` | Create account — hashes password, logs user in, redirects to dashboard |
| `GET /login` | Login form |
| `POST /login` | Authenticate with constant-time comparison, set session |
| `POST /logout` | Destroy session and redirect to home |
| `GET /dashboard` | Protected — shows logged-in user info and projects CRUD |
| `POST /dashboard/projects` | Create a new project |
| `POST /dashboard/projects/:id/delete` | Delete a project (ownership-checked) |
| `GET /health` | Returns `{ status: "ok", timestamp: "..." }` — useful for uptime monitors |

### Security decisions made for you

Every starter template makes security choices whether it acknowledges them or not. Here is what this one chose and why:

**Password hashing.** Passwords are hashed with bcrypt at cost factor 12 before they ever touch the database. The plaintext password leaves memory as soon as bcrypt finishes. Cost factor 12 takes roughly 300ms per hash on a modest server — fast enough not to frustrate users, slow enough to make bulk brute-force attacks impractical.

**Parameterized SQL.** Every database query uses prepared statements with `?` placeholders. There is no string concatenation in any SQL call. SQL injection is not possible.

**Session cookies.** Sessions use `httpOnly` cookies, which means client-side JavaScript cannot read the session token. When `NODE_ENV=production`, the `secure` flag is set automatically so cookies are only sent over HTTPS.

**Ownership checks on deletes.** The delete route for projects filters by both `id` and `user_id`. A logged-in user cannot delete another user's project by guessing or iterating over project IDs.

**Timing-safe login.** The login route always calls `bcrypt.compare` regardless of whether the email exists in the database. Without this, an attacker could discover which email addresses are registered by measuring how quickly the server responds.

---

## Quickstart

This assumes you are starting from Replit. If you want to run it locally, skip to step 3.

**Step 1.** Click the Fork on Replit button above, or navigate to `replit.com/new/github/pressense/replit-saas-starter`.

**Step 2.** In the Replit sidebar, open the Secrets panel (the lock icon). Add one secret:

```
SESSION_SECRET = <a long random string>
```

You can generate a secure value in the Replit shell:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the output and paste it as the secret value. This string signs your session cookies. Keep it private and rotate it if you ever suspect it has been exposed.

**Step 3.** Click Run (or press F5).

Replit installs dependencies, the server starts, and a browser preview opens automatically. The SQLite database file (`app.db`) is created on first run. Go to `/signup`, create an account, and you are on a working dashboard.

### Running locally

```bash
git clone https://github.com/pressense/replit-saas-starter
cd replit-saas-starter
cp .env.example .env
# Edit .env and set SESSION_SECRET to a real random value
npm install
node server.js
# Open http://localhost:3000
```

---

## File structure

```
replit-saas-starter/
├── server.js          Main Express app — routes, middleware, error handling
├── db.js              SQLite setup — creates tables on first run
├── package.json
├── .replit            Replit run configuration and deployment settings
├── .env.example       Environment variable template
├── .gitignore
├── LICENSE
├── CONTRIBUTING.md
├── views/
│   ├── layout.ejs     Base HTML layout — nav, footer, Tailwind CDN link
│   ├── index.ejs      Landing page hero
│   ├── signup.ejs     Signup form
│   ├── login.ejs      Login form
│   ├── dashboard.ejs  Protected dashboard with projects list and create form
│   └── 404.ejs        404 page
└── public/
    └── styles.css     Custom CSS overrides (minimal — Tailwind handles most of it)
```

The entire server-side codebase is under 235 lines across `server.js` and `db.js`. There are no hidden abstractions. A founder who has never seen this codebase before can understand the entire data flow in one sitting.

---

## How to extend

### Add Stripe payments

Install the `stripe` npm package. Add a `stripe_customer_id` column to the `users` table in `db.js`. Create a Stripe Checkout session in a new `POST /subscribe` route in `server.js`. Add a `POST /webhooks/stripe` route to handle `checkout.session.completed` events and update the user's subscription status. The Stripe Node.js quickstart maps directly onto this structure with no framework conflicts.

### Swap SQLite for Supabase

When you outgrow SQLite — typically when you need concurrent writes from multiple processes, or when you want to query your data outside the app — Supabase is the natural next step.

1. Install `@supabase/supabase-js`.
2. Replace `db.js` with a module that exports a configured Supabase client.
3. Replace the `db.prepare(...).run(...)` and `db.prepare(...).get(...)` calls in `server.js` with the equivalent Supabase client calls.
4. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` to your Replit Secrets.

The route logic — the HTTP verbs, the redirect targets, the session reads — stays exactly the same. You are only swapping the data layer.

### Add email verification

On signup, generate a random token with `crypto.randomBytes`. Store it in a `verification_tokens` table with a foreign key to `users` and an expiry timestamp. Send a verification email with a link to `GET /verify/:token`. When that route is hit, confirm the token matches, mark the user as verified, and delete the token. Gate the dashboard behind an `is_verified` check in the `requireAuth` middleware.

For the email transport, Resend (`resend.com`) has a clean Node.js SDK and a generous free tier that suits an early-stage SaaS.

### Use persistent sessions

The default session store is in-memory. This is fine during development and on single-process deployments where occasional session loss on restart is acceptable. For production, install `better-sqlite3-session-store` and pass it as the `store` option in the `express-session` config block in `server.js`. Your sessions will survive restarts and deploys with no other changes.

### Deploy outside Replit

This stack runs on any platform that supports Node.js. Railway, Render, Fly.io, and a standard VPS all work without changes to the code. The only environment variables you need are `SESSION_SECRET` and optionally `PORT`. Set `NODE_ENV=production` so session cookies get the `secure` flag. If you are deploying behind a reverse proxy (nginx, Cloudflare Tunnel), set `app.set('trust proxy', 1)` at the top of `server.js` so Express reads the correct IP and protocol from forwarded headers.

---

## Why Replit

Most SaaS starter templates assume you already have a local development environment, a configured editor, a Docker runtime, and a CI/CD target. For founders in the early validation phase, that setup is friction that kills momentum before a single line of product logic is written.

Replit removes it entirely. You get a running Node.js server, a terminal, environment secret management, and a live HTTPS preview URL — all in one browser window, from any device. You can share that preview URL with a co-founder or prospective customer before you have decided what your product does.

This starter is matched to Replit's strengths:

**No build step.** `node server.js` is the entire startup command. There is no webpack bundle, no TypeScript compilation, no PostCSS pass. You edit a file and refresh the browser.

**No local toolchain.** You do not need Node installed on your machine. You do not need git configured. You do not need to remember which version of npm is compatible with which version of a package.

**Tailwind via CDN.** The Tailwind CDN script adds a development-mode version of Tailwind that compiles utility classes in the browser. It is not suitable for high-traffic production (the bundle is large), but it is perfect for the first 10 versions of a product where you are still deciding what it looks like. When you are ready, replace it with a proper Tailwind CLI build.

**SQLite writes to a file.** Replit persists the `app.db` file across server restarts. Your data survives. When you outgrow it, you migrate to Supabase or Postgres, but that decision can wait until you have paying customers.

When you outgrow Replit — when you need edge deployments, database replicas, or a full CI/CD pipeline — the code moves cleanly. There is nothing in `server.js` or `db.js` that is specific to Replit.

---

## About Pressense

Pressense is a strategy and systems partner for founder-led SaaS businesses. We help founders move from idea to working product without accumulating technical debt that makes the next phase slower.

This starter template is the foundation Pressense uses when onboarding new clients. It is intentionally simple because simplicity is what lets you move fast in week one without paying for it in week eight.

Pressense builds with Replit, Next.js, Supabase, and Tailwind. We serve US and UK SaaS founders, primarily from Chennai, India. We operate on short feedback loops — response time is typically same-day.

---

## Forked this and want to go further?

Forked this and need someone to take it to production? Pressense ships SaaS MVPs on this exact stack. Book a call at **https://pressense.co**.

Built and maintained by Pranesh Padmanabhan, founder of Pressense.

---

*MIT License. Fork freely. A footer credit to pressense.co is appreciated but not required.*
