<div align="center">

# Sarmal

**A one-on-one fitness coaching platform for web and mobile: the coach works through one queue of waiting form checks, approvals, messages and silent clients, the client trains from a plan the coach has approved, and every access rule lives in PostgreSQL.**

English | [Türkçe](README.tr.md)

[![CI](https://github.com/ayberkaarda/Online-Coaching-AppV2/actions/workflows/ci.yml/badge.svg)](https://github.com/ayberkaarda/Online-Coaching-AppV2/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE.txt)

<img src="docs/images/app/01-coach-queue.png" alt="The coach queue: ten waiting items on the left, the selected form check with two photos in the middle and the client's numbers on the right" width="900">

</div>

> **Portfolio project.** Version 2.0.0 is complete: web app, mobile app, planning service and database. It is not deployed publicly and has no real users. The interface is in Turkish. See [Project status](#project-status).

**Worth a look:**

- **The coach's second factor is checked in the database.** The browser talks to Supabase directly, so a check in a web route could be bypassed. A `RESTRICTIVE` row level security policy on 20 tables returns nothing unless the coach's session has passed TOTP (`aal2`), and it also returns nothing when that claim cannot be read ([ADR-0026](docs/adr/0026-totp-mfa-ve-aal2-kapisi.md)).
- **No half-deleted accounts.** Supabase does not allow deleting stored files from SQL, so files and rows cannot share one transaction. `delete_account()` therefore refuses to delete anything while a single file of that person is left ([ADR-0025](docs/adr/0025-hesap-silme-ve-service-role-sunucu-yolu.md)).
- **Consent is checked inside the write.** `record_activity()` is the only way to log activity and it fails without consent. Withdrawing consent deletes the existing rows in the same operation. The coach sees activity per day, never a clock time, because the function they call cannot return one.
- **Workouts survive a dead connection.** Every set goes through an outbox in SQLite on the phone, online or not. Client-generated ids make a repeated send harmless, and a refused item blocks only its own workout ([sync protocol](docs/mobile/sync-protocol.md)).
- **Weight suggestions explain themselves.** A pure function in [`packages/domain`](packages/domain) compares finished workouts with the plan and shows the sets it based the suggestion on. Nothing changes until the coach accepts, and a decision on an outdated plan is refused ([ADR-0034](docs/adr/0034-koc-is-sirasi-agirlik-onerisi-ve-push.md)).
- **The work queue is a query, not a table.** `coach_queue()` joins what is waiting at that moment, so there is no task list that can drift out of step with the data.
- **Push notifications carry no message text.** Only the recipient and the kind of event leave the database, so what a client writes to the coach never reaches the push provider ([setup](docs/ops/push-notifications.md)).
- **A guard against writing to production by accident.** The server refuses a hosted Supabase address unless `ALLOW_HOSTED_TARGET=1` is set. The guard ignores `NODE_ENV` on purpose, because the dangerous case is a local production build ([ADR-0020](docs/adr/0020-hosted-senkronizasyon-stratejisi.md)).

## Features

**For the coach, on web and mobile**

- **Queue.** Everything that waits, oldest first. Answer, move on to the next item, or leave it for later.
- **Client page.** Weight trend, training week, nutrition, form checks and chat in one place.
- **Approvals.** A plan draft becomes the client's program only after the coach approves it.
- **Weight suggestions.** Accept or dismiss per exercise, with the evidence next to it.

**For the coach, on the web**

- **Training plans.** Versioned weekly plans, periodization blocks with deload weeks, technique videos, and saving a plan for several clients.
- **Nutrition plans** with macro targets, **announcements**, client invitations, deactivation and password reset links. The coach can never sign in as a client.

**For the client, on web and mobile**

- **Today.** The open workout, meals, unread message and due form check on one screen.
- **Training.** Sets with weight, repetitions and RPE, last time's values and the target weight.
- **Form check.** Weight, front and back photo, and the coach's answer.
- **Progress.** Weight and measurements, and photo comparison on the web.
- **Chat** in real time, with read receipts.

**For the client, on the web**

- **Plan drafts.** Training and nutrition drafts built from fixed rules (split, level, BMR, TDEE, macro split) and sent to the coach for approval.
- **Own data.** The full activity log, consent, an optional second factor and permanent account deletion.

Non-goals: several coaches in one installation ([ADR-0007](docs/adr/0007-tek-kocluk-model.md)), payments, and plans written by a language model. The rules are explainable, testable and keep health data inside the system.

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    WEB["Web app<br/>Next.js, React"]
    MOB["Mobile app<br/>Expo, SQLite outbox"]
  end
  subgraph Shared["Shared packages"]
    API["api-client<br/>queries and mutations"]
    DOM["domain<br/>training rules"]
  end
  subgraph Server["Next.js server"]
    ROUTES["API routes<br/>rate limit, CSP, quota"]
  end
  subgraph Supabase
    PG[("PostgreSQL 17<br/>row level security")]
    AUTH["Auth + TOTP"]
    ST["Storage<br/>private buckets"]
    RT["Realtime"]
    FN["push-dispatch<br/>edge function"]
  end
  PLAN["Planning service<br/>FastAPI, rule based"]
  EXPO["Expo push service"]

  WEB --> API
  MOB --> API
  WEB --> DOM
  MOB --> DOM
  API -- "user session" --> PG
  API -- "signed URLs" --> ST
  API --> RT
  WEB --> ROUTES
  ROUTES -- "service role, few routes" --> PG
  ROUTES -- "API key" --> PLAN
  PG -- "recipient and event type" --> FN
  FN --> EXPO
  EXPO -.-> MOB
  AUTH -. "identity and aal claim" .-> PG
```

The browser and the phone read and write through Supabase with the user's own session. The Next.js server steps in only where a secret key is needed. The planning service is never reachable from a browser.

**Critical path: a draft becomes a program**

```mermaid
sequenceDiagram
  participant C as Client
  participant N as Next.js route
  participant P as Planning service
  participant DB as PostgreSQL
  participant K as Coach (aal2)
  C->>N: goal, split, level
  N->>N: validate, check daily quota
  N->>P: request with API key and request id
  P-->>N: weekly draft from fixed rules
  N-->>C: draft
  C->>DB: submit_program_for_approval()
  DB-->>K: appears in coach_queue()
  K->>DB: approve_program()
  Note over DB: status, new plan version and notification in one transaction
  DB-->>C: realtime update
```

`@repo/api-client` never imports a Supabase client. It receives one from the app, because the web keeps sessions in cookies and the phone in secure storage ([ADR-0024](docs/adr/0024-api-client-supabase-enjeksiyonu.md)). More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Screenshots

Taken in a headless browser with invented demo data; the mobile screens come from the web export of the mobile app. No real person is shown.

### Coach queue

Ten items wait. The selected form check shows the previous and the new photo, the client's note and the numbers needed for an answer.

![Coach queue with a selected form check](docs/images/app/01-coach-queue.png)

### Coach queue, dark theme

The same view in the dark theme.

![Coach queue in the dark theme](docs/images/app/01-coach-queue-dark.png)

### Client page

What waits for this client, the training week, weight, nutrition and the chat next to it.

![Client page with the training week and chat](docs/images/app/02-coach-client.png)

### Training plan

The weekly plan with the exercise library. Suggestions, blocks and technique videos have their own tabs.

![Weekly training plan and exercise library](docs/images/app/03-coach-training.png)

### Today, for the client

The first page of the client: the open workout, meals, a message and what is already done.

![Today page of the client](docs/images/app/04-client-today.png)

### Training, for the client

Target weight, technique video and the sets of last time.

![Training page of the client](docs/images/app/05-client-training.png)

### Progress

Weight and measurements over 7, 30 or 90 days.

![Progress page with the weight chart](docs/images/app/06-client-progress.png)

### Nutrition

Meals of the day against the macro targets set by the coach.

![Nutrition page with macro bars and meals](docs/images/app/07-client-nutrition.png)

### Mobile: today and logging a set

The set screen works without a connection.

<table>
  <tr>
    <td align="center"><img src="docs/images/app/09-mobile-today.png" width="300" alt="Today"><br>Today</td>
    <td align="center"><img src="docs/images/app/10-mobile-set.png" width="300" alt="Logging a set"><br>Logging a set</td>
  </tr>
</table>

### Mobile: chat and coach queue

The coach can work through the same queue on the phone.

<table>
  <tr>
    <td align="center"><img src="docs/images/app/11-mobile-chat.png" width="300" alt="Chat"><br>Chat</td>
    <td align="center"><img src="docs/images/app/12-mobile-coach-queue.png" width="300" alt="Coach queue"><br>Coach queue</td>
  </tr>
</table>

### Mobile, dark theme

The same screens in the dark theme.

<table>
  <tr>
    <td align="center"><img src="docs/images/app/09-mobile-today-dark.png" width="300" alt="Today, dark"><br>Today, dark</td>
    <td align="center"><img src="docs/images/app/12-mobile-coach-queue-dark.png" width="300" alt="Coach queue, dark"><br>Coach queue, dark</td>
  </tr>
</table>

## Brand identity

The product is called _Sarmal_, Turkish for _spiral_: coaching comes back to the same point again and again, each time a level higher. The visual identity is called **Sıra**, "queue": whoever has waited longest is on top, and finishing one item opens the next.

![Share image with the sarmal logo and the slogan "Sıradaki hazır."](docs/images/design/share-image.png)

<table>
  <tr>
    <td align="center"><img src="docs/images/design/splash-light.png" width="240" alt="Mobile splash screen, light"><br>Mobile splash, light</td>
    <td align="center"><img src="docs/images/design/splash-dark.png" width="240" alt="Mobile splash screen, dark"><br>Mobile splash, dark</td>
  </tr>
</table>

- **Slogan.** "Sıradaki hazır." ("The next one is ready.")
- **Logo.** An S drawn in one stroke that winds inward at both ends, next to a lowercase wordmark. One drawing works from 16 px up.
- **Colour.** One blue, `#2438D8`, on warm neutrals. Contrast is covered by tests in both themes.
- **Type.** Atkinson Hyperlegible Next, which draws 0 and O, 1 and l apart.

Decisions in [ADR-0033](docs/adr/0033-sira-kurumsal-kimligi-ve-tur-3.md). All images are rendered from [`scripts/brand/`](scripts/brand) with `node scripts/render-brand-assets.mjs`.

## Tech stack

| Area             | Technology                                                                   |
| ---------------- | ---------------------------------------------------------------------------- |
| Web              | Next.js 16.5 (Turbopack), React 19.3, TypeScript 6, Tailwind CSS 4, Serwist  |
| Mobile           | Expo SDK 58, React Native 0.88, Expo Router, SQLite                          |
| Shared           | TanStack Query 5, Zod 4, pnpm workspaces, Turborepo                          |
| Data             | Supabase: PostgreSQL 17, Auth with TOTP, Storage, Realtime, an edge function |
| Planning service | Python 3.15, FastAPI, Pydantic, uv                                           |
| Tests            | Vitest 5, Playwright, pytest, SQL scenarios against a real database          |
| CI               | GitHub Actions, semgrep, gitleaks, pnpm audit, pip-audit                     |

## Quick start

You need Node.js 24.19 or newer, pnpm 10, Docker, and for the planning service Python 3.15 with [uv](https://docs.astral.sh/uv/).

```bash
git clone https://github.com/ayberkaarda/Online-Coaching-AppV2.git
cd Online-Coaching-AppV2
pnpm install --frozen-lockfile

npx supabase start        # local database, auth and storage, with demo data
npx supabase status       # prints the local URL and keys

cp apps/web/.env.example apps/web/.env.local   # enter the local URL and keys
pnpm run dev              # http://localhost:3000
```

In a second terminal, for plan drafts:

```bash
cd ai_backend
uv sync
uv run uvicorn app.main:app --reload   # http://localhost:8000/docs
```

For the mobile app, copy `apps/mobile/.env.example` to `apps/mobile/.env`, enter the same local URL and key, and run `pnpm --filter mobile run start`.

The demo accounts are in [`supabase/seed.sql`](supabase/seed.sql). The coach has to set up an authenticator app at the first sign-in. `npx supabase db reset` brings the demo data back and **deletes all local data**.

Everything in containers: `docker compose up --build`, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Configuration

All variables with explanations are in [`apps/web/.env.example`](apps/web/.env.example), [`apps/mobile/.env.example`](apps/mobile/.env.example) and [`ai_backend/.env.example`](ai_backend/.env.example). The ones that matter most:

| Variable                         | Where      | Meaning                                                                                            |
| -------------------------------- | ---------- | -------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`       | web        | Supabase address, built into the browser bundle                                                    |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`  | web        | Public key; row level security protects the data                                                   |
| `SUPABASE_SERVICE_ROLE_KEY`      | web server | Bypasses row level security. Never give it a `NEXT_PUBLIC_` prefix. Routes answer `503` without it |
| `ALLOW_HOSTED_TARGET`            | web server | Must be `1` to work against a hosted Supabase project                                              |
| `AI_BACKEND_URL`                 | web server | Address of the planning service                                                                    |
| `AI_BACKEND_API_KEY`             | web server | Required in production; the same value as `API_KEY` in the planning service                        |
| `EXPO_PUBLIC_WEB_URL`            | mobile     | Address of the web app, whose server checks uploaded photos. Without it, forms cannot be sent      |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | web        | Turns on the sign-in captcha, see [the steps](docs/ops/sign-in-captcha.md). Empty: off             |
| `TRUSTED_PROXY_COUNT`            | web server | How many proxies in front may be trusted for the client address. Default `0`                       |

## Running tests

| Layer                                | Command                                   | Size                 |
| ------------------------------------ | ----------------------------------------- | -------------------- |
| Unit and component (web, packages)   | `pnpm run test`                           | 1,266 tests          |
| Mobile logic                         | `pnpm --filter mobile run test`           | 57 tests             |
| Row level security                   | `pnpm run test:rls`                       | 171 scenarios        |
| Plan transformation (SQL)            | `pnpm run test:transform`                 | 26 scenarios         |
| End to end (desktop and phone width) | `pnpm run test:e2e`                       | 62 tests             |
| Planning service                     | `cd ai_backend && uv run pytest`          | at least 70% covered |
| Types and lint                       | `pnpm run type-check` and `pnpm run lint` |                      |

The SQL and end-to-end tests need the local Supabase stack. The security scenarios run real queries with the session claims of a coach, a client and a stranger, and count what each of them can see.

## CI

Every pull request runs six jobs: frontend, mobile, backend, end to end, Docker build and security scanning. The `Required checks` job turns green only when all of them pass. The end-to-end job starts from an empty database and applies every migration.

## Security notes

- **Authorization** is row level security, enabled and forced on every table. The `anon` role has no rights in the `public` schema.
- **Sessions** are cookies on the web and secure storage on the phone. The content security policy uses a nonce per request.
- **Files** are private and read through signed URLs that expire after one hour. Chat attachments are checked by content, not by file name.
- **Sign-in** is locked for 15 minutes after 10 failed attempts per e-mail address.
- **Logs** never contain tokens, keys or e-mail addresses.

The audit and the threat model are in [docs/security/](docs/security). If you find a vulnerability, open an issue without details and ask for a private contact.

## Project status

Version 2.0.0 is feature complete. Older versions and what changed are under [Releases](https://github.com/ayberkaarda/Online-Coaching-AppV2/releases).

### Known limitations

- **Not tested on a real phone.** Mobile screens were checked in a browser and an earlier version on an Android emulator. Camera, haptics, push notifications and app icons still need a device.
- **Push notifications are off** until Expo and Firebase keys are added. A failed push is not sent again; the notice is still in the app. If a phone registers very slowly while its user signs out, the registration can outlive the sign-out.
- **Offline support covers the workout screen.** Plans, history and chat need a connection.
- **Form photos can be left in storage** when a form is given up while offline. They stay private and are removed with the account.
- **A weight entered around midnight outside Türkiye** can be stored under a different date than one sent with a form check.
- **The notice about a form answer can be missing** if the connection drops at the moment the answer is stored. The answer itself is on the form. An unsent answer is lost when the browser tab is closed.
- **There is one coach per installation**, and a plan draft can be edited and approved but not formally rejected.

## Project structure

```
apps/
  web/            Next.js app: src/app (pages, API routes), src/components, tests/
  mobile/         Expo app: app/ (screens), components/, lib/ (outbox, push, rules)
packages/
  api-client/     queries, mutations, uploads; the Supabase client is passed in
  domain/         pure training rules: 1RM, RPE, energy, weight suggestions
  types/          generated database types and Zod schemas
  logger/         logger core and the list of redacted fields
  config/         shared TypeScript and ESLint settings
ai_backend/       FastAPI planning service
supabase/         49 migrations, edge function, demo data, SQL tests
scripts/          brand images, screenshots, catalog import, backup
docs/             architecture, decisions, operations, security (in Turkish)
```

## Documentation

The documents under `docs/` are in Turkish.

| Document                                                         | Content                                        |
| ---------------------------------------------------------------- | ---------------------------------------------- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                     | Components, data model, request flows          |
| [docs/adr/](docs/adr)                                            | 34 decision records with rejected alternatives |
| [docs/mobile/sync-protocol.md](docs/mobile/sync-protocol.md)     | The offline outbox and the airplane mode test  |
| [docs/ops/push-notifications.md](docs/ops/push-notifications.md) | How push works and how to turn it on           |
| [docs/ops/hosted-backup.md](docs/ops/hosted-backup.md)           | Backup and restore of a hosted project         |
| [docs/security/](docs/security)                                  | Audit, threat model, penetration test          |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)                         | Deployment steps, prepared but not carried out |
| [supabase/README.md](supabase/README.md)                         | Policies, functions, storage rules             |
| [docs/PROGRESS.md](docs/PROGRESS.md)                             | Project log                                    |

## Contributing

Issues and pull requests are welcome. Use a branch from `main`, commit messages in the form `feat(web): ...`, and run `pnpm run ci` before opening a pull request. Existing migrations are never edited; add a new one.

## License

[MIT](LICENSE.txt)
