# Contora — The Intelligent Movie Universe Explorer

A MERN-stack web application for discovering movies and anime, with personalized recommendations, watchlists, and role-based access (Guest, User, Admin).

Built for the Internet Solutions Engineering module, Maynooth University.

## Tech Stack

- **Frontend:** React (Vite), TailwindCSS, Axios, React Router, D3.js
- **Backend:** Node.js, Express, Mongoose, JWT, Passport (Google OAuth)
- **Database:** MongoDB
- **Deployment:** Docker, docker-compose

## External Data Sources

1. **TMDB API** — movie metadata, cast, trailers, genres
2. **Google OAuth 2.0** — third-party authentication

## Quick Start

### Prerequisites
- Docker and Docker Compose installed
- TMDB API key ([get one here](https://www.themoviedb.org/settings/api))

### Setup

```bash
# Clone the repo
git clone <gitlab-url>
cd cineverse

# Copy env template and fill in secrets
cp .env.example .env
# Edit .env with your TMDB key and JWT secret

# Build and start all services
docker compose up --build
```

The app will be available at:
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api
- MongoDB: localhost:27018 by default when using Docker Compose (`MONGO_PORT` can override this)

### Stopping

```bash
docker compose down          # stop containers
docker compose down -v       # stop AND remove data volumes
```

## Project Structure

- `client/` — React frontend
- `server/` — Express backend
- `docker-compose.yml` — orchestration for all three services

## Team

[Fill in team member names + student numbers]

## License

Academic project — Maynooth University, 2026.
