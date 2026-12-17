# Calculus Lab

Calculus Lab is an interactive workspace for learning limits, derivatives, integrals, and first-principles derivations. Each solver returns an exact symbolic answer, a numbered explanation, and a graph when the result can be plotted.

![Derivative solver with a function graph and worked steps](docs/solver.png)

## Run with Docker

You need Docker Desktop or Docker Engine with Compose v2. From the repository root, copy the environment template and generate a secret.

```bash
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

PowerShell uses `Copy-Item .env.example .env`. Paste the generated value into `JWT_SECRET` in the copied file. A Node installation is only required for that example secret-generation command.

```bash
docker compose up --build -d
docker compose ps
```

Open [Calculus Lab](http://localhost:8080). With Node.js 22.12+ installed, you can also run `npm start` from the repository root to launch Compose and verify a real derivative. For frontend development against this stack, leave `API_PROXY` unset and run `npm --prefix client run dev` at [localhost:5174](http://localhost:5174). The client serves the app and proxies `/api` to Express. MongoDB persists in the `mongo-data` volume. Stop the services with `docker compose down`.

## Run without Docker

Use Node.js 22.12 or a newer supported LTS release, Python 3.13, and a running MongoDB 8 instance (or MongoDB Atlas). Manage all environment variables from the single root `.env` file (`cp .env.example .env`). Set a generated `JWT_SECRET`, set `MONGO_URI`, and set `CLIENT_ORIGIN=http://localhost:5174` when running the native Vite dev server.

Start the three services in separate terminals.

```bash
cd math-service
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

In PowerShell, activate the Python environment with `& .venv/Scripts/Activate.ps1`, or use `./.venv/Scripts/python.exe` in place of `python`.

```bash
cd server
npm ci
npm run dev
```

```bash
cd client
npm ci
npm run dev
```

Open [the development workspace](http://localhost:5174). If you use a different API port locally, update `API_PROXY` in the root `.env` file.

### Deploy to Vercel

The repository includes a root [vercel.json](vercel.json) configured with Vercel Services to deploy the Vite frontend (`client/`), Express API (`server/`), and FastAPI math engine (`math-service/`) in a single project, with `MATH_SERVICE_URL` wired privately via Vercel Service Bindings.

1. Import the `calculus-proj` repository in Vercel (or run `vercel` from the repository root).
2. Add the required environment variables in **Project Settings -> Environment Variables**:
   - `JWT_SECRET`: random secret of at least 32 bytes.
   - `MONGO_URI`: your MongoDB Atlas connection string.
3. Deploy (`vercel --prod` or push to your connected branch) to receive your live URL. Vercel deployment URLs (`VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_BRANCH_URL`, `VERCEL_URL`), `COOKIE_SECURE`, and `TRUST_PROXY` are configured automatically. Set `CLIENT_ORIGIN` only if you want to restrict or add additional allowed origins.

### Local network access

On a trusted network, open the computer's private IPv4 address using port 8080 for Compose or 5174 for Vite. Both listen on network interfaces. Keep the default localhost origins and use relative API requests. The proxy checks the browser origin against the requested host. Sessions are separate for localhost and IP addresses. Use HTTPS and an explicit public origin for deployment. Keep the development server off public networks.

### Production settings

Serve the client over HTTPS for remote use. Set `CLIENT_ORIGIN` to the public HTTPS origin and set `COOKIE_SECURE=true`. Configure `TRUST_PROXY` for the actual proxy topology. The Compose file provides local development infrastructure with MongoDB and FastAPI on its private network. For a hosted deployment, use an authenticated MongoDB instance and configure backups. The supplied rate limiter uses in-process storage, so a multi-replica deployment should use a shared rate-limit store or an upstream gateway.

## Using the workspace

| Area              | Example                                                                                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Limits            | Enter `(x^2-4)/(x-2)` and approach `2`. For a one-sided limit, enter `1/x`, approach `0`, and choose the side. Use `inf` or `-inf` for infinity.                                                              |
| Derivatives       | Enter `sin(x^2)` for the chain rule, or `x^2+y^2=25` for implicit differentiation. Choose derivative orders one through five for explicit functions.                                                          |
| Integrals         | Try `2x*cos(x^2)` for substitution, `x*exp(x)` for parts, or `1/(x*(x+1))` for partial fractions. Select Definite to enter bounds and see the region under the curve.                                         |
| First Principles  | Try `x^n` for the positive-integer power rule, `x^4` for a concrete power, or `sin(x)` and `exp(x)` for the standard derivations.                                                                             |
| Visual Playground | Change a tangent point, choose left/right/midpoint rectangles on `[0, 2]`, or vary ε and δ.                                                                                                                   |
| Practice          | Choose a topic and difficulty. A timed quiz contains five questions with a three-minute limit. Review the worked solution after submitting each answer.                                                       |
| Solution History  | Sign in before solving. The app saves successful solves automatically. Use the bookmark icon on a solution or in history.                                                                                     |
| Progress          | View saved solves, attempted questions, and practice accuracy by topic. The daily chart groups attempts by UTC date.                                                                                          |
| PDF               | Open a worked solution, click its export button, and choose **Save as PDF** in the browser print dialog.                                                                                                      |
| PWA               | Use the browser's install menu from the built app on localhost or HTTPS. The installed app can open its cached shell, playground, and formula sheet offline. Solving, practice, and accounts require the API. |

Express accepts expressions up to 240 characters. Type `^` for powers, parentheses around function arguments, and `*` for multiplication. Common shorthand such as `2x` works. Supported elementary functions include `sin`, `cos`, `tan`, their inverses (`asin`, `acos`, `atan`), `exp`, natural `log`, `sqrt`, `Abs`, `sinh`, and `cosh`. Implicit differentiation accepts first-order equations in `x` and `y`. Symbolic integration covers common classroom forms, and graphing covers the browser's supported real-valued expressions. The solver returns a friendly error when it cannot verify a result within the time budget.

![Dark-mode tangent playground on a phone](docs/playground-mobile.png)

## REST API

Routes are relative to the client origin in Docker and development. Requests with bodies use `Content-Type: application/json`. Authenticated requests use the HTTP-only session cookie issued by login and registration. Error responses contain `{"error":"message"}`.

| Method and path                           | Request or behavior                                                                                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/health`                         | Database and math service readiness                                                                                                                                      |
| `POST /api/solve`                         | Solve a problem and automatically save it when signed in                                                                                                                 |
| `POST /api/practice/generate`             | `{topic, difficulty, mode}`. Difficulty is `beginner`, `intermediate`, or `advanced`. Mode is `practice` or `quiz`. Returns `{problems: [{problem, token}], expiresAt}`. |
| `POST /api/practice/check`                | `{token, answer}`. Returns `{correct, solution}`. Signed-in attempts count once per generated question.                                                                  |
| `POST /api/auth/register`                 | `{email, password}`, with at least 12 characters and at most 72 UTF-8 bytes                                                                                              |
| `POST /api/auth/login`                    | `{email, password}`                                                                                                                                                      |
| `POST /api/auth/logout`                   | Clear the session cookie                                                                                                                                                 |
| `GET /api/auth/me`                        | `{user: {email}}` or `{user: null}`                                                                                                                                      |
| `GET /api/history?page=1&favorites=false` | Authenticated saved solutions, 15 per page                                                                                                                               |
| `PATCH /api/history/:id/favorite`         | Authenticated `{favorite: true}` or `{favorite: false}`                                                                                                                  |
| `GET /api/progress`                       | Authenticated topic totals and daily practice counts                                                                                                                     |

