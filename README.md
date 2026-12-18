# 🛡️ EnvDrift

**Catch configuration drift between environments before you deploy, without the server ever seeing a secret value.**

[![CI](https://github.com/Sindhu0012/envdrift/actions/workflows/ci.yml/badge.svg)](https://github.com/Sindhu0012/envdrift/actions/workflows/ci.yml)
![Node 22](https://img.shields.io/badge/node-22-339933?logo=node.js&logoColor=white)
![MERN](https://img.shields.io/badge/stack-MERN-47A248?logo=mongodb&logoColor=white)
![Tests](https://img.shields.io/badge/tests-51%20passing-brightgreen)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

**Live demo:** **https://envdrift.onrender.com** (free plan: the first load can take up to a minute while the server wakes up)

> **Highlights**
> - 🔒 **Zero-knowledge comparison:** values are hashed (HMAC-SHA256) in the browser, and the API rejects any request that contains a real value.
> - 🧭 **Drift matrix + readiness score** across development, staging and production.
> - ✍️ **Typo detection** with edit distance: `DATABSE_URL` → "Did you mean `DATABASE_URL`?"
> - 🚦 **Deploy gate API** for CI: **200** = safe to ship, **422** = blocked, with the reasons.
> - ✅ **51 automated tests** (Jest, Supertest, Vitest) running in GitHub Actions on every push.

![EnvDrift project page: scores and drift matrix](docs/screenshots/project.png)

<details><summary>Home page</summary>

![EnvDrift home page](docs/screenshots/home.png)

</details>

---

## Try it in 60 seconds

1. Open the [live demo](https://envdrift.onrender.com) and open **Demo: Shop API** (or click **▶ Load the demo project** for a fresh copy).
2. Look at **production**: score **33/100**. It has 2 missing keys, a typo (`DATABSE_URL`), a secret shared with staging, a weak secret and a localhost URL.
3. In **4. Deploy gate**, click **Run check now**: **HTTP 422, deploy blocked**.
4. In **3. Upload a .env**, choose **production**, click **Insert the fixed production .env (demo)** → **Preview** → **Fingerprint & upload**.
5. Production is now **100/100** and the deploy gate returns **HTTP 200, ready to deploy**.
6. Open DevTools → Network while uploading: the request contains only key names, fingerprints and flags, never a value.

## The problem

Every app has a `.env` file per environment: development, staging and production. Over time these files **drift apart**:

- Someone adds `REDIS_URL` on their laptop and forgets production, so the next deploy crashes.
- Production has `DATABSE_URL` (a typo) instead of `DATABASE_URL`.
- Staging and production share the **same** `JWT_SECRET`, so a staging leak also exposes production.
- Production's `API_BASE_URL` still points to `localhost`.

Teams usually find these problems **after** the crash. EnvDrift finds them **before** the deploy.

The hard part: comparing configs normally means sending your secrets somewhere. **EnvDrift never receives them.**

## How it works

1. **Contract:** paste your `.env.example`. Its keys are the keys every environment must have.
2. **Upload:** paste an environment's `.env`. **In your browser**, EnvDrift parses it, runs safety checks, and turns every value into a fingerprint: `HMAC-SHA256(project salt, value)`. Only key names, fingerprints and yes/no flags are sent.
3. **Compare:** the server compares fingerprints across environments and against the contract.
4. **Gate:** CI calls `GET /api/projects/:id/check?env=production`. It returns **200** if production is safe, or **422** with the problems, which stops the deploy.

## User workflows

| Who | Workflow |
|---|---|
| **Team lead (one-time setup)** | Create a project → paste `.env.example` as the contract → add `development`, `staging`, `production` |
| **Developer (before a release)** | Choose an environment → paste its `.env` → **Preview** (masked values + browser warnings) → **Fingerprint & upload** → read the score and drift matrix |
| **Fixing problems** | Read the red cells (missing, typo, shared secret, localhost) → fix the real `.env` → upload again → score goes up |
| **CI pipeline (every deploy)** | Call `GET /api/projects/:id/check?env=production` → **200** deploy continues, **422** deploy stops with the list of problems |

## Features

| Feature | What it catches |
|---|---|
| **Drift matrix** | Every key × every environment, colour-coded |
| **Missing keys** | Required by the contract but not set |
| **Typo detector** | `DATABSE_URL` → "Did you mean `DATABASE_URL`?" (Levenshtein edit distance ≤ 2) |
| **Shared secrets** | Secret-looking keys with the **same** value in two environments (same fingerprint) |
| **Localhost in production** | URLs pointing to `localhost`, `127.0.0.1`, `0.0.0.0` or `[::1]` (checked in the browser) |
| **Weak secrets** | Placeholders like `changeme` or secrets shorter than 12 characters (checked in the browser) |
| **Empty and undeclared keys** | Set but empty; present but not in the contract |
| **Readiness score** | 0–100 per environment, with the reason for every point lost |
| **Deploy gate API** | 200 / 422 endpoint + copy-paste `curl` and GitHub Actions step |
| **One-click demo** | A realistic broken project to explore immediately |

**Note:** different values across environments are **normal** (production should have its own database). EnvDrift only warns when **secrets** are identical.

### Readiness score
Start at 100 and subtract per issue:

| Issue | Penalty | Blocks deploy? |
|---|---|---|
| Missing required key | −20 | ✅ |
| Shared secret | −10 | ✅ |
| Localhost in production | −10 | ✅ |
| Weak secret | −5 | warning |
| Empty value | −3 | ✅ if required |
| Possible typo / undeclared key | −2 | warning |

## Security model

| Data | Where it goes |
|---|---|
| Real values | **Stay in your browser.** Cleared from the page after upload. |
| Key names | Sent and stored |
| Fingerprints (`HMAC-SHA256(salt, value)`) | Sent and stored |
| Flags (`empty`, `weak`, `localhost`) | Sent and stored as true/false |

- Each project has its own random **salt**, so the same value gives different fingerprints in different projects.
- The server **rejects** any request containing a `value` field (zod `strictObject`) and any fingerprint that isn't exactly 64 hex characters. Even a buggy or malicious client can't store a plain secret.
- Check it yourself: open DevTools → Network while uploading.
- The API also sends security headers (Helmet: Content-Security-Policy, nosniff, ...) and rate-limits each IP to 300 requests per 15 minutes.

## Architecture

```mermaid
flowchart LR
  subgraph Browser [Browser - React]
    A[Paste .env] --> B[parseEnv]
    B --> C[smellCheck: empty / weak / localhost]
    C --> D[HMAC-SHA256 with project salt]
  end
  D -- "key + fingerprint + flags only" --> E[Express API + zod validation]
  E --> F[(MongoDB Atlas)]
  E --> G[drift.js: contract, typos, shared secrets, score]
  G --> H[Drift matrix + scores]
  CI[CI pipeline] -- "GET /check?env=production" --> E
  E -- "200 ready / 422 blocked" --> CI
```

```
envdrift/
├── client/                  React (Vite)
│   └── src/
│       ├── api/client.js    fetch wrapper + error handling
│       ├── lib/             parseEnv, smell, fingerprint, buildSnapshot, demo, ciSnippet (+ tests)
│       ├── components/      DriftMatrix, ScoreCards, SnapshotUploader, ContractEditor, ...
│       └── pages/           ProjectsPage, ProjectPage
├── server/                  Node.js + Express
│   ├── src/
│   │   ├── routes/          all endpoints
│   │   ├── controllers/     request handling
│   │   ├── services/        drift.js (pure logic), lookup.js
│   │   ├── models/          Project, Environment, Snapshot (no value field)
│   │   ├── validation/      zod schemas
│   │   └── middleware/      validate, notFound, errorHandler
│   └── tests/               Jest + Supertest + in-memory MongoDB
└── .github/workflows/ci.yml
```

## Tech stack

- **Frontend:** React 19, Vite, React Router, Web Crypto API, plain CSS
- **Backend:** Node.js 22, Express 5, Mongoose 8, zod, Helmet, express-rate-limit
- **Database:** MongoDB Atlas
- **Testing:** Jest, Supertest, mongodb-memory-server (server); Vitest (client)
- **CI:** GitHub Actions

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Server and database status |
| GET / POST | `/api/projects` | List / create projects |
| GET / DELETE | `/api/projects/:id` | Project with environments / delete everything |
| PUT | `/api/projects/:id/contract` | Set required keys |
| POST | `/api/projects/:id/environments` | Add an environment |
| POST / GET | `/api/projects/:id/environments/:envId/snapshots` | Upload fingerprints / history (last 20) |
| GET | `/api/projects/:id/drift` | Matrix, issues and scores |
| GET | `/api/projects/:id/check?env=NAME` | **Deploy gate:** 200 ready, 422 blocked |

Errors always look like `{ "error": "...", "details": [{ "field": "...", "message": "..." }] }` with the right status code (400, 404, 409, 413, 422, 500).

## Setup

**Requirements:** Node.js 22+, a MongoDB connection string (for example, a free MongoDB Atlas cluster).

```bash
git clone https://github.com/Sindhu0012/envdrift.git
cd envdrift

# Backend
cd server
npm install
cp .env.example .env        # then put your MONGODB_URI in .env
npm run dev                 # http://localhost:5000

# Frontend (second terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

Open http://localhost:5173 and click **Load the demo project**.

### Production build (one server for API + frontend)
```bash
npm run build   # builds the React app and installs server dependencies
npm start       # Express serves the API and the built app on PORT
```

## Tests

```bash
cd server && npm test   # 30 tests: drift engine + API (real MongoDB in memory)
cd client && npm test   # 21 tests: parser, smell checks, fingerprints, snippets
```

The server tests check, among other things, that a request containing a real `value` is rejected, that a plain password in the fingerprint field is rejected, and that the deploy gate returns 422 and then 200 after the fix.

## Bugs found and fixed during development

| Bug | Root cause | Fix |
|---|---|---|
| Server crashed on start: `querySrv EBADNAME _mongodb._tcp.<cluster>.mongodb.net` | `.env` still had the placeholder connection string, and the new Atlas string format has no `?...` part, so the database name wasn't added | Put the real Atlas string in `.env` and added `/envdrift` after `.mongodb.net/` |
| API tests failed: "Missing required sub-document 'driver' in the client metadata document" | Mongoose 9 (MongoDB driver 7.x) handshake was rejected by the in-memory MongoDB 8.x test server | Pinned **Mongoose 8** and pinned the test database to **MongoDB 8.0.12** (the same line Atlas runs) |
| API tests timed out before running | The in-memory MongoDB took more than 10 s to start on a slower laptop | Raised `launchTimeout` to 60 s and the Jest `testTimeout` to 30 s |
| Production build could fail on the host | Hosts that set `NODE_ENV=production` skip devDependencies, so Vite would not be installed | Build script uses `npm ci --include=dev` for the client |

## Known limitations

- **No login.** Anyone with a project's link can see its matrix (only fingerprints, never values). Real use needs authentication.
- **Guessable values:** the server stores the salt, so a very short or common value could be brute-forced from its fingerprint. A stronger design would keep a team passphrase only in the browser.
- **Manual paste:** no automatic sync from Vercel, Render or AWS yet.
- **Secret detection is name-based** (`SECRET`, `KEY`, `TOKEN`, `PASSWORD`, `PRIVATE`). A secret with an unusual name won't get the shared-secret check.
- **Parser:** multi-line values are not supported.
- One contract per project. Rate limiting is per IP and in memory (resets when the server restarts).
- **Dependencies:** the server pins Mongoose 8, because Mongoose 9 (MongoDB driver 7) failed the connection handshake with the MongoDB 8.0 test server during development. `npm audit` reports advisories in the MongoDB driver bundled with Mongoose 8; moving to Mongoose 9 after confirming compatibility is the next step.

## AI development experience (Code0)

I used the **Code0 (CodeZero) VS Code extension** while building and reviewing EnvDrift. For each task I checked what Code0 showed against the real code before trusting it.

| # | Task | How Code0 helped | What I verified myself | Outcome |
|---|---|---|---|---|
| 1 | Understand the `/check` request flow (Chat) | Explored the repo, read the route and controller, explained route → `checkDeploy` → `computeDrift` → 200/422 | Opened `routes/projects.js` (line 37) and `driftController.js` | Main path correct. It missed the `app.js` mount, id validation (400), unknown env (404) and `errorHandler.js`; I filled the gaps from the code |
| 2 | Check repository state (Git Tree) | Showed no history and "10 uncommitted changes" | Found I had downloaded a ZIP (no Git history), so I cloned the repo with Git | Real commit history visible; I can commit and push from my second laptop |
| 3 | Index the repository (Functions) | Reported the repo was not indexed; after adding it: 57 indexed, 9 features, Express detected | Folder counts match the code: 4 controllers, 3 middleware, 3 models | Learned that tracing and graph need an indexed Git repo, while chat can explore local files |
| 4 | Check the architecture (Graph) | 14 nodes, 19 edges, client and server as separate clusters | The client only calls the server over HTTP (`fetch` in `api/client.js`), so no import edge is expected | Confirmed the layered server structure and a clean client/server split |

Full details for each task: [CODE0_LOG.md](CODE0_LOG.md).

**Other AI tools:** I chose the project idea and scope, and used a general AI assistant to help plan and draft code. I ran, tested, debugged and reviewed every part myself, and I can explain every file.

## License

MIT, see [LICENSE](LICENSE).

## Author

**Adepu Sindhu Sree**, B.Tech CSE, KG Reddy College of Engineering & Technology, Hyderabad · [GitHub](https://github.com/Sindhu0012)
