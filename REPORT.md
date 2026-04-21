# CineVerse — Technical Report

## 1. Project Overview
## 2. Architecture
### 2.1 Stack
### 2.2 Data Model
### 2.3 External Data Sources
## 3. Design Patterns
### 3.1 Repository Pattern
### 3.2 Middleware Pattern
### 3.3 Polymorphic Association
### 3.4 Strategy Pattern (Mood Recommender)
## 4. Key Design Decisions
### 4.1 Separate TMDB and CineVerse ratings (no averaging)
### 4.2 Content-based recommender over collaborative filtering
### 4.3 Strict region matching for streaming and certification
### 4.4 Multi-vertical platform (movies + TV + anime + books)
### 4.5 Three-category user model (Saved / Consumed / Rated)
### 4.5 Polymorphic content model for multi-vertical support
CineVerse launched as a single-vertical movie app backed by TMDB. To support
the platform's broader vision — a unified discovery experience for movies,
TV series, anime, and books — we refactored the user-behavior schema to a
polymorphic shape before adding any new content types.

The user's three core behaviors (saving for later, marking consumed, and
rating) now reference a `{workId, workType}` pair rather than a TMDB-specific
`movieId`. The original `watchlists` and `watcheds` collections were
renamed to `savedforlaters` and `consumeds` to reflect their type-agnostic
purpose. The `ratings` collection retains its name but gained the same
polymorphic fields.

A `workRegistry` service on the backend acts as a Strategy-pattern
dispatcher: given a `{workId, workType}`, it delegates detail-fetching to
the correct upstream provider. Today only the `movie` provider (wrapping
TMDB) is registered; future phases register `tv`, `anime`, and `book`
providers against the same interface, with zero changes required to the
behavior collections themselves.

Two cross-cutting design decisions supported this refactor:

1. We preserved the legacy API routes (`/api/watchlist`, `/api/watched`)
   as thin shims that translate old `{movieId}` request shapes into
   `{workId, workType: 'movie'}` calls to the new controllers. This allowed
   the frontend migration to proceed incrementally without a coordinated
   big-bang cutover.

2. The one-time migration script was idempotent and count-verified: source
   and target document counts had to match before any old collection was
   dropped. This safety made the migration rerunnable and recoverable.

The refactor surfaced one subtle frontend bug worth noting: because the
new backend returns documents with `workId` instead of `movieId`, any
legacy frontend code reading `entry.movieId` silently received `undefined`
and propagated it through the API layer. The delete and mark-watched flows
were broken by this until the frontend was updated to read `workId` with
a `movieId` fallback. The class of bug — silent undefined propagation
through dynamic JavaScript — is exactly the kind of failure TypeScript
or runtime input validation would have caught at compile time; this
experience motivated adding explicit guards in the API client layer
(`if (!id || id === 'undefined') throw`) to fail loudly rather than
silently on future regressions.
## 5. Engineering Challenges Solved
### 5.1 Express 5 middleware array spreading
### 5.2 nodemon legacy-watch for Docker on Windows
### 5.3 Route ordering (/me before /:id)
### 5.4 Cross-type polymorphic references
## 6. Testing
## 7. Future Work
### 7.1 Collaborative filtering
### 7.2 Deep OTT links via Watchmode
### 7.3 Per-episode TV tracking