Example solve request:

```json
{
  "topic": "integrals",
  "expression": "x^2",
  "lower": "0",
  "upper": "2"
}
```

The four topic values are `limits`, `derivatives`, `integrals`, and `derivations`. Limits accept `point` and `direction` (`both`, `left`, or `right`). Derivatives accept integer `order` and boolean `implicit`. Integrals accept both `lower` and `upper` for definite integration.

A result contains `latex`, `steps` (an array of `{rule, latex}`), and `graph` (with optional `primary`, `secondary`, and numeric `bounds`). When applicable, it includes `expression` for the machine-readable result, `special: "dne"` for a limit that does not exist, and `historyId` for an authenticated solve.

The private FastAPI service provides `GET /health`, `POST /solve`, and `POST /verify`, plus OpenAPI docs at `/docs` when run directly. It allowlists syntax before building symbolic expressions. Each computation runs in a disposable worker with a six-second timeout and bounded concurrency.

## Development checks

With Compose running, use `node scripts/check-stack.mjs --practice` to verify the default derivative and submit a solver result for every combination of practice topic and difficulty. This check runs as a guest.

```bash
npm ci
npm ci --prefix server
npm ci --prefix client
npm run lint
npm run format:check
npm test
npm --prefix client run build
```

From the Python environment with the math dependencies installed:

```bash
python -m pytest math-service -q
```

The repository keeps each service isolated. `client/` contains React, Vite, Tailwind CSS, KaTeX, MathLive, and function-plot. `server/` contains the Express API, input validation, signed sessions, and Mongoose persistence. `math-service/` contains FastAPI, the restricted parser, and SymPy.
