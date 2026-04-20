# CineVerse — Project Context for Claude Code

## What this project is
CineVerse is a MERN-stack movie and anime discovery platform. It is a university project for the Internet Solutions Engineering module at Maynooth University. The project is graded — correctness, code quality, adherence to the plan below, and clean commit history all matter.

## Non-negotiable constraints
1. **Stack:** MongoDB, Express, React (Vite), Node.js. Do NOT introduce Next.js, Prisma, SQL, GraphQL, or alternative frameworks.
2. **Styling:** TailwindCSS only. No styled-components, no CSS-in-JS libraries, no Material UI.
3. **Auth:** JWT for sessions, bcrypt for password hashing, Passport for Google OAuth. Do not use NextAuth, Clerk, Auth0, or Firebase Auth.
4. **Database:** Mongoose ODM. No raw MongoDB driver calls in controllers.
5. **Deployment:** Must run via `docker compose up` from a clean checkout. Every feature must work inside containers.

## Architecture rules (these map to the technical report)
- **MVC** in the backend: `routes/` → `controllers/` → `services/` / `repositories/` → `models/`.
- **Repository pattern:** All Mongoose calls live in `server/src/repositories/`. Controllers MUST NOT call `Model.find()` directly.
- **Service layer:** External APIs (TMDB) and business logic (recommendations) live in `server/src/services/`.
- **Middleware:** Auth, role-checking, validation, and error handling are middleware in `server/src/middleware/`.
- **Strategy pattern:** The recommendation engine must expose a common interface with at least two concrete strategies (e.g. `GenreBasedRecommender`, `CollaborativeRecommender`).
- **Singleton:** MongoDB connection and the TMDB client are singletons.

## Account roles
Three roles must be demonstrable: `guest` (no login), `user` (default registered role), `admin` (elevated privileges). The User model has a `role` field. Role is enforced by middleware.

## External data sources (required: at least 2)
1. TMDB API — use a service class that wraps axios, reads the key from env, handles errors and rate limits.
2. Google OAuth 2.0 — third-party authentication via Passport.

## Coding conventions
- ES modules (`import`/`export`), not CommonJS.
- `async/await`, never raw `.then()` chains.
- All env config read through `server/src/config/env.js` — never `process.env.X` scattered across files.
- Validate every request body with `express-validator`.
- Every controller wraps work in try/catch and forwards errors to the central error middleware via `next(err)`.
- Never commit secrets. `.env` is git-ignored; `.env.example` is the template.

## Commit discipline
- Conventional commit prefixes: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`.
- One logical change per commit. No "final version" mega-commits.
- Push to GitLab (Maynooth CS) after each completed phase.

## What you (Claude Code) should do when asked to build something
1. Read the relevant folder first to see what already exists before writing new files.
2. Follow the architecture rules above — no shortcuts that bypass the service/repository layers.
3. If a design decision is ambiguous, ask rather than guess.
4. When finishing a task, list the files changed and suggest a commit message.